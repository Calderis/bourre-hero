// Classements des entreprises : un tableau par chantier, où chacune n'a que son meilleur score.
// Ils sont gardés dans le navigateur du grand écran (pas de serveur) : chaque écran a les siens.
const CLE = "bh-scores";
export const NOM_MAX = 24;

export const nettoyer = (nom) => String(nom ?? "").replace(/\s+/g, " ").trim().slice(0, NOM_MAX).trim();
/** « Bétonneurs  SA » et « betonneurs sa » sont la même maison. */
const identifiant = (nom) => nettoyer(nom).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

let memoire = {}; // chantier → entreprise → { nom, score }
function lire() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE));
    if (v && typeof v === "object") memoire = v;
  } catch {}
  return memoire;
}

/** Entreprises classées sur un chantier, du meilleur score au moins bon. */
export function classement(chantier) {
  return Object.entries(lire()[chantier] || {})
    .map(([id, e]) => ({ id, ...e }))
    .sort((a, b) => b.score - a.score || a.nom.localeCompare(b.nom, "fr"));
}

/** Retient le score s'il bat celui de l'entreprise sur ce chantier. Renvoie vrai pour un record. */
export function enregistrer(nom, chantier, score) {
  const id = identifiant(nom),
    points = Math.round(score);
  if (!id || !(points >= 1)) return false;
  const tout = lire(),
    tableau = (tout[chantier] ||= {});
  if (points <= tableau[id]?.score) return false;
  tableau[id] = { nom: nettoyer(nom), score: points };
  try {
    localStorage.setItem(CLE, JSON.stringify(tout));
  } catch {}
  return true;
}

/** Place de l'entreprise sur un chantier : { id, rang, sur, score, devant: { nom, score } | null }, ou null si elle n'y a rien marqué. */
export function place(nom, chantier) {
  const l = classement(chantier),
    i = l.findIndex((e) => e.id === identifiant(nom));
  if (i < 0) return null;
  const d = l[i - 1];
  return { id: l[i].id, rang: i + 1, sur: l.length, score: l[i].score, devant: d ? { nom: d.nom, score: d.score } : null };
}

export const pts = (n) => Math.round(n).toLocaleString("fr-FR") + (Math.round(n) > 1 ? " pts" : " pt");
export const rangTexte = (r) => (r === 1 ? "1re" : r + "e");
/** La phrase qui donne envie de repartir. */
export const relance = (p) => (p.devant ? `Score à battre : ${pts(p.devant.score)}, par ${p.devant.nom}.` : p.sur > 1 ? "En tête du classement. Qui fera mieux ?" : "En tête. Qui viendra vous doubler ?");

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
