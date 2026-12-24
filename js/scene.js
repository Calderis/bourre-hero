// La bourreuse en représentation : animation des organes, casse, réparations, caméras.
import * as THREE from "../vendor/three.module.js";
import { EffectComposer } from "../vendor/post/EffectComposer.js";
import { RenderPass } from "../vendor/post/RenderPass.js";
import { UnrealBloomPass } from "../vendor/post/UnrealBloomPass.js";
import { OutputPass } from "../vendor/post/OutputPass.js";
import { RoomEnvironment } from "../vendor/post/RoomEnvironment.js";
import { construireBourreuse, materiaux, COTES } from "./machine.js";
import { Decor, deformer } from "./decor.js";
import { Nuage, Eclats, Epaves } from "./effets.js";
import { personnage, parachute, Bati, MAT_PEINT } from "./equipage.js";
import { COULEURS } from "./dessin.js";

const X_BOURRAGE = COTES.tamp;
const h = (a, b) => a + Math.random() * (b - a);
const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const doux = (x) => ((x = borne(x)), x * x * (3 - 2 * x));
const ESSIEUX = [2.3, 4.1, 16.1, 17.9, 28.7, 30.5];
const OPERATEURS = ["op_avant", "op_copilote", "op_bourrage", "op_arriere"];
const mouvement = matchMedia("(prefers-reduced-motion: reduce)");

/** Ordre de perte des pièces, de la plus discrète à la plus embarrassante. */
export const PERTES = [
  ["gyro_15_D", "Gyrophare"],
  ["volant_D", "Volant de frein"],
  ["trappe_2_D", "Trappe moteur"],
  ["marchepied_14_G", "Marchepied"],
  ["echappement", "Pot d’échappement"],
  ["porte_ar_D", "Porte de cabine"],
  ["tampon_av_D", "Tampon"],
  ["trappe_1_D", "Grande trappe"],
  ["op_arriere", "Un opérateur"],
  ["capot_ar", "Capot de toiture"],
  ["charrue_D", "Charrue à ballast"],
  ["essieu_287", "Une paire de roues"],
  ["porte_av_D", "Porte de cabine"],
  ["trappe_1_G", "Grande trappe"],
  ["porte_atelier_D", "Porte de l’atelier"],
  ["capot_av", "Capot moteur"],
  ["op_bourrage", "Le chef bourreur"],
  ["essieu_23", "Une paire de roues"],
  ["phare_av", "Phare avant"],
  ["porte_ar_G", "Porte de cabine"],
  ["charrue_G", "Charrue à ballast"],
  ["op_avant", "Le conducteur"],
  ["tampon_av_G", "Tampon"],
  ["essieu_179", "Une paire de roues"],
  ["porte_av_G", "Porte de cabine"],
  ["balai", "Balai à ballast"],
];

/* Plans de caméra : fonction du temps du plan (s) → position, cible, focale. z > 0 = côté droit. */
const PLANS = {
  trois_quarts: (t) => ({ p: [41 - t * 0.5, 5.2, 13.5], c: [21.5, 1.1, 0.8], f: 36 }),
  bourroirs_droite: (t) => ({ p: [22.6 - t * 0.35, 1.35, 6.2], c: [19.9, 0.75, 0.6], f: 40 }),
  bourroirs_gauche: (t) => ({ p: [22.4 - t * 0.3, 1.5, -6.4], c: [19.9, 0.75, -0.6], f: 40 }),
  travelling: (t) => ({ p: [11 + t * 1.6, 2.6, 19], c: [15 + t * 0.7, 1.5, 0], f: 42 }),
  plongee: (t) => ({ p: [47, 11.5 - t * 0.3, 8 - t * 0.5], c: [24, 0, 0], f: 34 }),
  nez: (t) => ({ p: [43.5 - t * 0.4, 1.1, 4.6], c: [31, 1.9, 0], f: 40 }),
  arriere: (t) => ({ p: [-9, 4.2 + t * 0.15, 8.5], c: [12, 1.7, 0], f: 40 }),
  gauche: (t) => ({ p: [38 - t * 0.6, 3.6, -13], c: [20.5, 1.2, 0], f: 38 }),
  rail: (t) => ({ p: [31.5, 0.25, 4.2 - t * 0.1], c: [17, 1.2, 1.2], f: 52 }),
  // Virages : toujours vus vers l'avant, pour que la gauche de l'écran soit la gauche des joueurs.
  virage: (t, s) => ({ p: [-12 + t * 0.5, 8.5 - t * 0.2, s * 9], c: [22, 0.6, s * 2.6], f: 42 }),
  virage_bas: (t, s) => ({ p: [-9 + t * 0.6, 2.6, s * 4.4], c: [14, 1.6, s * 1.5], f: 44 }),
  directeur: (t) => ({ p: [30.5, 4.4, 3.6 + t * 0.12], c: [43, 1.6, 0], f: 44 }),
};
const SUITE = ["trois_quarts", "bourroirs_droite", "plongee", "travelling", "bourroirs_gauche", "nez", "trois_quarts", "rail", "gauche", "bourroirs_droite", "arriere"];

export class Scene3D {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.rendu = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
    this.camera = new THREE.PerspectiveCamera(36, 1.6, 0.3, 700);
    const compact = matchMedia("(pointer: coarse)").matches;
    this.ratio = Math.min(devicePixelRatio || 1, compact ? 1.35 : 1.75);
    const cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: compact ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.compo = new EffectComposer(r, cible);
    this.compo.addPass(new RenderPass(this.scene, this.camera));
    this.halo = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.55, 0.9);
    this.compo.addPass(this.halo);
    this.compo.addPass(new OutputPass());

    this.decor = new Decor(this.scene, r);
    if (compact) this.decor.soleil.shadow.mapSize.set(1024, 1024);
    this.machine();
    this.fumee = new Nuage(this.scene, 900, false, this.decor.uCourbe);
    this.feu = new Nuage(this.scene, 1100, true, this.decor.uCourbe);
    this.cailloux = new Eclats(this.scene, new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: "#8d857b", roughness: 1, flatShading: true }), 260);
    const boulon = new Bati().cyl("#c7ccd0", [0, -0.02, 0], [0, 0.05, 0], 0.075, 0.075, 6).cyl("#9aa1a6", [0, -0.2, 0], [0, -0.02, 0], 0.036, 0.036, 8);
    this.boulons = new Eclats(this.scene, boulon.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.35 }), 140, { rebond: 0.55 });
    this.confettis = new Eclats(this.scene, new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 420, { rebond: 0, poids: 5, flotte: 2.2 });
    this.epaves = new Epaves(this.scene);
    this.jalons();
    this.faisceaux();
    for (const o of [...this.scene.children, ...this.operateurs]) if (o !== this.racine) this.decor.courber(o);
    this.penche = 0; // inclinaison moyenne des téléphones, -1 à 1
    this.calage = 1; // part des joueurs penchés du bon côté
    this.gite = 0;
    this.derape = 0;

    this.synchro = 0;
    this.integrite = 1;
    this.dist = 0;
    this.origine = 0;
    this.vitesse = 0.8;
    this.libres = []; // gestes hors partie (salon)
    this.statuts = new Map();
    this.notes = [];
    this.secousse = 0;
    this.bosse = 0;
    this.plan = { nom: "salon", t: 0 };
    this.vue = "accueil";
    this.horloge = 0;
    this.cadrage = [0, 0];
    this.vise = [0, 0];
    this.taille = [0, 0];
    this.mesure = { n: 0, s: 0 };
    this.p = new THREE.Vector3(41, 6, 15);
    this.c = new THREE.Vector3(18, 1.4, 0);
    this.f = 36;
  }

  /* ------------------------------------------------------------ montage */

  machine() {
    const { racine, pieces } = construireBourreuse();
    this.racine = racine;
    this.pieces = pieces;
    this.scene.add(racine);
    // Danse de la caisse : une déformation unique, en coordonnées monde, partagée par toutes les pièces.
    this.uDanse = { uPhase: { value: 0 }, uAmp: { value: 0 }, uEcrase: { value: 0 }, uVrille: { value: 0 }, uPenche: { value: 0 }, uCourbe: this.decor.uCourbe };
    const D = "uniform float uPhase,uAmp,uEcrase,uVrille,uPenche;",
      G = `float k=smoothstep(.75,3.3,p.y); if(p.x>-1.5&&p.x<36.){
        p.y+=k*uAmp*(.55*sin(uPhase*3.14159+p.x*.42)+.45*abs(sin(uPhase*3.14159+p.x*.2)));
        p.z+=k*uAmp*.8*sin(uPhase*1.570796+p.x*.3)+k*uVrille*sin(p.x*.35+uPhase*3.14159);
        p.y=mix(p.y,1.+(p.y-1.)*(1.-uEcrase),step(1.,p.y)); p.z*=1.+k*uEcrase*.6; p.z+=uPenche*max(0.,p.y-.9); }`;
    // Bandes et filets posés à 3 mm de la tôle : on les avance en profondeur pour éviter le scintillement de loin.
    for (const m of ["stripe", "dark"]) Object.assign(materiaux[m], { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    const vus = new Set();
    const prof = deformer(new THREE.MeshDepthMaterial(), this.uDanse, D, G);
    racine.traverse((o) => {
      if (!o.isMesh) return;
      if (!vus.has(o.material)) vus.add(deformer(o.material, this.uDanse, D, G) && o.material);
      if (o.castShadow) o.customDepthMaterial = prof;
      // Les sphères englobantes ne connaissent pas la déformation.
      o.geometry.computeBoundingSphere();
      o.geometry.boundingSphere.radius += 2;
    });
    this.repos = new Map([...pieces].map(([n, g]) => [n, g.position.clone()]));
    this.perdues = new Map();
    this.lueur = new THREE.Color("#ff8a00");
    this.gyros = [...pieces.keys()].filter((n) => n.startsWith("gyro"));
    // Équipage
    const poste = (nom, x, y, z, i, o = {}) => {
      const g = personnage(i, { assis: true, ...o });
      g.position.set(x, y, z);
      racine.add(g);
      pieces.set(nom, g);
      this.repos.set(nom, g.position.clone());
      return g;
    };
    this.operateurs = [
      poste("op_avant", 31.85, 1.95, 0.62, 0),
      poste("op_copilote", 31.85, 1.95, -0.62, 1, { gilet: "#e8e337", manches: "#e8e337" }),
      poste("op_bourrage", 17, 1.98, 0, 2, { casque: "#2b72c4", moustache: true }),
      poste("op_arriere", 2, 1.95, 0.62, 3),
    ];
    this.operateurs[3].rotation.y = Math.PI;
    // Le directeur, sur sa draisine, devant la machine
    this.directeur = new THREE.Group();
    const d = (this.patron = personnage(0, { gilet: "#23262e", manches: "#23262e", bande: null, pantalon: "#23262e", cravate: "#c3221c", casque: "#ffffff", sourcils: true, dossier: true }));
    d.position.y = 1.38;
    d.rotation.y = Math.PI;
    const w = new Bati().boite("#31373b", 0, 0.42, 0, 2.2, 0.12, 1.7).boite("#f2b90f", -1.12, 0.42, 0, 0.05, 0.2, 1.7).boite("#c3221c", 0, 0.5, 0, 1.6, 0.04, 1.1).cyl("#d8d8d0", [0.9, 0.45, -0.7], [0.9, 1.4, -0.7], 0.025).cyl("#d8d8d0", [0.9, 0.45, 0.7], [0.9, 1.4, 0.7], 0.025).cyl("#d8d8d0", [0.9, 1.4, -0.7], [0.9, 1.4, 0.7], 0.025);
    for (const a of [-0.75, 0.75]) for (const c of [-0.75, 0.75]) w.cyl("#70777b", [a, 0.24, c - 0.05], [a, 0.24, c + 0.05], 0.24, 0.24, 18);
    const chariot = new THREE.Mesh(w.geo(), MAT_PEINT);
    chariot.castShadow = true;
    this.directeur.add(chariot, d);
    this.directeur.position.set(41, 0, 0);
    this.directeur.scale.setScalar(1.35);
    this.directeur.visible = false;
    this.scene.add(this.directeur);
  }

  /** Repères lumineux des notes, posés sur l'accotement de chaque file. */
  jalons() {
    this.lattes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.09, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 90);
    this.lattes.frustumCulled = false;
    this.lattes.count = 0;
    this.lattes.setColorAt(0, new THREE.Color());
    this.scene.add(this.lattes);
    this.M = new THREE.Matrix4();
    this.V = new THREE.Vector3();
    this.S = new THREE.Vector3();
    this.Q = new THREE.Quaternion();
    this.C = new THREE.Color();
  }
  faisceaux() {
    const g = new THREE.ConeGeometry(1.5, 16, 20, 1, true).translate(0, -8, 0).rotateX(Math.PI);
    this.rayons = [6, 12, 23, 29].map((x, i) => {
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { couleur: { value: new THREE.Color([COULEURS.t, COULEURS.h, COULEURS.d, COULEURS.s][i]) }, force: { value: 0 } },
          vertexShader: "varying float vY; varying vec3 vN,vV; void main(){ vY=position.y/16.; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }",
          fragmentShader: "uniform vec3 couleur; uniform float force; varying float vY; varying vec3 vN,vV; void main(){ float a=pow(abs(dot(vN,vV)),1.6)*pow(1.-vY,1.7); gl_FragColor=vec4(couleur*1.6,a*force); }",
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        }),
      );
      m.position.set(x, 3.5, 0);
      m.visible = false;
      m.renderOrder = 4;
      this.scene.add(m);
      return m;
    });
  }

  /* ------------------------------------------------------------ pilotage */

  /** Prépare un niveau : tout est réparé, le décor change. */
  preparer(niveau) {
    this.niv = niveau;
    this.notes = niveau.notes;
    this.statuts.clear();
    this.origine = this.dist;
    this.restaurer();
    this.decor.regler(niveau.decor);
    this.directeur.visible = niveau.decor === "directeur";
    this.reglerRendu();
  }
  ambiance(nom) {
    this.decor.regler(nom);
    this.directeur.visible = nom === "directeur";
    this.reglerRendu();
  }
  reglerRendu() {
    const a = this.decor.a;
    this.rendu.toneMappingExposure = a.expo;
    this.halo.strength = a.halo;
    this.halo.threshold = a.seuil;
    this.rendu.shadowMap.needsUpdate = true;
  }
  restaurer() {
    this.epaves.vider();
    for (const n of this.perdues.keys()) this.pieces.get(n).visible = true;
    this.perdues.clear();
    this.integrite = 1;
    this.cale = false;
    this.suivi = null;
    this.dernierSuivi = -99;
    this.libres = [];
    this.iNote = 0;
    this.colere = 0;
  }

  /** Avancement en mètres au battement b : la machine s'arrête pour bourrer, puis saute à la traverse suivante. */
  avance(b) {
    const F = this.niv.foulee,
      k = borne(1.25 - this.niv.bpmEn(b) / 260, 0.35, 0.92);
    return F * (b - (k * Math.sin(2 * Math.PI * (b - 0.08))) / (2 * Math.PI));
  }

  /** Coup réussi. part = 0..1 (proportion de l'équipe), grade 1..3. */
  reussite(n, grade, part) {
    this.statuts.set(n.i, "ok");
    if (n.k === "v") {
      // Virage bien pris : les roues chantent côté intérieur.
      for (const x of ESSIEUX) for (let i = 0; i < 7 * part; i++) this.feu.emettre(x + h(-0.3, 0.3), 0.05, n.sens * 0.8, h(-6, 0), h(1, 4), n.sens * h(0, 3), { vie: h(0.25, 0.6), taille: h(0.06, 0.13), couleur: "#9dffce", poids: 11 });
      return;
    }
    const z = n.file === "D" ? 0.75 : -0.75,
      c = Math.sign(z),
      force = (0.4 + 0.6 * part) * (0.55 + grade * 0.15);
    if (n.k === "g") {
      for (let i = 0; i < 26 * force; i++) this.feu.emettre(h(21.4, 23), 0.05, z + h(-0.08, 0.08), h(-7, 2), h(1, 4), c * h(-1, 3), { vie: h(0.25, 0.6), taille: h(0.05, 0.11), couleur: "#9dffce", poids: 12 });
      this.vrille = 0.22 * n.sens * force;
    } else if (n.k === "s") {
      for (let i = 0; i < 34; i++) this.fumee.emettre(X_BOURRAGE + h(-0.6, 0.6), h(0.6, 1.5), z + c * 0.4, h(-2, 2), h(1, 4), c * h(1, 5), { vie: h(0.6, 1.3), taille: h(0.3, 0.6), croit: 1.6, couleur: "#f3f6f8", a: 0.5, frein: 2 });
    } else {
      this.gerbe(z, force * (n.k === "d" ? 1.2 : 1));
      if (grade === 3) for (let i = 0; i < 16 * force; i++) this.feu.emettre(X_BOURRAGE + h(-0.7, 0.7), 0.1, z + c * h(0, 0.4), h(-3, 3), h(2, 7), c * h(0.5, 4), { vie: h(0.3, 0.7), taille: h(0.05, 0.13), couleur: COULEURS[n.k], poids: 13 });
      this.bosse = Math.max(this.bosse, 0.5 * force + (n.duo != null ? 0.2 : 0));
    }
  }
  gerbe(z, force) {
    const c = Math.sign(z);
    for (let i = 0; i < 9 * force; i++) this.cailloux.lancer(X_BOURRAGE + h(-0.8, 0.8), -0.15, z + h(-0.3, 0.3), h(-2.4, 2.4), h(1.5, 4.6), c * h(0.4, 3.2), { taille: h(0.6, 1.5), vie: h(1, 2) });
    for (let i = 0; i < 8 * force; i++) this.fumee.emettre(X_BOURRAGE + h(-0.7, 0.7), -0.1, z + c * h(0, 0.5), h(-1, 1), h(0.3, 1.5), c * h(0.4, 2.2), { vie: h(0.5, 1.2), taille: h(0.25, 0.5), croit: 1.2, couleur: "#b9ab97", a: 0.3, frein: 2.4 });
  }
  echec(n, collectif) {
    this.statuts.set(n.i, "rate");
    const z = n.file === "D" ? 0.75 : -0.75;
    for (let i = 0; i < (collectif ? 22 : 8); i++) this.feu.emettre(X_BOURRAGE + h(-0.5, 0.5), 0.15, z, h(-4, 4), h(1, 5), Math.sign(z) * h(0, 5), { vie: h(0.2, 0.5), taille: h(0.05, 0.12), couleur: "#ff5a3c", poids: 14 });
    if (!collectif) return;
    this.secousse = Math.max(this.secousse, n.k === "v" ? 0.8 : 0.5);
    this.semer(4);
    this.colere = 1.2;
  }
  /** Quelques boulons s'en vont. */
  semer(n) {
    for (let i = 0; i < n; i++) {
      const c = Math.random() < 0.5 ? -1 : 1;
      this.boulons.lancer(h(2, 32), h(1, 3), c * 1.3, h(-1.5, 2.5), h(2, 5.5), c * h(1.5, 4.5), { taille: h(0.9, 1.7), vie: 7 });
    }
  }
  /** Perd la prochaine pièce de la liste. Renvoie son libellé, ou null s'il n'y a plus rien à perdre. */
  perdre() {
    const p = PERTES.find(([n]) => !this.perdues.has(n));
    if (!p) return null;
    const [nom, libelle] = p,
      g = this.pieces.get(nom),
      humain = nom.startsWith("op_");
    this.racine.updateMatrixWorld(true);
    const o = g.clone(true);
    g.matrixWorld.decompose(o.position, o.quaternion, o.scale);
    o.visible = true;
    this.decor.courber(o);
    g.visible = false;
    this.perdues.set(nom, libelle);
    const cote = Math.abs(o.position.z) > 0.2 ? Math.sign(o.position.z) : Math.random() < 0.5 ? 1 : -1,
      roue = nom.startsWith("essieu");
    let e;
    if (humain) {
      const para = parachute();
      this.decor.courber(para);
      o.add(para);
      if (o.position.x > 25) o.position.y += 1.6;
      else o.position.y += 1.8;
      e = this.epaves.lancer(o, new THREE.Vector3(h(1, 3), 13, cote * 3.4), new THREE.Vector3(0, 0, 7), { rayon: 0.85, parachute: para, vie: 16 });
    } else if (roue) {
      // Une roue perdue garde l'élan : elle double la machine.
      o.position.z += cote * 0.4;
      e = this.epaves.lancer(o, new THREE.Vector3(this.vitesse + 5, 4.5, cote * 3.1), new THREE.Vector3(0, cote * 0.5, -14), { rayon: 0.46, roule: true, vie: 9 });
    } else {
      const toit = o.position.y > 3;
      e = this.epaves.lancer(o, new THREE.Vector3(h(-1, 3), toit ? h(6, 8) : h(3.5, 6), cote * h(2.6, 5.2)), new THREE.Vector3(h(-5, 5), h(-6, 6), h(-5, 5)), { rayon: 0.18 });
      e.touche = (p, v) => {
        for (let i = 0; i < Math.min(10, v * 3); i++) this.fumee.emettre(p.x, p.y, p.z, h(-1.5, 1.5), h(0.4, 1.6), h(-1.5, 1.5), { vie: 0.8, taille: 0.35, croit: 1.4, couleur: "#b3a48f", a: 0.35, frein: 2 });
      };
    }
    for (let i = 0; i < 20; i++) this.feu.emettre(o.position.x, o.position.y, o.position.z, h(-5, 5), h(0, 7), cote * h(0, 6), { vie: h(0.3, 0.8), taille: h(0.06, 0.16), couleur: "#ffb03a", poids: 12 });
    for (let i = 0; i < 10; i++) this.fumee.emettre(o.position.x, o.position.y, o.position.z, h(-1, 1), h(0.5, 2), cote * h(0, 2), { vie: h(0.6, 1.4), taille: 0.4, croit: 1.5, couleur: "#5c5a57", a: 0.4, frein: 1.5 });
    this.secousse = 1;
    if ((humain || roue) && this.vue === "jeu" && this.horloge - (this.dernierSuivi ?? -99) > 11) {
      this.dernierSuivi = this.horloge;
      this.suivi = { e, fin: this.horloge + (humain ? 2.6 : 2), cote };
    }
    return { nom, libelle, humain, roue };
  }
  /** Remonte la dernière pièce perdue. */
  reparer() {
    const nom = [...this.perdues.keys()].pop();
    if (!nom) return null;
    const libelle = this.perdues.get(nom),
      g = this.pieces.get(nom);
    this.perdues.delete(nom);
    g.visible = true;
    g.userData.retour = 1;
    return libelle;
  }
  /** Fin de partie anticipée : elle rend l'âme pour de bon. */
  effondrement() {
    this.cale = true;
    for (let i = 0; i < PERTES.length; i++) setTimeout(() => this.cale && this.perdre(), i * 70);
    this.semer(60);
    for (let i = 0; i < 90; i++) this.fumee.emettre(h(3, 31), h(1, 3), h(-1.2, 1.2), h(-1, 1), h(1, 4), h(-2, 2), { vie: h(1.5, 3.5), taille: h(0.6, 1.2), croit: 1.4, couleur: Math.random() < 0.5 ? "#3a3836" : "#77716a", a: 0.55, frein: 0.8 });
  }
  /** Geste d'essai au salon. En démo, la caisse reste rigide : répétée, sa compression ferait scintiller les tôles. */
  geste(file, k, sens, demo = false) {
    const t = this.horloge + 0.13,
      code = { tape: "t", double: "d", long: "h", glisse: "g", secoue: "s" }[k];
    if (!code) return;
    const n = { i: -1 - Math.random(), k: code, t, tf: t + (code === "h" ? 1.1 : code === "s" ? 0.5 : 0), file, sens: sens || 1 };
    this.libres.push(n);
    setTimeout(() => {
      const bosse = this.bosse;
      this.reussite(n, 3, 1);
      if (demo) this.bosse = bosse;
      if (code === "h") this.gerbe(file === "D" ? 0.75 : -0.75, 1);
    }, code === "s" ? 420 : 130);
  }
  fete() {
    if (mouvement.matches) return;
    const f = ["#dd450e", "#f2b90f", "#2b86d9", "#1fa35a", "#ffffff"];
    for (let i = 0; i < 150; i++) this.confettis.lancer(h(10, 34), h(4, 7), h(-3, 3), h(-3, 3), h(2, 8), h(-4, 4), { couleur: f[i % 5], vie: h(3, 6), taille: h(0.8, 1.5) });
  }
  artifice() {
    if (mouvement.matches) return;
    const x = h(-10, 40),
      y = h(13, 21),
      z = h(-34, -16),
      c = Object.values(COULEURS)[(Math.random() * 5) | 0];
    for (let i = 0; i < 85; i++) {
      const a = Math.random() * 6.283,
        b = Math.acos(h(-1, 1)),
        v = h(6, 8.5);
      this.feu.emettre(x, y, z, v * Math.sin(b) * Math.cos(a), v * Math.cos(b), v * Math.sin(b) * Math.sin(a), { vie: h(0.9, 1.7), taille: h(0.3, 0.55), couleur: c, poids: 3.5, frein: 1.1 });
    }
  }

  /* ------------------------------------------------------------ image par image */

  /** Position de chaque tête de bourrage à l'instant t, d'après les notes proches. */
  organes(file, t, notes) {
    const r = { bas: 0, serre: 0, vibre: 0, coince: 0, glisse: 0 };
    const coup = (a) => (a < -0.14 ? 0 : a < 0 ? doux((a + 0.14) / 0.14) : a < 0.08 ? 1 : 1 - doux((a - 0.08) / 0.24));
    for (const n of notes) {
      if (n.file !== file) continue;
      if (n.t - t > 0.3) break;
      if (t - n.tf > 0.9) continue;
      const a = t - n.t,
        rate = this.statuts.get(n.i) === "rate";
      if (n.k === "t") (r.bas = Math.max(r.bas, coup(a) * (rate ? 0.45 : 1))), (r.serre = Math.max(r.serre, coup(a - 0.03)));
      if (n.k === "d") (r.bas = Math.max(r.bas, coup(a), coup(a - 0.15))), (r.serre = Math.max(r.serre, coup(a), coup(a - 0.15)));
      if (n.k === "h") {
        const p = a < 0 ? coup(a) : t < n.tf ? 1 : coup(t - n.tf + 0.08);
        r.bas = Math.max(r.bas, p * (rate ? 0.4 : 1));
        r.serre = Math.max(r.serre, p * (0.55 + 0.45 * Math.sin(Math.max(0, a) * 9)));
        if (a > 0 && t < n.tf && !rate) r.vibre = 1;
      }
      if (n.k === "g") {
        const g = a < -0.15 ? 0 : a < 0.1 ? doux((a + 0.15) / 0.25) : 1 - doux((a - 0.1) / 0.5);
        if (g > Math.abs(r.glisse)) r.glisse = g * n.sens * (rate ? -0.35 : 1);
      }
      if (n.k === "s") {
        const libre = this.statuts.get(n.i) === "ok";
        if (!libre && a > -0.35 && t < n.tf + 0.25) (r.coince = 1), (r.bas = Math.max(r.bas, 0.6 * doux((a + 0.35) / 0.3)));
      }
    }
    return r;
  }

  maj({ t = -99, b = 0, enJeu = false, dt }) {
    const calme = mouvement.matches;
    this.horloge += dt;
    const H = this.horloge,
      s = this.synchro,
      casse = 1 - this.integrite;
    // Avancement
    const avant = this.dist;
    if (enJeu && !this.cale) this.dist = this.origine + this.avance(b) - this.avance(-8);
    else {
      this.derive = (this.derive ?? 0.8) + ((this.cale ? 0 : this.vue === "bilan" ? 1.6 : 1.1) - (this.derive ?? 0.8)) * Math.min(1, dt * 1.4);
      if (!calme) this.dist += this.derive * dt;
      this.origine = this.dist;
    }
    if (enJeu) this.derive = this.vitesse;
    const v = borne((this.dist - avant) / Math.max(dt, 1e-3), 0, 40);
    this.vitesse += (v - this.vitesse) * Math.min(1, dt * 12);
    const phase = enJeu ? b : H * 1.6;
    this.decor.maj(dt, this.dist, phase, enJeu ? 0.15 + s * 0.85 : 0.25, this.vitesse);

    // Danse et état de santé
    const u = this.uDanse,
      temps = phase - Math.floor(phase),
      claque = Math.exp(-temps * 7);
    u.uPhase.value = phase;
    const amp = enJeu ? 0.015 + 0.3 * Math.max(0, s - 0.25) ** 1.5 : 0.018;
    u.uAmp.value += (amp * (calme ? 0.3 : 1) - u.uAmp.value) * Math.min(1, dt * 4);
    this.bosse *= Math.exp(-dt * 9);
    u.uEcrase.value = (enJeu ? claque * (0.012 + 0.055 * s) : claque * 0.008) + this.bosse * 0.045;
    this.vrille = (this.vrille || 0) * Math.exp(-dt * 6);
    u.uVrille.value = this.vrille;
    this.racine.rotation.x = Math.sin(H * 1.9) * 0.012 * casse + (this.perdues.has("essieu_287") ? 0.012 : 0) + (Math.random() - 0.5) * 0.004 * casse * 2;
    this.racine.rotation.z = (this.perdues.has("essieu_287") ? -0.011 : 0) + (this.perdues.has("essieu_23") ? 0.009 : 0);
    this.racine.position.y = this.racine.rotation.z * -17 * 0.55 - (this.cale ? 0.06 : 0);
    this.virage(dt, b, enJeu, H);

    // Organes de travail
    const notes = enJeu ? this.notes : this.libres,
      tt = enJeu ? t : H;
    if (!enJeu) this.libres = this.libres.filter((n) => H < n.tf + 1.2);
    // Fenêtre glissante : inutile de relire toute la partition à chaque image.
    let voisines = notes;
    if (enJeu) {
      while (this.iNote < notes.length && notes[this.iNote].tf < t - 1) this.iNote++;
      if (!(this.iNote >= 0) || (this.iNote > 0 && notes[this.iNote - 1]?.tf > t)) this.iNote = 0;
      voisines = notes.slice(this.iNote, this.iNote + 30);
    }
    for (const [file, c] of [["D", 1], ["G", -1]]) {
      const o = this.organes(file, tt, voisines),
        tete = this.pieces.get("bourroir_" + file),
        r = this.repos.get("bourroir_" + file);
      const vib = o.vibre * Math.sin(H * 190) * 0.012 + o.coince * Math.sin(H * 95) * 0.028;
      tete.position.set(r.x + vib, r.y - 0.6 * o.bas, r.z + o.coince * Math.sin(H * 71) * 0.02);
      for (const [sens, k] of [["av", 1], ["ar", -1]]) {
        const w = o.vibre * Math.sin(H * 210 + k) * 0.025;
        this.pieces.get(`bras_${file}_${sens}_ext`).rotation.z = -k * (0.17 * o.serre - 0.04) + w;
        this.pieces.get(`bras_${file}_${sens}_int`).rotation.z = k * (0.21 * o.serre - 0.02) - w;
      }
      const l = this.pieces.get("relevage_" + file),
        lr = this.repos.get("relevage_" + file);
      l.position.set(lr.x, lr.y + 0.05 * Math.abs(o.glisse) + 0.02 * o.bas, lr.z + 0.11 * o.glisse);
      if (o.vibre && Math.random() < dt * 40) this.gerbe(c * 0.75, 0.35);
      if (o.coince && Math.random() < dt * 30) this.fumee.emettre(X_BOURRAGE + h(-0.5, 0.5), 1.4, c * 1.05, h(-1, 1), h(1, 3), c * h(1, 2), { vie: 0.7, taille: 0.25, croit: 1.2, couleur: "#e4e8ea", a: 0.4 });
    }
    for (const n of ["essieu_23", "essieu_41", "essieu_161", "essieu_179", "essieu_287", "essieu_305"]) this.pieces.get(n).rotation.z = -this.dist / 0.45;
    this.pieces.get("balai").rotation.z = -this.dist * 5;
    this.pieces.get("volant_D").rotation.z = this.pieces.get("volant_G").rotation.z = Math.sin(H * 0.7) * 0.6;
    // Les portes qui tiennent encore claquent quand la machine souffre.
    for (const n of ["porte_ar_D", "porte_av_D", "porte_atelier_D", "porte_ar_G", "porte_av_G"]) this.pieces.get(n).rotation.y = casse > 0.15 ? Math.sin(H * 23 + n.length) * 0.05 * casse * (n.endsWith("D") ? 1 : -1) : 0;
    // Pièces en cours de remontage : elles tombent du ciel et se vissent.
    for (const [n, g] of this.pieces) {
      if (!g.userData.retour) continue;
      const k = (g.userData.retour = Math.max(0, g.userData.retour - dt * 1.7)),
        r = this.repos.get(n);
      if (!/^(bourroir|bras|relevage)/.test(n)) g.position.set(r.x, r.y + 5 * k * k, r.z);
      if (k === 0) {
        g.position.copy(r);
        g.getWorldPosition(this.V);
        for (let i = 0; i < 14; i++) this.feu.emettre(this.V.x, this.V.y, this.V.z, h(-3, 3), h(0, 4), h(-3, 3), { vie: 0.5, taille: 0.1, couleur: "#9dffce", poids: 9 });
      }
    }
    // Équipage
    this.operateurs.forEach((o, i) => {
      const e = enJeu ? 0.3 + s : 0.3;
      o.membres.tete.rotation.z = Math.sin(phase * Math.PI * 2 + i) * 0.13 * e;
      o.membres.bras.forEach((b, j) => (b.rotation.z = 0.9 + (s > 0.7 && enJeu ? 1.6 * Math.abs(Math.sin(phase * Math.PI + j)) : 0.25 * Math.sin(phase * Math.PI + j * 2))));
    });
    if (this.directeur.visible) {
      this.colere = Math.max(0, (this.colere || 0) - dt);
      const P = this.patron.membres;
      P.tete.rotation.y = Math.sin(H * 9) * 0.5 * Math.min(1, this.colere) + Math.sin(H * 0.7) * 0.15;
      P.bras[0].rotation.z = this.colere > 0 ? 1.5 + Math.sin(H * 14) * 0.25 : 0.35;
      P.bras[1].rotation.z = 0.75;
      this.patron.rotation.x = Math.sin(phase * Math.PI) * 0.03;
      this.directeur.position.x = 41 + Math.sin(H * 0.5) * 0.9;
    }

    // Lumières de la machine
    const tourne = calme ? 0.35 : 0.5 + 0.5 * Math.sin(H * 9);
    materiaux.beacon.emissive.copy(this.lueur).multiplyScalar(enJeu || s > 0 ? 0.4 + 3.4 * tourne : 0.4 + 1.2 * tourne);
    materiaux.lamp.emissive.set("#fff3d0").multiplyScalar((this.decor.a.projecteurs ? 1.6 : 0.5) + (enJeu ? claque * s * 1.5 : 0));
    materiaux.redlens.emissive.set("#ff2010").multiplyScalar(0.3 + casse * tourne * 1.6);
    this.rayons.forEach((m, i) => {
      const f = enJeu && !calme ? doux((s - 0.62) / 0.2) * (0.16 + 0.24 * claque) * (this.decor.a.projecteurs ? 1.4 : 0.8) : 0;
      m.visible = f > 0.004;
      m.material.uniforms.force.value = f;
      m.rotation.set(Math.sin(phase * 0.5 * Math.PI + i * 1.4) * 0.75, 0, Math.cos(phase * 0.25 * Math.PI + i) * 0.5);
    });

    // Échappement : fumée au repos, ronds en rythme, flammes quand tout le monde est calé
    const battu = Math.floor(phase) !== Math.floor(this.dernierePhase ?? phase);
    this.dernierePhase = phase;
    if (!this.perdues.has("echappement") && Math.random() < dt * 16) this.fumee.emettre(28.04, 4.15, 0.25, h(-0.4, 0.2), h(1.6, 2.6), h(-0.2, 0.2), { vie: h(1, 2), taille: 0.25, croit: 0.7, couleur: casse > 0.4 ? "#2f2d2b" : "#8e9194", a: 0.28 + casse * 0.3, frein: 0.6 });
    if (casse > 0.35 && Math.random() < dt * 40 * casse) this.fumee.emettre(h(20, 29), 3.3, h(-1, 1), h(-0.5, 0.5), h(1.5, 3), h(-0.6, 0.6), { vie: h(1.2, 2.6), taille: 0.5, croit: 1.1, couleur: "#2b2927", a: 0.5, frein: 0.6 });
    if (casse > 0.65 && Math.random() < dt * 60 * casse) this.feu.emettre(h(24, 28), 3.4, h(-0.8, 0.8), h(-0.6, 0.6), h(1.5, 3.4), h(-0.4, 0.4), { vie: h(0.3, 0.7), taille: h(0.3, 0.6), croit: -0.4, couleur: "#ff7a1e" });
    if (enJeu && battu && !this.cale) {
      if (s > 0.45 && !this.perdues.has("echappement")) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; this.fumee.emettre(28.04, 4.2, 0.25, Math.cos(a) * 1.1, 4.2, Math.sin(a) * 1.1, { vie: 1.1, taille: 0.3, croit: 0.5, couleur: "#eef1f2", a: 0.5, frein: 1.3 }); }
      if (s > 0.78) for (let i = 0; i < 26; i++) this.feu.emettre(28.04, 4.2, 0.25, h(-0.7, 0.7), h(5, 11), h(-0.7, 0.7), { vie: h(0.25, 0.6), taille: h(0.35, 0.75), croit: -0.6, couleur: Math.random() < 0.5 ? "#ff8a1e" : "#ffd23c" });
      if (s > 0.88 && Math.floor(phase) % 4 === 0) this.artifice();
      if (s > 0.8 && Math.floor(phase) % 16 === 0) this.fete();
      if (!calme && this.decor.a.pluie && Math.floor(phase) % 16 === 12) this.decor.foudre();
    }
    if (this.cale && Math.random() < dt * 24) this.fumee.emettre(h(6, 30), 2.6, h(-1, 1), h(-0.3, 0.3), h(1, 2.4), h(-0.3, 0.3), { vie: h(1.5, 3), taille: 0.6, croit: 1, couleur: "#4b4844", a: 0.4, frein: 0.5 });

    this.majJalons(b, enJeu, H);
    const def = this.vitesse;
    this.fumee.maj(dt, def * 0.55);
    this.feu.maj(dt, def * 0.35);
    this.cailloux.maj(dt, def);
    this.boulons.maj(dt, def);
    this.confettis.maj(dt, def * 0.7);
    this.epaves.maj(dt, def, battu);
    this.cameraMaj(dt, b, enJeu);
    this.rendre(dt);
  }

  /** La voie tourne ; la caisse s'incline avec l'équipe, ou se soulève vers l'extérieur si personne ne penche. */
  virage(dt, b, enJeu, H) {
    const u = this.uDanse,
      courbe = enJeu && !this.cale ? this.niv.courbe(b) : 0,
      sens = Math.sign(courbe),
      fort = Math.abs(courbe),
      vers = (v, but, k) => v + (but - v) * Math.min(1, dt * k);
    this.decor.uCourbe.value = vers(this.decor.uCourbe.value, courbe * 0.0036, 9);
    this.gite = vers(this.gite, this.penche, 7);
    // Tant que la courbe se referme, on laisse à l'équipe le temps de pencher.
    this.derape = vers(this.derape, fort * doux((fort - 0.5) * 2) * (1 - this.calage), 5);
    u.uPenche.value = fort > 0.05 ? vers(u.uPenche.value, courbe * this.calage * 0.17, 7) : this.gite * (enJeu ? 0.04 : 0.14);
    const bascule = -sens * this.derape * (0.13 + 0.022 * Math.sin(H * 21));
    this.racine.rotation.x += bascule;
    this.racine.position.y += 0.75 * Math.abs(bascule);
    this.operateurs.forEach((o, i) => {
      if (this.perdues.has(OPERATEURS[i])) return;
      o.position.z = this.repos.get(OPERATEURS[i]).z + u.uPenche.value * 1.6;
      o.rotation.x = u.uPenche.value;
    });
    if (this.derape > 0.3 && this.vitesse > 0.5)
      for (const x of ESSIEUX)
        if (Math.random() < dt * 45 * this.derape) this.feu.emettre(x, 0.04, -sens * 0.78, h(-9, -2), h(0.5, 3.5), -sens * h(0, 4), { vie: h(0.2, 0.55), taille: h(0.05, 0.13), couleur: Math.random() < 0.5 ? "#ffb03a" : "#ff6a2a", poids: 12 });
  }

  majJalons(b, enJeu, H) {
    let n = 0;
    if (enJeu) {
      const ici = this.avance(b);
      for (const x of this.notes) {
        if (x.b > b + 34) break;
        const statut = this.statuts.get(x.i);
        if (x.b + x.l < b - 5 || statut === "ok" || n >= 89) continue;
        const debut = this.avance(Math.max(x.b, x.k === "h" ? Math.min(b, x.b + x.l) : x.b)) - ici,
          long = x.l ? Math.max(0.3, this.avance(x.b + x.l) - ici - debut) : 0,
          X = X_BOURRAGE + debut + long / 2;
        if (X > 95) break;
        const z = (x.file === "D" ? 1 : -1) * 2.25;
        this.lattes.setMatrixAt(n, this.M.compose(this.V.set(X, -0.19 + (x.k === "s" ? Math.sin(H * 40) * 0.03 : 0), z), this.Q, this.S.set(long || (x.k === "d" ? 0.5 : 0.36), 1, 0.95)));
        this.C.set(statut === "rate" ? "#4a4d50" : COULEURS[x.k]);
        if (statut !== "rate") this.C.multiplyScalar(x.duo != null ? 1.55 : 1.15);
        this.lattes.setColorAt(n++, this.C);
      }
    }
    this.lattes.count = n;
    this.lattes.instanceMatrix.needsUpdate = true;
    this.lattes.instanceColor.needsUpdate = true;
    // La voie devant la machine est d'autant plus tordue que les glissés sont ratés.
    const u = this.decor.uVoie.uDefaut,
      vise = enJeu ? 0.22 + 0.9 * (1 - this.integrite) : 0.12;
    u.value += (vise - u.value) * 0.03;
  }

  cameraMaj(dt, b, enJeu) {
    const H = this.horloge;
    const calme = mouvement.matches;
    let v,
      coupe = false;
    if (this.vue === "jeu" && enJeu && !calme) {
      const pas = this.niv.niveau >= 4 ? 16 : 12,
        i = Math.max(0, Math.floor(b / pas)),
        patron = this.niv.evenements.some((e) => b >= e.b && b < e.b + 4) || (this.directeur.visible && b < 4),
        nv = this.niv.virages.findIndex((x) => b >= x.b - 2 && b < x.b + x.l),
        tourne = this.niv.virages[nv],
        nom = patron ? "directeur" : tourne ? (nv % 2 ? "virage_bas" : "virage") : SUITE[i % SUITE.length],
        cle = nom + (tourne && !patron ? "v" + nv : i);
      if (cle !== this.plan.cle) {
        this.plan = { cle, nom, d: H };
        coupe = true;
      }
      v = PLANS[nom](H - this.plan.d, tourne?.sens);
      if (this.suivi) {
        const { e, fin, cote } = this.suivi,
          q = e.o.position;
        if (H > fin || e.vie <= 0) {
          this.suivi = null;
          coupe = true;
        } else {
          v = { p: [q.x + 6, Math.max(1.4, q.y * 0.55 + 1.2), q.z + cote * 9], c: [q.x - 0.5, q.y, q.z * 0.6], f: 46 };
          if (!this.suivi.vu) (coupe = true), (this.suivi.vu = true);
        }
      }
    } else {
      const a = 0.66 + (calme ? 0 : Math.sin(H * 0.11) * 0.09);
      const distance = this.vue === "bilan" ? 29 : 35;
      v = { p: [21 + distance * Math.cos(a), 6.1, distance * Math.sin(a)], c: [21, 1.75, -0.75], f: 33 };
      // Les menus partagent un seul plan : d'un écran à l'autre, l'image glisse au lieu de couper.
      const cle = this.vue === "bilan" ? "bilan" : "menu";
      coupe = this.plan.cle !== cle;
      this.plan = { cle };
    }
    const k = coupe ? 1 : 1 - Math.exp(-dt * 7);
    this.p.lerp(this.V.set(...v.p), k);
    this.c.lerp(this.V.set(...v.c), k);
    this.f += (v.f - this.f) * k;
    this.secousse *= Math.exp(-dt * 5);
    const j = calme ? 0 : this.secousse * 0.2 + (enJeu ? 0.012 * Math.exp(-(b - Math.floor(b)) * 8) * (0.4 + this.synchro) : 0);
    // Portrait ou fenêtre étroite : on élargit pour garder la machine dans le cadre.
    const etroit = borne(1.48 / this.camera.aspect, 1, 2.45);
    this.camera.position.copy(this.p).sub(this.c).multiplyScalar(etroit).add(this.c);
    this.camera.position.x += Math.sin(H * 61) * j;
    this.camera.position.y = Math.max(0.12, this.camera.position.y + Math.sin(H * 73) * j);
    this.camera.fov = this.f;
    this.camera.lookAt(this.c);
    this.decor.dome.position.copy(this.camera.position);
  }
  /** Décale l'image pour laisser la place aux panneaux (fractions de la largeur et de la hauteur). */
  cadrer(x, y, glisse = false) {
    this.vise = [x, y];
    if (!glisse || mouvement.matches) this.cadrage = [x, y];
    this.taille = [0, 0];
  }

  rendre(dt) {
    const w = this.canvas.clientWidth,
      ht = this.canvas.clientHeight;
    if (!w || !ht) return;
    if (w !== this.taille[0] || ht !== this.taille[1]) {
      this.taille = [w, ht];
      this.camera.aspect = w / ht;
      this.rendu.setPixelRatio(this.ratio);
      this.rendu.setSize(w, ht, false);
      this.compo.setPixelRatio(this.ratio);
      this.compo.setSize(w, ht);
      this.fumee.mat.uniforms.echelle.value = this.feu.mat.uniforms.echelle.value = ht * this.ratio * 1.45;
    }
    const k = 1 - Math.exp(-dt * 6);
    this.cadrage = this.cadrage.map((v, i) => v + (this.vise[i] - v) * k);
    this.camera.setViewOffset(w, ht, -this.cadrage[0] * w, this.cadrage[1] * ht, w, ht);
    if (!this.rendu.shadowMap.autoUpdate) {
      this.imagesOmbre = ((this.imagesOmbre || 0) + 1) % 3;
      if (this.imagesOmbre === 0) this.rendu.shadowMap.needsUpdate = true;
    }
    this.compo.render(dt);
    this.adapter(dt);
  }
  /** Baisse la finesse d'image tant que la machine hôte ne tient pas la cadence. */
  adapter(dt) {
    const m = this.mesure;
    if (document.hidden || dt > 0.2) return;
    m.s += dt;
    m.n++;
    if (m.s < 1.6) return;
    const moy = m.s / m.n;
    this.ips = Math.round(1 / moy);
    m.n = m.s = 0;
    m.lent = moy > 1 / 42 ? (m.lent || 0) + 1 : 0;
    if (m.lent < 2) return;
    m.lent = 0;
    if (this.ratio > 0.8) {
      this.ratio = Math.max(0.75, this.ratio * 0.78);
      this.taille = [0, 0];
    } else if (this.halo.enabled) this.halo.enabled = false;
    else this.rendu.shadowMap.autoUpdate = false;
  }
}
