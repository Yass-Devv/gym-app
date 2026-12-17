import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "../api";
import { autoStepGoal, bodyMetrics, goalsFor, stepEnergy } from "../goals";
import { fromKg, LB, unitLabel, Icon } from "./Shell";
import { pedometerSupported } from "../steps";

const nf = (n) => Math.round(n).toLocaleString("fr-FR");
const kmFmt = (n) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");

// Symbole de pas épuré façon Apple Forme / Santé (deux empreintes nettes)
export function StepSymbol({ size = 22, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <ellipse cx="8.6" cy="8.4" rx="2.7" ry="4.3" transform="rotate(-10 8.6 8.4)" />
      <ellipse cx="9.4" cy="14.9" rx="2.0" ry="1.6" transform="rotate(-10 9.4 14.9)" />
      <ellipse cx="15.4" cy="11.2" rx="2.7" ry="4.3" transform="rotate(10 15.4 11.2)" />
      <ellipse cx="14.6" cy="17.7" rx="2.0" ry="1.6" transform="rotate(10 14.6 17.7)" />
    </svg>
  );
}

// Anneau d'activité circulaire animé façon Apple Watch / Forme
export function StepRing({ steps = 0, goal = 8000, size = 168, compact = false }) {
  const uid = useId().replace(/:/g, "");
  const safeGoal = Math.max(1, goal);
  const ratio = Math.max(0, steps / safeGoal);
  const clamped = Math.min(1, ratio);
  const pct = Math.round(ratio * 100);
  const done = ratio >= 1;

  const stroke = compact ? 9 : 15;
  const radius = (180 - stroke * 2 - 12) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - clamped);
  const tipAngle = clamped * 360;

  return (
    <div
      className={"apple-ring" + (compact ? " compact" : "") + (done ? " done" : "") + (steps > 0 ? " active" : "")}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${nf(steps)} pas sur un objectif de ${nf(safeGoal)} (${pct} %)`}
    >
      <svg viewBox="0 0 180 180" className="apple-ring-svg">
        <defs>
          <linearGradient id={`ring-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--acc)" />
            <stop offset="55%" stopColor="var(--acc)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--acc) 55%, #ffd60a)" />
          </linearGradient>
          <linearGradient id={`ring-orbit-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--acc)" stopOpacity="0.9" />
            <stop offset="45%" stopColor="color-mix(in srgb, var(--acc) 60%, #ffd60a)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--acc)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Cercle orbital discret qui tourne en continu (style capteur actif Apple) */}
        <circle
          cx="90"
          cy="90"
          r={radius + stroke * 0.65}
          fill="none"
          stroke={`url(#ring-orbit-${uid})`}
          strokeWidth={compact ? 1.5 : 2.2}
          strokeDasharray="18 14"
          strokeLinecap="round"
          className="apple-ring-orbit"
        />

        {/* Piste de fond */}
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          className="apple-ring-track"
          strokeWidth={stroke}
        />

        {/* Arc de progression animé */}
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke={`url(#ring-grad-${uid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 90 90)"
          className="apple-ring-arc"
        />

        {/* Point lumineux au bout de l'arc quand il avance */}
        {clamped > 0.02 && (
          <g transform={`rotate(${tipAngle} 90 90)`} className="apple-ring-tip-group">
            <circle cx="90" cy={90 - radius} r={compact ? 3.2 : 5} className="apple-ring-tip" />
          </g>
        )}
      </svg>

      <div className="apple-ring-center">
        <StepSymbol size={compact ? 15 : 22} className="apple-ring-icon" />
        {compact ? (
          <span className="apple-ring-pct mono">{pct}%</span>
        ) : (
          <>
            <div className="apple-ring-val disp">{nf(steps)}</div>
            <div className="apple-ring-goal mono dim">/ {nf(safeGoal)} pas</div>
            <div className="apple-ring-pct mono">{pct}%</div>
          </>
        )}
      </div>
    </div>
  );
}

// Carte complète des pas façon Apple Forme / Santé avec recalcul live (taille, poids, calories)
export function AppleStepsCard({
  user,
  onUser,
  todayKey,
  stepToday,
  last7,
  stepAvg,
  pedo,
  pedoErr,
  onEnablePedometer,
  onStepsSaved,
  onEditGoal,
}) {
  const autoGoal = autoStepGoal(user);
  const dailyGoal = goalsFor(user).steps || autoGoal;
  const isCustomGoal = Boolean(user?.goals?.steps);
  const metrics = bodyMetrics(user);
  const unit = user?.unit || "kg";

  const serverSteps = stepToday?.steps || 0;
  const runSteps = stepToday?.runSteps || 0;
  const [draftSteps, setDraftSteps] = useState(serverSteps);
  const [savingSteps, setSavingSteps] = useState(false);
  const [saveState, setSaveState] = useState("");
  const [stepErr, setStepErr] = useState("");

  // Réglage rapide taille / poids directement dans la carte pour voir l'objectif et les kcal changer
  const [showBody, setShowBody] = useState(false);
  const [heightInput, setHeightInput] = useState(String(metrics.heightCm));
  const [weightInput, setWeightInput] = useState(String(Math.round(fromKg(metrics.weightKg, unit) * 10) / 10));
  const [savingBody, setSavingBody] = useState(false);
  const [bodyErr, setBodyErr] = useState("");

  const saveTimer = useRef(null);

  useEffect(() => {
    setDraftSteps(serverSteps);
  }, [serverSteps]);

  useEffect(() => {
    setHeightInput(String(metrics.heightCm));
    setWeightInput(String(Math.round(fromKg(metrics.weightKg, unit) * 10) / 10));
  }, [metrics.heightCm, metrics.weightKg, unit]);

  useEffect(() => () => clearTimeout(saveTimer.current), []);

  // Calcul temps réel des calories, distance et durée selon la taille et le poids actuels
  const preview = stepEnergy({ steps: draftSteps, runSteps }, user);
  const remaining = Math.max(0, dailyGoal - draftSteps);
  const maxBarSteps = Math.max(...last7.map((d, i) => (i === 6 ? draftSteps : d.steps)), dailyGoal, 1);

  const persistSteps = async (nextSteps, targetUser = user) => {
    const clean = Math.max(0, Math.min(100000, Math.round(nextSteps)));
    const safeRun = Math.min(clean, runSteps);
    setSavingSteps(true);
    setStepErr("");
    try {
      await api.saveSteps([{ day: todayKey, steps: clean, runSteps: safeRun, rejected: stepToday?.rejected || 0 }]);
      setSaveState("Enregistré");
      setTimeout(() => setSaveState((s) => (s === "Enregistré" ? "" : s)), 1800);
      if (onStepsSaved) await onStepsSaved(targetUser);
    } catch (err) {
      setStepErr(err.status ? err.message : "Impossible d'enregistrer les pas.");
    } finally {
      setSavingSteps(false);
    }
  };

  const bumpSteps = (delta) => {
    const next = Math.max(0, Math.min(100000, draftSteps + delta));
    setDraftSteps(next);
    clearTimeout(saveTimer.current);
    persistSteps(next);
  };

  const handleSliderChange = (val) => {
    const next = Math.max(0, Math.min(100000, Number(val) || 0));
    setDraftSteps(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { persistSteps(next); }, 350);
  };

  const saveBodyMetrics = async (e) => {
    e.preventDefault();
    const h = Math.round(Number(heightInput));
    const wRaw = Number(String(weightInput).replace(",", "."));
    const wKg = Math.round((unit === "lbs" ? wRaw * LB : wRaw) * 10) / 10;
    if (!Number.isInteger(h) || h < 100 || h > 250) {
      setBodyErr("Taille invalide (entre 100 et 250 cm).");
      return;
    }
    if (!Number.isFinite(wKg) || wKg < 25 || wKg > 300) {
      setBodyErr(`Poids invalide (entre 25 et 300 kg).`);
      return;
    }
    setSavingBody(true);
    setBodyErr("");
    try {
      const updated = await api.updateProfile({ heightCm: h, weightKg: wKg });
      if (onUser) onUser(updated);
      // Si des pas existent aujourd'hui, on resynchronise pour recalculer km et kcal en base avec le nouveau gabarit
      if (draftSteps > 0) {
        await api.saveSteps([{ day: todayKey, steps: draftSteps, runSteps: Math.min(draftSteps, runSteps), rejected: stepToday?.rejected || 0 }]);
        if (onStepsSaved) await onStepsSaved(updated);
      }
      setShowBody(false);
    } catch (err) {
      setBodyErr(err.status ? err.message : "Erreur lors de la mise à jour.");
    } finally {
      setSavingBody(false);
    }
  };

  const sliderMax = Math.max(15000, Math.ceil((dailyGoal * 1.5) / 1000) * 1000, draftSteps);

  return (
    <section className="steps-card apple-steps" aria-label="Activité pas du jour">
      <div className="apple-head">
        <div>
          <div className="apple-badge mono">
            <StepSymbol size={14} className="acc" />
            <span>Activité · Pas</span>
          </div>
          <h2 className="apple-title">
            {remaining === 0 && draftSteps > 0 ? "Objectif bouclé" : "Pas aujourd'hui"}
          </h2>
        </div>
        <div className="apple-head-actions">
          <span className={"apple-status mono" + (pedo?.enabled ? " on" : "")}>
            {pedo?.enabled ? "Capteur actif" : "Manuel"}
          </span>
          <button type="button" className="edit-pill" onClick={() => setShowBody((v) => !v)}>
            <Icon name="edit" size={13} stroke={2.4} />
            <span>{metrics.heightCm} cm · {Math.round(fromKg(metrics.weightKg, unit))} {unitLabel(unit)}</span>
          </button>
        </div>
      </div>

      {/* Anneau Apple + métriques calculées en direct */}
      <div className="apple-hero">
        <StepRing steps={draftSteps} goal={dailyGoal} size={168} />

        <div className="apple-stats">
          <div className="apple-stat">
            <span className="mono dim">Calories perdues</span>
            <b className="disp acc">{nf(preview.kcal)} <span>kcal</span></b>
          </div>
          <div className="apple-stat">
            <span className="mono dim">Distance</span>
            <b className="disp">{kmFmt(preview.km)} <span>km</span></b>
          </div>
          <div className="apple-stat">
            <span className="mono dim">Temps actif</span>
            <b className="disp">{nf(preview.minutes)} <span>min</span></b>
          </div>
          <div className="apple-stat">
            <span className="mono dim">
              Objectif {isCustomGoal ? "perso" : "auto"}
              {onEditGoal && (
                <button type="button" className="apple-inline-edit" onClick={onEditGoal}>
                  Modifier
                </button>
              )}
            </span>
            <b className="disp">{nf(dailyGoal)} <span>pas</span></b>
          </div>
        </div>
      </div>

      <p className="apple-goal-note mono dim">
        {remaining > 0
          ? `Encore ${nf(remaining)} pas pour fermer ton cercle`
          : `Bravo ! +${nf(draftSteps - dailyGoal)} pas au-delà de l'objectif`}
        {runSteps > 0 ? ` · dont ${nf(runSteps)} en courant` : ""}
      </p>

      {/* Modification rapide de la taille & du poids pour recalculer objectif + calories */}
      {showBody && (
        <form className="apple-body-form" onSubmit={saveBodyMetrics}>
          <div className="apple-body-head mono">
            <span>Gabarit pour le calcul (objectif + calories)</span>
            <span className="acc">IMC {(metrics.bmi).toFixed(1).replace(".", ",")}</span>
          </div>
          <div className="apple-body-grid">
            <div className="field">
              <label htmlFor="step-height">Taille (cm)</label>
              <input
                id="step-height"
                type="number"
                inputMode="numeric"
                min="100"
                max="250"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="step-weight">Poids ({unitLabel(unit)})</label>
              <input
                id="step-weight"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="25"
                max="660"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
              />
            </div>
          </div>
          {bodyErr && <p className="field-err">{bodyErr}</p>}
          <div className="apple-body-actions">
            <button type="button" className="btn ghost center" onClick={() => setShowBody(false)} disabled={savingBody}>
              Annuler
            </button>
            <button type="submit" className="btn" disabled={savingBody}>
              <span>{savingBody ? "Calcul…" : "Recalculer et sauver"}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>
      )}

      {/* Contrôles d'ajustement manuel des pas (masqués quand le podomètre du téléphone est actif) */}
      {!pedo?.enabled && (
        <div className="apple-controls">
          <div className="apple-controls-top mono">
            <span>Ajuster les pas du jour</span>
            <span className="acc">
              {savingSteps ? "Enregistrement…" : saveState || `${nf(draftSteps)} pas`}
            </span>
          </div>
          <input
            type="range"
            className="ob-range apple-slider"
            min="0"
            max={sliderMax}
            step="100"
            value={Math.min(sliderMax, draftSteps)}
            aria-label="Nombre de pas du jour"
            onChange={(e) => handleSliderChange(e.target.value)}
          />
          <div className="apple-quick">
            <button type="button" className="apple-chip" onClick={() => bumpSteps(-500)} disabled={draftSteps <= 0}>−500</button>
            <button type="button" className="apple-chip" onClick={() => bumpSteps(500)}>+500</button>
            <button type="button" className="apple-chip" onClick={() => bumpSteps(1000)}>+1 000</button>
            <button type="button" className="apple-chip" onClick={() => bumpSteps(2500)}>+2 500</button>
            <button type="button" className="apple-chip accent" onClick={() => { setDraftSteps(dailyGoal); persistSteps(dailyGoal); }}>
              Objectif
            </button>
          </div>
          {stepErr && <div className="alert" role="alert">{stepErr}</div>}
        </div>
      )}

      {/* Mini graphique des 7 derniers jours avec ligne d'objectif */}
      <div className="apple-week">
        <div className="goal-top mono">
          <span>7 derniers jours</span>
          <span>{stepAvg > 0 ? `Moyenne : ${nf(stepAvg)} / j` : `Objectif : ${nf(dailyGoal)} / j`}</span>
        </div>
        <div className="mini apple-mini" aria-label="Pas des 7 derniers jours">
          {last7.map((d, i) => {
            const val = i === 6 ? draftSteps : d.steps;
            const reached = val >= dailyGoal;
            return (
              <div key={i} className={reached ? "reached" : ""}>
                <span>{val >= 1000 ? `${(val / 1000).toFixed(val >= 10000 ? 0 : 1).replace(".", ",")}k` : val || ""}</span>
                <i style={{ height: Math.max(4, Math.min(44, (val / maxBarSteps) * 44)) }} />
                <em className="mono">{d.label}</em>
              </div>
            );
          })}
        </div>
      </div>

      {stepToday?.rejected > 0 && (
        <p className="hint">{nf(stepToday.rejected)} pas ignorés aujourd'hui : comptés pendant un trajet en véhicule ou trop rapides pour être de vrais pas.</p>
      )}

      {/* Activation du podomètre natif sur téléphone */}
      {pedo?.available && !pedo?.enabled && (
        <div style={{ marginTop: 12 }}>
          <p className="hint">Ton téléphone peut compter tes pas automatiquement, même appli fermée (trajets en véhicule exclus).</p>
          <button type="button" className="btn" onClick={onEnablePedometer}>
            <span>Activer le podomètre</span><span aria-hidden="true">→</span>
          </button>
          {pedoErr && <div className="alert" role="alert" style={{ marginTop: 10 }}>{pedoErr}</div>}
        </div>
      )}

      <p className="hint">
        Objectif ({nf(autoGoal)} pas) et calories actives calculés selon ta taille ({metrics.heightCm} cm), ton poids ({Math.round(fromKg(metrics.weightKg, unit))} {unitLabel(unit)}) et ton allure.
        {!pedometerSupported() && " Sur l'appli mobile Android/iPhone, les pas se synchronisent automatiquement."}
      </p>
    </section>
  );
}
