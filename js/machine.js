// Bourreuse 108-32 U — géométrie paramétrique.
// Extraite de la maquette « bourreuse-108-32U.html » et redécoupée en pièces articulées et détachables.
// Repère : x = sens de travail (avant à x ≈ 33,8 m), y = haut (0 = dessus du rail), z > 0 = file droite. Unités : mètres.
import * as THREE from "../vendor/three.module.js";
import { mergeGeometries, toCreasedNormals } from "../vendor/post/BufferGeometryUtils.js";

var v3 = (i, t, e) => new THREE.Vector3(i, t, e),
  pieces = new Map(),
  pile = [];
const CHASSIS = "chassis";
pieces.set(CHASSIS, { pivot: [0, 0, 0], parent: null, geos: new Map(), decals: [] });
const courante = () => pieces.get(pile.length ? pile[pile.length - 1] : CHASSIS);
// Tout ce qui est construit entre ouvre(nom, pivot) et ferme() devient une pièce séparée, articulée sur son pivot.
function ouvre(nom, pivot) {
  if (!pieces.has(nom)) pieces.set(nom, { pivot, parent: pile.length ? pile[pile.length - 1] : CHASSIS, geos: new Map(), decals: [] });
  pile.push(nom);
}
function ferme() {
  pile.pop();
}
function ajouterDecal(mesh) {
  courante().decals.push(mesh);
}
function ajouter(matiere, geo, matrice) {
  if (!materiaux[matiere]) throw new Error("matériau inconnu " + matiere);
  if (matrice) geo.applyMatrix4(matrice);
  if (geo.index) geo = geo.toNonIndexed();
  for (const n of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(n)) geo.deleteAttribute(n);
  const g = courante().geos;
  if (!g.has(matiere)) g.set(matiere, []);
  g.get(matiere).push(geo);
}
// Porte de cabine rapportée sur le flanc : ouverture sombre dessous, vantail détachable dessus.
function porteLaterale(h, l, nom, x0, x1) {
  const bas = 1.33,
    haut = 3.16;
  h.plate("dark", rect(x0 + 0.03, bas + 0.03, x1 - 0.03, haut - 0.03, 0.06), { d: 0.003, off: 0.004 });
  ouvre(`${nom}_${l > 0 ? "D" : "G"}`, [(x0 + x1) / 2, (bas + haut) / 2, l * DEMI_LARGEUR]);
  const v = rect(x0 + 0.13, 2.36, x1 - 0.13, 3.02, 0.07);
  h.plate("orange", rect(x0, bas, x1, haut, 0.06), { d: 0.026, off: 0.008, bevel: 0.005, holes: [retrait(v, 0.02)] });
  h.pane(v, { out: 0.046 });
  h.plate("stripe", rect(x0 + 0.01, Y_BANDE_BAS, x1 - 0.01, Y_BANDE_HAUT), { d: 0.003, off: 0.034 });
  cylindre("chrome", [x0 + 0.1, 1.75, l * (DEMI_LARGEUR + 0.06)], [x0 + 0.1, 2.25, l * (DEMI_LARGEUR + 0.06)], 0.014, 0.014, 8);
  ferme();
}
function boite(i, t, e, n, s, r, a, o) {
  let c = new THREE.BoxGeometry(Math.abs(e - t), Math.abs(s - n), Math.abs(a - r));
  (o && c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o))),
    c.translate((t + e) / 2, (n + s) / 2, (r + a) / 2),
    ajouter(i, c));
}
function bloc(i, t, e, n, s, r, a, o = 0.012) {
  let c = contour([
    [t, n],
    [e, n],
    [e, s],
    [t, s],
  ]);
  plaque(i, repere([0, 0, Math.min(r, a)], [1, 0, 0], [0, 1, 0]), c, { d: Math.abs(a - r), bevel: o });
}
function hexaedre(i, t, e) {
  let n = (o, c, l, h) => [o, c, l, o, l, h],
    s = [...n(t[3], t[2], t[1], t[0]), ...n(...e)];
  for (let o = 0; o < 4; o++) {
    let c = (o + 1) % 4;
    s.push(...n(t[o], t[c], e[c], e[o]));
  }
  let r = [0, 1, 2].map((o) => [...t, ...e].reduce((c, l) => c + l[o], 0) / 8);
  for (let o = 0; o < s.length; o += 3) {
    let [c, l, h] = [s[o], s[o + 1], s[o + 2]].map((u) => v3(...u));
    l
      .clone()
      .sub(c)
      .cross(h.clone().sub(c))
      .dot(c.clone().sub(v3(...r))) < 0 && ([s[o + 1], s[o + 2]] = [s[o + 2], s[o + 1]]);
  }
  let a = new THREE.BufferGeometry();
  (a.setAttribute("position", new THREE.Float32BufferAttribute(s.flat(), 3)),
    a.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(s.length * 2), 2)),
    a.computeVertexNormals(),
    ajouter(i, a));
}
var AXE_Y = v3(0, 1, 0);
function cylindre(i, t, e, n, s = n, r = 16, a = false) {
  ((t = v3(...t)), (e = v3(...e)));
  let o = e.clone().sub(t),
    c = new THREE.CylinderGeometry(s, n, o.length(), r, 1, a);
  ajouter(
    i,
    c,
    new THREE.Matrix4().compose(t.add(e).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(AXE_Y, o.normalize()), v3(1, 1, 1)),
  );
}
function sphere(i, t, e, n = 12) {
  let s = new THREE.SphereGeometry(e, n, Math.max(6, n / 2));
  (s.translate(...t), ajouter(i, s));
}
function tuyauDroit(i, t, e, n = 8) {
  for (let s = 1; s < t.length; s++) (cylindre(i, t[s - 1], t[s], e, e, n), s < t.length - 1 && sphere(i, t[s], e, n));
}
function flexible(i, t, e, n = 24) {
  ajouter(i, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t.map((s) => v3(...s))), n, e, 7));
}
function ressort(i, t, e, n, s, r, a, o = 5) {
  class c extends THREE.Curve {
    getPoint(h, d = v3()) {
      let u = h * o * 2 * Math.PI;
      return d.set(t + r * Math.cos(u), e + (n - e) * h, s + r * Math.sin(u));
    }
  }
  ajouter(i, new THREE.TubeGeometry(new c(), o * 14, a, 6));
}
function tournage(i, t, e, n = 56) {
  ajouter(
    i,
    toCreasedNormals(
      new THREE.LatheGeometry(
        t.map((s) => new THREE.Vector2(...s)),
        n,
      ),
      0.5,
    ),
    e,
  );
}
function tore(i, t, e, n, s, r, a = 0) {
  let o = new THREE.TorusGeometry(s, r, 10, 40);
  (o.translate(e, n, a), ajouter(i, o, t));
}
function contour(i) {
  let t = new THREE.Shape(),
    e = i.length;
  return (
    i.forEach((n, s) => {
      let [r, a, o] = n,
        c = i[(s + e - 1) % e],
        l = i[(s + 1) % e];
      if (!o) return s ? t.lineTo(r, a) : t.moveTo(r, a);
      let h = Math.hypot(c[0] - r, c[1] - a),
        d = Math.hypot(l[0] - r, l[1] - a),
        u = [r + ((c[0] - r) * o) / h, a + ((c[1] - a) * o) / h],
        f = [r + ((l[0] - r) * o) / d, a + ((l[1] - a) * o) / d];
      s ? t.lineTo(...u) : t.moveTo(...u);
      let g = 0.55;
      t.bezierCurveTo(u[0] + (r - u[0]) * g, u[1] + (a - u[1]) * g, f[0] + (r - f[0]) * g, f[1] + (a - f[1]) * g, ...f);
    }),
    t.closePath(),
    t
  );
}
var rect = (i, t, e, n, s = 0) => [
  [i, t, s],
  [e, t, s],
  [e, n, s],
  [i, n, s],
];
function retrait(i, t) {
  let e = i.length,
    n = 0;
  i.forEach((a, o) => {
    let c = i[(o + 1) % e];
    n += a[0] * c[1] - c[0] * a[1];
  });
  let s = Math.sign(n),
    r = (a) => {
      let o = i[a],
        c = i[(a + 1) % e],
        l = Math.hypot(c[0] - o[0], c[1] - o[1]),
        h = (c[0] - o[0]) / l,
        d = (c[1] - o[1]) / l;
      return [o[0] - d * t * s, o[1] + h * t * s, h, d];
    };
  return i.map((a, o) => {
    let [c, l, h, d] = r((o + e - 1) % e),
      [u, f, g, M] = r(o),
      m = ((u - c) * M - (f - l) * g) / (h * M - d * g);
    return [c + h * m, l + d * m, Math.max(0, (a[2] || 0) - t * 0.6)];
  });
}
function repere(i, t, e) {
  let n = v3(...t).normalize(),
    s = v3(...e).normalize();
  return new THREE.Matrix4().makeBasis(n, s, n.clone().cross(s)).setPosition(...i);
}
function plaque(i, t, e, { d: n = 0.03, off: s = 0, holes: r = [], bevel: a = 0 } = {}) {
  Array.isArray(e) && (e = contour(e));
  for (let c of r) e.holes.push(Array.isArray(c) ? contour(c) : c);
  let o = new THREE.ExtrudeGeometry(e, {
    depth: n - 2 * a,
    bevelEnabled: a > 0,
    bevelSize: a,
    bevelThickness: a,
    bevelOffset: -a,
    bevelSegments: 1,
    curveSegments: 8,
  });
  (o.translate(0, 0, s + a), ajouter(i, o, t));
}
function vitre(i, t, { frameMat: e = "rubber", w: n = 0.045, mull: s = null, out: r = 0.018, glass: a = "glass" } = {}) {
  if (
    (plaque(e, i, t, { d: 0.05, off: r - 0.05, holes: [retrait(t, n)], bevel: 0.006 }),
    plaque(a, i, retrait(t, n * 0.8), { d: 0.008, off: r - 0.03 }),
    s !== null)
  ) {
    let o = t.map((c) => c[1]);
    plaque("alu", i, rect(s - 0.014, Math.min(...o) + n, s + 0.014, Math.max(...o) - n), { d: 0.02, off: r - 0.028 });
  }
}
var decalsCache = new Map();
function decal(i, t, e, n, s, r, a, { off: o = 0.004, res: c = 512, rough: l = 0.6 } = {}) {
  let h = decalsCache.get(r);
  if (!h) {
    let u = c / Math.max(n, s),
      f = document.createElement("canvas");
    ((f.width = Math.max(8, Math.round(n * u))), (f.height = Math.max(8, Math.round(s * u))), a(f.getContext("2d"), f.width, f.height));
    let g = new THREE.CanvasTexture(f);
    ((g.colorSpace = THREE.SRGBColorSpace),
      (g.anisotropy = 8),
      (h = new THREE.MeshStandardMaterial({
        map: g,
        transparent: true,
        roughness: l,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        depthWrite: false,
      })),
      decalsCache.set(r, h));
  }
  let d = new THREE.Mesh(new THREE.PlaneGeometry(n, s), h);
  (d.applyMatrix4(i.clone().multiply(new THREE.Matrix4().makeTranslation(t, e, o))), (d.receiveShadow = true), (d.renderOrder = 1), ajouterDecal(d));
}
function texte(i, t, e, n, s, r, a, o = 'bold 200px "Arial Narrow", Arial, sans-serif') {
  (i.save(), (i.font = o), (i.fillStyle = a), (i.textBaseline = "alphabetic"));
  let c = i.measureText(t),
    l = c.actualBoundingBoxLeft + c.actualBoundingBoxRight,
    h = c.actualBoundingBoxAscent + c.actualBoundingBoxDescent;
  (i.translate(e, n), i.scale(s / l, r / h), i.fillText(t, c.actualBoundingBoxLeft, c.actualBoundingBoxAscent), i.restore());
}
/* ------------------------------------------------------------ enseigne */

// Les deux flancs de la caisse arrière portent le nom de l'entreprise, sur une même toile repeinte à la demande.
let nomEntreprise = "";
function peindreEnseigne(g, l, h) {
  g.clearRect(0, 0, l, h);
  if (!nomEntreprise) return;
  fond(g, l, h, "#1f2427");
  g.fillStyle = "#f3f3ee";
  g.fillRect(h * 0.05, h * 0.05, l - h * 0.1, h * 0.9);
  g.fillStyle = "#1f2427";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const texte = nomEntreprise.toLocaleUpperCase("fr-FR");
  let taille = h * 0.78;
  const police = () => (g.font = `900 ${taille}px "Big Shoulders Stencil", "Arial Narrow", sans-serif`);
  police();
  const large = g.measureText(texte).width;
  if (large > l * 0.92) (taille *= Math.max(0.6, (l * 0.92) / large)), police();
  g.fillText(texte, l / 2, h * 0.54, l * 0.92);
}
/** Écrit (ou efface, si vide) le nom de l'entreprise sur le train. */
function inscrire(nom) {
  nomEntreprise = nom;
  const carte = decalsCache.get("enseigne")?.map;
  if (!carte) return;
  peindreEnseigne(carte.image.getContext("2d"), carte.image.width, carte.image.height);
  carte.needsUpdate = true;
}
var DEMI_LARGEUR = 1.27,
  Y_CORNICHE = 3.31,
  Y_TOIT = 3.456,
  Y_CHASSIS = 1.3,
  Y_PAREBRISE = 2.24,
  Y_BANDE_BAS = 1.95,
  Y_BANDE_HAUT = 2.13,
  COTES = { L: 33.79, bogies: [3.17, 16.97, 29.57], tamp: 19.68 },
  mat = (i, t = 0.5, e = 0, n = {}) => new THREE.MeshStandardMaterial({ color: i, roughness: t, metalness: e, ...n }),
  materiaux = {
    orange: mat(14829583, 0.37, 0.12),
    orangeDk: mat(11876879, 0.56, 0.08),
    stripe: mat(15376402, 0.43),
    yellow: mat(15904778, 0.45),
    red: mat(11015708, 0.5),
    redlens: mat(11538468, 0.25, 0, { emissive: 3145734 }),
    beacon: mat(16747024, 0.25, 0, { emissive: 4200448 }),
    black: mat(1842463, 0.6, 0, { side: THREE.DoubleSide }),
    buffer: mat(4869454, 0.7, 0.2),
    rubber: mat(1908256, 0.75),
    under: mat(2895409, 0.65, 0.25),
    bogie: mat(3816511, 0.62, 0.3),
    steel: mat(10132896, 0.38, 0.75),
    wheel: mat(5591887, 0.55, 0.6, { side: THREE.DoubleSide }),
    tread: mat(12764358, 0.22, 0.95),
    chrome: mat(15001578, 0.12, 1),
    alu: mat(12172736, 0.4, 0.7),
    grey: mat(8225414, 0.6),
    light: mat(15330280, 0.5),
    interior: mat(9277322, 0.85),
    dark: mat(1052947, 0.9),
    tine: mat(9146259, 0.5, 0.6),
    lamp: mat(15922936, 0.08, 0.3, { emissive: 3816768 }),
    seat: mat(2372682, 0.9),
    white: mat(15790316, 0.6),
    glass: mat(2909288, 0.05, 0.15, { transparent: true, opacity: 0.62, envMapIntensity: 1.6 }),
    lens: mat(15266549, 0.05, 0.1, { transparent: true, opacity: 0.35 }),
  };
function flanc(i, t = DEMI_LARGEUR) {
  let e = repere([0, 0, i * t], [i, 0, 0], [0, 1, 0]),
    n = (s) => s.map(([r, a, o]) => [i * r, a, o]);
  return {
    F: e,
    s: i,
    z: (s) => i * (t + s),
    plate: (s, r, a = {}) => plaque(s, e, n(r), { ...a, holes: (a.holes || []).map(n) }),
    pane: (s, r = {}) => vitre(e, n(s), { ...r, mull: r.mull ? i * r.mull : null }),
    decal: (s, r, a, o, c, l, h) => decal(e, i * s, r, a, o, c, l, h),
  };
}
var deuxCotes = (i) => {
    (i(1), i(-1));
  },
  fond = (i, t, e, n) => {
    ((i.fillStyle = n), i.fillRect(0, 0, t, e));
  },
  hachures = (i, t) => (e, n, s) => {
    (fond(e, n, s, "#17181a"), (e.fillStyle = "#f2b90f"));
    let r = t ? s : n,
      a = t ? n : s,
      o = r / i;
    for (let c = -3; c < i + 1; c++) {
      e.beginPath();
      let l = c * o,
        h = (d, u) => (t ? e.lineTo(u, d) : e.lineTo(d, u));
      (h(l, a), h(l + a, 0), h(l + a + o / 2, 0), h(l + o / 2, a), e.fill());
    }
  },
  plaqueTexte =
    (i, t = "#f3f3ee", e = "#111") =>
    (n, s, r) => {
      (fond(n, s, r, t), texte(n, i, s * 0.05, r * 0.2, s * 0.9, r * 0.6, e));
    },
  picMain = (i, t, e) => {
    ((i.fillStyle = "#fff"),
      i.beginPath(),
      i.arc(t / 2, e / 2, t * 0.48, 0, 7),
      i.fill(),
      (i.fillStyle = "#1a1a1a"),
      i.beginPath(),
      i.roundRect(t * 0.38, e * 0.45, t * 0.26, e * 0.3, t * 0.08),
      i.fill());
    for (let n = 0; n < 4; n++)
      (i.beginPath(), i.roundRect(t * (0.38 + n * 0.068), e * (0.24 + (n === 0 || n === 3 ? 0.06 : 0)), t * 0.052, e * 0.32, t * 0.025), i.fill());
    (i.save(),
      i.translate(t * 0.4, e * 0.62),
      i.rotate(-0.8),
      i.fillRect(-t * 0.17, -e * 0.03, t * 0.2, e * 0.06),
      i.restore(),
      (i.strokeStyle = "#c8141c"),
      (i.lineWidth = t * 0.09),
      i.beginPath(),
      i.arc(t / 2, e / 2, t * 0.43, 0, 7),
      i.stroke(),
      i.beginPath(),
      i.moveTo(t * 0.2, e * 0.2),
      i.lineTo(t * 0.8, e * 0.8),
      i.stroke());
  },
  picExtincteur = (i, t, e) => {
    (fond(i, t, e, "#fff"),
      (i.fillStyle = "#b01822"),
      i.fillRect(t * 0.06, e * 0.05, t * 0.88, e * 0.9),
      (i.fillStyle = "#fff"),
      i.beginPath(),
      i.roundRect(t * 0.42, e * 0.32, t * 0.24, e * 0.5, t * 0.08),
      i.fill(),
      i.fillRect(t * 0.5, e * 0.2, t * 0.08, e * 0.14),
      (i.strokeStyle = "#fff"),
      (i.lineWidth = t * 0.06),
      i.beginPath(),
      i.moveTo(t * 0.54, e * 0.22),
      i.quadraticCurveTo(t * 0.22, e * 0.25, t * 0.28, e * 0.6),
      i.stroke());
  },
  picSecours = (i, t, e) => {
    (fond(i, t, e, "#fff"),
      (i.fillStyle = "#138a4e"),
      i.fillRect(t * 0.05, e * 0.05, t * 0.9, e * 0.9),
      (i.fillStyle = "#fff"),
      i.fillRect(t * 0.4, e * 0.2, t * 0.2, e * 0.6),
      i.fillRect(t * 0.2, e * 0.4, t * 0.6, e * 0.2));
  },
  picDanger = (i, t, e) => {
    (fond(i, t, e, "#23231f"),
      (i.fillStyle = "#f0b010"),
      i.beginPath(),
      i.moveTo(t / 2, e * 0.06),
      i.lineTo(t * 0.92, e * 0.46),
      i.lineTo(t * 0.08, e * 0.46),
      i.fill(),
      i.beginPath(),
      i.arc(t / 2, e * 0.74, t * 0.36, 0, 7),
      i.fill(),
      (i.fillStyle = "#23231f"),
      i.fillRect(t * 0.46, e * 0.18, t * 0.08, e * 0.2),
      i.beginPath(),
      i.arc(t / 2, e * 0.74, t * 0.18, 0, 7),
      i.fill());
  },
  picCatenaire = (i, t, e) => {
    (fond(i, t, e, "#f3f3ee"),
      (i.fillStyle = "#b01822"),
      i.beginPath(),
      i.moveTo(t * 0.62, e * 0.08),
      i.lineTo(t * 0.3, e * 0.52),
      i.lineTo(t * 0.5, e * 0.5),
      i.lineTo(t * 0.36, e * 0.92),
      i.lineTo(t * 0.74, e * 0.42),
      i.lineTo(t * 0.52, e * 0.44),
      i.fill());
  },
  picNotice = (i, t, e) => {
    (fond(i, t, e, "#eceee9"), (i.fillStyle = "#5a5f63"));
    for (let n = 0; n < 16; n++) i.fillRect(t * 0.1, e * (0.06 + n * 0.056), t * (0.35 + 0.42 * Math.abs(Math.sin(n * 2.3))), e * 0.02);
  },
  picLevage = (i, t, e) => {
    (fond(i, t, e, "#f3f3ee"),
      (i.strokeStyle = "#111"),
      (i.lineWidth = e * 0.14),
      i.beginPath(),
      i.arc(t / 2, e * 0.85, e * 0.5, Math.PI, 0),
      i.stroke(),
      (i.lineWidth = e * 0.1));
    for (let n of [0.1, 0.75]) (i.beginPath(), i.moveTo(t * n, e * 0.2), i.lineTo(t * (n + 0.16), e * 0.5), i.stroke());
  },
  picNote = (i, t, e) => {
    (fond(i, t, e, "#b9202a"), (i.fillStyle = "#f5e9e9"));
    for (let n = 0; n < 3; n++) i.fillRect(t * 0.1, e * (0.2 + n * 0.23), t * (0.8 - n * 0.12), e * 0.1);
  },
  lettrage = (i, t, e) => (n, s, r) => texte(n, i, 2, 2, s - 4, r - 4, t, e),
  repereRoue = (i, t, e, n) =>
    new THREE.Matrix4().compose(v3(i, t, e), new THREE.Quaternion().setFromEuler(new THREE.Euler((n * Math.PI) / 2, 0, 0)), v3(1, 1, 1));
function essieu(i, t) {
  (deuxCotes((e) => {
    let n = repereRoue(i, t, e * 0.752, e);
    (tournage(
      "wheel",
      [
        [0, 0.06],
        [0.095, 0.07],
        [0.105, 0.035],
        [t - 0.075, 0.02],
        [t - 0.06, 0.066],
        [t - 0.006, 0.066],
      ],
      n,
    ),
      tournage(
        "tread",
        [
          [t - 0.006, 0.066],
          [t + 0.001, 0.05],
          [t + 0.003, -0.025],
          [t + 0.012, -0.036],
          [t + 0.029, -0.046],
          [t + 0.029, -0.058],
          [t + 0.015, -0.067],
          [t - 0.06, -0.067],
        ],
        n,
      ),
      tournage(
        "wheel",
        [
          [t - 0.06, -0.067],
          [t - 0.075, -0.02],
          [0.105, -0.03],
          [0.095, -0.075],
          [0, -0.075],
        ],
        n,
      ));
  }),
    deuxCotes((e) => boite("white", i + 0.17, i + t - 0.05, t - 0.035, t + 0.035, e * 0.79, e * 0.824)),
    cylindre("under", [i, t, -1], [i, t, 1], 0.085, 0.085, 20));
}
function bogie(i, t) {
  let e = t ? 0.46 : 0.44,
    n = [-0.9, 0.9];
  (n.forEach((s) => {
    ouvre(`essieu_${Math.round((i + s) * 10)}`, [i + s, e, 0]);
    essieu(i + s, e);
    ferme();
  }),
    deuxCotes((s) => {
      let r = flanc(s, 0.93),
        a = (o, c) =>
          r.plate(
            "bogie",
            o.map(([l, h, d]) => [i + l, h, d]),
            { d: 0.11, bevel: 0.01, ...c },
          );
      (t
        ? a([
            [-1.46, 0.72],
            [-1.46, 0.8, 0.05],
            [-1.05, 0.93, 0.1],
            [1.05, 0.93, 0.1],
            [1.46, 0.8, 0.05],
            [1.46, 0.72],
            [1.12, 0.72, 0.05],
            [0.72, 0.63, 0.1],
            [-0.72, 0.63, 0.1],
            [-1.12, 0.72, 0.05],
          ])
        : (a(
            [
              [-1.26, 0.68],
              [-1.26, 0.79, 0.03],
              [-0.68, 0.85, 0.05],
              [0.68, 0.85, 0.05],
              [1.26, 0.79, 0.03],
              [1.26, 0.68],
              [0.7, 0.66, 0.08],
              [0.3, 0.45, 0.15],
              [-0.3, 0.45, 0.15],
              [-0.7, 0.66, 0.08],
            ],
            {
              holes: [
                [
                  [i - 0.52, 0.77, 0.03],
                  [i + 0.52, 0.77, 0.03],
                  [i + 0.38, 0.6, 0.08],
                  [i - 0.38, 0.6, 0.08],
                ],
              ],
            },
          ),
          [-0.17, 0.17].forEach((o) => r.plate("bogie", rect(i + o - 0.025, 0.59, i + o + 0.025, 0.78), { d: 0.09 })),
          boite("bogie", i - 0.5, i + 0.5, 0.84, 0.87, s * 0.9, s * 1.09)),
        t &&
          (boite("bogie", i - 1.05, i + 1.05, 0.915, 0.94, s * 0.89, s * 1.09), boite("bogie", i - 0.74, i + 0.74, 0.615, 0.64, s * 0.89, s * 1.09)),
        n.forEach((o) => {
          let c = i + o;
          (r.plate(
            "bogie",
            [
              [c - 0.19, e - 0.15, 0.04],
              [c + 0.19, e - 0.15, 0.04],
              [c + 0.17, e + 0.13, 0.05],
              [c + 0.08, e + 0.21, 0.04],
              [c - 0.08, e + 0.21, 0.04],
              [c - 0.17, e + 0.13, 0.05],
            ],
            { d: 0.16, off: -0.03, bevel: 0.012 },
          ),
            cylindre("under", [c, e, s * 1.05], [c, e, s * 1.09], 0.125, 0.115, 24),
            cylindre("steel", [c, e, s * 1.085], [c, e, s * 1.1], 0.04, 0.04, 12));
          for (let l = 0; l < 6; l++) {
            let h = (l * Math.PI) / 3;
            sphere("steel", [c + 0.092 * Math.cos(h), e + 0.092 * Math.sin(h), s * 1.09], 0.011, 6);
          }
          (cylindre("bogie", [c, e + 0.2, s * 0.99], [c, e + 0.3, s * 0.99], 0.03),
            r.plate(
              "bogie",
              [
                [c - 0.5, e - 0.2, 0.03],
                [c + 0.5, e - 0.2, 0.03],
                [c + 0.46, e - 0.13, 0.02],
                [c - 0.46, e - 0.13, 0.02],
              ],
              { d: 0.15, off: -0.02 },
            ),
            deuxCotes((l) => {
              let h = c + l * 0.345,
                d = e - 0.13,
                u = t ? 0.7 : 0.67;
              (ressort("bogie", h, d + 0.02, u - 0.02, s * 0.99, 0.088, 0.019, 4.5),
                cylindre("dark", [h, d, s * 0.99], [h, u, s * 0.99], 0.05, 0.05, 10),
                cylindre("bogie", [h, u - 0.035, s * 0.99], [h, u, s * 0.99], 0.11, 0.11, 18),
                cylindre("bogie", [h, d, s * 0.99], [h, d + 0.03, s * 0.99], 0.11, 0.11, 18));
            }),
            deuxCotes((l) => {
              (boite("under", c + l * (e + 0.02), c + l * (e + 0.08), e - 0.13, e + 0.13, s * 0.7, s * 0.8),
                boite("under", c + l * (e + 0.04), c + l * (e + 0.07), e, 0.85, s * 0.73, s * 0.77));
            }));
        }),
        cylindre("under", [i - 0.28, 0.55, s * 0.82], [i + 0.28, 0.55, s * 0.82], 0.07));
    }),
    boite("bogie", i - 0.3, i + 0.3, t ? 0.64 : 0.5, t ? 0.92 : 0.84, -0.95, 0.95),
    deuxCotes((s) => boite("bogie", i + s * 1.38, i + s * 1.46, 0.7, 0.8, -0.95, 0.95)),
    cylindre("under", [i, 0.85, 0], [i, 1.06, 0], 0.32, 0.32, 28),
    deuxCotes((s) => {
      cylindre("rubber", [i, 0.9, s * 0.75], [i, 1.05, s * 0.75], 0.15, 0.17, 20);
    }),
    t &&
      n.forEach((s) => {
        (bloc("under", i + s - 0.22, i + s + 0.22, 0.28, 0.72, -0.28, 0.28, 0.03),
          cylindre("steel", [i + s * 0.75, 0.5, 0], [i + s * 0.28, 0.55, 0], 0.045));
      }));
}
function diplory(i, t = 1, e = "orange") {
  (deuxCotes((s) => {
    (tournage(
      "wheel",
      [
        [0, 0.035],
        [0.045, 0.035],
        [0.05, 0.012],
        [0.12, 0.012],
        [0.128, 0.035],
        [0.155, 0.035],
        [0.155 + 0.002, -0.02],
        [0.155 + 0.02, -0.03],
        [0.155 + 0.02, -0.04],
        [0.12, -0.04],
        [0.12, -0.012],
        [0.05, -0.012],
        [0.045, -0.04],
        [0, -0.04],
      ],
      repereRoue(i, 0.155, s * 0.752, s),
      36,
    ),
      boite(e, i - 0.22, i + 0.26, 0.15, 0.185, s * 0.6, s * 0.66),
      tuyauDroit(
        e,
        [
          [i + t * 0.2, 0.17, s * 0.63],
          [i + t * 0.55, 0.2, s * 0.63],
          [i + t * 0.82, 0.26, s * 0.63],
          [i + t * 0.82, 0.96, s * 0.63],
        ],
        0.024,
      ),
      cylindre(e, [i + t * 0.3, 0.56, s * 0.63], [i + t * 0.3, 1, s * 0.63], 0.05),
      cylindre("chrome", [i + t * 0.3, 0.22, s * 0.63], [i + t * 0.3, 0.56, s * 0.63], 0.02),
      boite(e, i + t * 0.06 - 0.02, i + t * 0.06 + 0.02, 0.4, 1, s * 0.45, s * 0.49),
      cylindre("steel", [i, 0.2, s * 0.47], [i + t * 0.06, 0.68, s * 0.47], 0.016));
  }),
    cylindre(e, [i, 0.155, -0.72], [i, 0.155, 0.72], 0.032),
    boite(e, i + 0.22, i + 0.26, 0.14, 0.2, -0.64, 0.64));
}
function palpeur(i) {
  (deuxCotes((t) => {
    (bloc("orange", i - 0.09, i + 0.09, 0.07, 0.2, t * 0.7, t * 0.8),
      cylindre("steel", [i, 0.06, t * 0.7], [i, 0.06, t * 0.8], 0.055, 0.055, 16),
      cylindre("steel", [i, 0.2, t * 0.75], [i, 0.62, t * 0.75], 0.018));
  }),
    cylindre("orange", [i, 0.15, -0.72], [i, 0.15, 0.72], 0.02));
}
function marchepied(i, t, e, n) {
  ouvre(`marchepied_${Math.round(i)}_${e > 0 ? "D" : "G"}`, [(i + t) / 2, 0.95, e * DEMI_LARGEUR]);
  let r = DEMI_LARGEUR + 0.06,
    a = (l, h) => [e * l, e * h];
  (deuxCotes((l) => {
    let h = l < 0 ? i : t;
    boite("black", h - 0.012, h + 0.012, 0.52, 1.32, ...a(0.92, r));
  }),
    [0.54, 0.8, 1.06, 1.3].forEach((l, h) => {
      (boite("black", i, t, l - 0.012, l + 0.012, ...a(0.92, r)),
        boite("alu", i + 0.01, t - 0.01, l + 0.005, l + 0.018, ...a(r - 0.03, r)),
        h < 3 && boite("dark", i, t, l, l + 0.25, ...a(0.92, 0.92 + 0.015)));
    }));
  let o = flanc(e, r),
    c = n > 0 ? t + 0.045 : i - 0.045;
  (o.plate("black", rect(c - 0.045, 0.52, c + 0.045, 1.34), { d: 0.012, off: -0.008 }),
    o.decal(c, 0.93, 0.085, 0.81, "haz-v", hachures(7, true), { off: 0.006 }));
  ferme();
}
function mainCourante(i, t, e = 1.22, n = 2.42, s = "black") {
  let r = t * (DEMI_LARGEUR + 0.05);
  tuyauDroit(
    s,
    [
      [i, e, t * DEMI_LARGEUR],
      [i, e + 0.04, r],
      [i, n - 0.06, r],
      [i, n, r - t * 0.06],
      [i, n, t * (DEMI_LARGEUR - 0.22)],
    ],
    0.019,
    10,
  );
}
function gardeCorps(i, t, e) {
  ([1.75, 2.2].forEach((n) => cylindre("orange", [i, n, e], [t, n, e], 0.018)),
    [i, t].forEach((n) => cylindre("orange", [n, 1.3, e], [n, 2.2, e], 0.02)),
    boite("orange", i, t, 1.3, 1.42, e - 0.006, e + 0.006));
}
function gyrophare(i, t, e) {
  ouvre(`gyro_${Math.round(i)}_${e > 0 ? "D" : "G"}`, [i, t, e]);
  (cylindre("black", [i, t - 0.1, e], [i, t - 0.02, e], 0.05),
    cylindre("beacon", [i, t - 0.02, e], [i, t + 0.16, e], 0.075),
    cylindre("black", [i, t + 0.16, e], [i, t + 0.18, e], 0.08));
  ferme();
}
function eclairage(i, t, e, n = 0.55) {
  (deuxCotes((s) =>
    cylindre(
      "light",
      [i - n / 2, t - 0.02 + s * 0.03, e * (DEMI_LARGEUR - 0.02)],
      [i + n / 2, t - 0.02 + s * 0.03, e * (DEMI_LARGEUR - 0.02)],
      0.024,
    ),
  ),
    boite("alu", i - n / 2, i + n / 2, t + 0.02, t + 0.05, e * (DEMI_LARGEUR - 0.1), e * (DEMI_LARGEUR + 0.01)));
}
function volant(i, t, e) {
  ouvre(`volant_${e > 0 ? "D" : "G"}`, [i, t, e * (DEMI_LARGEUR + 0.1)]);
  let n = flanc(e, DEMI_LARGEUR + 0.12);
  tore("yellow", n.F, e * i, t, 0.19, 0.017);
  for (let s = 0; s < 5; s++) {
    let r = s * 1.2566 + 0.3;
    cylindre("yellow", [i, t, e * (DEMI_LARGEUR + 0.1)], [i + 0.19 * Math.cos(r), t + 0.19 * Math.sin(r), e * (DEMI_LARGEUR + 0.12)], 0.012);
  }
  cylindre("yellow", [i, t, e * (DEMI_LARGEUR - 0.05)], [i, t, e * (DEMI_LARGEUR + 0.13)], 0.032);
  ferme();
}
function faceCabine(i, t, e, n, s) {
  let r = [0, 0, -i],
    a = DEMI_LARGEUR,
    o = [e - t, Y_PAREBRISE - Y_CHASSIS, 0],
    c = [n - e, Y_CORNICHE - Y_PAREBRISE, 0],
    l = repere([t, Y_CHASSIS, 0], r, o),
    h = repere([e, Y_PAREBRISE, 0], r, c),
    d = repere([t, 0, 0], r, [0, 1, 0]),
    u = Math.hypot(o[0], o[1]),
    f = Math.hypot(c[0], c[1]),
    g = (x) =>
      [
        [0.13, 0.1],
        [0.13, 0.9],
        [1.05, 0.9],
        [1.08, 0.1],
      ].map(([S, w]) => [x * S, w, 0.1]);
  (plaque("yellow", h, rect(-a + 0.002, 0, a - 0.002, f), { d: 0.043, off: -0.04, holes: [g(-1), g(1)].map((x) => retrait(x, 0.02)) }),
    deuxCotes((x) => {
      vitre(h, g(x), { frameMat: s ? "alu" : "rubber", w: 0.035 });
      let p = (w, R, I = 0.05) => v3(w, R, I).applyMatrix4(h).toArray(),
        S = x < 0 ? -0.75 : 0.43;
      ([0, 0.06].forEach((w) =>
        tuyauDroit("black", [p(S + w, 0.97 - w * 0.3, 0.03), p(S + w, 0.96 - w * 0.3, 0.06), p(S + 0.42 + w * 0.4, 0.56, 0.05)], 0.009),
      ),
        tuyauDroit("black", [p(S + 0.43, 0.82, 0.035), p(S + 0.44, 0.3, 0.035)], 0.009),
        cylindre("black", p(S + 0.03, 0.97, 0), p(S + 0.03, 0.97, 0.07), 0.025));
    }));
  let M = [
    [0.1, 0.16, 0.06],
    [1.08, 0.16, 0.06],
    [1.06, 0.88, 0.06],
    [0.12, 0.88, 0.06],
  ];
  (plaque("yellow", l, rect(-a + 0.002, 0, a - 0.002, u), { d: 0.043, off: -0.04, holes: s ? [retrait(M, 0.02)] : [] }),
    s && vitre(l, M, { frameMat: "alu", w: 0.035 }));
  let m = (x, p, S) => v3(x, p, S).applyMatrix4(l).toArray(),
    _ = (x, p, S, w) => {
      (cylindre("black", m(x, p, 0.05), m(x, p, 0.15), w * 0.55, w * 1.02, 28),
        cylindre(S === "lamp" ? "chrome" : "black", m(x, p, 0.15), m(x, p, 0.175), w * 1.05, w * 1.05, 32),
        cylindre(S, m(x, p, 0.17), m(x, p, 0.181), w * 0.9, w * 0.86, 28),
        tuyauDroit("yellow", [m(x, p - w - 0.03, 0), m(x, p - w - 0.03, 0.1), m(x, p - w + 0.02, 0.1)], 0.012));
    };
  (deuxCotes((x) => {
    (_(x * (s ? 0.99 : 1.13), 0.3, "lamp", 0.088),
      _(x * (s ? 0.77 : 0.66), 0.3, "redlens", 0.096),
      boite("yellow", t, t + i * 0.16, 1.58, 1.61, x * 0.885, x * 0.915),
      bloc("red", t + i * 0.15, t + i * 0.18, 1.6, 1.67, x * 0.865, x * 0.935, 0.004));
  }),
    bloc("black", e - 0.01 + (i < 0 ? -0.13 : 0.02), e + (i < 0 ? -0.02 : 0.13), 2.14, 2.22, -0.05, 0.05),
    cylindre("black", [e + i * 0.13, 2.18, 0], [e + i * 0.15, 2.18, 0], 0.03),
    plaque(
      "yellow",
      d,
      [
        [-a - 0.01, 0.94, 0.05],
        [a + 0.01, 0.94, 0.05],
        [a + 0.01, Y_CHASSIS],
        [-a - 0.01, Y_CHASSIS],
      ],
      { d: 0.06, off: -0.04, bevel: 0.008, holes: [rect(-0.2, 1.04, 0.2, 1.14)] },
    ),
    plaque("yellow", d, rect(-0.21, 1.14, 0.21, 1.17), { d: 0.05, off: 0 }),
    boite("dark", t - i * 0.3, t - i * 0.05, 1, 1.2, -0.25, 0.25),
    decal(d, 0.33, 1.17, 0.19, 0.19, "nohand", picMain, { off: 0.025 }),
    decal(d, -0.02, 1.24, 0.14, 0.07, "blanc", plaqueTexte(" "), { off: 0.025 }),
    deuxCotes((x) => {
      let p = x * 0.875,
        S = 1.05,
        w = (F) => t + i * F;
      ouvre(`tampon_${i > 0 ? "av" : "ar"}_${x > 0 ? "D" : "G"}`, [w(0.3), S, p]);
      (cylindre("under", [w(0.02), S, p], [w(0.32), S, p], 0.15, 0.14, 28),
        cylindre("under", [w(0.32), S, p], [w(0.57), S, p], 0.115, 0.115, 28),
        cylindre("under", [w(0.02), S, p], [w(0.05), S, p], 0.2, 0.2, 28));
      let R = repere([w(0.57), S, p], r, [0, 1, 0]);
      plaque("buffer", R, rect(-0.28, -0.17, 0.28, 0.17, 0.045), { d: 0.068, bevel: 0.012 });
      ferme();
      let I = x * 0.52;
      (sphere("black", [w(0.1), 1.02, I], 0.055),
        cylindre("steel", [w(0), 1.02, I], [w(0.1), 1.02, I], 0.03),
        flexible(
          "rubber",
          [
            [w(0.1), 1.02, I],
            [w(0.18), 0.85, I],
            [w(0.17), 0.6, I + x * 0.02],
            [w(0.1), 0.42, I + x * 0.05],
          ],
          0.024,
        ),
        sphere("steel", [w(0.1), 0.42, I + x * 0.05], 0.04),
        boite("orange", w(-0.12), w(-0.05), 0.35, 0.96, x * 0.6, x * 0.68),
        boite("yellow", w(-0.13), w(-0.04), 0.22, 0.36, x * 0.59, x * 0.69));
      for (let F = 0; F < 9; F++) cylindre("stripe", [w(-0.02), 0.88 - F * 0.045, x * 0.64], [w(-0.02), 0.85 - F * 0.045, x * 0.64], 0.011, 0.011, 6);
      (tuyauDroit(
        "orange",
        [
          [w(-0.05), 0.95, x * 0.38],
          [w(0.04), 0.5, x * 0.12],
        ],
        0.04,
      ),
        boite("orange", w(-0.1), w(-0.04), 0.44, 0.5, 0, x * 0.95),
        cylindre("red", [w(-0.05), 1.38, x * (a + 0.06)], [w(-0.02), 1.22, x * (a + 0.02)], 0.028),
        tuyauDroit(
          "black",
          [
            [w(0.05), 0.88, x * 0.5],
            [w(0.45), 0.86, x * 0.55],
            [w(0.45), 0.86, x * 1.12],
            [w(0.05), 0.9, x * 1.12],
          ],
          0.014,
        ));
    }),
    bloc("orangeDk", Math.min(t, t + i * 0.17), Math.max(t, t + i * 0.17), 0.24, 0.56, -0.15, 0.15));
  let E = repere([t + i * 0.02, 0, -0.03 * -i], [i, 0, 0], [0, 1, 0]);
  (plaque(
    "under",
    E,
    [
      [0, 1.04],
      [0.22, 1.04, 0.02],
      [0.22, 0.98, 0.03],
      [0.32, 0.96, 0.05],
      [0.36, 1.08, 0.06],
      [0.3, 1.18, 0.05],
      [0.24, 1.12, 0.02],
      [0, 1.12],
    ],
    { d: 0.06, bevel: 0.01 },
  ),
    deuxCotes((x) =>
      tuyauDroit(
        "under",
        [
          [t + i * 0.2, 1.05, x * 0.07],
          [t + i * 0.24, 0.72, x * 0.07],
        ],
        0.018,
      ),
    ),
    cylindre("under", [t + i * 0.24, 0.72, -0.11], [t + i * 0.24, 0.72, 0.11], 0.04),
    cylindre("steel", [t + i * 0.24, 0.72, 0], [t + i * 0.24, 0.48, 0], 0.022),
    bloc("under", t + i * 0.21, t + i * 0.27, 0.42, 0.5, -0.05, 0.05));
  let v = n + i * -0.02,
    y = Y_TOIT + 0.14;
  ouvre(`phare_${i > 0 ? "av" : "ar"}`, [v, y, 0]);
  (cylindre("orange", [v - i * 0.13, y, 0], [v + i * 0.06, y, 0], 0.115, 0.14, 28),
    cylindre("chrome", [v + i * 0.06, y, 0], [v + i * 0.085, y, 0], 0.135, 0.13, 28),
    cylindre("lamp", [v + i * 0.08, y, 0], [v + i * 0.095, y, 0], 0.105, 0.1, 28),
    cylindre("orange", [v - i * 0.03, Y_TOIT - 0.02, 0], [v - i * 0.03, y, 0], 0.03),
    ferme(),
    [
      [0.64, 0.16, 0.08],
      [0.83, 0.14, 0.3],
    ].forEach(([x, , p], S) => {
      let w = i * x,
        R = n - i * (0.5 + p * 0.4),
        I = Y_TOIT + 0.1;
      (tournage(
        "black",
        [
          [0.018, 0],
          [0.024, 0.12],
          [0.04, 0.22],
          [0.085, 0.3],
          [0.088, 0.305],
        ].map(([F, D]) => [F * (S ? 0.85 : 1), D]),
        new THREE.Matrix4().compose(v3(R, I, w), new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(i, 0, 0)), v3(1, 1, 1)),
        24,
      ),
        cylindre("black", [R - i * 0.14, I, w], [R, I, w], 0.045),
        boite("orange", R - 0.05, R + 0.05, Y_TOIT, I, w - 0.03, w + 0.03));
    }),
    boite("orangeDk", n - i * 0.9, n - i * 0.35, Y_TOIT, Y_TOIT + 0.035, Math.min(-i * 0.3, -i * 0.9), Math.max(-i * 0.3, -i * 0.9)),
    cylindre("light", [n - i * 0.6, Y_TOIT, -i * 0.6], [n - i * 0.6, Y_TOIT + 0.13, -i * 0.6], 0.03, 0.02));
  let A = t - i * 0.1;
  return (
    boite("interior", A - i * 0.75, A - i * 0.15, Y_CHASSIS, 1.98, -DEMI_LARGEUR + 0.1, DEMI_LARGEUR - 0.1),
    boite("black", A - i * 0.72, A - i * 0.3, 1.98, 2.03, -DEMI_LARGEUR + 0.15, DEMI_LARGEUR - 0.15),
    deuxCotes((x) => {
      let p = A - i * 1.25;
      (bloc("seat", p - 0.24, p + 0.24, 1.72, 1.84, x * 0.62 - 0.24, x * 0.62 + 0.24, 0.03),
        bloc("seat", p - i * 0.24 - 0.06, p - i * 0.24 + 0.06, 1.8, 2.5, x * 0.62 - 0.23, x * 0.62 + 0.23, 0.03),
        cylindre("black", [p, Y_CHASSIS, x * 0.62], [p, 1.72, x * 0.62], 0.06));
    }),
    { FL: l, FU: h, FB: d }
  );
}
function caisseArriere() {
  let n = [
    [
      [0.64, Y_CORNICHE, 1],
      [0.64, Y_CORNICHE, -1],
      [13.52, Y_CORNICHE, -1],
      [13.52, Y_CORNICHE, 1],
    ],
    [
      [0.8, Y_TOIT, 1],
      [0.8, Y_TOIT, -1],
      [13.52, Y_TOIT, -1],
      [13.52, Y_TOIT, 1],
    ],
  ];
  hexaedre(
    "orange",
    n[0].map(([l, h, d]) => [l, h, d * (DEMI_LARGEUR + 0.025)]),
    n[1].map(([l, h, d]) => [l, h, d * (DEMI_LARGEUR - 0.05)]),
  );
  let s = [
      [0.765, 2.33, 0.08],
      [2, 2.33, 0.08],
      [2, 3.12, 0.08],
      [0.89, 3.12, 0.08],
    ],
    r = rect(2.447, 2.33, 3.5, 3.12, 0.08);
  deuxCotes((l) => {
    let h = flanc(l),
      d = [
        [0.665, Y_CHASSIS],
        [4.65, Y_CHASSIS],
        [4.65, Y_CORNICHE],
        [0.687, Y_CORNICHE],
        [0.495, Y_PAREBRISE],
      ],
      u = [s, r].map((m) => retrait(m, 0.02));
    // Centrée là où chaque flanc est dégagé : les portes ouvertes à gauche, la petite fenêtre à droite.
    h.decal(l > 0 ? 8.5 : 10.25, 2.66, 5.4, 0.96, "enseigne", peindreEnseigne, { off: 0.045, res: 1024 });
    (h.plate("orange", d, { d: 0.04, off: -0.04, holes: u }),
      h.plate("interior", d, { d: 0.01, off: -0.052, holes: u }),
      h.pane(s, { mull: 1.38 }),
      h.pane(r, { mull: 2.97 }),
      h.plate(
        "stripe",
        [
          [0.55, Y_BANDE_BAS],
          [4.65, Y_BANDE_BAS],
          [4.65, Y_BANDE_HAUT],
          [0.518, Y_BANDE_HAUT],
        ],
        { d: 0.003 },
      ),
      h.plate(
        "orange",
        [
          [0.63, 0.94, 0.05],
          [1.16, 0.94],
          [1.26, 1.05],
          [4.65, 1.05],
          [4.65, Y_CHASSIS - 0.008],
          [0.63, Y_CHASSIS - 0.008],
        ],
        { d: 0.05, off: -0.04, bevel: 0.005 },
      ),
      h.plate(
        "orange",
        [
          [4.65, 1.14],
          [13.43, 1.14],
          [13.43, 1.375],
          [4.65, 1.375],
        ],
        { d: 0.05, off: -0.045, bevel: 0.005 },
      ),
      plaque(
        "orangeDk",
        repere([0, 0, l * 0.98 - 0.03], [1, 0, 0], [0, 1, 0]),
        [
          [3.6, 0.94],
          [5.65, 0.94],
          [6.1, 1.17],
          [7.75, 1.17],
          [8.15, 0.94],
          [13.43, 0.94],
          [13.8, 0.83],
          [14.4, 0.83],
          [14.4, 1.24],
          [13.8, 1.24],
          [13.43, 1.37],
          [3.6, 1.37],
        ],
        { d: 0.06 },
      ));
    let f = rect(5.53, 1.383, 13.43, Y_CORNICHE),
      g = l < 0 ? [rect(5.72, 1.8, 6.44, 3.16, 0.06), rect(6.6, 1.8, 7.32, 3.16, 0.06)] : [],
      M = [rect(7.56, 2.83, 8.86, 3.2), rect(9.03, 2.83, 10.33, 3.2)];
    (h.plate("orange", f, { d: 0.04, off: -0.04, holes: [...g, ...M] }),
      h.plate("under", f, { d: 0.01, off: -0.056, holes: g }),
      M.forEach((m) => {
        let _ = m[0][0],
          E = m[1][0];
        h.plate("dark", rect(_, 2.83, E, 3.2), { d: 0.005, off: -0.045 });
        for (let v = 0; v < 12; v++) {
          let y = 2.845 + v * 0.031;
          boite("orangeDk", _, E, y, y + 0.006, l * (DEMI_LARGEUR - 0.035), l * (DEMI_LARGEUR + 0.002), [l * 0.6, 0, 0]);
        }
        for (let v = 1; v < 6; v++) {
          let y = _ + ((E - _) * v) / 6;
          boite("orangeDk", y - 0.005, y + 0.005, 2.83, 3.2, l * (DEMI_LARGEUR - 0.02), l * (DEMI_LARGEUR - 0.008));
        }
      }),
      [7.45, 10.44].forEach((m) => {
        h.plate("dark", rect(m - 0.008, 1.383, m + 0.008, Y_CORNICHE), { d: 0.003 });
      }),
      l > 0
        ? h.plate("stripe", rect(5.53, Y_BANDE_BAS, 13.43, Y_BANDE_HAUT), { d: 0.0025 })
        : [
            [5.53, 5.72],
            [6.44, 6.6],
            [7.32, 13.43],
          ].forEach(([m, _]) => h.plate("stripe", rect(m, Y_BANDE_BAS, _, Y_BANDE_HAUT), { d: 0.0025 })),
      h.plate("orangeDk", rect(5.53, 1.373, 13.43, 1.385), { d: 0.012 }),
      [5.9, 7.2, 8.4, 9.9, 11.4, 12.9].forEach((m) => h.plate("dark", rect(m, 1.4, m + 0.05, 1.43), { d: 0.003 })),
      mainCourante(4.72, l),
      mainCourante(5.47, l),
      marchepied(4.86, 5.31, l, 1),
      gyrophare(4.8, 3.05, l * (DEMI_LARGEUR - 0.15)),
      volant(4.08, 1.17, l),
      porteLaterale(h, l, "porte_ar", 3.68, 4.42),
      l > 0 && porteLaterale(h, l, "porte_atelier", 11.35, 12.25),
      eclairage(2.45, 1, l),
      eclairage(12.55, 1.06, l),
      h.decal(0.92, 1.215, 0.44, 0.1, "ext2", plaqueTexte("Extr\xE9mit\xE9 2")),
      h.decal(1.47, 1.215, 0.46, 0.095, "uic", plaqueTexte("N\xB0 99 87 9 123 526 - 5")),
      h.decal(2, 1.215, 0.2, 0.11, "levage", picLevage),
      h.decal(0.88, 1.09, 0.2, 0.11, "rnote", picNote),
      h.decal(4.65 - 0.1, 1.72, 0.1, 0.2, "danger", picDanger),
      h.decal(4.65 - 0.12, 1.49, 0.15, 0.2, "extinct", picExtincteur),
      h.decal(3.72, 1.21, 0.15, 0.11, "tare", picLevage),
      h.decal(13.43 - 0.1, 3.12, 0.1, 0.2, "cat", picCatenaire),
      h.decal(13.43 - 0.1, 1.92, 0.1, 0.2, "danger", picDanger, { off: 0.006 }),
      h.decal(13.43 - 0.12, 1.68, 0.16, 0.22, "extinct", picExtincteur),
      h.decal(6.35, 1.115, 1.5, 0.05, "haz-h", hachures(24, false), { off: 0.012 }));
  });
  let c = -(DEMI_LARGEUR + 0.07);
  ([
    [5.53 + 0.1, 13.43 - 0.05],
    [1, 4.35],
  ].forEach(([l, h]) => {
    tuyauDroit(
      "orange",
      [
        [l, 1, c + 0.1],
        [l, 1.33, c],
        [h, 1.33, c],
        [h, 1, c + 0.1],
      ],
      0.033,
      10,
    );
    for (let u = 0; u < 4; u++)
      tuyauDroit(
        "orange",
        [
          [l + 0.08 + u * 0.035, 0.98, c + 0.1],
          [l + 0.08 + u * 0.035, 1.25 - u * 0.042, c],
          [h - 0.08 - u * 0.035, 1.25 - u * 0.042, c],
          [h - 0.08 - u * 0.035, 0.98, c + 0.1],
        ],
        0.011,
        6,
      );
    let d = Math.round((h - l) / 1.15);
    for (let u = 0; u <= d; u++) {
      let f = l + 0.25 + ((h - l - 0.5) * u) / d;
      boite("orange", f - 0.02, f + 0.02, 1.09, 1.385, c - 0.03, c + 0.05);
    }
  }),
    boite("orange", 4.65 - 0.03, 4.65, Y_CHASSIS, Y_CORNICHE, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    boite("orange", 5.53, 5.53 + 0.03, 1.38, Y_CORNICHE, -DEMI_LARGEUR + 0.04, -0.45),
    boite("orange", 5.53, 5.53 + 0.03, 1.38, Y_CORNICHE, 0.45, DEMI_LARGEUR - 0.04),
    boite("orange", 13.43 - 0.03, 13.43, 1.38, Y_CORNICHE, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    ouvre("porte_2", [13.43, 2.3, 0]),
    boite("orangeDk", 13.43 - 0.01, 13.43 + 0.012, 1.42, 3.2, -0.36, 0.36),
    ferme(),
    ouvre("porte_1", [4.65, 2.3, 0]),
    boite("orangeDk", 4.65 - 0.01, 4.65 + 0.012, 1.42, 3.2, -0.36, 0.36),
    ferme(),
    [4.65 + 0.03, 13.43 + 0.03].forEach((l) => cylindre("chrome", [l, 2.2, 0.24], [l, 2.2, 0.3], 0.015)),
    boite("under", 0.66, 13.43, 1.24, 1.305, -DEMI_LARGEUR + 0.05, DEMI_LARGEUR - 0.05),
    boite("under", 4.65, 5.53, 1.3, 1.375, -DEMI_LARGEUR + 0.02, DEMI_LARGEUR - 0.02),
    boite("interior", 10.4, 10.44, 1.38, Y_CORNICHE, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    deuxCotes((l) => boite("under", 1, 13.43, 0.96, 1.25, l * 0.42, l * 0.56)),
    [1.3, 4.6, 5.6, 8.2, 9.5, 11, 12.4].forEach((l) => boite("under", l, l + 0.1, 1, 1.25, -0.98, 0.98)),
    bloc("red", 5.75, 8, 1.42, 2.55, -0.95, 0.55, 0.03),
    boite("dark", 5.74, 5.76, 1.75, 2.35, -0.75, 0.1));
  for (let l = 0; l < 9; l++) boite("red", 5.73, 5.76, 1.78 + l * 0.065, 1.8 + l * 0.065, -0.75, 0.1);
  (bloc("red", 6.68, 7.22, 1.55, 2.42, -1, -0.94, 0.01),
    boite("light", 6.74, 6.84, 1.9, 2.36, -1.06, -1),
    boite("grey", 6.95, 7.12, 2.15, 2.28, -1.015, -1),
    tore("steel", repere([0, 0, -0.5], [1, 0, 0], [0, 1, 0]), 6.1, 2.6, 0.05, 0.012),
    tuyauDroit(
      "alu",
      [
        [6.9, 2.5, -0.7],
        [6.9, 3.05, -0.7],
        [6.7, 3.2, -0.95],
      ],
      0.05,
      14,
    ),
    bloc("orangeDk", 8.2, 10.35, 1.42, 2.72, -1.1, 1.1),
    deuxCotes((l) =>
      plaque(
        "orangeDk",
        repere([0, 0, l * 0.4 - 0.03], [1, 0, 0], [0, 1, 0]),
        [
          [13.43, 0.94],
          [13.8, 0.82],
          [14.4, 0.82],
          [14.95, 0.93],
          [15.62, 0.98, 0.05],
          [15.62, 1.18, 0.08],
          [14.4, 1.2],
          [13.43, 1.3],
        ],
        { d: 0.06 },
      ),
    ),
    cylindre("steel", [15.49, 1.08, -0.5], [15.49, 1.08, 0.5], 0.075, 0.075, 20),
    bloc("under", 7.8, 9.3, 0.52, 0.96, -0.55, 0.55, 0.03),
    bloc("under", 10.2, 13.2, 0.45, 0.95, -0.6, 0.6, 0.03),
    deuxCotes((l) => cylindre("under", [10.3, 0.72, l * 0.75], [13.1, 0.72, l * 0.75], 0.13, 0.13, 22)),
    faceCabine(-1, 0.64, 0.47, 0.662, false),
    bogie(3.17, false),
    [
      [1.47, 1],
      [4.98, -1],
      [8.97, -1],
      [9.98, 1],
      [13.98, 1],
    ].forEach(([l, h]) => diplory(l, h)),
    [
      [2.2, 0.9],
      [2.2, -0.9],
      [5, 0.9],
      [5, -0.9],
      [10.5, 0.9],
      [10.5, -0.9],
    ].forEach(([l, h]) => tore("orange", repere([0, 0, h], [1, 0, 0], [0, 1, 0]), l, Y_TOIT + 0.04, 0.045, 0.012)),
    ouvre("capot_ar", [7.25, 3.6, 0]),
    capotToit(5.9, 8.6, 0.75),
    ferme(),
    passerelle(),
    balayage());
}
function passerelle() {
  boite("orangeDk", 4.4, 13.5, Y_TOIT, Y_TOIT + 0.012, -0.35, 0.35);
}
function capotToit(i, t, e) {
  (hexaedre(
    "orange",
    [
      [i, 3.7 - 0.03, e],
      [i, 3.7 - 0.03, -e],
      [t, 3.7 - 0.03, -e],
      [t, 3.7 - 0.03, e],
    ],
    [
      [i, 3.7, e],
      [i, 3.7, -e],
      [t, 3.7, -e],
      [t, 3.7, e],
    ],
  ),
    hexaedre(
      "orange",
      [
        [i, 3.7, e],
        [i, 3.7, -e],
        [t, 3.7, -e],
        [t, 3.7, e],
      ],
      [
        [i + 0.5, 3.7 + 0.06, 0.04],
        [i + 0.5, 3.7 + 0.06, -0.04],
        [t - 0.5, 3.7 + 0.06, -0.04],
        [t - 0.5, 3.7 + 0.06, 0.04],
      ],
    ));
  let s = Math.round((t - i) / 0.95);
  for (let r = 0; r <= s; r++)
    deuxCotes((a) =>
      boite(
        "orange",
        i + 0.04 + ((t - i - 0.11) * r) / s,
        i + 0.07 + ((t - i - 0.11) * r) / s,
        Y_TOIT - 0.01,
        3.7 - 0.02,
        a * (e - 0.05),
        a * (e - 0.02),
      ),
    );
}
function balayage() {
  ouvre("balai", [6.18, 0.47, 0]);
  cylindre("black", [6.18, 0.47, -1.15], [6.18, 0.47, 1.15], 0.1, 0.1, 16);
  let e = alea(4);
  for (let n = 0; n < 620; n++) {
    let s = e() * 6.283,
      r = -1.1 + 2.2 * e(),
      a = 0.33 + e() * 0.03;
    cylindre(
      "black",
      [6.18 + 0.09 * Math.cos(s), 0.47 + 0.09 * Math.sin(s), r],
      [6.18 + a * Math.cos(s), 0.47 + a * Math.sin(s), r + (e() - 0.5) * 0.05],
      0.011,
      0.008,
      4,
    );
  }
  ferme();
  (deuxCotes((n) => {
    let s = flanc(n, 1.19);
    (s.plate(
      "orange",
      [
        [5.72, 0.5],
        [5.72, 0.82, 0.05],
        [5.98, 1.08, 0.05],
        [6.62, 1.08, 0.05],
        [6.74, 0.95, 0.04],
        [6.74, 0.5],
      ],
      { d: 0.03, bevel: 0.006, holes: [rect(6, 0.52, 6.36, 0.82, 0.1)] },
    ),
      cylindre("under", [6.18, 0.47 + 0.03, n * 1.1], [6.18, 0.47 + 0.03, n * 1.36], 0.1, 0.085, 20),
      cylindre("steel", [6.18, 0.47 + 0.03, n * 1.36], [6.18, 0.47 + 0.03, n * 1.38], 0.05, 0.05, 12),
      bloc("orange", 6.18 - 0.09, 6.18 + 0.11, 0.38, 0.62, n * 1.2, n * 1.28),
      plaque(
        "orange",
        repere([0, 0, n * 1.24], [Math.cos(-0.5), Math.sin(-0.5), 0], [Math.sin(0.5), Math.cos(0.5), 0]),
        [
          [4.95, 3.46],
          [5, 3.62],
          [5.55, 3.62],
          [5.55, 3.46],
        ],
        { d: 0.04 },
      ),
      flexible(
        "rubber",
        [
          [5.8, 1.02, n * 1.22],
          [5.95, 0.9, n * 1.36],
          [6.1, 0.72, n * 1.38],
          [6.18, 0.55, n * 1.36],
        ],
        0.03,
      ),
      flexible(
        "rubber",
        [
          [6, 1.06, n * 1.22],
          [6.2, 0.95, n * 1.38],
          [6.32, 0.72, n * 1.36],
          [6.25, 0.52, n * 1.34],
        ],
        0.024,
      ),
      s.decal(6.52, 0.85, 0.14, 0.14, "nohand", picMain, { off: 0.034 }),
      s.plate(
        "orange",
        [
          [6.86, 0.52],
          [6.86, 0.92, 0.03],
          [6.98, 1.02, 0.03],
          [7.44, 1.02, 0.03],
          [7.44, 0.52],
        ],
        { d: 0.12, off: -0.02, bevel: 0.008 },
      ),
      s.plate("grey", rect(6.88, 0.2, 7.42, 0.52), { d: 0.02, off: 0.04 }));
    for (let r = 0; r < 5; r++) sphere("steel", [6.95 + r * 0.1, 0.97, n * 1.29], 0.012, 6);
    if (
      (cylindre("steel", [5.45, 0.62, n * 1], [5.8, 0.74, n * 1], 0.025),
      boite("orange", 5.05, 5.6, 0.36, 0.44, n * 0.92, n * 1),
      boite("under", 5.55, 5.63, 0.1, 0.4, n * 0.92, n * 1),
      n < 0)
    )
      (bloc("orange", 9.35, 10.35, 0.28, 0.92, -0.72, -1.22),
        bloc("orange", 10.4, 11.3, 0.26, 0.92, -0.7, -1.16),
        s.decal(10.62, 0.74, 0.13, 0.13, "dgr", picDanger, { off: -0.02 }));
    else {
      (bloc("orange", 11.3, 12, 0.28, 0.7, 0.7, 1.2), bloc("orange", 12.04, 13.25, 0.26, 0.72, 0.68, 1.18));
      for (let r = 0; r < 4; r++)
        flexible(
          "rubber",
          [
            [9.4, 1, 1.12 - r * 0.03],
            [10.1, 0.8 - r * 0.05, 1.2 - r * 0.03],
            [11.4, 0.78 - r * 0.05, 1.22 - r * 0.03],
            [12.9, 1, 1.12 - r * 0.03],
          ],
          0.022,
        );
      ([9.5, 10.9].forEach((r) => boite("orange", r, r + 0.06, 0.62, 1.15, 1.1, 1.16)),
        s.decal(12.7, 0.5, 0.13, 0.13, "nohand", picMain, { off: -0.006 }));
    }
    for (let r = 0; r < 5; r++)
      (cylindre("grey", [8 + r * 0.1, 0.95, n * 1.06], [8 + r * 0.1, 1.1, n * 1.06], 0.032), sphere("steel", [8 + r * 0.1, 0.94, n * 1.06], 0.03, 8));
    tuyauDroit(
      "orange",
      [
        [8.4, 0.9, n * 1.05],
        [8.4, 0.55, n * 1.05],
        [9.3, 0.45, n * 1.05],
      ],
      0.035,
    );
  }),
    hexaedre(
      "orange",
      [
        [5.98, 1.06, -1.19],
        [5.98, 1.06, 1.19],
        [6.62, 1.06, 1.19],
        [6.62, 1.06, -1.19],
      ],
      [
        [5.99, 1.085, -1.19],
        [5.99, 1.085, 1.19],
        [6.61, 1.085, 1.19],
        [6.61, 1.085, -1.19],
      ],
    ),
    bloc("orange", 6.86, 7.44, 0.4, 1, -1.17, 1.17),
    boite("rubber", 6.72, 6.74, 0.1, 0.9, -1.17, 1.17));
}
function alea(i) {
  return () => {
    ((i |= 0), (i = (i + 1831565813) | 0));
    let t = Math.imul(i ^ (i >>> 15), 1 | i);
    return ((t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t), ((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
function caisseAvant() {
  (hexaedre(
    "orange",
    [
      [13.9, Y_CORNICHE, 1],
      [13.9, Y_CORNICHE, -1],
      [33.15, Y_CORNICHE, -1],
      [33.15, Y_CORNICHE, 1],
    ].map(([l, h, d]) => [l, h, d * (DEMI_LARGEUR + 0.025)]),
    [
      [13.8, Y_TOIT, 1],
      [13.8, Y_TOIT, -1],
      [33, Y_TOIT, -1],
      [33, Y_TOIT, 1],
    ].map(([l, h, d]) => [l, h, d * (DEMI_LARGEUR - 0.05)]),
  ),
    deuxCotes((l) => {
      let h = flanc(l),
        d = [
          [14.82, 1.362],
          [17, 1.362],
          [18.67, 2.38],
          [18.85, Y_CORNICHE],
          [14.82, Y_CORNICHE],
        ],
        u = rect(17.16, 2.34, 18.08, 3.15, 0.09);
      (h.plate("orange", d, { d: 0.04, off: -0.04, holes: [retrait(u, 0.02)] }),
        h.plate("interior", d, { d: 0.01, off: -0.052, holes: [retrait(u, 0.02)] }),
        h.pane(u),
        h.plate(
          "stripe",
          [
            [14.82, Y_BANDE_BAS],
            [17.96, Y_BANDE_BAS],
            [18.26, Y_BANDE_HAUT],
            [14.82, Y_BANDE_HAUT],
          ],
          { d: 0.0025 },
        ),
        h.plate(
          "orange",
          [
            [13.785, 1.04],
            [18.47, 1.04],
            [18.47, 1.9, 0.22],
            [20.5, 1.9, 0.22],
            [20.5, 1.02],
            [20.76, 1.02],
            [20.76, 1.87, 0.16],
            [24.12, 1.87, 0.02],
            [24.12, 0.695],
            [27.88, 0.695],
            [27.88, 1.04, 0.2],
            [29.68, 1.04],
            [29.68, 2.367],
            [18.42, 2.367, 0.15],
            [18.18, 2.18, 0.1],
            [17.02, 1.352],
            [13.785, 1.352],
          ],
          { d: 0.05, off: -0.042, bevel: 0.006 },
        ),
        h.plate(
          "stripe",
          [
            [18.02, Y_BANDE_BAS],
            [29.68, Y_BANDE_BAS],
            [29.68, Y_BANDE_HAUT],
            [18.24, Y_BANDE_HAUT],
          ],
          { d: 0.003, off: 0.008 },
        ));
      let f = (v, y = 0.035) => h.plate("orange", v, { d: 0.03, off: 0.004, holes: [retrait(v, y)], bevel: 0.005 });
      let trappe = (nom, v) => {
        let cx = v.reduce((q, p) => q + p[0], 0) / v.length,
          cy = v.reduce((q, p) => q + p[1], 0) / v.length;
        h.plate("dark", retrait(v, 0.05), { d: 0.003, off: 0.0095 });
        ouvre(`${nom}_${l > 0 ? "D" : "G"}`, [cx, cy, l * DEMI_LARGEUR]);
        (h.plate("orange", retrait(v, 0.02), { d: 0.012, off: 0.014 }), f(v));
        ferme();
      };
      (trappe("trappe_1", [
        [24.16, 0.73, 0.03],
        [27.5, 0.73, 0.03],
        [27.5, 1.84, 0.03],
        [24.16, 1.84, 0.03],
      ]),
        trappe("trappe_2", [
          [27.62, 1.16, 0.03],
          [29.58, 1.16, 0.03],
          [29.58, 1.84, 0.12],
          [27.62, 1.84, 0.03],
        ]),
        h.plate("orange", rect(18.9, 1.905, 29.68, 1.925), { d: 0.02, off: 0.004 }),
        h.plate("orange", rect(24.12, 0.695, 27.88, 0.72), { d: 0.04, off: 0.002 }),
        [
          [18.6, 2.27],
          [21.6, 2.03],
          [25.8, 2.03],
          [23.8, 2.27],
          [29.4, 2.27],
        ].forEach(([v, y], A) =>
          cylindre(
            "dark",
            [v, y, l * (DEMI_LARGEUR + 0.005)],
            [v, y, l * (DEMI_LARGEUR + 0.014)],
            A % 5 === 1 || A === 2 ? 0.038 : 0.018,
            void 0,
            16,
          ),
        ),
        h.decal(19.48, 1.935, 1.75, 0.05, "haz-h2", hachures(26, false), { off: 0.03 }),
        boite("orange", 18.62, 28.25, 2.79, 2.91, l * (DEMI_LARGEUR - 0.05), l * (DEMI_LARGEUR + 0.01)),
        boite("orangeDk", 18.6, 29.68, 2.36, 2.375, l * (DEMI_LARGEUR - 0.35), l * DEMI_LARGEUR),
        [19.05, 20.74, 22.1, 23.48, 23.95, 25.48, 26.92, 28.28].forEach((v) =>
          boite("orange", v - 0.04, v + 0.04, 2.367, Y_CORNICHE, l * (DEMI_LARGEUR - 0.13), l * (DEMI_LARGEUR - 0.05)),
        ),
        hexaedre(
          "orange",
          [
            [29.55, 2.367, l * (DEMI_LARGEUR - 0.05)],
            [29.66, 2.367, l * (DEMI_LARGEUR - 0.05)],
            [29.66, 2.367, l * (DEMI_LARGEUR - 0.15)],
            [29.55, 2.367, l * (DEMI_LARGEUR - 0.15)],
          ],
          [
            [29.86, Y_CORNICHE, l * (DEMI_LARGEUR - 0.05)],
            [29.97, Y_CORNICHE, l * (DEMI_LARGEUR - 0.05)],
            [29.97, Y_CORNICHE, l * (DEMI_LARGEUR - 0.15)],
            [29.86, Y_CORNICHE, l * (DEMI_LARGEUR - 0.15)],
          ],
        ));
      let g = l * (DEMI_LARGEUR + 0.06),
        M = l > 0 ? 28.1 : 29.3,
        m = (v, y, A, x) => {
          let p = (2.74 - y) * 0.62,
            S =
              l > 0
                ? [[17.12 + p, 1.62 - (2.74 - y) * 0.8 + 0.12, g]]
                : [
                    [17.12 + p, 1.5 + (y - 2.74) * 0.9 + 0.12, g],
                    [15.25, 1.5 + (y - 2.74) * 0.9 + 0.12, g],
                    [15.25, 1, g],
                  ];
          tuyauDroit("orange", [[M, y, g], [18.42 + p, y, g], ...S], v, x);
        };
      (m(0.035, 2.74, 0, 10), [2.67, 2.62, 2.57, 2.52, 2.47].forEach((v) => m(0.013, v, 0, 6)));
      for (let v = 18.9; v < M; v += 1.18)
        (boite("orange", v - 0.02, v + 0.02, 2.42, 2.8, g - l * 0.035, g + l * 0.03),
          boite("orange", v - 0.02, v + 0.02, 2.37, 2.45, g - l * 0.06, g));
      ([0.25, 0.6, 0.92].forEach((v) => {
        let y = 18.5 - v * 1.22,
          A = 2.56 - v * 1.08,
          x = repere([y, A, g - 0.03], [0.75, 0.66, 0], [-0.66, 0.75, 0]);
        plaque("orange", x, rect(-0.02, -0.17, 0.02, 0.2), { d: 0.06 });
      }),
        [
          [23.6, 0.5],
          [25.35, 0.35],
          [25.5, 0.4],
        ].forEach(([v, y], A) => {
          for (let x = 0; x < 3; x++)
            flexible(
              "rubber",
              [
                [v - 0.25 + x * 0.05, 3.05, l * (DEMI_LARGEUR - 0.3)],
                [v + x * 0.04, 3, l * (DEMI_LARGEUR - 0.02)],
                [v + 0.08 + x * 0.04, 2.8, l * (DEMI_LARGEUR + 0.05)],
                [v + 0.1 + x * 0.04, 2.45 - 0, l * (DEMI_LARGEUR + 0.02)],
              ],
              0.021,
            );
        }),
        mainCourante(13.96, l),
        mainCourante(14.61, l),
        marchepied(14.08, 14.51, l, l > 0 ? -1 : 1),
        mainCourante(29.8, l, 1.25, 2.4),
        mainCourante(30.47, l, 1.25, 2.45, "black"),
        marchepied(29.89, 30.33, l, 1),
        gardeCorps(13.8, 13.98, l * (DEMI_LARGEUR - 0.02)),
        gyrophare(14.7, 3.02, l * (DEMI_LARGEUR - 0.15)),
        gyrophare(30.25, 3.05, l * (DEMI_LARGEUR - 0.15)));
      let _ = [
          [30.37, Y_CHASSIS],
          [33.145, Y_CHASSIS],
          [33.295, Y_PAREBRISE],
          [33.105, Y_CORNICHE],
          [30.37, Y_CORNICHE],
        ],
        E = [
          [31.88, 2.33, 0.08],
          [33.02, 2.33, 0.08],
          [32.9, 3.13, 0.08],
          [31.88, 3.13, 0.08],
        ];
      (h.plate("orange", _, { d: 0.04, off: -0.04, holes: [retrait(E, 0.02)] }),
        h.plate("interior", _, { d: 0.01, off: -0.052, holes: [retrait(E, 0.02)] }),
        h.pane(E, { mull: 32.45, frameMat: "alu" }),
        h.plate(
          "stripe",
          [
            [30.37, Y_BANDE_BAS],
            [33.247, Y_BANDE_BAS],
            [33.276, Y_BANDE_HAUT],
            [30.37, Y_BANDE_HAUT],
          ],
          { d: 0.003 },
        ),
        h.plate(
          "orange",
          [
            [30.37, 1.04],
            [32.8, 1.04],
            [33.03, 0.94, 0.03],
            [33.18, 0.94],
            [33.18, Y_CHASSIS - 0.008],
            [30.37, Y_CHASSIS - 0.008],
          ],
          { d: 0.05, off: -0.04, bevel: 0.005 },
        ),
        bloc("orange", 31.52, 31.74, 2.62, 2.92, l * DEMI_LARGEUR, l * (DEMI_LARGEUR + 0.05)),
        eclairage(31.9, 1.12, l),
        eclairage(28.55, 0.98, l),
        eclairage(23.75, 1.8, l, 0.5),
        l > 0
          ? (bloc("orange", 24.83, 25.43, 0.42, 0.7, 0.85, 1.22),
            bloc("orange", 25.57, 26.35, 0.36, 0.7, 0.85, 1.24),
            h.decal(25.13, 0.55, 0.13, 0.12, "ld", plaqueTexte("L/D"), { off: -0.045 }),
            h.decal(25.82, 0.55, 0.13, 0.14, "dgr", picDanger, { off: -0.024 }),
            h.decal(26.12, 0.55, 0.13, 0.13, "nohand", picMain, { off: -0.024 }),
            cylindre("orange", [26.95, 0.52, 0.95], [27.95, 0.52, 0.95], 0.17, 0.17, 28),
            [26.95, 27.95].forEach((v, y) => {
              let A = new THREE.SphereGeometry(0.17, 24, 12);
              (A.scale(0.45, 1, 1), A.translate(v, 0.52, 0.95), ajouter("orange", A));
            }))
          : (bloc("orange", 21.95, 24.1, 0.72, 1.84, -0.75, -1.24),
            h.decal(23.9, 0.85, 0.1, 0.12, "ld", plaqueTexte("L/D"), { off: -0.02 }),
            cylindre("orange", [25.6, 0.5, -0.9], [27.4, 0.5, -0.9], 0.19, 0.19, 28),
            [25.6, 27.4].forEach((v) => {
              let y = new THREE.SphereGeometry(0.19, 24, 12);
              (y.scale(0.45, 1, 1), y.translate(v, 0.5, -0.9), ajouter("orange", y));
            })),
        porteLaterale(h, l, "porte_av", 30.78, 31.44),
        ouvre(`trappe_1_${l > 0 ? "D" : "G"}`),
        h.decal(
          l > 0 ? 25.84 : 26.45,
          1.34,
          1.24,
          0.3,
          "n108",
          lettrage("108-32U", "#1a1a1a", 'bold 200px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'),
          { res: 1e3, off: 0.029 },
        ),
        ferme(),
        h.decal(30.37 + 0.13, 1.72, 0.1, 0.2, "danger", picDanger),
        h.decal(30.37 + 0.28, 1.48, 0.16, 0.2, "extinct", picExtincteur),
        h.decal(32.78, 1.37, 0.44, 0.09, "ext1", plaqueTexte("Extr\xE9mit\xE9 1")),
        h.decal(31.4, 1.37, 0.46, 0.08, "uic", plaqueTexte("N\xB0 99 87 9 123 526 - 5")),
        h.decal(29.4, 1.12, 0.2, 0.1, "levage", picLevage, { off: 0.014 }),
        h.decal(14.82 + 0.1, 3.14, 0.1, 0.2, "cat", picCatenaire),
        h.decal(14.82 + 0.16, 1.75, 0.1, 0.22, "danger", picDanger),
        h.decal(14.82 + 0.34, 1.75, 0.17, 0.22, "extinct", picExtincteur),
        h.decal(14.82 + 0.56, 1.75, 0.19, 0.2, "secours", picSecours),
        h.decal(16, 1.68, 0.24, 0.42, "notice", picNotice),
        h.decal(16.27, 1.65, 0.24, 0.38, "notice", picNotice),
        h.decal(15.02, 1.48, 0.3, 0.24, "grille", (v, y, A) => {
          (fond(v, y, A, "#8fa39a"), (v.strokeStyle = "#5c6b66"));
          for (let x = 0; x < 9; x++) (v.strokeRect((x * y) / 8, 0, 0, A), v.strokeRect(0, (x * A) / 8, y, 0));
        }),
        h.decal(15.5, 1.48, 0.22, 0.18, "plq", (v, y, A) => {
          (fond(v, y, A, "#17181a"),
            texte(v, "108-32U", y * 0.2, A * 0.35, y * 0.6, A * 0.3, "#ddd"));
        }),
        h.decal(
          18.05,
          1.3,
          0.46,
          0.13,
          "dimn",
          (v, y, A) => {
            (fond(v, y, A, "#f3f3ee"), texte(v, "Longueur 33,79 m", y * 0.1, A * 0.3, y * 0.8, A * 0.4, "#111"));
          },
          { off: 0.014 },
        ),
        h.decal(19.6, 2.04, 0.14, 0.14, "nohand", picMain, { off: 0.013 }),
        h.decal(19.32, 2.05, 0.13, 0.12, "rnote", picNote, { off: 0.013 }),
        h.decal(
          20.98,
          2.03,
          0.34,
          0.13,
          l > 0 ? "sensD" : "sensG",
          (v, y, A) => {
            (fond(v, y, A, "#f3f3ee"),
              texte(v, "Sens de travail", y * 0.08, A * 0.12, y * 0.8, A * 0.32, "#111"),
              v.save(),
              l < 0 && (v.translate(y, 0), v.scale(-1, 1)),
              (v.fillStyle = "#111"),
              v.fillRect(y * 0.1, A * 0.66, y * 0.66, A * 0.1),
              v.beginPath(),
              v.moveTo(y * 0.74, A * 0.5),
              v.lineTo(y * 0.94, A * 0.71),
              v.lineTo(y * 0.74, A * 0.92),
              v.fill(),
              v.restore());
          },
          { off: 0.013 },
        ));
    }),
    boite("under", 13.8, 18.4, 1.08, 1.345, -DEMI_LARGEUR + 0.02, DEMI_LARGEUR - 0.02),
    boite("orange", 14.82, 14.82 + 0.03, 1.35, Y_CORNICHE, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    ouvre("porte_3", [14.82, 2.3, 0]),
    boite("orangeDk", 14.82 - 0.012, 14.82, 1.4, 3.2, -0.38, 0.38),
    ferme(),
    cylindre("chrome", [14.82 - 0.04, 2.2, 0.26], [14.82 - 0.04, 2.2, 0.33], 0.015),
    boite("orangeDk", 18.45, 18.5, 1.05, 2.1, -DEMI_LARGEUR + 0.02, DEMI_LARGEUR - 0.02));
  let s = repere([18.67, 2.38, 0], [0, 0, -1], [0.18, 0.93, 0]);
  vitre(s, rect(-1.15, 0.02, 1.15, 0.86, 0.06), { frameMat: "orangeDk", w: 0.06 });
  let r = repere([18, 1.4, 0], [0, 0, -1], [0.63, 0.95, 0]);
  (vitre(r, rect(-1.12, 0.02, 1.12, 1.1, 0.05), { frameMat: "orangeDk", w: 0.06 }),
    bloc("seat", 16.7, 17.2, 1.78, 1.9, -0.25, 0.25, 0.03),
    bloc("seat", 16.62, 16.75, 1.86, 2.65, -0.25, 0.25, 0.03),
    cylindre("black", [16.95, 1.36, 0], [16.95, 1.8, 0], 0.07),
    deuxCotes((l) => {
      (boite("interior", 16.9, 17.6, 1.36, 2.1, l * 0.75, l * 1.1), boite("black", 16.92, 17.58, 2.1, 2.14, l * 0.73, l * 1.12));
    }),
    deuxCotes((l) => boite("orangeDk", 18.5, 29.68, 1.93, 2.34, l * 0.82, l * 1.22)),
    boite("under", 18.5, 29.68, 2.3, 2.36, -DEMI_LARGEUR + 0.06, DEMI_LARGEUR - 0.06),
    boite("orange", 18.5, 24.1, 1.95, 2.3, -0.16, 0.16),
    deuxCotes((l) => {
      (boite("orangeDk", 20.52, 20.75, 1, 1.95, l * 0.86, l * 1.22), boite("orangeDk", 24.08, 24.12, 0.72, 1.95, l * 0.3, l * 1.22));
    }),
    boite("orangeDk", 24.12, 27.86, 0.7, 0.74, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    boite("orangeDk", 27.84, 27.87, 0.72, 1.2, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    boite("under", 27.8, 33.1, 1.05, 1.28, -DEMI_LARGEUR + 0.05, DEMI_LARGEUR - 0.05),
    boite("under", 30.37, 33.16, 1.26, 1.305, -DEMI_LARGEUR + 0.05, DEMI_LARGEUR - 0.05),
    boite("orange", 29.68 - 0.03, 29.68, 1.1, 2.367, -DEMI_LARGEUR + 0.02, DEMI_LARGEUR - 0.02),
    boite("orange", 30.37, 30.37 + 0.03, Y_CHASSIS, Y_CORNICHE, -DEMI_LARGEUR + 0.04, DEMI_LARGEUR - 0.04),
    ouvre("porte_4", [30.37, 2.3, 0]),
    boite("orangeDk", 30.37 - 0.012, 30.37, 1.4, 3.2, -0.38, 0.38),
    ferme(),
    [18.62, 24].forEach((l) => boite("under", l, l + 0.1, 1.95, 2.3, -1.2, 1.2)),
    bloc("under", 25.6, 27.6, 2.36, 3, -0.42, 0.42, 0.04),
    bloc("grey", 25.8, 27.4, 2.98, 3.12, -0.22, 0.22, 0.03));
  for (let l = 0; l < 5; l++) deuxCotes((h) => cylindre("steel", [25.95 + l * 0.32, 2.9, h * 0.42], [25.95 + l * 0.32, 2.9, h * 0.5], 0.07));
  bloc("orange", 26.95, 28.2, 2.4, 3.22, 0.72, 1.02);
  for (let l = 0; l < 10; l++) boite("dark", 27.2, 27.75, 2.62 + l * 0.05, 2.65 + l * 0.05, 1, 1.03);
  (bloc("orange", 27.3, 29.5, 2.4, 3.22, -1, -0.72),
    bloc("under", 28.1, 28.5, 2.4, 3.25, -0.65, 0.65),
    cylindre("steel", [28.5, 2.85, 0], [28.55, 2.85, 0], 0.38, 0.38, 28),
    bloc("grey", 19.2, 21.2, 2.37, 2.95, -0.6, 0.6, 0.03),
    bloc("orangeDk", 21.6, 23.2, 2.37, 3.1, -0.8, 0.8, 0.02),
    bloc("under", 23.7, 25.1, 2.37, 2.86, -0.7, 0.7, 0.03),
    [19.5, 20.1, 20.7].forEach((l) => cylindre("orange", [l, 2.9, 0.3], [l, 3.12, 0.3], 0.09)));
  for (let l = 0; l < 7; l++)
    deuxCotes((h) =>
      flexible(
        "rubber",
        [
          [18.95, 3.12 - l * 0.03, h * (0.7 + l * 0.05)],
          [21, 3 - l * 0.03, h * (0.75 + l * 0.05)],
          [23.5, 3.14 - l * 0.03, h * (0.7 + l * 0.05)],
          [26, 3.05 - l * 0.03, h * (0.75 + l * 0.04)],
        ],
        0.02,
      ),
    );
  (boite("dark", 18.95, 29.5, 2.36, 3.3, -0.02, 0.02),
    boite("dark", 18.95, 29.6, 3.285, 3.305, -DEMI_LARGEUR + 0.1, DEMI_LARGEUR - 0.1),
    deuxCotes((l) => {
      (bloc("under", 19, 21.4, 2.9, 3.2, l * 0.05, l * 0.55, 0.02),
        bloc("orangeDk", 24.2, 25.4, 2.4, 3.15, l * 0.1, l * 0.5, 0.02),
        tuyauDroit(
          "steel",
          [
            [19, 2.5, l * 0.75],
            [23.6, 2.5, l * 0.75],
            [23.6, 2.7, l * 0.75],
            [27, 2.7, l * 0.75],
          ],
          0.03,
        ));
    }),
    bloc("under", 20.95, 21.9, 1.35, 1.92, -0.55, 0.55, 0.02),
    bloc("under", 22.45, 24, 1.33, 1.92, -0.7, 0.7, 0.02),
    bloc("under", 22.9, 24.05, 0.75, 1.05, -0.6, 0.6, 0.02));
  for (let l = 0; l < 6; l++) deuxCotes((h) => cylindre("steel", [21.05 + l * 0.15, 1.62, h * 0.55], [21.05 + l * 0.15, 1.62, h * 0.63], 0.035));
  bloc("orange", 28.3, 29.52, 2.42, 3, 0.85, DEMI_LARGEUR + 0.02);
  let a = repere([0, 0, DEMI_LARGEUR + 0.02], [1, 0, 0], [0, 1, 0]),
    o = rect(28.36, 2.48, 28.84, 2.94, 0.03);
  (plaque("orangeDk", a, o, { d: 0.012 }), tore("dark", a, 28.6, 2.71, 0.2, 0.012, 0.014));
  for (let l = 1; l < 6; l++) tore("dark", a, 28.6, 2.71, 0.2 - l * 0.032, 0.005, 0.014);
  (cylindre("dark", [28.6, 2.71, DEMI_LARGEUR + 0.03], [28.6, 2.71, DEMI_LARGEUR + 0.038], 0.19, 0.19, 28),
    ouvre("capot_av", [25.66, 3.6, 0]),
    capotToit(23.72, 27.6, 0.85),
    ferme(),
    ouvre("echappement", [28, 3.6, 0.25]),
    cylindre("alu", [28, Y_TOIT - 0.05, 0.25], [28, 3.98, 0.25], 0.1, 0.1, 24),
    cylindre("alu", [27.95, 3.96, 0.25], [28.13, 4.1, 0.25], 0.115, 0.115, 20),
    ferme(),
    [
      [18.4, 0.9],
      [18.4, -0.9],
      [31.2, 0.9],
      [31.2, -0.9],
    ].forEach(([l, h]) => tore("orange", repere([0, 0, h], [1, 0, 0], [0, 1, 0]), l, Y_TOIT + 0.04, 0.045, 0.012)),
    gyrophare(29.2, Y_TOIT + 0.1, -0.7),
    faceCabine(1, 33.17, 33.32, 33.13, true),
    bogie(16.97, true),
    bogie(29.57, true),
    [
      [14.99, 1],
      [21.14, 1],
      [31.57, -1],
    ].forEach(([l, h]) => diplory(l, h)),
    [16.97, 20.01, 29.57].forEach(palpeur),
    bloc("under", 25.45, 25.87, 0.38, 0.72, -0.25, 0.25, 0.03));
  let c = (l, h, d, u) => {
    (cylindre("steel", [l + 0.12, h, 0], [d - 0.12, u, 0], 0.05, 0.05, 16),
      cylindre("under", [l, h, 0], [l + 0.14, h, 0], 0.085, 0.07, 16),
      cylindre("under", [d - 0.14, u, 0], [d, u, 0], 0.07, 0.085, 16));
  };
  (c(25.9, 0.58, 27, 0.5),
    bloc("under", 27, 27.16, 0.36, 0.72, -0.13, 0.13),
    c(27.2, 0.5, 28.45, 0.48),
    flexiblesInter(),
    groupesBourrage(),
    relevageDressage(),
    charrues());
}
function flexiblesInter() {
  for (let i = 0; i < 4; i++) {
    let t = 1.6 - i * 0.055;
    (flexible(
      "rubber",
      [
        [17.2, t, DEMI_LARGEUR + 0.06],
        [16.95, t - 0.02, DEMI_LARGEUR + 0.08],
        [16.65, 1.36 - i * 0.03, DEMI_LARGEUR + 0.07],
        [16, 1.24 - i * 0.04, DEMI_LARGEUR + 0.06],
        [14.9, 1.22 - i * 0.04, DEMI_LARGEUR + 0.05],
      ],
      0.026,
      32,
    ),
      cylindre("chrome", [17.12, t, DEMI_LARGEUR + 0.06], [17.2, t, DEMI_LARGEUR + 0.06], 0.03));
  }
  deuxCotes((i) => {
    for (let t = 0; t < 4; t++)
      flexible(
        "rubber",
        [
          [13.35, 1.02, i * (0.95 + t * 0.05)],
          [13.5, 0.62 - t * 0.04, i * (1 + t * 0.05)],
          [13.72, 0.45 - t * 0.04, i * (1 + t * 0.05)],
          [13.95, 0.66 - t * 0.03, i * (1 + t * 0.05)],
          [14.05, 1.06, i * (0.95 + t * 0.05)],
        ],
        0.028,
        32,
      );
  });
}
function groupesBourrage() {
  let i = COTES.tamp;
  (deuxCotes((t) => {
    let e = t * 1.13,
      n = (s, r, a = 0.05) => {
        let o = [r[0] - s[0], r[1] - s[1]],
          c = Math.hypot(...o);
        plaque("orange", repere([s[0], s[1], e - 0.03], [o[0], o[1], 0], [-o[1], o[0], 0]), rect(0, -a, c, a), { d: 0.06, bevel: 0.006 });
      };
    (n([18.6, 1.08], [18.88, 0.36]),
      n([18.88, 0.37], [20.48, 0.37], 0.035),
      n([20.48, 0.36], [20.73, 1.1]),
      n([18.6, 1.1], [18.98, 1.88]),
      n([20.73, 1.1], [20.38, 1.88]),
      [
        [18.6, 1.09],
        [20.73, 1.11],
      ].forEach(([s, r]) => {
        (cylindre("orange", [s, r, e - 0.05], [s, r, e + 0.05], 0.11, 0.11, 24),
          cylindre("steel", [s, r, e - 0.06], [s, r, e + 0.06], 0.035, 0.035, 12));
      }));
  }),
    [18.88, 20.48].forEach((t) => boite("orange", t - 0.04, t + 0.04, 0.33, 0.41, -1.13, 1.13)),
    deuxCotes((t) => {
      let e = t * 0.752;
      ([-0.12, 0.12].forEach((r) => {
        (cylindre("chrome", [i + r, 0.55, e], [i + r, 2.15, e], 0.042, 0.042, 20),
          cylindre("under", [i + r, 0.43, e], [i + r, 0.55, e], 0.08, 0.08, 18));
      }),
        cylindre("orange", [i, 1.72, e], [i, 2.2, e], 0.085, 0.085, 24));
      let cote = t > 0 ? "D" : "G";
      ouvre(`bourroir_${cote}`, [i, 1.3, e]);
      cylindre("chrome", [i, 1.6, e], [i, 2.55, e], 0.055, 0.055, 18);
      let n = repere([0, 0, e - 0.27], [1, 0, 0], [0, 1, 0]);
      plaque(
        "orange",
        n,
        [
          [i - 0.24, 1.1],
          [i - 0.24, 1.55],
          [i - 0.15, 1.68],
          [i + 0.15, 1.68],
          [i + 0.24, 1.55],
          [i + 0.24, 1.1],
          [i + 0.12, 0.92],
          [i - 0.12, 0.92],
        ],
        { d: 0.54, bevel: 0.02 },
      );
      let s = repere([0, 0, e + t * 0.272], [t, 0, 0], [0, 1, 0]);
      (decal(s, t * i, 1.36, 0.16, 0.4, "haz-t", hachures(6, true), { off: 0.006 }),
        deuxCotes((r) =>
          [
            [-0.17, 1.18],
            [0.17, 1.18],
            [-0.17, 1.52],
            [0.17, 1.52],
          ].forEach(([a, o]) => cylindre("steel", [i + a, o, e + r * 0.27], [i + a, o, e + r * 0.285], 0.02, 0.02, 6)),
        ),
        deuxCotes((r) => cylindre("orange", [i + r * 0.1, 1.62, e], [i + r * 0.1, 1.74, e], 0.1, 0.1, 20)),
        deuxCotes((r) => {
          let a = e + r * 0.235,
            o = repere([0, 0, a - 0.05], [1, 0, 0], [0, 1, 0]);
          deuxCotes((c) => {
            let l = (d) => i + c * d,
              h = (d, u, f = {}) =>
                plaque(
                  d,
                  o,
                  u.map(([g, M, m]) => [l(g), M, m]),
                  { d: 0.1, bevel: 0.01, ...f },
                );
            // outils : porte-burin, burin conique cylindre palette, de chaque côté du bras
            let outils = (f, g) =>
              deuxCotes((d) => {
                let u = a + d * 0.066,
                  m = l(g);
                (cylindre("steel", [l(f), 0.56, u], [l(f), 0.72, u], 0.044, 0.048, 14),
                  cylindre("tine", [m, 0.36, u], [l(f), 0.6, u], 0.023, 0.036, 12));
                hexaedre(
                  "tine",
                  [
                    [m - 0.008, 0.25, u - 0.055],
                    [m + 0.008, 0.25, u - 0.055],
                    [m + 0.008, 0.25, u + 0.055],
                    [m - 0.008, 0.25, u + 0.055],
                  ],
                  [
                    [m - 0.016, 0.4, u - 0.036],
                    [m + 0.016, 0.4, u - 0.036],
                    [m + 0.016, 0.4, u + 0.036],
                    [m - 0.016, 0.4, u + 0.036],
                  ],
                );
              });
            let sens = c > 0 ? "av" : "ar";
            ouvre(`bras_${cote}_${sens}_ext`, [l(0.65), 1, e]);
            (h("orange", [
              [0.55, 1.56, 0.04],
              [0.69, 1.56, 0.04],
              [0.74, 1, 0.06],
              [0.74, 0.62],
              [0.6, 0.62],
              [0.56, 1, 0.06],
            ]),
              cylindre("steel", [l(0.65), 1, a - 0.08], [l(0.65), 1, a + 0.08], 0.05, 0.05, 18),
              cylindre("steel", [l(0.62), 1.5, a - 0.075], [l(0.62), 1.5, a + 0.075], 0.035, 0.035, 14),
              cylindre("chrome", [l(0.24), 1.432, a], [l(0.6), 1.5, a], 0.028),
              outils(0.665, 0.69));
            ferme();
            ouvre(`bras_${cote}_${sens}_int`, [l(0.127), 0.92, e]);
            (h("orange", [
              [0.02, 0.98, 0.03],
              [0.2, 1.02, 0.05],
              [0.17, 0.8, 0.05],
              [0.1, 0.56],
              [0.015, 0.56],
              [0.015, 0.78, 0.03],
            ]),
              cylindre("steel", [l(0.127), 0.92, a - 0.08], [l(0.127), 0.92, a + 0.08], 0.04, 0.04, 16),
              outils(0.058, 0.032));
            ferme();
            (cylindre("orange", [l(0.18), 1.42, a], [l(0.42), 1.47, a], 0.058, 0.058, 18),
              cylindre("steel", [l(0.41), 1.468, a], [l(0.44), 1.474, a], 0.064, 0.064, 18),
              h(
                "orange",
                [
                  [0.2, 1.1],
                  [0.24, 1.12],
                  [0.62, 1.06],
                  [0.62, 0.98],
                  [0.2, 1],
                ],
                { d: 0.05 },
              ));
          });
        }));
      ferme();
      for (let r = 0; r < 5; r++)
        flexible(
          "rubber",
          [
            [18.75 + r * 0.06, 1.85, e + t * 0.3],
            [19.1 + r * 0.05, 1.66 - r * 0.02, e + t * 0.36],
            [19.5, 1.7 + r * 0.02, e + t * 0.3],
          ],
          0.017,
        );
      for (let r = 0; r < 4; r++)
        flexible(
          "rubber",
          [
            [20.4 - r * 0.05, 1.86, e + t * 0.3],
            [20.15, 1.68 - r * 0.02, e + t * 0.35],
            [19.85, 1.68 + r * 0.02, e + t * 0.28],
          ],
          0.017,
        );
    }),
    boite("orangeDk", i - 0.3, i + 0.3, 1.8, 1.95, -1.1, 1.1));
}
function relevageDressage() {
  (deuxCotes((e) => {
    let n = e * 0.752;
    ouvre(`relevage_${e > 0 ? "D" : "G"}`, [22.2, 0.7, n]);
    (plaque(
      "orange",
      repere([0, 0, e * 1 - 0.04], [1, 0, 0], [0, 1, 0]),
      [
        [21.52 + 0.08, 0.45, 0.04],
        [22.95 - 0.08, 0.45, 0.04],
        [22.95 - 0.02, 0.7, 0.05],
        [22.95 - 0.02, 0.98, 0.04],
        [21.52 + 0.5, 0.98, 0.04],
        [21.52 + 0.38, 0.62, 0.05],
        [21.52 + 0.08, 0.6, 0.03],
      ],
      { d: 0.08, bevel: 0.01 },
    ),
      [21.67, 22.66].forEach((s) => {
        (deuxCotes((r) => {
          (cylindre("orange", [s, 0.2, n + r * 0.12], [s, 0.6, n + r * 0.12], 0.075, 0.075, 20),
            cylindre("steel", [s, 0.09, n + r * 0.115], [s, 0.16, n + r * 0.115], 0.1, 0.085, 24),
            cylindre("steel", [s, 0.6, n + r * 0.12], [s, 0.64, n + r * 0.12], 0.085, 0.085, 20));
        }),
          bloc("orange", s - 0.1, s + 0.1, 0.42, 0.56, n - 0.24, n + 0.24));
      }),
      [21.9, 22.43].forEach((s) => {
        tournage(
          "steel",
          [
            [0, 0.05],
            [0.09, 0.05],
            [0.09, -0.03],
            [0.115, -0.035],
            [0.115, -0.055],
            [0, -0.055],
          ],
          repereRoue(s, 0.1, n, e),
          32,
        );
      }),
      boite("orange", 21.75, 22.58, 0.2, 0.3, e * 0.98, e * 1.06),
      cylindre("orange", [22.16, 1.18, e * 0.98], [22.12, 1.9, e * 0.92], 0.075, 0.075, 24),
      cylindre("chrome", [22.18, 0.86, e * 1], [22.16, 1.18, e * 0.98], 0.04, 0.04, 18),
      cylindre("steel", [22.15, 1.16, e * 0.982], [22.15, 1.22, e * 0.978], 0.085, 0.085, 22),
      cylindre("orange", [22.18, 0.72, e * 0.3], [22.18, 0.72, e * 0.78], 0.06, 0.06, 20),
      cylindre("chrome", [22.18, 0.72, e * 0.1], [22.18, 0.72, e * 0.3], 0.032),
      boite("orange", 22.96, 23.1, 0.22, 1.92, e * 1.02, e * 1.16),
      plaque(
        "orange",
        repere([0, 0, e * 1.1 - 0.03], [1, 0, 0], [0, 1, 0]),
        [
          [22.98, 0.2],
          [23.24, 0.2],
          [23.24, 0.7],
          [22.98, 0.7],
        ],
        { d: 0.06, bevel: 0.006 },
      ));
    for (let s = 0; s < 4; s++)
      flexible(
        "rubber",
        [
          [21, 1.8 - s * 0.03, e * (1 + s * 0.03)],
          [21.4, 1.35 - s * 0.05, e * (1.08 + s * 0.02)],
          [21.8, 0.95 - s * 0.05, e * (1.1 + s * 0.02)],
          [22.4, 1.02 - s * 0.05, e * (1.08 + s * 0.02)],
        ],
        0.018,
        28,
      );
    if (e > 0) {
      (cylindre("black", [23.12, 1, 0.85], [24.1, 1, 0.85], 0.16, 0.16, 28),
        cylindre("orange", [23.1, 0.76, 1.02], [24.12, 0.76, 1.02], 0.045),
        cylindre("orange", [22.6, 1.42, 1], [24.1, 1.42, 1], 0.05),
        bloc("grey", 20.95, 21.2, 1.35, 1.62, 1, 1.14));
      for (let s = 0; s < 3; s++) cylindre("grey", [21 + s * 0.08, 1.22, 1.07], [21 + s * 0.08, 1.35, 1.07], 0.03);
    }
    ferme();
  }),
    bloc("orange", 21.95, 22.42, 0.6, 0.86, -0.98, 0.98),
    bloc("orangeDk", 20.85, 24.1, 1.05, 1.32, -0.14, 0.14),
    cylindre("orange", [22.18, 1.2, -0.98], [22.18, 1.2, 0.98], 0.05));
}
function charrues() {
  deuxCotes((i) => {
    ouvre(`charrue_${i > 0 ? "D" : "G"}`, [24, 0.4, i]);
    let t = repere([23.35, 0.24, i * 1.12], [0.78, -0.13, -i * 0.62], [0, 1, 0]);
    (plaque(
      "grey",
      t,
      [
        [0, -0.02],
        [0.95, -0.02],
        [0.95, 0.22, 0.05],
        [0, 0.26, 0.03],
      ],
      { d: 0.025, off: -0.012 },
    ),
      tuyauDroit(
        "orange",
        [
          [23.75, 0.28, i * 0.85],
          [24.35, 0.4, i * 0.95],
          [24.72, 0.68, i * 0.95],
        ],
        0.045,
        12,
      ),
      cylindre("orange", [24.1, 0.56, i * 0.85], [24.6, 0.6, i * 0.85], 0.05, 0.05, 18),
      cylindre("chrome", [23.82, 0.36, i * 0.85], [24.1, 0.56, i * 0.85], 0.024),
      plaque(
        "orange",
        repere([0, 0, i * 0.95 - 0.03], [1, 0, 0], [0, 1, 0]),
        [
          [24.55, 0.36],
          [24.72, 0.36],
          [24.8, 0.72],
          [24.4, 0.72],
        ],
        { d: 0.06 },
      ));
    ferme();
  });
}

export { materiaux, COTES, inscrire };

/** Coupe les triangles dont une arête dépasse `max` : la tôle peut alors onduler sans que les bandes et les plaques la traversent. */
function affiner(geo, max = 0.55) {
  if (geo.index) geo = geo.toNonIndexed();
  const noms = ["position", "normal", "uv"],
    tailles = [3, 3, 2],
    src = noms.map((n) => geo.attributes[n].array),
    lire = (i) => noms.map((_, k) => Array.from(src[k].subarray(i * tailles[k], (i + 1) * tailles[k]))),
    milieu = (a, b) => a.map((v, k) => v.map((x, j) => (x + b[k][j]) / 2)),
    d2 = (a, b) => (a[0][0] - b[0][0]) ** 2 + (a[0][1] - b[0][1]) ** 2 + (a[0][2] - b[0][2]) ** 2,
    sortie = [[], [], []],
    pile = [];
  for (let i = 0; i < geo.attributes.position.count; i += 3) {
    pile.push([lire(i), lire(i + 1), lire(i + 2)]);
    while (pile.length) {
      const [a, b, c] = pile.pop(),
        ab = d2(a, b),
        bc = d2(b, c),
        ca = d2(c, a),
        m = Math.max(ab, bc, ca);
      if (m <= max * max) for (const s of [a, b, c]) s.forEach((v, k) => sortie[k].push(...v));
      else if (m === ab) pile.push([a, milieu(a, b), c], [milieu(a, b), b, c]);
      else if (m === bc) pile.push([a, b, milieu(b, c)], [a, milieu(b, c), c]);
      else pile.push([a, b, milieu(c, a)], [milieu(c, a), b, c]);
    }
  }
  const g = new THREE.BufferGeometry();
  noms.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(sortie[k], tailles[k])));
  return g;
}

/** Construit la machine. Renvoie { racine, pieces: Map<nom, THREE.Group> } ; chaque groupe est posé sur son pivot. */
export function construireBourreuse() {
  caisseArriere();
  caisseAvant();
  const racine = new THREE.Group(),
    groupes = new Map();
  for (const nom of pieces.keys()) {
    const g = new THREE.Group();
    g.name = nom;
    groupes.set(nom, g);
  }
  for (const [nom, p] of pieces) {
    const g = groupes.get(nom),
      parent = p.parent ? pieces.get(p.parent) : null;
    g.position.set(...p.pivot);
    if (parent) g.position.sub(v3(...parent.pivot));
    (p.parent ? groupes.get(p.parent) : racine).add(g);
    for (const [matiere, geos] of p.geos) {
      const geo = affiner(mergeGeometries(geos));
      geo.translate(-p.pivot[0], -p.pivot[1], -p.pivot[2]);
      const m = new THREE.Mesh(geo, materiaux[matiere]);
      m.name = matiere;
      m.castShadow = !materiaux[matiere].transparent;
      m.receiveShadow = true;
      if (materiaux[matiere].transparent) m.renderOrder = 2;
      g.add(m);
      geos.length = 0;
    }
    for (const d of p.decals) {
      d.geometry = affiner(d.geometry);
      d.position.sub(v3(...p.pivot));
      g.add(d);
    }
  }
  return { racine, pieces: groupes };
}
