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
