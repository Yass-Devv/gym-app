import React, { useEffect, useRef, useState } from "react";
import { api } from "../api";
import BodyZones from "./BodyZones";
import LegalDoc from "./Legal";
import { Avatar, StepsLogo, Mark, fromKg, unitLabel, Back, Close } from "./Shell";
import { pedometerStatus, enablePedometer, disablePedometer, syncSteps, pedometerDeniedHelp } from "../steps";

// ─── Podomètre du téléphone ──────────────────────────────────────────────────
function PedometerRow() {
  const [st, setSt]     = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState("");
  useEffect(() => { pedometerStatus().then(setSt); }, []);

  const toggle = async () => {
    setBusy(true);
    setErr("");
    try {
      if (st.enabled) setSt(await disablePedometer());
      else { setSt(await enablePedometer()); syncSteps().catch(() => {}); }
    } catch (e) {
      setErr(e?.code === "DENIED"
        ? pedometerDeniedHelp()
        : e?.message || "Impossible d'activer le podomètre.");
    }
    setBusy(false);
  };

  const sub = !st ? "…"
    : !st.available ? "Disponible dans l'appli Android et iPhone"
    : st.enabled ? "Tes pas sont comptés, trajets en véhicule exclus"
    : "Compte tes pas avec le capteur du téléphone";
  return (
    <>
      <button type="button" className="row" style={{ gridTemplateColumns: "44px 1fr auto" }}
        disabled={busy || !st?.available} aria-pressed={!!st?.enabled} onClick={toggle}>
        <StepsLogo size={44} />
        <span><b>Podomètre</b><span className="mono dim">{sub}</span></span>
        <span className={"tag" + (st?.enabled ? " on" : "")}>{st?.enabled ? "Activé" : st?.available ? "Activer" : "Appli"}</span>
      </button>
      {err && <div className="alert" role="alert">{err}</div>}
    </>
  );
}

const APP_VERSION = "1.0.0";
const fr = (n) => String(n).replace(".", ",");

// ─── Recadrage de la photo de profil ─────────────────────────────────────────
const VIEW = 260;  // taille de la zone de cadrage à l'écran
const OUT  = 320;  // taille de l'image enregistrée

function CropSheet({ img, onCancel, onSave, saving }) {
  const base = VIEW / Math.min(img.naturalWidth, img.naturalHeight); // l'image couvre toute la zone
  const [zoom, setZoom] = useState(1);
  const [pos, setPos]   = useState({
    x: (VIEW - img.naturalWidth * base) / 2,
    y: (VIEW - img.naturalHeight * base) / 2,
  });
  const drag = useRef(null);

  const clamp = (p, z) => {
    const w = img.naturalWidth * base * z, h = img.naturalHeight * base * z;
    return { x: Math.min(0, Math.max(VIEW - w, p.x)), y: Math.min(0, Math.max(VIEW - h, p.y)) };
  };

  // Le zoom garde le centre de la zone au même endroit de l'image
  const changeZoom = (z) => {
    const k = z / zoom, c = VIEW / 2;
    setPos(clamp({ x: c - (c - pos.x) * k, y: c - (c - pos.y) * k }, z));
    setZoom(z);
  };

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
  };
  const move = (e) => {
    if (!drag.current) return;
    const d = drag.current;
    setPos(clamp({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }, zoom));
  };
  const up = () => { drag.current = null; };

  const save = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUT;
    const k = OUT / VIEW, s = base * zoom;
    canvas.getContext("2d").drawImage(img, pos.x * k, pos.y * k, img.naturalWidth * s * k, img.naturalHeight * s * k);
    onSave(canvas.toDataURL("image/jpeg", 0.82));
  };

  return (
    <div className="sheet-bg" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-label="Cadrer la photo" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h3 className="disp">Cadre ta photo</h3></div>
        <div className="sheet-scroll" style={{ textAlign: "center" }}>
          <div className="crop" style={{ width: VIEW, height: VIEW }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <img src={img.src} alt="" draggable="false" style={{
              width: img.naturalWidth * base * zoom, height: img.naturalHeight * base * zoom,
              transform: `translate(${pos.x}px, ${pos.y}px)`,
            }} />
          </div>
          <p className="mono dim" style={{ margin: "14px 0 6px" }}>Glisse pour déplacer · curseur pour zoomer</p>
          <input type="range" className="ob-range" min="1" max="3" step="0.01" value={zoom}
            aria-label="Zoom" onChange={(e) => changeZoom(Number(e.target.value))} />
        </div>
        <div className="sheet-foot">
          <button type="button" className="btn ghost center" onClick={onCancel}>Annuler</button>
          <button type="button" className="btn" onClick={save} disabled={saving}>
            {saving ? <span className="spin" aria-label="Enregistrement" /> : <><span>Enregistrer</span><span aria-hidden="true">→</span></>}
          </button>
        </div>
      </div>
    </div>
  );
}

const COLOR_ROLES = [
  {
    key: "primary",
    label: "Couleur primaire",
    hint: "Fond & cartes",
    swatches: ["#0b0b0b", "#12151f", "#091510", "#181020", "#1c120d", "#f4ecdf", "#ffffff", "#e9eef5"],
  },
  {
    key: "secondary",
    label: "Couleur secondaire",
    hint: "Textes & icônes",
    swatches: ["#ece8df", "#ffffff", "#d8e6ff", "#dff5e7", "#f2e6ff", "#1f1a14", "#111827", "#3a2518"],
  },
  {
    key: "tertiary",
    label: "Couleur tertiaire",
    hint: "Accent, boutons & anneau",
    swatches: ["#ff6a00", "#ff2d55", "#30d158", "#0a84ff", "#bf5af2", "#ffd60a", "#00d4aa", "#c65100"],
  },
];

const COLOR_PRESETS = [
  { name: "Défaut",     primary: "#0b0b0b", secondary: "#ece8df", tertiary: "#ff6a00" },
  { name: "Nuit bleue", primary: "#08111e", secondary: "#e8f0ff", tertiary: "#38bdf8" },
  { name: "Émeraude",   primary: "#091510", secondary: "#e6f4ec", tertiary: "#30d158" },
  { name: "Violet",     primary: "#130b1c", secondary: "#f1e8ff", tertiary: "#bf5af2" },
  { name: "Sable",      primary: "#f4ecdf", secondary: "#1f1a14", tertiary: "#c65100" },
];

// ─── Page Profil et réglages ─────────────────────────────────────────────────
function Settings({ user, theme, onTheme, customColors, onCustomColors, onUser, onBack, onEditProfile, onLogout }) {
  const [doc, setDoc]       = useState(null);   // "privacy" | "terms" | "sources" | "credits"
  const [crop, setCrop]     = useState(null);   // image en cours de cadrage
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [delErr, setDelErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast]   = useState("");
  const fileRef = useRef(null);

  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  // Enregistre une partie du profil et met à jour l'utilisateur en mémoire
  const save = async (patch) => {
    setSaving(true);
    try {
      onUser(await api.updateProfile(patch));
      return true;
    } catch (err) {
      say(err.status ? err.message : "Serveur injoignable.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload  = () => setCrop(img);
    img.onerror = () => { URL.revokeObjectURL(url); say("Cette image ne peut pas être lue."); };
    img.src = url;
  };
  const closeCrop = () => { if (crop) URL.revokeObjectURL(crop.src); setCrop(null); };

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    setDelErr("");
    try {
      await disablePedometer().catch(() => {});
      await api.deleteAccount();
      onLogout();
    } catch (err) {
      setDelErr(err.status ? err.message : "Impossible de supprimer le compte.");
      setDeleting(false);
    }
  };
  const zones = user.sensitiveZones || [];
  const toggleZone = (id) =>
    save({ sensitiveZones: zones.includes(id) ? zones.filter((z) => z !== id) : [...zones, id] });

  // ── Texte légal ──
  if (doc) return <LegalDoc doc={doc} backLabel="Réglages" onBack={() => setDoc(null)} />;

  const age = user.birthYear ? new Date().getFullYear() - user.birthYear : null;
  const summary = [
    age && `${age} ans`,
    user.heightCm && `${user.heightCm} cm`,
    user.weightKg && `${fr(Math.round(fromKg(user.weightKg, user.unit) * 10) / 10)} ${unitLabel(user.unit)}`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="screen">
      <header className="bar">
        <Back onClick={onBack} />
        <span className="mono dim">Profil et réglages</span>
      </header>

      <div className="pad">
        {/* ── Identité ── */}
        <div className="me">
          <button type="button" className="me-photo" onClick={() => fileRef.current.click()}
            aria-label="Changer la photo de profil">
            <Avatar user={user} size={104} />
            <span className="me-edit" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
              </svg>
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
          <h1 className="disp" style={{ fontSize: 40, marginTop: 14 }}>{user.name}</h1>
          <span className="mono dim">{user.email}</span>
          {user.avatar && (
            <button type="button" className="link dim" onClick={() => save({ avatar: null })}>Retirer la photo</button>
          )}
        </div>

        {/* ── Profil sportif ── */}
        <span className="lbl">Profil sportif</span>
        <button type="button" className="row no-th" onClick={onEditProfile}>
          <span><b>Mes informations</b><span className="mono dim">{summary || "À compléter"}</span></span>
          <span aria-hidden="true">→</span>
        </button>

        {/* ── Zones sensibles ── */}
        <span className="lbl">Zones sensibles</span>
        <p className="hint">Touche une zone sur le corps pour l'ajouter ou l'enlever. Les exercices qui la sollicitent seront signalés.</p>
        <BodyZones value={zones} onToggle={toggleZone} disabled={saving} gender={user.gender} />

        {/* ── Préférences ── */}
        <span className="lbl">Unité de poids</span>
        <div className="seg" role="group" aria-label="Unité de poids">
          {[["kg", "Kilogrammes (kg)"], ["lbs", "Livres (lb)"]].map(([u, label]) => (
            <button type="button" key={u} className={user.unit === u ? "on" : ""} aria-pressed={user.unit === u}
              disabled={saving} onClick={() => user.unit !== u && save({ unit: u })}>{label}</button>
          ))}
        </div>

        <span className="lbl">Apparence</span>
        <div className="seg three" role="group" aria-label="Apparence">
          {[["sombre", "Sombre"], ["clair", "Clair"], ["perso", "Personnalisé"]].map(([t, label]) => (
            <button type="button" key={t} className={theme === t ? "on" : ""} aria-pressed={theme === t}
              onClick={() => onTheme(t)}>{label}</button>
          ))}
        </div>

        {theme === "perso" && customColors && onCustomColors && (
          <div className="theme-custom">
            <div className="theme-colors-list">
              {COLOR_ROLES.map(({ key, label, hint, swatches }) => {
                const val = customColors[key];
                const updateColor = (next) => onCustomColors({ ...customColors, [key]: next });
                return (
                  <div className="color-row" key={key}>
                    <div className="color-row-top">
                      <input
                        id={`cp-${key}`}
                        type="color"
                        className="color-native"
                        value={val}
                        aria-label={label}
                        onInput={(e) => updateColor(e.target.value)}
                        onChange={(e) => updateColor(e.target.value)}
                      />
                      <div className="color-meta">
                        <b>{label}</b>
                        <span className="mono dim">{hint} · {val.toUpperCase()}</span>
                      </div>
                      <label htmlFor={`cp-${key}`} className="edit-pill color-btn">
                        <span>Choisir</span>
                      </label>
                    </div>
                    <div className="color-swatches" role="group" aria-label={`Nuances rapides ${label.toLowerCase()}`}>
                      {swatches.map((hex) => (
                        <button
                          type="button"
                          key={hex}
                          className={"color-dot" + (val.toLowerCase() === hex ? " on" : "")}
                          style={{ background: hex }}
                          aria-label={`${label} ${hex}`}
                          aria-pressed={val.toLowerCase() === hex}
                          onClick={() => updateColor(hex)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="theme-presets">
              {COLOR_PRESETS.map((p) => {
                const active = p.primary === customColors.primary
                  && p.secondary === customColors.secondary
                  && p.tertiary === customColors.tertiary;
                return (
                  <button
                    type="button"
                    key={p.name}
                    className={"theme-preset" + (active ? " on" : "")}
                    onClick={() => onCustomColors({ primary: p.primary, secondary: p.secondary, tertiary: p.tertiary })}
                  >
                    <span className="theme-dots" aria-hidden="true">
                      <i style={{ background: p.primary }} />
                      <i style={{ background: p.secondary }} />
                      <i style={{ background: p.tertiary }} />
                    </span>
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <span className="lbl">Connexions</span>
        <PedometerRow />

        {/* ── À propos ── */}
        <span className="lbl">À propos</span>
        <button type="button" className="row no-th" onClick={() => setDoc("privacy")}>
          <span><b>Politique de confidentialité</b></span><span aria-hidden="true">→</span>
        </button>
        <button type="button" className="row no-th" onClick={() => setDoc("terms")}>
          <span><b>Conditions d'utilisation</b></span><span aria-hidden="true">→</span>
        </button>
        <button type="button" className="row no-th" onClick={() => setDoc("sources")}>
          <span><b>Sources des calculs</b></span><span aria-hidden="true">→</span>
        </button>
        <button type="button" className="row no-th" onClick={() => setDoc("credits")}>
          <span><b>Crédits photos</b></span><span aria-hidden="true">→</span>
        </button>
        <div className="row" style={{ gridTemplateColumns: "44px 1fr auto" }}>
          <Mark size={44} />
          <span><b>YASS-GYM</b><span className="mono dim">Carnet d'entraînement</span></span>
          <span className="mono dim">v{APP_VERSION}</span>
        </div>

        <button type="button" className="btn ghost center" style={{ margin: "28px 0 12px" }} onClick={onLogout}>
          Déconnexion
        </button>

        <button type="button" className="btn danger-ghost center" style={{ margin: "0 0 40px" }}
          onClick={() => { setDelErr(""); setConfirmDel(true); }}>
          Supprimer mon compte
        </button>
      </div>

      {confirmDel && (
        <div className="sheet-bg top" onClick={() => !deleting && setConfirmDel(false)}>
          <div className="sheet" role="dialog" aria-label="Supprimer mon compte" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <div className="sec" style={{ margin: 0 }}>
                <span className="mono danger-txt">Action irréversible</span>
                <Close onClick={() => !deleting && setConfirmDel(false)} />
              </div>
              <h3 className="disp" style={{ margin: "2px 0 8px" }}>Supprimer mon compte</h3>
            </div>
            <div className="sheet-scroll">
              <p className="hint" style={{ marginTop: 4 }}>
                Ton profil, tes séances, ton historique d'entraînement, tes repas, tes défis et tes pas seront définitivement supprimés.
              </p>
              {delErr && <div className="alert" role="alert">{delErr}</div>}
            </div>
            <div className="sheet-foot">
              <button type="button" className="btn ghost center" disabled={deleting} onClick={() => setConfirmDel(false)}>
                Annuler
              </button>
              <button type="button" className="btn danger" disabled={deleting} onClick={handleDeleteAccount}>
                <span>{deleting ? "Suppression…" : "Supprimer"}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {crop && (
        <CropSheet img={crop} saving={saving} onCancel={closeCrop}
          onSave={async (dataUrl) => { if (await save({ avatar: dataUrl })) closeCrop(); }} />
      )}
      {toast && <div className="toast" role="status" style={{ bottom: 24 }}>{toast}</div>}
    </div>
  );
}

export default Settings;
