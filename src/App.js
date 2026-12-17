import React, { useState, useEffect } from "react";
import { ls, SESSION_KEY } from "./storage";
import { api, getToken, clearToken } from "./api";
import "./App.css";

import Home          from "./components/Home";
import Login         from "./components/Login";
import Onboarding    from "./components/Onboarding";
import ExercisesPage from "./components/Exercisespage";
import SeancePage    from "./components/Seancepage";
import HistoryPage   from "./components/Historypage";
import MealsPage     from "./components/Mealspage";
import Settings      from "./components/Settings";
import ChallengesPage from "./components/Challengespage";
import { TabBar }    from "./components/Shell";
import { syncSteps } from "./steps";
import { Capacitor, SystemBars } from "@capacitor/core";

// Session en cache local (affichage immédiat), uniquement si un token existe
const cachedUser = () => (getToken() ? ls.get(SESSION_KEY) : null);

// Écrans accessibles depuis la barre d'onglets
const TAB_PAGES = ["accueil", "exercises", "seance", "repas", "history"];

// Apparence : préférence de l'appareil, gardée en local
const THEME_KEY = "yassgym_theme";
const THEME_COLORS_KEY = "yassgym_theme_colors";
const THEME_BG  = { sombre: "#0b0b0b", clair: "#f4ecdf" };
const DEFAULT_COLORS = { primary: "#0b0b0b", secondary: "#ece8df", tertiary: "#ff6a00" };
const CUSTOM_PROPS = ["--noir", "--os", "--acc", "--carbone", "--trait", "--trait2", "--gris", "--soft", "--bar", "--body", "--placeholder", "--on-acc"];
const isHex = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

function contrastOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? "#0b0b0b" : "#ffffff";
}

function loadCustomColors() {
  const saved = ls.get(THEME_COLORS_KEY);
  return {
    primary:   isHex(saved?.primary)   ? saved.primary   : DEFAULT_COLORS.primary,
    secondary: isHex(saved?.secondary) ? saved.secondary : DEFAULT_COLORS.secondary,
    tertiary:  isHex(saved?.tertiary)  ? saved.tertiary  : DEFAULT_COLORS.tertiary,
  };
}

// Titre de l'onglet du navigateur selon l'écran (repère pour l'historique, les favoris et le référencement)
const SITE_TITLE = "YASS-GYM — Carnet d'entraînement : séances, exercices et repas";
const PAGE_TITLES = {
  login: "Connexion", onboarding: "Bienvenue", profile: "Mon profil", settings: "Réglages",
  exercises: "Exercices", seance: "Séances", repas: "Repas", history: "Suivi", defis: "Défis",
};

function App() {
  const [page, setPage]   = useState("accueil");
  const [user, setUser]   = useState(cachedUser);
  const [theme, setTheme] = useState(() => {
    const saved = ls.get(THEME_KEY);
    return saved === "clair" || saved === "perso" ? saved : "sombre";
  });
  const [customColors, setCustomColors] = useState(loadCustomColors);
  // Séance à ouvrir directement en arrivant sur l'onglet Séances (depuis le tableau de bord)
  const [openSeanceId, setOpenSeanceId] = useState(null);

  const gender = user?.gender || null;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === "perso") {
      const { primary, secondary, tertiary } = customColors;
      const vars = {
        "--noir":        primary,
        "--os":          secondary,
        "--acc":         tertiary,
        "--carbone":     `color-mix(in srgb, ${secondary} 7%, ${primary})`,
        "--trait":       `color-mix(in srgb, ${secondary} 15%, ${primary})`,
        "--trait2":      `color-mix(in srgb, ${secondary} 28%, ${primary})`,
        "--gris":        `color-mix(in srgb, ${secondary} 58%, ${primary})`,
        "--soft":        `color-mix(in srgb, ${secondary} 82%, ${primary})`,
        "--bar":         `color-mix(in srgb, ${secondary} 24%, ${primary})`,
        "--body":        `color-mix(in srgb, ${secondary} 15%, ${primary})`,
        "--placeholder": `color-mix(in srgb, ${secondary} 38%, ${primary})`,
        "--on-acc":      contrastOn(tertiary),
      };
      Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
      document.body.style.background = primary;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", primary);
    } else {
      CUSTOM_PROPS.forEach((k) => root.style.removeProperty(k));
      document.body.style.background = "";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_BG[theme]);
    }
    // Appli mobile : heure et batterie lisibles sur le fond choisi (DARK = texte clair)
    if (Capacitor.isNativePlatform()) {
      const bg = theme === "perso" ? customColors.primary : THEME_BG[theme];
      SystemBars.setStyle({ style: contrastOn(bg) === "#ffffff" ? "DARK" : "LIGHT" }).catch(() => {});
    }
    ls.set(THEME_KEY, theme);
    ls.set(THEME_COLORS_KEY, customColors);
  }, [theme, customColors]);

  const go = (p) => { setPage(p); window.scrollTo(0, 0); };

  const saveUser = (u) => { ls.set(SESSION_KEY, u); setUser(u); };

  const handleLogout = () => {
    clearToken();
    ls.del(SESSION_KEY);
    setUser(null);
    go("accueil");
  };

  // Au démarrage : on revalide la session auprès de l'API
  useEffect(() => {
    // Sans session, on réveille quand même le serveur (il dort après 15 min) : la connexion sera plus rapide
    if (!getToken()) { api.wake().catch(() => {}); return; }
    api.me()
      .then((u) => {
        saveUser(u);
        if (!u.onboarded) go("onboarding");
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 404) handleLogout();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Podomètre (appli Android) : on envoie les pas à l'ouverture et à chaque retour dans l'appli
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const sync = () => { if (document.visibilityState === "visible") syncSteps().catch(() => {}); };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [userId]);

  const handleLogin = (u) => {
    saveUser(u);
    go(u.onboarded ? "accueil" : "onboarding");
  };

  const goSeance = (id) => { setOpenSeanceId(id); go("seance"); };

  // Les écrans internes demandent un compte
  const needsUser = TAB_PAGES.includes(page) || page === "settings" || page === "profile" || page === "defis";
  const current = !user && needsUser ? "accueil" : page;

  useEffect(() => {
    document.title = PAGE_TITLES[current] ? `${PAGE_TITLES[current]} · YASS-GYM` : SITE_TITLE;
  }, [current]);

  return (
    <div className="App">
      {current === "accueil" && (
        <Home
          user={user}
          onLoginClick={() => go("login")}
          onGoExercises={() => go("exercises")}
          onGoSeance={goSeance}
          onGoHistory={() => go("history")}
          onGoSettings={() => go("settings")}
          onGoChallenges={() => go("defis")}
        />
      )}
      {current === "login" && <Login onLogin={handleLogin} onCancel={() => go("accueil")} />}
      {current === "onboarding" && user && (
        <Onboarding user={user} onDone={(u) => { saveUser(u); go("accueil"); }} onLogout={handleLogout} />
      )}
      {current === "profile" && (
        <Onboarding user={user} onDone={(u) => { saveUser(u); go("settings"); }} onClose={() => go("settings")} />
      )}
      {current === "settings" && (
        <Settings user={user} theme={theme} onTheme={setTheme} customColors={customColors} onCustomColors={setCustomColors}
          onUser={saveUser} onBack={() => go("accueil")} onEditProfile={() => go("profile")} onLogout={handleLogout} />
      )}
      {current === "exercises" && <ExercisesPage user={user} gender={gender} onGoSeance={goSeance} />}
      {current === "seance" && (
        <SeancePage user={user} gender={gender} openId={openSeanceId} onOpened={() => setOpenSeanceId(null)} />
      )}
      {current === "defis" && <ChallengesPage user={user} onBack={() => go("accueil")} />}
      {current === "repas" && <MealsPage user={user} onUser={saveUser} />}
      {current === "history" && <HistoryPage user={user} onUser={saveUser} />}

      {user && TAB_PAGES.includes(current) && (
        <TabBar page={current} onNav={(p) => (p === "seance" ? goSeance(null) : go(p))} />
      )}
    </div>
  );
}

export default App;
