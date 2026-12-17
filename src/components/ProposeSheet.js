import React, { useMemo, useState } from "react";
import { generateProgram, GOAL_LABELS } from "../programGenerator";
import { bodyMetrics } from "../goals";
import { Close, ExThumb, Icon, fromKg, LB, unitLabel } from "./Shell";

const GOALS = [
  ["prise-muscle", "Prise de muscle"],
  ["perte-poids",  "Perte de poids"],
  ["forme",        "Forme"],
  ["endurance",    "Endurance"],
];

const LEVELS = [
  ["debutant",      "Débutant"],
  ["intermediaire", "Intermédiaire"],
  ["avance",        "Avancé"],
];

function ProposeSheet({ user, existingCount, onAddOne, onAddAll, onClose }) {
  const unit = user?.unit || "kg";
  const initialBody = bodyMetrics(user);

  const [days, setDays]         = useState(() => user?.daysPerWeek || 3);
  const [goal, setGoal]         = useState(() => user?.goal || "forme");
  const [gender, setGender]     = useState(() => user?.gender || "homme");
  const [level, setLevel]       = useState(() => user?.level || "intermediaire");
  const [heightCm, setHeightCm] = useState(() => initialBody.heightCm);
  const [weightKg, setWeightKg] = useState(() => initialBody.weightKg);
  const [editProfile, setEditProfile] = useState(false);
  const [replace, setReplace]   = useState(false);
  const [addedIdx, setAddedIdx] = useState([]);
  const [busy, setBusy]         = useState(false);
  const [openIdx, setOpenIdx]   = useState(0);

  const program = useMemo(() => generateProgram({
    daysPerWeek: days,
    goal,
    gender,
    heightCm,
    weightKg,
    level,
    sensitiveZones: user?.sensitiveZones || [],
  }), [days, goal, gender, heightCm, weightKg, level, user?.sensitiveZones]);

  const displayWeight = Math.round(fromKg(weightKg, unit) * 10) / 10;

  const handleAddOne = async (s, idx) => {
    if (busy || addedIdx.includes(idx)) return;
    setBusy(true);
    try {
      await onAddOne({ nom: s.nom, jour: s.jour, exercises: s.exercises });
      setAddedIdx((prev) => [...prev, idx]);
    } finally {
      setBusy(false);
    }
  };

  const handleAddAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAddAll(
        program.seances.map((s) => ({ nom: s.nom, jour: s.jour, exercises: s.exercises })),
        replace
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet prop-sheet" role="dialog" aria-label="Propositions de séances" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="sec" style={{ margin: 0 }}>
            <span className="mono acc">Programme sur mesure</span>
            <Close onClick={onClose} />
          </div>
          <h3 className="disp" style={{ margin: "2px 0 8px" }}>Séances proposées</h3>
        </div>

        <div className="sheet-scroll">
          {/* Combien de séances par semaine */}
          <span className="lbl" style={{ marginTop: 6 }}>Combien de séances par semaine ?</span>
          <div className="days prop-days" role="group" aria-label="Nombre de séances par semaine">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button
                type="button"
                key={n}
                className={days === n ? "on" : ""}
                aria-pressed={days === n}
                onClick={() => { setDays(n); setAddedIdx([]); setOpenIdx(0); }}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Objectif */}
          <span className="lbl" style={{ marginTop: 12 }}>Ton objectif</span>
          <div className="pills" style={{ marginTop: 8 }}>
            {GOALS.map(([id, label]) => (
              <button
                type="button"
                key={id}
                className={goal === id ? "on" : ""}
                aria-pressed={goal === id}
                onClick={() => { setGoal(id); setAddedIdx([]); }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Profil pris en compte (modifiable ici pour tester ou affiner) */}
          <div className="prop-profile-bar">
            <span className="mono dim">
              {gender === "femme" ? "Femme" : "Homme"} · {heightCm} cm · {String(displayWeight).replace(".", ",")} {unitLabel(unit)} · {LEVELS.find(([k]) => k === level)?.[1]}
            </span>
            <button type="button" className="edit-pill" onClick={() => setEditProfile((v) => !v)}>
              <Icon name="edit" size={13} stroke={2.4} />
              <span>{editProfile ? "Fermer" : "Ajuster"}</span>
            </button>
          </div>

          {editProfile && (
            <div className="prop-profile-edit">
              <div className="seg" role="group" aria-label="Sexe">
                {[["homme", "Homme"], ["femme", "Femme"]].map(([g, label]) => (
                  <button type="button" key={g} className={gender === g ? "on" : ""} onClick={() => { setGender(g); setAddedIdx([]); }}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="apple-body-grid" style={{ marginTop: 8 }}>
                <div className="field">
                  <label htmlFor="prop-height">Taille (cm)</label>
                  <input
                    id="prop-height"
                    type="number"
                    min="100"
                    max="250"
                    value={heightCm}
                    onChange={(e) => { setHeightCm(Math.max(100, Math.min(250, Number(e.target.value) || 170))); setAddedIdx([]); }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prop-weight">Poids ({unitLabel(unit)})</label>
                  <input
                    id="prop-weight"
                    type="number"
                    step="0.5"
                    min="25"
                    max="400"
                    value={displayWeight}
                    onChange={(e) => {
                      const raw = Number(e.target.value) || 70;
                      const kg = unit === "lbs" ? raw * LB : raw;
                      setWeightKg(Math.max(25, Math.min(300, kg)));
                      setAddedIdx([]);
                    }}
                  />
                </div>
              </div>
              <div className="pills" style={{ marginTop: 8 }}>
                {LEVELS.map(([lv, label]) => (
                  <button type="button" key={lv} className={level === lv ? "on" : ""} onClick={() => { setLevel(lv); setAddedIdx([]); }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Résumé visuel du programme */}
          <div className="prop-summary">
            <div className="prop-summary-head">
              <b className="disp">{program.splitTitle}</b>
              <span className="prop-goal-tag mono">{GOAL_LABELS[goal]}</span>
            </div>
            <p>{program.splitReason}</p>
            <div className="prop-badges">
              {program.profileBadges.map((b) => (
                <span className="prop-badge mono" key={b}>{b}</span>
              ))}
            </div>
          </div>

          {/* Liste des séances proposées */}
          <div className="prop-list">
            {program.seances.map((s, idx) => {
              const isOpen = openIdx === idx;
              const isAdded = addedIdx.includes(idx);
              return (
                <div className={"prop-card" + (isOpen ? " open" : "")} key={`${s.jour}-${s.nom}`}>
                  <div className="prop-card-head">
                    <button type="button" className="prop-card-toggle" onClick={() => setOpenIdx(isOpen ? -1 : idx)}>
                      <span className="prop-day-row">
                        <span className="prop-day-pill mono">{s.jour}</span>
                        {s.sub && <span className="mono dim">{s.sub}</span>}
                      </span>
                      <b>{s.nom}</b>
                    </button>
                    <button
                      type="button"
                      className={"prop-add-one" + (isAdded ? " done" : "")}
                      disabled={busy || isAdded}
                      onClick={() => handleAddOne(s, idx)}
                    >
                      {isAdded ? "Ajoutée ✓" : "+ Ajouter"}
                    </button>
                  </div>

                  {/* Explication courte (1 phrase) */}
                  <p className="prop-reason">{s.reason}</p>

                  <button type="button" className="prop-ex-toggle mono" onClick={() => setOpenIdx(isOpen ? -1 : idx)}>
                    <span>{s.exercises.length} exercices</span>
                    <span className="acc">{isOpen ? "Masquer ▲" : "Voir ▼"}</span>
                  </button>

                  {isOpen && (
                    <div className="prop-exs">
                      {s.exercises.map((it, i) => (
                        <div className="prop-ex" key={it.ex.id}>
                          <ExThumb ex={it.ex} />
                          <div className="prop-ex-info">
                            <b>{String(i + 1).padStart(2, "0")} · {it.ex.name}</b>
                            <span className="mono dim">{it.ex.cat}</span>
                          </div>
                          <span className="prop-ex-rx mono">{it.sets} × {it.reps}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {existingCount > 0 && (
            <label className="prop-replace">
              <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
              <span>Remplacer mes {existingCount} séance{existingCount > 1 ? "s" : ""} actuelle{existingCount > 1 ? "s" : ""}</span>
            </label>
          )}
        </div>

        <div className="sheet-foot">
          <button type="button" className="btn ghost center" onClick={onClose} disabled={busy}>Fermer</button>
          <button type="button" className="btn" onClick={handleAddAll} disabled={busy}>
            <span>{busy ? "Ajout…" : `Ajouter ${program.seances.length} séance${program.seances.length > 1 ? "s" : ""}`}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProposeSheet;
