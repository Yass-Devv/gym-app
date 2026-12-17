import React, { useState } from "react";
import { api, setToken } from "../api";
import { Logo, Close, photo } from "./Shell";
import LegalDoc from "./Legal";
import "./auth.css";

const MIN_PASSWORD = 8;
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Score 0-4 : longueur, majuscule/minuscule, chiffre, caractère spécial
const passwordScore = (p) => {
  if (!p) return 0;
  let s = 0;
  if (p.length >= MIN_PASSWORD) s++;
  if (p.length >= 10) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  else if (/\d/.test(p) || /[^A-Za-z0-9]/.test(p)) s += 0.5;
  return Math.min(4, Math.floor(s));
};
const SCORE_LABELS = ["Trop court", "Faible", "Correct", "Bon", "Très solide"];

const TITLES = {
  login:    <>Content de<br />te revoir.</>,
  register: <>Ouvre ton<br />carnet.</>,
  forgot:   <>Mot de passe<br />oublié.</>,
  reset:    <>Nouveau<br />départ.</>,
};
const ACTIONS = { login: "Se connecter", register: "Créer mon compte", forgot: "Recevoir un code", reset: "Changer le mot de passe" };

// Modes : login, register, forgot (demande d'un code par e-mail), reset (code + nouveau mot de passe)
function Login({ onLogin, onCancel }) {
  const [mode, setMode]       = useState("login");
  const [f, setF]             = useState({ name: "", email: "", password: "", code: "" });
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const [doc, setDoc]         = useState(null); // "privacy" | "terms"

  const isLogin = mode === "login";
  const newPassword = mode === "register" || mode === "reset";
  const score   = passwordScore(f.password);

  const set = (key) => (e) => {
    setF({ ...f, [key]: e.target.value });
    if (errors[key] || errors.general) setErrors({ ...errors, [key]: "", general: "" });
  };

  const switchMode = (next) => {
    setMode(next);
    setF((prev) => ({ ...prev, password: "", code: "" }));
    setErrors({});
    setShowPwd(false);
  };

  const validate = () => {
    const e = {};
    if (mode === "register" && !f.name.trim()) e.name = "Le prénom est requis.";
    if (!f.email.trim()) e.email = "L'e-mail est requis.";
    else if (!isValidEmail(f.email)) e.email = "E-mail invalide (ex. : nom@domaine.com)";
    if (mode === "forgot") return e;
    if (mode === "reset" && !f.code.trim()) e.code = "Saisis le code reçu par e-mail.";
    if (!f.password) e.password = "Le mot de passe est requis.";
    else if (newPassword && f.password.length < MIN_PASSWORD) e.password = `Minimum ${MIN_PASSWORD} caractères.`;
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (loading) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setLoading(true);
    const email = f.email.trim();
    try {
      if (mode === "forgot") {
        await api.forgotPassword(email);
        setLoading(false);
        switchMode("reset");
        return;
      }
      const { token, user } = isLogin
        ? await api.login(email, f.password)
        : mode === "reset"
          ? await api.resetPassword(email, f.code, f.password)
          : await api.register(f.name.trim(), email, f.password);
      setToken(token);
      onLogin(user);
    } catch (err) {
      if (err.status === 409) setErrors({ email: err.message });
      else if (err.status) setErrors({ general: err.message });
      else setErrors({ general: "Serveur injoignable. Vérifie ta connexion et réessaie." });
      setLoading(false);
    }
  };

  if (doc) return <LegalDoc doc={doc} backLabel="Inscription" onBack={() => setDoc(null)} />;

  return (
    <div className="screen">
      <div className="lg-photo">
        <img className="ph" src={photo(isLogin ? "barre-nb" : "rack")} alt="" />
        <header className="bar">
          <Logo />
          {onCancel && <Close onClick={onCancel} />}
        </header>
      </div>

      <form className="lg-form" onSubmit={submit} noValidate key={mode}>
        <h1 className="disp lg-title">
          {TITLES[mode]}
        </h1>

        {mode === "forgot" && <p className="hint">Indique ton e-mail : on t'envoie un code pour choisir un nouveau mot de passe.</p>}
        {mode === "reset" && (
          <p className="hint">Si un compte existe pour {f.email.trim()}, un code vient d'être envoyé. Il est valable 15 minutes. Pense à regarder dans les spams.</p>
        )}

        {mode === "register" && (
          <>
            <div className={"field" + (errors.name ? " err" : "")}>
              <label htmlFor="lg-name">Prénom</label>
              <input id="lg-name" type="text" autoComplete="given-name" maxLength={100}
                value={f.name} onChange={set("name")} />
            </div>
            {errors.name && <div className="field-err" role="alert">{errors.name}</div>}
          </>
        )}

        {mode !== "reset" && (
          <div className={"field" + (errors.email ? " err" : "")}>
            <label htmlFor="lg-email">E-mail</label>
            <input id="lg-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
              spellCheck="false" placeholder="nom@domaine.com" value={f.email} onChange={set("email")} />
          </div>
        )}
        {errors.email && <div className="field-err" role="alert">{errors.email}</div>}

        {mode === "reset" && (
          <>
            <div className={"field" + (errors.code ? " err" : "")}>
              <label htmlFor="lg-code">Code reçu par e-mail</label>
              <input id="lg-code" type="text" autoComplete="one-time-code" autoCapitalize="characters"
                spellCheck="false" maxLength={12} value={f.code} onChange={set("code")} />
            </div>
            {errors.code && <div className="field-err" role="alert">{errors.code}</div>}
          </>
        )}

        {mode !== "forgot" && <div className={"field" + (errors.password ? " err" : "")}>
          <label htmlFor="lg-password">
            <span>{mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}</span>
            <button type="button" className="lg-show" onClick={() => setShowPwd(!showPwd)}>
              {showPwd ? "Masquer" : "Afficher"}
            </button>
          </label>
          <input id="lg-password" type={showPwd ? "text" : "password"}
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder={isLogin ? "" : `${MIN_PASSWORD} caractères minimum`}
            value={f.password} onChange={set("password")} />
        </div>}
        {errors.password && <div className="field-err" role="alert">{errors.password}</div>}
        {newPassword && f.password && (
          <div className="lg-strength mono" data-score={score}>
            <div className="lg-strength-bars"><i /><i /><i /><i /></div>
            <span>{SCORE_LABELS[score]}</span>
          </div>
        )}

        {errors.general && <div className="alert" role="alert">{errors.general}</div>}

        <button type="submit" className="btn" disabled={loading}>
          {loading
            ? <span className="spin" aria-label="Chargement" />
            : <><span>{ACTIONS[mode]}</span><span aria-hidden="true">→</span></>}
        </button>

        <p className="lg-switch mono">
          {isLogin ? "Pas de compte ? " : mode === "register" ? "Déjà inscrit ? " : ""}
          <button type="button" onClick={() => switchMode(isLogin ? "register" : "login")}>
            {isLogin ? "Créer le mien" : mode === "register" ? "Me connecter" : "Retour à la connexion"}
          </button>
        </p>
        {(isLogin || mode === "reset") && (
          <p className="lg-switch mono" style={{ marginTop: 0 }}>
            <button type="button" onClick={() => switchMode("forgot")}>
              {isLogin ? "Mot de passe oublié ?" : "Recevoir un nouveau code"}
            </button>
          </p>
        )}
        {mode === "register" && (
          <p className="hint" style={{ textAlign: "center" }}>
            En créant un compte, tu acceptes les{" "}
            <button type="button" className="lg-doc" onClick={() => setDoc("terms")}>conditions d'utilisation</button>. Tes données sont
            traitées selon la <button type="button" className="lg-doc" onClick={() => setDoc("privacy")}>politique de confidentialité</button>.
          </p>
        )}
      </form>
    </div>
  );
}

export default Login;
