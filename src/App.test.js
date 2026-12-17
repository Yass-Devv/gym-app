import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";

// Réponses simulées du serveur : { "POST /api/auth/login": [statut, données] }. Le reste renvoie une liste vide.
let replies;
beforeEach(() => {
  localStorage.clear();
  window.scrollTo = jest.fn();
  replies = {};
  global.fetch = jest.fn(async (url, { method }) => {
    const [status, data] = replies[`${method} ${new URL(url, "http://localhost").pathname}`] || [200, []];
    return { status, ok: status < 400, json: async () => data };
  });
});

const USER = { id: 1, name: "Pierre", email: "pierre@exemple.fr", gender: "homme", activities: [], sensitiveZones: [], unit: "kg", goals: {}, onboarded: true };
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const sent = (path) => JSON.parse(global.fetch.mock.calls.find(([url]) => url.endsWith(path))[1].body);

test("l'accueil public mène à la connexion", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Soulève/);
  click(/Commencer/);
  expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
});

test("la connexion ouvre le tableau de bord et garde la session", async () => {
  replies["POST /api/auth/login"] = [200, { token: "jeton", user: USER }];
  replies["GET /api/workouts/stats"] = [200, { totalCal: 0, totalSessions: 0, streak: 0, stepsKcal: 0 }];
  render(<App />);
  click(/Commencer/);
  fill("E-mail", USER.email);
  fill(/^Mot de passe/, "motdepasse1");
  click(/Se connecter/);
  expect(await screen.findByRole("button", { name: "Profil et réglages" })).toBeInTheDocument();
  expect(localStorage.getItem("yassgym_token")).toBe("jeton");
});

test("un mauvais mot de passe affiche l'erreur du serveur", async () => {
  replies["POST /api/auth/login"] = [401, { error: "Email ou mot de passe incorrect." }];
  render(<App />);
  click(/Commencer/);
  fill("E-mail", USER.email);
  fill(/^Mot de passe/, "mauvais");
  click(/Se connecter/);
  expect(await screen.findByRole("alert")).toHaveTextContent("Email ou mot de passe incorrect.");
});

test("mot de passe oublié : demande du code puis nouveau mot de passe", async () => {
  replies["POST /api/auth/forgot"] = [204, null];
  replies["POST /api/auth/reset"] = [400, { error: "Code incorrect ou expiré." }];
  render(<App />);
  click(/Commencer/);
  click(/Mot de passe oublié/);
  fill("E-mail", USER.email);
  click(/Recevoir un code/);
  fireEvent.change(await screen.findByLabelText(/Code reçu/), { target: { value: "ABCD2345" } });
  fill(/^Nouveau mot de passe/, "nouveaupasse1");
  click(/Changer le mot de passe/);
  expect(await screen.findByRole("alert")).toHaveTextContent("Code incorrect ou expiré.");
  expect(sent("/auth/reset")).toEqual({ email: USER.email, code: "ABCD2345", password: "nouveaupasse1" });
});
