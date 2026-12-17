import React from "react";
import { Back } from "./Shell";

// Adresse affichée pour les demandes sur les données (REACT_APP_CONTACT_EMAIL, lue au moment du build)
const CONTACT = process.env.REACT_APP_CONTACT_EMAIL || "";

// ─── Textes légaux (brouillons à faire relire avant publication) ─────────────
const DOCS = {
  privacy: {
    title: "Politique de confidentialité",
    parts: [
      ["Données enregistrées", "Ton prénom, ton e-mail, ton mot de passe (stocké sous forme chiffrée, illisible), ton profil sportif (sexe, année de naissance, taille, poids, activités, objectif, niveau, zones sensibles), ta photo de profil si tu en ajoutes une, tes séances et ton historique d'entraînement, tes repas, tes défis et leur suivi, et tes pas (saisis à la main ou comptés par ton téléphone si tu actives le podomètre)."],
      ["À quoi elles servent", "Uniquement à faire fonctionner l'application : te connecter, adapter les exercices proposés, calculer tes statistiques et afficher ta progression."],
      ["Données de santé", "Le poids, les zones sensibles, les repas et les pas peuvent renseigner sur ta santé. Les zones sensibles et le podomètre sont facultatifs, et tu peux les désactiver à tout moment dans les réglages."],
      ["Partage", "Tes données ne sont pas vendues. Aucune publicité, aucun traceur publicitaire. Seuls les prestataires nécessaires au service, listés ci-dessous, interviennent."],
      ["Prestataires", "Render héberge le serveur à Francfort et Supabase la base de données. Brevo envoie l'e-mail contenant ton code si tu oublies ton mot de passe. Pour la recherche de produits, notre serveur transmet à Open Food Facts uniquement les mots recherchés, sans ton identité."],
      ["Contenus externes", "Les polices (Google Fonts) et certaines images (GitHub, Wikimedia, Open Food Facts) sont chargées directement par ton appareil : ces services reçoivent alors ton adresse IP."],
      ["Durée de conservation", "Tes données sont gardées tant que ton compte existe. Quand tu le supprimes, elles sont effacées de la base ; d'éventuelles sauvegardes techniques de l'hébergeur peuvent subsister quelques jours."],
      ["Apple Santé", "Aucune donnée n'est lue ni écrite dans Apple Santé pour le moment. Si la synchronisation est proposée plus tard, elle te sera demandée explicitement et restera désactivable."],
      ["Tes droits", "Tu peux modifier ton profil ou supprimer définitivement ton compte et toutes tes données à tout moment depuis les réglages de l'application. Tu peux aussi demander une copie de tes données, et saisir la CNIL (cnil.fr) si tu estimes que tes droits ne sont pas respectés."],
      ...(CONTACT ? [["Contact", `Pour toute question sur tes données : ${CONTACT}`]] : []),
    ],
  },
  terms: {
    title: "Conditions d'utilisation",
    parts: [
      ["Objet", "YASS-GYM est un carnet d'entraînement : il permet de préparer des séances, de noter ses performances et de suivre sa progression."],
      ["Santé", "Les exercices, les estimations de calories et l'indice de masse corporelle sont donnés à titre indicatif. Ils ne remplacent pas l'avis d'un médecin ou d'un coach diplômé. En cas de douleur, arrête l'exercice et consulte un professionnel de santé."],
      ["Zones sensibles", "Le signalement « zone sensible » est une aide visuelle fondée sur les grandes zones du corps sollicitées. Il ne constitue pas un avis médical et ne garantit pas qu'un exercice non signalé soit sans risque pour toi."],
      ["Compte", "Tu es responsable de la confidentialité de ton mot de passe et des informations que tu saisis."],
    ],
  },
};

// doc : "privacy" | "terms"
function LegalDoc({ doc, backLabel, onBack }) {
  const d = DOCS[doc];
  return (
    <div className="screen">
      <header className="bar">
        <Back label={backLabel} onClick={onBack} />
      </header>
      <div className="pad legal">
        <h1 className="disp h1">{d.title}</h1>
        {d.parts.map(([t, body]) => (
          <section key={t}><h2 className="mono acc">{t}</h2><p>{body}</p></section>
        ))}
      </div>
    </div>
  );
}

export default LegalDoc;
