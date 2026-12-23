// Classement des entreprises : kilomètres bourrés cumulés, partie après partie.
// Il est gardé dans le navigateur du grand écran (pas de serveur) : chaque écran a le sien.
const CLE = "bh-classement";
export const NOM_MAX = 24;

export const nettoyer = (nom) => String(nom ?? "").replace(/\s+/g, " ").trim().slice(0, NOM_MAX).trim();
/** « Bétonneurs  SA » et « betonneurs sa » sont la même maison. */
const identifiant = (nom) => nettoyer(nom).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

let memoire = {};
function lire() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE));
    if (v && typeof v === "object") memoire = v;
  } catch {}
  return memoire;
}

/** Entreprises de la plus lointaine à la moins avancée. */
export function classement() {
  return Object.entries(lire())
    .map(([id, e]) => ({ id, ...e }))
    .sort((a, b) => b.metres - a.metres || a.nom.localeCompare(b.nom, "fr"));
}

/** Ajoute les mètres d'un chantier au compteur de l'entreprise. */
export function crediter(nom, metres) {
  const id = identifiant(nom);
  if (!id || !(metres >= 1)) return;
  const tout = lire(),
    e = tout[id] || { metres: 0, chantiers: 0 };
  tout[id] = { nom: nettoyer(nom), metres: e.metres + Math.round(metres), chantiers: e.chantiers + 1 };
  try {
    localStorage.setItem(CLE, JSON.stringify(tout));
  } catch {}
}

/** Place de l'entreprise : { rang, sur, metres, devant: { nom, ecart } | null }, ou null si elle n'a rien bourré. */
export function place(nom) {
  const l = classement(),
    i = l.findIndex((e) => e.id === identifiant(nom));
  if (i < 0) return null;
  const d = l[i - 1];
  return { id: l[i].id, rang: i + 1, sur: l.length, metres: l[i].metres, devant: d ? { nom: d.nom, ecart: d.metres - l[i].metres + 1 } : null };
}

export const distance = (m) => (m < 1000 ? Math.round(m) + " m" : (m / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " km");
export const rangTexte = (r) => (r === 1 ? "1re" : r + "e");
/** La phrase qui donne envie de repartir. */
export const relance = (p) => (p.devant ? `Encore ${distance(p.devant.ecart)} pour doubler ${p.devant.nom}.` : p.sur > 1 ? "En tête du classement. Creusez l’écart." : "En tête. Qui viendra vous doubler ?");
