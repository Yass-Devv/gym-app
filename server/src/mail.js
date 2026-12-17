// Envoi des e-mails par l'API HTTP de Brevo (l'offre gratuite de Render bloque le SMTP).
// Réglages : BREVO_API_KEY et MAIL_FROM (adresse d'expéditeur validée dans Brevo).
const { BREVO_API_KEY, MAIL_FROM } = process.env;
const PROD = process.env.NODE_ENV === "production";

// Hors production, sans réglage, l'e-mail s'affiche dans le terminal du serveur
export const mailReady = () => Boolean(BREVO_API_KEY && MAIL_FROM) || !PROD;

export async function sendMail({ to, subject, text }) {
  if (!BREVO_API_KEY || !MAIL_FROM) {
    if (!PROD) console.log(`📧 [dev] À ${to} — ${subject}\n${text}`);
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ sender: { name: "YASS-GYM", email: MAIL_FROM }, to: [{ email: to }], subject, textContent: text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Brevo a répondu ${res.status}`);
}
