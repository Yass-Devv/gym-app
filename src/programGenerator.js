// ─── Générateur de programme hebdomadaire personnalisé ───────────────────────
// Construit des séances de qualité (Push/Pull/Legs, Upper/Lower, Full Body...)
// à partir des exercices du catalogue, en tenant compte du nombre de séances,
// de l'objectif, du sexe, de la taille, du poids (IMC), du niveau et des zones sensibles.

import { EXERCISES } from "./data/exercises";
import { sensitiveHits } from "./components/Shell";
import { bodyMetrics } from "./goals";

const EX_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const DIFF_RANK = { "Débutant": 0, "Intermédiaire": 1, "Avancé": 2 };
const LEVEL_MAX = { debutant: 0, intermediaire: 1, avance: 2 };

export const GOAL_LABELS = {
  "prise-muscle": "Prise de muscle",
  "perte-poids":  "Perte de poids",
  forme:          "Garder la forme",
  endurance:      "Endurance",
};

const SPLIT_DAYS = {
  1: ["Mercredi"],
  2: ["Lundi", "Jeudi"],
  3: ["Lundi", "Mercredi", "Vendredi"],
  4: ["Lundi", "Mardi", "Jeudi", "Vendredi"],
  5: ["Lundi", "Mardi", "Mercredi", "Vendredi", "Samedi"],
  6: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
  7: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"],
};

// Sélectionne le meilleur exercice sûr dans une liste de candidats ordonnée,
// avec repli automatique sur la catégorie correspondante si le niveau ou une zone sensible l'écarte.
function pickExercise(candidates, fallbackCat, user, usedIds, lowImpact) {
  const maxDiff = LEVEL_MAX[user?.level] ?? 1;
  const isSafe = (ex) => {
    if (!ex || usedIds.has(ex.id)) return false;
    if ((DIFF_RANK[ex.diff] ?? 0) > maxDiff) return false;
    if (sensitiveHits(ex, user).length > 0) return false;
    if (lowImpact && /jump|burpee|sprint|cotes|box/i.test(`${ex.id} ${ex.name}`)) return false;
    return true;
  };

  for (const id of candidates) {
    const ex = EX_BY_ID[id];
    if (isSafe(ex)) {
      usedIds.add(ex.id);
      return { ex, swapped: false };
    }
  }

  // Repli sur les exercices sûrs du catalogue dans la même catégorie
  const female = user?.gender === "femme";
  const pool = EXERCISES.filter((e) => e.cat === fallbackCat && isSafe(e));
  pool.sort((a, b) => (female ? (b.f ? 1 : 0) - (a.f ? 1 : 0) : 0) || (DIFF_RANK[a.diff] - DIFF_RANK[b.diff]));
  if (pool[0]) {
    usedIds.add(pool[0].id);
    return { ex: pool[0], swapped: true };
  }

  // Dernier repli sans restriction de difficulté (si aucune alternative)
  const loose = EXERCISES.find((e) => e.cat === fallbackCat && !usedIds.has(e.id) && sensitiveHits(e, user).length === 0);
  if (loose) {
    usedIds.add(loose.id);
    return { ex: loose, swapped: true };
  }
  return null;
}

function formatPrescription(slot, goal, level) {
  const beginner = level === "debutant";
  if (slot.kind === "mobility") return { sets: "2", reps: "10" };
  if (slot.kind === "core") return { sets: beginner ? "2" : "3", reps: goal === "endurance" ? "20" : "15" };
  if (slot.kind === "cardio") return { sets: goal === "perte-poids" || goal === "endurance" ? "4" : "3", reps: "15" };

  if (goal === "prise-muscle") {
    return {
      sets: slot.compound ? (beginner ? "3" : "4") : "3",
      reps: slot.compound ? "8" : "12",
    };
  }
  if (goal === "perte-poids") {
    return {
      sets: slot.compound ? "3" : "3",
      reps: slot.compound ? "12" : "15",
    };
  }
  if (goal === "endurance") {
    return { sets: "3", reps: slot.compound ? "15" : "20" };
  }
  return { sets: "3", reps: slot.compound ? "10" : "12" };
}

// Définit les emplacements d'exercices (slots) pour chaque type de séance
function buildSlots(type, { female, goal, lowImpact }) {
  const cardioFinisher = lowImpact
    ? { ids: ["db-Bicycling_Stationary", "db-Elliptical_Trainer", "db-Rowing_Stationary", "h20"], cat: "Cardio", kind: "cardio" }
    : { ids: ["h20", "h35", "h26", "s-escaliers", "f34"], cat: "Cardio", kind: "cardio" };

  const pushSlots = female ? [
    { ids: ["h47", "h3", "f9", "db-Pushups"], cat: "Poitrine", compound: true },
    { ids: ["h15", "h5", "db-Dumbbell_Shoulder_Press"], cat: "Épaules", compound: true },
    { ids: ["h38", "h74", "f56"], cat: "Épaules" },
    { ids: ["h37", "h25", "h62"], cat: "Poitrine" },
    { ids: ["f36", "h10", "f57", "h33"], cat: "Bras" },
    { ids: ["h17", "f29", "f13"], cat: "Abdos", kind: "core" },
  ] : [
    { ids: ["h3", "h47", "db-Dumbbell_Bench_Press", "db-Pushups"], cat: "Poitrine", compound: true },
    { ids: ["h29", "h47", "h62", "h37"], cat: "Poitrine", compound: true },
    { ids: ["h5", "h15", "db-Dumbbell_Shoulder_Press"], cat: "Épaules", compound: true },
    { ids: ["h38", "h74", "h55"], cat: "Épaules" },
    { ids: ["h10", "h52", "h14", "h33"], cat: "Bras" },
    { ids: ["h17", "h18", "db-Decline_Crunch"], cat: "Abdos", kind: "core" },
  ];

  const pullSlots = female ? [
    { ids: ["h36", "f26", "h79", "h4"], cat: "Dos", compound: true },
    { ids: ["h54", "h21", "f26"], cat: "Dos", compound: true },
    { ids: ["f21", "h42", "h76"], cat: "Fessiers", compound: true },
    { ids: ["h16", "f56", "db-Reverse_Flyes"], cat: "Épaules" },
    { ids: ["f11", "f37", "h9"], cat: "Bras" },
    { ids: ["f28", "f27", "f29"], cat: "Abdos", kind: "core" },
  ] : [
    { ids: ["h4", "h36", "h79", "h46"], cat: "Dos", compound: true },
    { ids: ["h7", "h21", "h57", "h54"], cat: "Dos", compound: true },
    { ids: ["h54", "h64", "h79"], cat: "Dos" },
    { ids: ["h16", "db-Reverse_Flyes", "h24"], cat: "Épaules" },
    { ids: ["h9", "f37", "h51", "f11"], cat: "Bras" },
    { ids: ["h28", "h17", "h60"], cat: "Abdos", kind: "core" },
  ];

  const legsSlots = female ? [
    { ids: ["f1", "f48", "f6", "f46"], cat: "Fessiers", compound: true },
    { ids: ["f8", "f2", "h1", "h11"], cat: "Jambes", compound: true },
    { ids: ["f21", "h42", "f43"], cat: "Fessiers", compound: true },
    { ids: ["f3", "h56", "f24", "f7"], cat: "Jambes" },
    { ids: ["f5", "f47", "h70", "f4"], cat: "Fessiers" },
    { ids: ["h17", "f51", "f14"], cat: "Abdos", kind: "core" },
  ] : [
    { ids: ["h1", "h11", "h49", "f8"], cat: "Jambes", compound: true },
    { ids: ["h42", "f21", "h2", "h75"], cat: "Dos", compound: true },
    { ids: ["h11", "h31", "h56", "f3"], cat: "Jambes", compound: true },
    { ids: ["h23", "h22", "db-Seated_Leg_Curl"], cat: "Jambes" },
    { ids: ["h66", "db-Seated_Calf_Raise"], cat: "Jambes" },
    { ids: ["h17", "h69", "f29"], cat: "Abdos", kind: "core" },
  ];

  const upperSlots = female ? [
    { ids: ["h36", "f26", "h79"], cat: "Dos", compound: true },
    { ids: ["h47", "f9", "db-Pushups"], cat: "Poitrine", compound: true },
    { ids: ["h54", "h21", "f56"], cat: "Dos" },
    { ids: ["h15", "h38", "h16"], cat: "Épaules" },
    { ids: ["f11", "f36", "f57"], cat: "Bras" },
    { ids: ["h17", "f28", "f29"], cat: "Abdos", kind: "core" },
  ] : [
    { ids: ["h3", "h47", "h29"], cat: "Poitrine", compound: true },
    { ids: ["h7", "h36", "h21"], cat: "Dos", compound: true },
    { ids: ["h5", "h15", "h38"], cat: "Épaules", compound: true },
    { ids: ["h54", "h16", "h79"], cat: "Dos" },
    { ids: ["h9", "h10", "h45"], cat: "Bras" },
    { ids: ["h17", "h60", "h18"], cat: "Abdos", kind: "core" },
  ];

  const fullBodySlots = female ? [
    { ids: ["f8", "f2", "h11", "h1"], cat: "Jambes", compound: true },
    { ids: ["f1", "f6", "f21"], cat: "Fessiers", compound: true },
    { ids: ["h36", "h54", "f26"], cat: "Dos", compound: true },
    { ids: ["h47", "f9", "h15", "db-Pushups"], cat: "Poitrine", compound: true },
    { ids: ["f3", "f24", "h38"], cat: "Jambes" },
    { ids: ["h17", "f29", "f14"], cat: "Abdos", kind: "core" },
  ] : [
    { ids: ["h1", "h11", "f8", "h49"], cat: "Jambes", compound: true },
    { ids: ["h3", "h47", "db-Pushups"], cat: "Poitrine", compound: true },
    { ids: ["h7", "h36", "h21"], cat: "Dos", compound: true },
    { ids: ["h5", "h15", "h38"], cat: "Épaules", compound: true },
    { ids: ["h42", "h22", "h9"], cat: "Dos" },
    { ids: ["h17", "h60", "f29"], cat: "Abdos", kind: "core" },
  ];

  const cardioCoreSlots = [
    cardioFinisher,
    { ids: ["h20", "f18", "f35", "s-escaliers"], cat: "Cardio", kind: "cardio" },
    { ids: ["h35", "f33", "f17", "h26"], cat: "Cardio", kind: "cardio" },
    { ids: ["h17", "f29", "f53", "h60"], cat: "Abdos", kind: "core" },
    { ids: ["f28", "f14", "f13"], cat: "Abdos", kind: "core" },
    { ids: ["f38", "s-chien", "s-salutation"], cat: "Mobilité", kind: "mobility" },
  ];

  const mobilitySlots = [
    { ids: ["s-salutation", "f38", "s-chien"], cat: "Mobilité", kind: "mobility" },
    { ids: ["s-pigeon", "f39", "db-World_s_Greatest_Stretch", "s-guerrier1"], cat: "Mobilité", kind: "mobility" },
    { ids: ["s-cobra", "db-Cat_Stretch", "db-Child_s_Pose"], cat: "Mobilité", kind: "mobility" },
    { ids: ["f28", "f29", "h17"], cat: "Abdos", kind: "core" },
    { ids: ["f40", "db-Lower_Back-SMR", "db-Piriformis-SMR"], cat: "Mobilité", kind: "mobility" },
  ];

  const map = {
    push: pushSlots,
    pull: pullSlots,
    legs: legsSlots,
    upper: upperSlots,
    full: fullBodySlots,
    cardio: cardioCoreSlots,
    mobility: mobilitySlots,
  };
  const base = [...(map[type] || fullBodySlots)];

  // En perte de poids ou endurance, on remplace le dernier slot d'isolation ou on ajoute un finisher cardio adapté
  if ((goal === "perte-poids" || goal === "endurance") && type !== "cardio" && type !== "mobility") {
    base[base.length - 1] = cardioFinisher;
  }
  return base;
}

const TEMPLATES_BY_DAYS = {
  1: [
    { type: "full", nom: "Full Body", sub: "Tout le corps" },
  ],
  2: [
    { type: "full", nom: "Full Body A", sub: "Force & poussée" },
    { type: "full", nom: "Full Body B", sub: "Dos & chaîne post." },
  ],
  3: [
    { type: "push", nom: "Push", sub: "Pecs · Épaules · Triceps" },
    { type: "pull", nom: "Pull", sub: "Dos · Arrière d'épaule · Biceps" },
    { type: "legs", nom: "Legs", sub: "Jambes · Fessiers · Gainage" },
  ],
  4: [
    { type: "upper", nom: "Haut du corps A", sub: "Force poussée & tirage" },
    { type: "legs",  nom: "Bas du corps A",  sub: "Quadriceps & fessiers" },
    { type: "upper", nom: "Haut du corps B", sub: "Posture & volume" },
    { type: "legs",  nom: "Bas du corps B",  sub: "Chaîne post. & core" },
  ],
  5: [
    { type: "push",   nom: "Push",          sub: "Pecs · Épaules · Triceps" },
    { type: "pull",   nom: "Pull",          sub: "Dos · Biceps" },
    { type: "legs",   nom: "Legs",          sub: "Jambes · Fessiers" },
    { type: "upper",  nom: "Haut du corps", sub: "Rappel & posture" },
    { type: "cardio", nom: "Conditioning",  sub: "Cardio & abdos" },
  ],
  6: [
    { type: "push", nom: "Push A", sub: "Pecs · Épaules (force)" },
    { type: "pull", nom: "Pull A", sub: "Dos · Biceps (force)" },
    { type: "legs", nom: "Legs A", sub: "Jambes & fessiers" },
    { type: "push", nom: "Push B", sub: "Volume & épaules" },
    { type: "pull", nom: "Pull B", sub: "Épaisseur & posture" },
    { type: "legs", nom: "Legs B", sub: "Chaîne postérieure" },
  ],
  7: [
    { type: "push",     nom: "Push A",       sub: "Pecs · Épaules (force)" },
    { type: "pull",     nom: "Pull A",       sub: "Dos · Biceps (force)" },
    { type: "legs",     nom: "Legs A",       sub: "Jambes & fessiers" },
    { type: "push",     nom: "Push B",       sub: "Volume & épaules" },
    { type: "pull",     nom: "Pull B",       sub: "Posture & détails" },
    { type: "legs",     nom: "Legs B",       sub: "Chaîne postérieure" },
    { type: "mobility", nom: "Récupération", sub: "Mobilité & gainage" },
  ],
};

function buildReason(tpl, { female, goal }) {
  if (tpl.type === "mobility") return "Mobilité douce et gainage pour mieux récupérer sur la semaine.";
  if (tpl.type === "cardio") return "Brûle un max de calories sans surcharger les articulations.";

  const byType = {
    push:  "Regroupe toute la poussée pour optimiser force et récupération.",
    pull:  "Équilibre la posture en renforçant le dos, l'arrière d'épaule et les biceps.",
    legs:  female
      ? "Cible fessiers et jambes (hip thrust, fentes, soulevé) pour galber et tonifier."
      : "Polyarticulaires jambes pour stimuler la force globale et les cuisses.",
    upper: "Travaille tout le haut du corps en alternant tirage et poussée.",
    full:  "Sollicite tout le corps en une séance, idéal à ce rythme hebdomadaire.",
  };

  const goalTag =
    goal === "prise-muscle" ? "8–12 reps hypertrophie"
    : goal === "perte-poids" ? "Rythme élevé + cardio"
    : goal === "endurance" ? "Séries longues 15–20 reps"
    : "Tonus & équilibre";

  return `${byType[tpl.type]} (${goalTag}).`;
}

export function generateProgram({
  daysPerWeek = 3,
  goal = "forme",
  gender = "homme",
  heightCm,
  weightKg,
  level = "intermediaire",
  sensitiveZones = [],
} = {}) {
  const days = Math.max(1, Math.min(7, Number(daysPerWeek) || 3));
  const female = gender === "femme";
  const mockUser = { gender, heightCm, weightKg, goal, level, sensitiveZones };
  const metrics = bodyMetrics(mockUser);
  const lowImpact = metrics.bmi >= 28 || goal === "forme";

  const templates = TEMPLATES_BY_DAYS[days] || TEMPLATES_BY_DAYS[3];
  const weekDays = SPLIT_DAYS[days] || SPLIT_DAYS[3];

  const splitTitle =
    days === 1 ? "Full Body"
    : days === 2 ? "Full Body × 2"
    : days === 3 ? "Push · Pull · Legs"
    : days === 4 ? "Haut / Bas (Upper-Lower)"
    : days === 5 ? "Push · Pull · Legs + Haut & Cardio"
    : days === 6 ? "Push · Pull · Legs × 2"
    : "Push · Pull · Legs × 2 + Récupération";

  const splitReason =
    days === 3
      ? "Enchaînement idéal pour récupérer entre poussée, tirage et jambes."
      : days === 4
      ? "Chaque groupe musculaire travaillé 2×/semaine avec un bon repos."
      : days <= 2
      ? "Tout le corps à chaque séance pour maximiser l'efficacité."
      : "Volume réparti par mouvements pour progresser sans fatigue excessive.";

  const profileBadges = [
    female ? "Femme" : "Homme",
    `${metrics.heightCm} cm · ${Math.round(metrics.weightKg * 10) / 10} kg`,
    ...(lowImpact ? ["Sans impact"] : []),
    ...((sensitiveZones || []).length > 0 ? ["Zones sensibles protégées"] : []),
  ];

  // Garde la trace des exercices déjà choisis dans la même semaine quand deux séances ont le même type (ex. Push A / Push B)
  const seenByType = {};

  const seances = templates.map((tpl, idx) => {
    const usedIds = seenByType[tpl.type] || new Set();
    seenByType[tpl.type] = usedIds;

    const slots = buildSlots(tpl.type, { female, goal, lowImpact });
    const maxEx = level === "debutant" ? 5 : 6;
    const exercises = [];
    let sensitiveCount = 0;

    for (const slot of slots.slice(0, maxEx)) {
      const picked = pickExercise(slot.ids, slot.cat, mockUser, usedIds, lowImpact);
      if (!picked) continue;
      if (picked.swapped) sensitiveCount++;
      const { sets, reps } = formatPrescription(slot, goal, level);
      exercises.push({ ex: picked.ex, sets, reps, weight: "" });
    }

    const reason = buildReason(tpl, { female, goal });

    return {
      nom: tpl.nom,
      sub: tpl.sub,
      jour: weekDays[idx] || "Lundi",
      exercises,
      reason,
      type: tpl.type,
      filteredSensitive: sensitiveCount > 0 || (sensitiveZones || []).length > 0,
    };
  });

  return { splitTitle, splitReason, profileBadges, seances };
}
