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

// Les deux files n'ont pas toujours le même nombre de notes.
// Un sans-faute vaut 10 000 points sur chacune, indépendamment du combo collectif.
export function noter(stats, valeur, nbNotes) {
  const avant = Math.round((stats.brut * 100) / nbNotes);
  stats.brut += valeur;
  stats.points = Math.round((stats.brut * 100) / nbNotes);
  return stats.points - avant;
}

// Répartir les points de la note, hors bonus de synchro des deux files.
export function contribuer(frappes, taille, multiplicateur) {
  let total = 0;
  for (const [j, valeur] of frappes) {
    j.stats.apport += (valeur * multiplicateur) / taille;
    total += valeur;
  }
  return (total / taille) * multiplicateur;
}

export function classer(joueurs) {
  const ordre = [...joueurs].filter((j) => !j.bot);
  // Numéroter les homonymes dans l'ordre d'arrivée, avant tout changement de place.
  const noms = new Map(), numeros = new Map();
  for (const j of ordre) {
    const numero = (numeros.get(j.nom) || 0) + 1;
    numeros.set(j.nom, numero);
    noms.set(j, numero === 1 ? j.nom : j.nom + " · " + numero);
  }
  ordre.sort((a, b) => b.stats.points - a.stats.points);
  let rang = 0;
  return ordre.map((j, i) => {
    const { points, apport, record } = j.stats;
    if (points !== ordre[i - 1]?.stats.points) rang = i + 1;
    // En tête on surveille le suivant. Ailleurs on vise la place juste devant.
    const rival = rang === 1 ? ordre[i === 0 ? 1 : 0] : ordre[rang - 2];
    const bilan = {
      points, apport: Math.round(apport), record, rang, sur: ordre.length,
      rival: noms.get(rival), ecart: rival ? points - rival.stats.points : 0,
    };
    return { j, nom: noms.get(j), bilan };
  });
}
