import { readFileSync } from "node:fs";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL manquant dans server/.env");
}

// Base sur ce Mac : pas de chiffrement. Base hébergée : connexion chiffrée (SSL) et certificat vérifié.
// Supabase signe ses certificats lui-même : on lui fait confiance grâce à son certificat racine public (supabase-ca.crt,
// valable jusqu'en avril 2031). Les autres hébergeurs (Neon…) ont un certificat reconnu partout.
// On retire « sslmode » de l'adresse, sinon il remplacerait ce réglage.
const url = new URL(process.env.DATABASE_URL);
const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
const supabase = /\.supabase\.(com|co)$/.test(url.hostname);
const ca = supabase ? readFileSync(new URL("./supabase-ca.crt", import.meta.url), "utf8") : undefined;
url.searchParams.delete("sslmode");

export const pool = new pg.Pool({
  connectionString: url.toString(),
  ssl: local ? false : { rejectUnauthorized: true, ca },
  connectionTimeoutMillis: 15000, // base injoignable : une erreur claire plutôt qu'une attente sans fin
});

// Une base hébergée coupe les connexions inactives : sans cet écouteur, la coupure arrêterait le serveur
pool.on("error", (err) => console.error("Connexion à la base perdue :", err.message));

export const query = (text, params) => pool.query(text, params);
