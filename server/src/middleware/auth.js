import jwt from "jsonwebtoken";
import { query } from "../db/pool.js";

export const signToken = (user) =>
  jwt.sign({ id: user.id, email: user.email, v: user.token_version }, process.env.JWT_SECRET, { expiresIn: "7d", algorithm: "HS256" });

// Vérifie le header "Authorization: Bearer <token>" et place l'utilisateur dans req.user
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token  = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Non authentifié" });
  let payload;
  try {
    // Algorithme imposé : un token signé autrement (ou non signé) est refusé
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (!Number.isInteger(payload.id)) throw new Error("token invalide");
  } catch {
    return res.status(401).json({ error: "Session expirée, reconnecte-toi" });
  }
  // Compte supprimé ou mot de passe changé depuis : la session n'est plus valable
  const { rows } = await query("SELECT token_version FROM users WHERE id = $1", [payload.id]);
  if (!rows[0] || rows[0].token_version !== (payload.v ?? 0)) {
    return res.status(401).json({ error: "Session expirée, reconnecte-toi" });
  }
  req.user = payload;
  next();
}

// Identifiant numérique d'une ressource dans l'adresse (/:id) : tout le reste est « introuvable »
export const validId = (v) => /^\d{1,9}$/.test(String(v));
