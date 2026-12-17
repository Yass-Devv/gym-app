import React, { useEffect, useState } from "react";
import { Back } from "./Shell";
// Textes partagés avec les pages publiques du site (tools/pages-legales.mjs)
import DOCS from "../data/legal.json";

// Adresse affichée pour les demandes sur les données (REACT_APP_CONTACT_EMAIL, lue au moment du build)
const CONTACT = process.env.REACT_APP_CONTACT_EMAIL || "";

const Link = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

// Auteur et licence de chaque photo : liste longue, chargée seulement à l'ouverture
function PhotoCredits() {
  const [list, setList] = useState([]);
  useEffect(() => { import("../data/credits.json").then((m) => setList(m.default)).catch(() => {}); }, []);
  return (
    <>
      <section><h2 className="mono acc">Exercices</h2><p>Photos de free-exercise-db (domaine public), de Wikimedia Commons, et images créées pour YASS-GYM.</p></section>
      <section><h2 className="mono acc">Ambiance</h2><p>Photos d'Unsplash. Modèles 3D du corps : MakeHuman (CC0).</p></section>
      <section>
        <h2 className="mono acc">Wikimedia Commons</h2>
        <p>Photos recadrées à l'affichage, partagées sous les licences indiquées.</p>
        <ul className="credits">
          {list.map((c) => (
            <li key={c.page}>
              <Link href={c.page}>{c.title}</Link> — {c.author}, {c.licenseUrl ? <Link href={c.licenseUrl}>{c.license}</Link> : c.license}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// doc : "privacy" | "terms" | "sources" | "credits"
function LegalDoc({ doc, backLabel, onBack }) {
  const d = doc === "credits" ? { title: "Crédits photos" } : DOCS[doc];
  useEffect(() => { window.scrollTo(0, 0); }, [doc]);
  return (
    <div className="screen">
      <header className="bar">
        <Back label={backLabel} onClick={onBack} />
      </header>
      <div className="pad legal">
        <h1 className="disp h1">{d.title}</h1>
        {doc === "credits" ? <PhotoCredits /> : d.parts.filter((p) => CONTACT || !p.needsContact).map((p) => (
          <section key={p.title}>
            <h2 className="mono acc">{p.title}</h2>
            <p>{p.text.replace("{contact}", CONTACT)}</p>
            {p.links?.map(([label, url]) => <p key={url}><Link href={url}>{label}</Link></p>)}
          </section>
        ))}
      </div>
    </div>
  );
}

export default LegalDoc;
