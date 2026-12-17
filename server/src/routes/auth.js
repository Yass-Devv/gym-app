import { Router } from "express";
import { createHash, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { query } from "../db/pool.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { mailReady, sendMail } from "../mail.js";

const router = Router();
const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72; // bcrypt ignore ce qui dépasse 72 octets
// Hash factice : la connexion prend le même temps que l'email existe ou non (on ne révèle pas quels comptes existent)
const DUMMY_HASH = bcrypt.hashSync("mot-de-passe-factice", 10);

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, gender: u.gender,
  birthYear:   u.birth_year,
  heightCm:    u.height_cm,
  weightKg:    u.weight_kg === null ? null : Number(u.weight_kg),
  activities:  u.activities || [],
  goal:        u.goal,
  level:       u.level,
  daysPerWeek: u.days_per_week,
  healthOptin: u.health_optin,
  sensitiveZones: u.sensitive_zones || [],
  unit:        u.unit || "kg",
  avatar:      u.avatar || null,
  goals:       u.goals || {},
  onboarded:  Boolean(u.onboarded_at),
});

// Valeurs acceptées pour le profil (doivent correspondre à src/components/Onboarding.js)
const ACTIVITIES = ["musculation", "course", "cardio", "danse", "boxe", "yoga", "velo", "natation", "crossfit", "sports-co"];
const GOALS      = ["perte-poids", "prise-muscle", "forme", "endurance"];
const LEVELS     = ["debutant", "intermediaire", "avance"];
// Zones sensibles (doivent correspondre à SENSITIVE_AREAS dans src/components/Shell.js)
const SENSITIVE  = ["cou", "epaules", "coudes", "poignets", "dos", "lombaires", "hanches", "genoux", "chevilles"];
const MAX_AVATAR = 200000; // caractères (≈ 150 Ko d'image)

// Objectifs choisis à la main (doivent correspondre à GOAL_FIELDS dans src/goals.js). Un objectif absent reste calculé.
const GOAL_LIMITS = { kcal: [800, 6000], protein: [20, 400], carbs: [20, 900], fat: [10, 300], burn: [200, 30000], steps: [1000, 30000] };

const intBetween = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const validGoals = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
  && Object.entries(v).every(([k, n]) => GOAL_LIMITS[k] && intBetween(n, ...GOAL_LIMITS[k]));

// Chaque champ : colonne SQL + validation. Seuls les champs envoyés sont modifiés.
const PROFILE_FIELDS = {
  gender:      { col: "gender",        ok: (v) => ["homme", "femme"].includes(v) },
  birthYear:   { col: "birth_year",    ok: (v) => intBetween(v, 1900, new Date().getFullYear() - 10) },
  heightCm:    { col: "height_cm",     ok: (v) => intBetween(v, 100, 250) },
  weightKg:    { col: "weight_kg",     ok: (v) => typeof v === "number" && v >= 25 && v <= 300 },
  activities:  { col: "activities",    ok: (v) => Array.isArray(v) && v.length <= ACTIVITIES.length && v.every((a) => ACTIVITIES.includes(a)), toSql: JSON.stringify },
  goal:        { col: "goal",          ok: (v) => GOALS.includes(v) },
  level:       { col: "level",         ok: (v) => LEVELS.includes(v) },
  daysPerWeek: { col: "days_per_week", ok: (v) => intBetween(v, 1, 7) },
  healthOptin: { col: "health_optin",  ok: (v) => typeof v === "boolean" },
  sensitiveZones: { col: "sensitive_zones", ok: (v) => Array.isArray(v) && v.length <= SENSITIVE.length && v.every((z) => SENSITIVE.includes(z)), toSql: JSON.stringify },
  unit:        { col: "unit",          ok: (v) => ["kg", "lbs"].includes(v) },
  goals:       { col: "goals",         ok: validGoals, toSql: JSON.stringify },
  // null = retirer la photo
  avatar:      { col: "avatar",        ok: (v) => v === null || (typeof v === "string" && v.length <= MAX_AVATAR && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) },
};

// POST /api/auth/register  { name, email, password }
router.post("/register", async (req, res) => {
  const name     = req.body?.name?.trim();
  const email    = req.body?.email?.trim().toLowerCase();
  const password = req.body?.password;

  if (!name)                          return res.status(400).json({ error: "Le prénom est requis." });
  if (name.length > 100)              return res.status(400).json({ error: "Prénom trop long." });
  if (!email || !isValidEmail(email)) return res.status(400).json({ error: "Email invalide." });
  if (typeof password !== "string" || password.length < MIN_PASSWORD)
    return res.status(400).json({ error: `Minimum ${MIN_PASSWORD} caractères.` });
  if (Buffer.byteLength(password) > MAX_PASSWORD)
    return res.status(400).json({ error: "Mot de passe trop long." });
  if (email.length > 255)             return res.status(400).json({ error: "Email invalide." });

  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await query(
      "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING *",
      [name, email, hash]
    );
    res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "Cet email est déjà utilisé." });
    throw err;
  }
});

// POST /api/auth/login  { email, password }
router.post("/login", async (req, res) => {
  const email    = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  const { rows } = await query("SELECT * FROM users WHERE email = $1", [email]);
  const user = rows[0];
  const match = await bcrypt.compare(password.slice(0, 200), user?.password_hash || DUMMY_HASH);
  if (!user || !match) {
    return res.status(401).json({ error: "Email ou mot de passe incorrect." });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

// ─── Mot de passe oublié ─────────────────────────────────────────────────────
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0/O, 1/I/L : faciles à confondre
const CODE_MINUTES = 15;
const CODE_ATTEMPTS = 5;
const hashCode = (c) => createHash("sha256").update(c).digest("hex");

async function sendResetCode(email) {
  const { rows: [user] } = await query("SELECT id, email FROM users WHERE email = $1", [email]);
  if (!user) return;
  const code = Array.from({ length: 8 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
  // Un code par minute au plus : évite d'inonder la boîte mail de quelqu'un
  const { rowCount } = await query(
    `INSERT INTO password_resets (user_id, code_hash) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET code_hash = $2, attempts = 0, created_at = now()
     WHERE password_resets.created_at < now() - interval '1 minute'`,
    [user.id, hashCode(code)]
  );
  if (!rowCount) return;
  try {
    await sendMail({
      to: user.email,
      subject: "Ton code YASS-GYM",
      text: `Ton code pour choisir un nouveau mot de passe : ${code}\n\nIl est valable ${CODE_MINUTES} minutes. `
        + "Si tu n'as rien demandé, ignore cet e-mail : ton mot de passe ne change pas.",
    });
  } catch (err) {
    await query("DELETE FROM password_resets WHERE user_id = $1", [user.id]); // permet de redemander tout de suite
    throw err;
  }
}

// POST /api/auth/forgot  { email } — réponse identique et immédiate que le compte existe ou non
router.post("/forgot", (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) return res.status(400).json({ error: "Email invalide." });
  if (!mailReady()) return res.status(503).json({ error: "L'envoi d'e-mails est indisponible pour le moment." });
  res.status(204).end();
  sendResetCode(email).catch((err) => console.error("Code de réinitialisation non envoyé :", err.message));
});

// POST /api/auth/reset  { email, code, password }
router.post("/reset", async (req, res) => {
  const { password } = req.body ?? {};
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const code  = typeof req.body?.code === "string" ? req.body.code.replace(/[\s-]/g, "").toUpperCase() : "";
  if (typeof password !== "string" || password.length < MIN_PASSWORD)
    return res.status(400).json({ error: `Minimum ${MIN_PASSWORD} caractères.` });
  if (Buffer.byteLength(password) > MAX_PASSWORD)
    return res.status(400).json({ error: "Mot de passe trop long." });

  // Chaque essai est compté avant la comparaison : impossible de dépasser la limite en parallèle
  const { rows: [reset] } = await query(
    `UPDATE password_resets r SET attempts = attempts + 1 FROM users u
     WHERE u.id = r.user_id AND u.email = $1 AND r.attempts < $2
       AND r.created_at > now() - make_interval(mins => $3)
     RETURNING r.user_id, r.code_hash`,
    [email, CODE_ATTEMPTS, CODE_MINUTES]
  );
  if (!reset || reset.code_hash !== hashCode(code)) {
    return res.status(400).json({ error: "Code incorrect ou expiré." });
  }
  const hash = await bcrypt.hash(password, 12);
  // Code effacé et mot de passe changé ensemble : un code ne sert qu'une fois
  const { rows: [user] } = await query(
    `WITH used AS (DELETE FROM password_resets WHERE user_id = $1 AND code_hash = $2 RETURNING user_id)
     UPDATE users SET password_hash = $3, token_version = token_version + 1
     WHERE id IN (SELECT user_id FROM used) RETURNING *`,
    [reset.user_id, reset.code_hash, hash]
  );
  if (!user) return res.status(400).json({ error: "Code incorrect ou expiré." });
  res.json({ token: signToken(user), user: publicUser(user) });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  const { rows } = await query("SELECT * FROM users WHERE id = $1", [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: "Utilisateur introuvable" });
  res.json(publicUser(rows[0]));
});

// PATCH /api/auth/me  { gender?, birthYear?, heightCm?, weightKg?, activities?, goal?, level?,
//                       daysPerWeek?, healthOptin?, onboarded? }
router.patch("/me", requireAuth, async (req, res) => {
  const body = req.body ?? {};
  const sets = [];
  const values = [];

  for (const [key, field] of Object.entries(PROFILE_FIELDS)) {
    if (body[key] === undefined) continue;
    if (!field.ok(body[key])) return res.status(400).json({ error: `Valeur invalide : ${key}` });
    values.push(field.toSql ? field.toSql(body[key]) : body[key]);
    sets.push(`${field.col} = $${values.length}`);
  }
  if (body.onboarded === true) sets.push("onboarded_at = COALESCE(onboarded_at, now())");
  if (sets.length === 0) return res.status(400).json({ error: "Aucune modification" });

  values.push(req.user.id);
  const { rows } = await query(
    `UPDATE users SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  if (!rows[0]) return res.status(404).json({ error: "Utilisateur introuvable" });
  res.json(publicUser(rows[0]));
});

// DELETE /api/auth/me — supprime définitivement le compte et toutes ses données (ON DELETE CASCADE)
router.delete("/me", requireAuth, async (req, res) => {
  const { rowCount } = await query("DELETE FROM users WHERE id = $1", [req.user.id]);
  if (rowCount === 0) return res.status(404).json({ error: "Utilisateur introuvable" });
  res.status(204).end();
});

export default router;
