// Personnages : opérateurs, compagnons au bord de la voie, directeur. Volumes simples, silhouettes lisibles.
import * as THREE from "../vendor/three.module.js";
import { mergeGeometries } from "../vendor/post/BufferGeometryUtils.js";

export const MAT_PEINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });

/** Assemble des primitives colorées en une seule géométrie. */
export class Bati {
  constructor() {
    this.l = [];
    this.c = new THREE.Color();
  }
  ajoute(geo, couleur) {
    geo = geo.index ? geo.toNonIndexed() : geo;
    this.c.set(couleur);
    const n = geo.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([this.c.r, this.c.g, this.c.b], i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
    geo.deleteAttribute("uv");
    this.l.push(geo);
    return this;
  }
  boite(couleur, x, y, z, lx, ly, lz, rz = 0, ry = 0) {
    const g = new THREE.BoxGeometry(lx, ly, lz);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    return this.ajoute(g.translate(x, y, z), couleur);
  }
  cyl(couleur, a, b, r0, r1 = r0, n = 10) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A),
      g = new THREE.CylinderGeometry(r1, r0, d.length(), n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.ajoute(g.translate(...A.add(B).multiplyScalar(0.5).toArray()), couleur);
  }
  boule(couleur, x, y, z, r, ey = 1, n = 12) {
    return this.ajoute(new THREE.SphereGeometry(r, n, Math.max(6, n >> 1)).scale(1, ey, 1).translate(x, y, z), couleur);
  }
  rocher(couleur, x, y, z, r, ey = 1) {
    return this.ajoute(new THREE.IcosahedronGeometry(r, 1).scale(1, ey, 1).translate(x, y, z), couleur);
  }
  geo() {
    return mergeGeometries(this.l);
  }
}

const PEAUX = ["#f0c8a4", "#c98d62", "#8a5a3a", "#e6b48c", "#5f3d28"];

function torse(b, o) {
  const { gilet, bande, manches } = o;
  b.boite(gilet, 0, 0.32, 0, 0.26, 0.56, 0.42);
  if (bande) {
    b.boite(bande, 0, 0.2, 0, 0.275, 0.06, 0.435);
    b.boite(bande, 0, 0.38, 0, 0.275, 0.06, 0.435);
  }
  if (o.cravate) {
    b.boite("#f4f4f0", 0.128, 0.42, 0, 0.02, 0.34, 0.14);
    b.boite(o.cravate, 0.142, 0.36, 0, 0.02, 0.4, 0.055);
  }
  return b;
}
function tete(b, o, y = 0) {
  b.boule(o.peau, 0, y + 0.16, 0, 0.145, 1.12);
  b.boule(o.casque, 0, y + 0.235, 0, 0.175, 0.82);
  b.boite(o.casque, 0.1, y + 0.225, 0, 0.2, 0.025, 0.28);
  b.boule("#17181a", 0.133, y + 0.17, 0.05, 0.02, 1, 6).boule("#17181a", 0.133, y + 0.17, -0.05, 0.02, 1, 6);
  if (o.moustache) b.boite("#3b2a20", 0.15, y + 0.1, 0, 0.03, 0.03, 0.13);
  if (o.sourcils) b.boite("#2a1d16", 0.142, y + 0.205, 0.05, 0.03, 0.022, 0.07).boite("#2a1d16", 0.142, y + 0.205, -0.05, 0.03, 0.022, 0.07);
  return b;
}
const mesh = (b) => {
  const m = new THREE.Mesh(b.geo(), MAT_PEINT);
  m.castShadow = true;
  return m;
};

/** Personnage articulé, origine au bassin, regard vers +x. */
export function personnage(i = 0, options = {}) {
  const o = { gilet: "#ff6a13", bande: "#e9ecd8", manches: "#ff6a13", pantalon: "#26354a", casque: "#f7f7f2", peau: PEAUX[i % PEAUX.length], moustache: i % 3 === 1, assis: false, ...options };
  const g = new THREE.Group();
  g.add(mesh(torse(new Bati(), o)));
  const t = mesh(tete(new Bati(), o));
  t.position.y = 0.62;
  g.add(t);
  const bras = [1, -1].map((c) => {
    const b = new Bati().boite(o.manches, 0, -0.17, 0, 0.12, 0.38, 0.12).boite(o.manches, 0, -0.42, 0, 0.1, 0.2, 0.1).boule(o.peau, 0, -0.55, 0, 0.065, 1, 8);
    if (o.dossier && c < 0) b.boite("#e9e4d2", 0.1, -0.56, 0.05, 0.03, 0.34, 0.26);
    const m = mesh(b);
    m.position.set(0, 0.55, c * 0.27);
    g.add(m);
    return m;
  });
  if (!o.assis) {
    const j = new Bati();
    for (const c of [1, -1]) j.boite(o.pantalon, 0, -0.38, c * 0.11, 0.16, 0.8, 0.16).boite("#15171a", 0.05, -0.82, c * 0.11, 0.28, 0.1, 0.15);
    g.add(mesh(j));
  } else {
    const j = new Bati();
    for (const c of [1, -1]) j.boite(o.pantalon, 0.2, 0, c * 0.11, 0.46, 0.16, 0.16).boite(o.pantalon, 0.4, -0.22, c * 0.11, 0.15, 0.44, 0.15);
    g.add(mesh(j));
  }
  g.membres = { tete: t, bras };
  return g;
}

export function parachute() {
  const g = new THREE.Group(),
    geo = new THREE.SphereGeometry(1.25, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).toNonIndexed(),
    n = geo.attributes.position.count,
    c = new Float32Array(n * 3),
    A = new THREE.Color("#ff6a13"),
    B = new THREE.Color("#fafaf5");
  for (let i = 0; i < n; i += 3) {
    const p = geo.attributes.position,
      a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2)),
      k = Math.floor((a / Math.PI + 1) * 8) % 2 ? A : B;
    for (let j = 0; j < 3; j++) c.set([k.r, k.g, k.b], (i + j) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const voile = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
  voile.position.y = 2.1;
  voile.castShadow = true;
  const pts = [];
  for (let i = 0; i < 8; i++) pts.push(0, 0.5, 0, 1.22 * Math.cos((i * Math.PI) / 4), 2.1, 1.22 * Math.sin((i * Math.PI) / 4));
  const fils = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: "#e8e8e0" }));
  g.add(voile, fils);
  g.visible = false;
  return g;
}

/** Foule de compagnons, bras levés, instanciée. Origine aux pieds. */
export function geoCompagnon(i) {
  const o = { gilet: i % 2 ? "#ff6a13" : "#e8e337", bande: "#f4f5ea", peau: PEAUX[(i * 2 + 1) % 5], casque: i % 3 ? "#f7f7f2" : "#2b72c4" };
  const b = tete(torse(new Bati(), o), o, 0.62);
  for (const c of [1, -1]) {
    b.boite(o.gilet, 0.04, 0.78, c * 0.32, 0.11, 0.56, 0.11);
    b.boule(o.peau, 0.04, 1.1, c * 0.32, 0.065, 1, 6);
    b.boite("#26354a", 0, -0.38, c * 0.11, 0.16, 0.8, 0.16);
    b.boite("#15171a", 0.05, -0.82, c * 0.11, 0.28, 0.1, 0.15);
  }
  return b.geo().translate(0, 0.87, 0);
}
