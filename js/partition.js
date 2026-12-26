// Niveaux : carte de tempo, chorégraphie des deux files de rail, réglages de difficulté.
// Écran et téléphones lisent le même fichier : la partition n'a jamais besoin de transiter par le réseau.
//
// Une mesure = 4 temps, écrite [file gauche, file droite] sur 8 cases (croches) ou 16 (doubles croches).
//   t  taper une traverse         d  double tap
//   H- appui long (tant que les tirets durent)
//   < > glisser vers la gauche / la droite
//   s  secouer pendant un temps et demi
//   .  rien
//
// Virages : [mesure de départ, nombre de mesures, sens] (-1 à gauche, 1 à droite). Il faut pencher le téléphone
// en plus de jouer. Jamais pendant une secousse : les deux gestes se contrediraient.

const V = ["........", "........"];

/* prettier-ignore */
const FACILE = {
  a1: ["t...t...", "..t...t."],
  a2: ["t...t...", "t...t..."],
  a3: ["t.t.....", "....t.t."],
  a4: ["t...t.t.", "t...t.t."],
  h1: ["H----...", "..t...t."],
  h2: ["..t...t.", "H----..."],
  h3: ["H-----..", "H-----.."],
  g1: [">.......", "....<..."],
  g2: [">...<...", ">...<..."],
  s1: ["s.......", "s......."],
  d1: ["d.......", "....d..."],
  d2: ["d...t...", "d...t..."],
};
/* prettier-ignore */
const MOYEN = {
  b1: ["t.t.t...", "..t.t.t."],
  b2: ["t...d...", "..t...d."],
  b3: [">...t.t.", "t.t.<..."],
  b4: ["H---.t.t", "t.t.H---"],
  b5: ["t.t.t.t.", "t...t..."],
  b6: ["t.t.t.t.", "t.t.t.t."],
  b7: ["s.......", "t.t.t.t."],
  b8: ["t.t.t.t.", "s......."],
  b9: ["d...d...", "d...d..."],
  b0: ["<...>...", ">...<..."],
};
/* prettier-ignore */
const TECHNO = {
  c1: ["t.t.t.t.", "..t...t."],
  c2: ["t..t..t.", "t..t..t."],
  c3: ["H-----..", "t.t.t.t."],
  c4: ["t.t.t.t.", "H-----.."],
  c5: ["d...d...", "..d...d."],
  c6: [">...<...", "..<...>."],
  c7: ["s.......", "s......."],
  c8: ["t.tt.t..", "....t.tt"],
  c9: ["t.tt.t.t", "t.tt.t.t"],
  c0: ["....t.tt", "t.tt.t.."],
};
/* prettier-ignore */
const RETARD = {
  e1: ["t.t.t.t.", "t.t.t.t."],
  e2: ["t...t.t.", "..t.t.t."],
  e3: ["d...d...", "d...d..."],
  e4: ["H-----..", "t.t.t.t."],
  e5: ["t.t.t.t.", "H-----.."],
  e6: [">...<...", ">...<..."],
  e7: ["s.......", "t.t.d..."],
  e8: ["t.t.d...", "s......."],
  e9: ["t..t..t.", "t..t..t."],
  e0: ["t.t.<...", ">...t.t."],
};
/* prettier-ignore */
const INJUSTE = {
  m1: ["t.......", "....t..."],
  m2: ["t...t...", "t...t..."],
  m3: ["H-----..", "t.t.t.t."],
  m4: ["t.t.t.t.", "H-----.."],
  x1: ["t.t.t.t.", "t.t.t.t."],
  x2: ["t..t..t.", ".t..t..t"],
  x3: ["d...d...", "..d...d."],
  x4: [">...<...", "<...>..."],
  x5: ["s.......", "s......."],
  x6: ["t.tt..t.", "t.tt..t."],
  x7: ["d...>...", "<...d..."],
  x8: ["t.t.t...", "...t.t.t"],
  x9: ["d...d...", "d...d..."],
};

const suite = (lib, texte) =>
  texte
    .trim()
    .split(/\s+/)
    .map((k) => (k === "v" ? V : lib[k] || (() => { throw new Error("motif inconnu " + k); })()));

const BRUTS = [
  {
    id: "lundi",
    nom: "Lundi 8 h",
    sous: "Échauffement tranquille",
    niveau: 1,
    tempo: [[0, 92]],
    mesures: suite(FACILE, "v v  a1 a1 a2 a3  h1 h2 h1 h2  a2 a4 g1 g1  g2 a4 s1 a2  d1 d1 d2 a4  h3 g2 s1 a2 v"),
    virages: [[8, 2, -1], [18, 2, 1], [21, 2, -1]],
    fenetre: 1.2,
    casse: 2.6,
    soin: 1.7,
    foulee: 1.2,
    decor: "aube",
  },
  {
    id: "cadence",
    nom: "Bourrage d’appareils",
    sous: "Accélération progressive",
    niveau: 2,
    // Rampe continue : l'équipe prend son rythme.
    tempo: [[0, 96], [8, 96], [136, 152, "rampe"]],
    mesures: suite({ ...FACILE, ...MOYEN }, "v v  a2 b1 a4 b2  b1 b4 h1 b2  b3 b3 b0 b5  b7 b8 b9 b6  a4 b4 h2 b9  b0 b5 b7 b8  b2 g2 h3 b9  b0 a4 s1 a2 v"),
    virages: [[6, 3, 1], [16, 2, -1], [18, 2, 1], [27, 3, -1]],
    fenetre: 1.1,
    casse: 3.2,
    soin: 1.5,
    foulee: 1.2,
    decor: "jour",
  },
  {
    id: "nuit",
    nom: "Travaux de nuit",
    sous: "Ambiance techno industrielle",
    niveau: 3,
    tempo: [[0, 128]],
    mesures: suite(TECHNO, "v v  c1 c1 c2 c5  c3 c4 c1 c9  c6 c6 c8 c0  c2 c5 c7 v  c3 c4 c8 c9  c6 c5 c2 c0  c3 c4 c8 c7  c1 c5 c6 c9  c2 c7 c2 v"),
    virages: [[6, 2, -1], [13, 2, 1], [20, 2, -1], [22, 2, 1], [32, 3, -1]],
    fenetre: 1,
    casse: 4.2,
    soin: 1.2,
    foulee: 1.8,
    decor: "nuit",
  },
  {
    id: "retard",
    nom: "Restitution tardive",
    sous: "Vitesse infernale",
    niveau: 4,
    tempo: [[0, 166]],
    mesures: suite(RETARD, "v v v v  e2 e1 e9 e3  e4 e5 e2 e9  e0 e6 e1 e3  e7 v e8 v  e4 e5 e9 e1  e6 e0 e3 e2  e9 e9 e1 e3  e4 e5 e7 v  e8 v e6 e1  e9 e3 e2 e1 v"),
    virages: [[6, 2, -1], [8, 2, 1], [14, 2, -1], [22, 2, 1], [26, 3, -1], [29, 3, 1], [40, 3, -1]],
    fenetre: 0.92,
    casse: 4.8,
    soin: 0.95,
    foulee: 1.8,
    decor: "orage",
  },
  {
    id: "directeur",
    nom: "Le directeur arrive",
    sous: "Difficulté absolument injuste",
    niveau: 5,
    tempo: [[0, 92], [16, 92], [16, 168], [80, 168], [80, 112], [96, 112], [96, 176], [152, 196, "rampe"], [152, 120], [160, 120], [160, 204]],
    mesures: suite(INJUSTE, "v m1 m2 m1  x1 x2 x9 x4  m3 m4 x1 x5  v x6 x3 x9  x8 x7 x1 x2  x5 m2 m3 m4  x1 x9 x4 x8  x3 x2 x5 v  x7 x1 x9 x4  m3 m4 m2 x5  x1 x2 x9 x1 x4 x9 x1 x5 v v"),
    // Coups bas du directeur, visibles sur les téléphones.
    evenements: [
      { b: 28, duree: 8, type: "inverse", texte: "Contre-ordre ! Tout dans l’autre sens" },
      { b: 56, duree: 8, type: "brouillard", texte: "Qui a éteint la lumière ?" },
      { b: 80, duree: 6, type: "message", texte: "Je ne vous dérange pas, j’espère ?" },
      { b: 96, duree: 4, type: "message", texte: "On a pris du retard, là" },
      { b: 104, duree: 8, type: "reunion", texte: "Réunion ! Continuez, je regarde" },
      { b: 132, duree: 8, type: "inverse", texte: "Finalement, non : l’inverse" },
      { b: 152, duree: 6, type: "message", texte: "Vous finissez bien ce soir ?" },
      { b: 168, duree: 10, type: "brouillard", texte: "Économies d’énergie" },
    ],
    virages: [[4, 2, 1], [8, 2, -1], [17, 2, 1], [22, 2, -1], [24, 2, 1], [28, 2, -1], [35, 2, -1], [42, 2, 1], [45, 2, -1]],
    fenetre: 0.82,
    casse: 6,
    soin: 0.7,
    foulee: 2.4,
    decor: "directeur",
  },
];

/* ---------------------------------------------------------------- tempo */

function carteTempo(points, battements) {
  // Table temps(battement) au 1/48 de temps ; les rampes sont linéaires en BPM.
  const N = 48,
    n = Math.ceil(battements * N) + 1,
    table = new Float64Array(n + 1);
  const bpmEn = (b) => {
    let i = 0;
    while (i + 1 < points.length && points[i + 1][0] <= b) i++;
    const p = points[i],
      s = points[i + 1];
    return s && s[2] === "rampe" ? p[1] + ((s[1] - p[1]) * (b - p[0])) / (s[0] - p[0]) : p[1];
  };
  for (let i = 0; i < n; i++) table[i + 1] = table[i] + 60 / bpmEn((i + 0.5) / N) / N;
  const temps = (b) => {
    if (b <= 0) return (b * 60) / points[0][1];
    const x = Math.min(n - 1e-6, b * N),
      i = Math.floor(x);
    return table[i] + (table[i + 1] - table[i]) * (x - i) + Math.max(0, b * N - n) * (60 / bpmEn(battements) / N);
  };
  const battement = (t) => {
    if (t <= 0) return (t * points[0][1]) / 60;
    if (t >= table[n]) return n / N + ((t - table[n]) * bpmEn(battements)) / 60;
    let a = 0,
      z = n;
    while (z - a > 1) {
      const m = (a + z) >> 1;
      table[m] <= t ? (a = m) : (z = m);
    }
    return (a + (t - table[a]) / (table[a + 1] - table[a])) / N;
  };
  return { temps, battement, bpmEn };
}

/* ---------------------------------------------------------------- notes */

export const GESTES = {
  t: { nom: "tape", ordre: "TAPE", action: "Frapper une traverse" },
  d: { nom: "double", ordre: "TAPE ×2", action: "Passage rapide" },
  h: { nom: "long", ordre: "MAINTIENS", action: "Compacter le ballast" },
  g: { nom: "glisse", ordre: "GLISSE", action: "Réaligner les rails" },
  s: { nom: "secoue", ordre: "SECOUE", action: "Débloquer un bourroir" },
  v: { nom: "penche", ordre: "PENCHE", action: "Prendre le virage" },
};

function lireMesure(texte, b0, file) {
  const pas = 4 / texte.length,
    notes = [];
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i],
      b = b0 + i * pas;
    if (c === "t") notes.push({ k: "t", b, l: 0 });
    else if (c === "d") notes.push({ k: "d", b, l: 0 });
    else if (c === "<" || c === ">") notes.push({ k: "g", b, l: 0, sens: c === ">" ? 1 : -1 });
    else if (c === "s") notes.push({ k: "s", b, l: 1.5 });
    else if (c === "H") {
      let j = i + 1;
      while (texte[j] === "-") j++;
      notes.push({ k: "h", b, l: (j - i - 1) * pas });
    }
  }
  return notes.map((n) => ({ ...n, file }));
}

export const NIVEAUX = BRUTS.map((n) => {
  const battements = n.mesures.length * 4,
    carte = carteTempo(n.tempo, battements);
  const lire = (cote, file) => {
    const l = n.mesures.flatMap((m, i) => lireMesure(m[cote], i * 4, file));
    // On n'enchaîne pas une frappe et un glissé (ou une secousse) en moins d'un tiers de seconde.
    return l.filter((x, i) => !(x.k === "t" && l[i + 1] && "gs".includes(l[i + 1].k) && carte.temps(l[i + 1].b) - carte.temps(x.b) < 0.33));
  };
  const notes = [...lire(0, "G"), ...lire(1, "D")].sort((a, b) => a.b - b.b || (a.file < b.file ? -1 : 1));
  const cles = new Map();
  notes.forEach((x, i) => {
    x.i = i;
    x.t = carte.temps(x.b);
    x.tf = carte.temps(x.b + x.l);
    const c = x.b + x.k;
    if (cles.has(c)) {
      // Même geste au même instant des deux côtés : coup synchronisé.
      x.duo = cles.get(c).i;
      cles.get(c).duo = i;
    } else cles.set(c, x);
  });
  const virages = n.virages.map(([m, d, sens]) => ({ b: m * 4, l: d * 4, sens }));
  // Chaque virage se juge mesure par mesure, pour chaque file. Un temps de grâce à l'entrée.
  const devers = virages.flatMap((v, k) =>
    Array.from({ length: v.l / 4 }, (_, m) =>
      ["G", "D"].map((file) => {
        const b = v.b + m * 4;
        return { k: "v", file, v: k, sens: v.sens, b, l: 4, t: carte.temps(b), tj: carte.temps(b + (m ? 0 : 1)), tf: carte.temps(b + 4) };
      }),
    ).flat(),
  );
  devers.forEach((x, i) => {
    x.i = notes.length + i;
    x.duo = x.i + (x.file === "G" ? 1 : -1);
  });
  const doux = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
  /** Courbure de la voie au battement b, de -1 (plein gauche) à 1 (plein droite). */
  const courbe = (b) => virages.reduce((s, v) => s + v.sens * doux((b - v.b + 1) / 2) * doux((v.b + v.l + 1 - b) / 2), 0);
  /** Virage en cours ou annoncé (4 temps avant), et le sens du suivant s'il s'enchaîne. */
  const virageEn = (b) => {
    const i = virages.findIndex((v) => b < v.b + v.l);
    if (i < 0 || b < virages[i].b - 4) return null;
    const v = virages[i],
      s = virages[i + 1];
    return { ...v, actif: b >= v.b, puis: s && s.b - v.b - v.l < 4 ? s.sens : 0 };
  };
  return { evenements: [], ...n, ...carte, battements, notes, virages, devers, tout: [...notes, ...devers], courbe, virageEn, duree: carte.temps(battements) };
});

/** Fenêtres de jugement en secondes : [parfait, bien, limite]. */
export const fenetres = (niv) => [0.055, 0.105, 0.16].map((s) => s * niv.fenetre);
