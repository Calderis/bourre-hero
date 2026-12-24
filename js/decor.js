// Ciel, lumière, voie, abords. Tout défile : la machine reste fixe, c'est le monde qui recule.
import * as THREE from "../vendor/three.module.js";
import { Bati, MAT_PEINT, geoCompagnon } from "./equipage.js";

/* Ambiances des cinq chantiers. `soleil` = direction vers la lumière. */
export const AMBIANCES = {
  aube: { zenith: "#6357b8", horizon: "#f7a887", sol: "#688675", soleil: [0.58, 0.36, 0.65], lumiere: "#ffd6ad", force: 2.55, ciel: "#b3c4ff", terre: "#6c536a", amb: 0.83, env: 0.38, brume: [40, 190], halo: 0.24, seuil: 1.03, lampes: "#ffd9a0", etoiles: 0.08, nuages: 0.65, expo: 1.04 },
  jour: { zenith: "#2f7fd0", horizon: "#d3e8f2", sol: "#7f9a55", soleil: [0.45, 0.8, 0.55], lumiere: "#fff1d6", force: 3.2, ciel: "#d8e8f8", terre: "#8a8a6a", amb: 0.9, env: 0.42, brume: [80, 280], halo: 0.18, seuil: 1, lampes: "#e8e8e0", etoiles: 0, nuages: 0.75, expo: 0.98 },
  nuit: { zenith: "#070d22", horizon: "#294366", sol: "#2c3a40", soleil: [-0.4, 0.75, 0.55], lumiere: "#a9c5ff", force: 1.55, ciel: "#8aace7", terre: "#272838", amb: 1.12, env: 0.28, brume: [27, 170], halo: 0.34, seuil: 0.98, lampes: "#fff0c0", etoiles: 1, nuages: 0.27, expo: 1.12, projecteurs: 1 },
  orage: { zenith: "#262c33", horizon: "#8b9399", sol: "#5f6a4e", soleil: [0.3, 0.8, 0.5], lumiere: "#d5e0ea", force: 1.7, ciel: "#a9b6c2", terre: "#4b4b45", amb: 0.95, env: 0.3, brume: [28, 160], halo: 0.35, seuil: 0.9, lampes: "#fff0c0", etoiles: 0, nuages: 1, expo: 1, pluie: 1, projecteurs: 0.45 },
  directeur: { zenith: "#2a0a18", horizon: "#ff6d2a", sol: "#5b3a2c", soleil: [0.85, 0.24, 0.45], lumiere: "#ff9a5a", force: 3, ciel: "#b06a7a", terre: "#4a2420", amb: 0.85, env: 0.28, brume: [40, 220], halo: 0.5, seuil: 0.85, lampes: "#ffd0a0", etoiles: 0.35, nuages: 0.8, expo: 1.05, projecteurs: 0.3 },
};

/* Virage : une seule fonction courbe tout le décor autour de la machine (x = 17), en parabole puis en ligne droite,
   et donne son dévers à la voie (rail extérieur plus haut). */
const D_COURBE = "uniform float uCourbe;";
export const COURBE = "{ p.y-=uCourbe*20.*p.z*(1.-smoothstep(1.7,3.,abs(p.z))); float c=p.x-17.; p.z+=uCourbe*7200.*(sqrt(1.+c*c/3600.)-1.); }";

/** Injecte une déformation GLSL en coordonnées monde dans un matériau standard (ou de profondeur). */
export function deformer(mat, uniformes, declarations, corps) {
  declarations += D_COURBE;
  corps += COURBE;
  mat.userData.courbe = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${declarations}\nvec3 deforme(vec3 p){${corps} return p;}`)
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition;
        mvPosition.xyz = deforme( mvPosition.xyz );
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || NUM_SPOT_LIGHT_COORDS > 0\nworldPosition.xyz = deforme( worldPosition.xyz );\n#endif");
  };
  mat.customProgramCacheKey = () => corps;
  return mat;
}

function texBruit(t, [r, g, b], amp) {
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const x = c.getContext("2d"),
    d = x.createImageData(t, t);
  for (let i = 0; i < t * t; i++) {
    const n = (Math.random() - 0.5) * amp;
    d.data.set([r + n, g + n, b + n, 255], i * 4);
  }
  x.putImageData(d, 0, 0);
  const m = new THREE.CanvasTexture(c);
  m.wrapS = m.wrapT = THREE.RepeatWrapping;
  m.colorSpace = THREE.SRGBColorSpace;
  m.anisotropy = 8;
  return m;
}

const PANNEAUX = [
  ["RALENTIR", "BOURRAGE EN RYTHME", "#f2b90f", "#1f2427"],
  ["CAFÉ", "À 300 M (ENVIRON)", "#1f5fb0", "#ffffff"],
  ["CHANTIER MUSICAL", "OREILLES OBLIGATOIRES", "#f6f7f5", "#1f2427"],
  ["PORT DU CASQUE", "ET DU TEMPO", "#1f5fb0", "#ffffff"],
  ["SOURIEZ", "LE DIRECTEUR REGARDE", "#c3221c", "#ffffff"],
  ["1 080 TRAVERSES", "SANS ACCIDENT", "#178a4b", "#ffffff"],
];
function panneau([a, b, fond, encre]) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 300;
  const g = c.getContext("2d");
  g.fillStyle = fond;
  g.fillRect(0, 0, 640, 300);
  g.strokeStyle = g.fillStyle = encre;
  g.lineWidth = 12;
  g.strokeRect(16, 16, 608, 268);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const ecrire = (t, y, taille) => {
    g.font = `700 ${taille}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const l = g.measureText(t).width;
    if (l > 560) g.font = `700 ${(taille * 560) / l}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.fillText(t, 320, y);
  };
  ecrire(a, 118, 110);
  ecrire(b, 216, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
}

const TRONCON = 60,
  NB_TRONCONS = 6,
  LONG = TRONCON * NB_TRONCONS;

export class Decor {
  constructor(scene, rendu) {
    this.scene = scene;
    this.dist = 0;
    this.uCourbe = { value: 0 };
    this.uVoie = { uDefaut: { value: 0 }, uDist: { value: 0 }, uCourbe: this.uCourbe };
    this.ciel();
    this.lumieres(rendu);
    this.voie();
    this.abords();
    this.pluie();
    this.regler("aube", true);
  }

  ciel() {
    this.uCiel = { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sol: { value: new THREE.Color() }, soleil: { value: new THREE.Vector3(1, 0.3, 0) }, astre: { value: new THREE.Color() }, etoiles: { value: 0 }, nuages: { value: 0 }, temps: { value: 0 }, eclair: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uCiel,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: "varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `
        uniform vec3 zenith,horizon,sol,soleil,astre; uniform float etoiles,nuages,temps,eclair; varying vec3 vD;
        float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
        void main(){
          vec3 d=normalize(vD); float y=d.y;
          vec3 c=mix(horizon,zenith,pow(clamp(y*1.7,0.,1.),.62));
          float s=max(0.,dot(d,normalize(soleil)));
          c+=astre*(pow(s,6.)*.28+pow(s,60.)*.45);
          c=mix(c,astre*1.8+.25,smoothstep(.9988,.9993,s));
          if(y>.01){ vec2 q=d.xz/(y+.12)*1.5+vec2(temps*.012,0.);
            q*=vec2(1.8,.65);
            float n=nn(q)*.55+nn(q*2.3)*.28+nn(q*5.1)*.17;
            float k=smoothstep(.59-.34*nuages,.81,n)*smoothstep(.012,.13,y)*nuages;
            vec3 peau=mix(zenith,horizon,.62)+astre*(.1+.26*pow(s,3.));
            c=mix(c,peau,k*.72);
            vec2 g=floor(d.xz/(abs(y)+.25)*130.); float e=hh(g); c+=etoiles*step(.9965,e)*(.5+.5*sin(temps*2.+e*600.))*smoothstep(.03,.3,y); }
          c+=eclair*vec3(.75,.82,1.);
          c=mix(c,sol,1.-smoothstep(-.03,0.,y));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), m);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    this.scene.fog = new THREE.Fog("#fff", 50, 250);
    // Collines : silhouettes prises dans la brume
    const b = new Bati();
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + Math.random() * 0.1,
        r = 190 + Math.random() * 60;
      if (Math.abs(Math.sin(a)) < 0.16) continue;
      b.rocher("#6f7f6a", Math.cos(a) * r, -8, Math.sin(a) * r, 26 + Math.random() * 30, 0.55 + Math.random() * 0.5);
    }
    // Les collines ne se courbent pas : elles tournent autour de la machine.
    const m2 = MAT_PEINT.clone();
    m2.userData.courbe = true;
    this.collines = new THREE.Mesh(b.geo(), m2);
    this.cap = 0;
    this.collines.position.x = 17;
    this.scene.add(this.collines);
  }

  lumieres() {
    this.hemi = new THREE.HemisphereLight();
    this.soleil = new THREE.DirectionalLight();
    const s = this.soleil;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.normalBias = 0.04;
    s.shadow.bias = -0.0004;
    Object.assign(s.shadow.camera, { left: -26, right: 26, top: 17, bottom: -13, near: 1, far: 110 });
    s.target.position.set(18, 0, 0);
    this.scene.add(this.hemi, s, s.target);
    this.contrejour = new THREE.DirectionalLight();
    this.contrejour.position.set(4, 8, -20);
    this.contrejour.target = s.target;
    this.scene.add(this.contrejour);
    // Projecteurs de chantier, sur la zone de bourrage
    this.projos = [1, -1].map((c) => {
      const l = new THREE.SpotLight("#fff0c8", 0, 45, 0.62, 0.7, 1.4);
      l.position.set(27, 9, c * 11);
      l.target.position.set(19.5, 0, c * 0.8);
      this.scene.add(l, l.target);
      return l;
    });
  }

  voie() {
    const D = "uniform float uDefaut; uniform float uDist;",
      onde = `float q=smoothstep(33.5,52.,p.x)*uDefaut; float w=p.x+uDist; p.z+=q*(sin(w*.31)*.55+sin(w*.13+1.)*.6); p.y+=q*sin(w*.47)*.16;`;
    const mat = (o) => deformer(new THREE.MeshStandardMaterial(o), this.uVoie, D, onde);
    const rails = new THREE.Group(),
      A = -110,
      L = 330,
      profil = [[-0.075, -0.172], [0.075, -0.172], [0.075, -0.16], [0.02, -0.142], [0.0085, -0.112], [0.0085, -0.052], [0.036, -0.036], [0.036, -0.008], [0.028, 0], [-0.028, 0], [-0.036, -0.008], [-0.036, -0.036], [-0.0085, -0.052], [-0.0085, -0.112], [-0.02, -0.142], [-0.075, -0.16]];
    const acier = mat({ color: "#6b4a38", roughness: 0.75, metalness: 0.4 }),
      poli = mat({ color: "#d9dee4", roughness: 0.18, metalness: 0.95 });
    for (const c of [1, -1]) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(profil.map((p) => new THREE.Vector2(...p))), { depth: L, steps: 220, bevelEnabled: false });
      g.rotateY(Math.PI / 2).translate(A, 0, c * 0.7535);
      const r = new THREE.Mesh(g, acier);
      r.receiveShadow = true;
      const d = new THREE.Mesh(new THREE.BoxGeometry(L, 0.002, 0.05, 220, 1, 1).translate(A + L / 2, 0.0005, c * 0.7535), poli);
      d.receiveShadow = true;
      rails.add(r, d);
    }
    this.scene.add(rails);
    // Traverses béton : pas de 0,60 m, on fait glisser le motif
    const n = Math.floor(230 / 0.6),
      M = new THREE.Matrix4();
    this.traverses = new THREE.Group();
    const t = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.2, 2.5), mat({ color: "#a8a199", roughness: 0.95 }), n),
      s = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.05, 0.26), acier, n * 2);
    for (let i = 0; i < n; i++) {
      const x = -60 + 0.08 + i * 0.6;
      t.setMatrixAt(i, M.makeTranslation(x, -0.272, 0));
      [1, -1].forEach((c, j) => s.setMatrixAt(i * 2 + j, M.makeTranslation(x, -0.165, c * 0.7535)));
    }
    t.receiveShadow = true;
    t.frustumCulled = s.frustumCulled = false;
    this.traverses.add(t, s);
    this.scene.add(this.traverses);
    // Banquette et pierres
    const lit = new THREE.ExtrudeGeometry(new THREE.Shape([[-3, -0.66], [3, -0.66], [1.78, -0.25], [-1.78, -0.25]].map((p) => new THREE.Vector2(...p))), { depth: L, steps: 110, bevelEnabled: false }).rotateY(Math.PI / 2).translate(A, 0, 0);
    this.texLit = texBruit(128, [118, 110, 102], 90);
    const banc = new THREE.Mesh(lit, mat({ map: this.texLit, roughness: 1 }));
    banc.receiveShadow = true;
    this.scene.add(banc);
    const PAS = 12,
      REP = 9,
      N = 2300,
      pierres = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.052, 0), mat({ roughness: 1, flatShading: true }), N * REP),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      v = new THREE.Vector3(),
      k = new THREE.Vector3(),
      c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const x = Math.random() * PAS,
        z = (Math.random() * 2 - 1) * 2.85,
        a = Math.abs(z),
        y = a < 1.75 ? -0.235 : -0.235 - (a - 1.75) * 0.33,
        f = (((x - 0.08) % 0.6) + 0.6) % 0.6,
        cache = a < 1.25 && (f < 0.15 || f > 0.45),
        g = 0.6 + Math.random() * 0.9;
      q.setFromEuler(e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      c.setHSL(0.07 + Math.random() * 0.03, 0.05 + Math.random() * 0.08, 0.2 + Math.random() * 0.26);
      for (let r = 0; r < REP; r++) {
        pierres.setMatrixAt(i * REP + r, M.compose(v.set(-36 + r * PAS + x, cache ? -0.36 : y + Math.random() * 0.02, z), q, k.set(g, g * 0.75, g * 1.1)));
        pierres.setColorAt(i * REP + r, c);
      }
    }
    pierres.receiveShadow = true;
    pierres.frustumCulled = false;
    this.pierres = pierres;
    this.scene.add(pierres);
    // Terrain
    this.texSol = texBruit(256, [205, 208, 196], 70);
    this.texSol.repeat.set(110, 110);
    this.matSol = new THREE.MeshStandardMaterial({ map: this.texSol, roughness: 1 });
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(660, 660).rotateX(-Math.PI / 2).translate(17, -0.62, 0), this.matSol);
    sol.receiveShadow = true;
    this.scene.add(sol);
    // Caténaire
    const fils = new Bati();
    for (let x = -150; x < 260; x += 10) fils.cyl("#4a4f52", [x, 5.6, 0], [x + 10, 5.6, 0], 0.012, 0.012, 4).cyl("#4a4f52", [x, 6.8, 0], [x + 10, 6.8, 0], 0.014, 0.014, 4);
    this.scene.add(new THREE.Mesh(fils.geo(), MAT_PEINT));
  }

  abords() {
    this.matLampe = new THREE.MeshBasicMaterial({ color: "#fff" });
    const h = (a, b) => a + Math.random() * (b - a);
    const paneaux = PANNEAUX.map(panneau);
    this.troncons = Array.from({ length: NB_TRONCONS }, (_, i) => {
      const g = new THREE.Group(),
        b = new Bati(),
        l = new Bati();
      // Poteau caténaire
      b.boite("#8d9699", 4, 3, -3.7, 0.24, 7.6, 0.24).cyl("#8d9699", [4, 6.6, -3.7], [4, 6.8, 0], 0.045).cyl("#8d9699", [4, 5.2, -3.7], [4, 6.7, -0.5], 0.035).cyl("#8d9699", [4, 5.6, -3.6], [4, 5.62, 0.1], 0.03).boite("#6b7274", 4, -0.5, -3.7, 0.7, 0.4, 0.7);
      // Piste de chantier, côté droit
      for (let x = 2.5; x < 60; x += 5) b.boite("#8f8674", x, -0.6, 8.4, 5, 0.06, 4.6);
      for (let x = 2; x < 60; x += 6) {
        b.cyl("#e8501a", [x, -0.57, 5.4], [x, 0.05, 5.4], 0.17, 0.03, 10).boite("#e8501a", x, -0.56, 5.4, 0.42, 0.04, 0.42).cyl("#f4f4ee", [x, -0.36, 5.4], [x, -0.2, 5.4], 0.12, 0.085, 10);
      }
      // Végétation
      const arbre = (x, z, t) => {
        if (Math.random() < 0.55) {
          b.cyl("#5d4632", [x, -0.7, z], [x, 1.4 * t, z], 0.16 * t, 0.12 * t, 6);
          for (let k = 0; k < 3; k++) b.cyl(["#38603a", "#3f6b3f", "#4a7a45"][k], [x, (0.9 + k * 1.25) * t, z], [x, (2.7 + k * 1.35) * t, z], (1.5 - k * 0.4) * t, 0.02, 8);
        } else {
          b.cyl("#6a523c", [x, -0.7, z], [x, 2 * t, z], 0.17 * t, 0.12 * t, 6);
          b.rocher("#5b8544", x, 3 * t, z, 1.5 * t, 0.95).rocher("#6b9650", x + 0.8 * t, 3.5 * t, z + 0.4 * t, 0.95 * t, 0.9);
        }
      };
      for (let k = 0; k < 13; k++) arbre(h(1, 59), -h(17, 50), h(1, 1.9));
      for (let k = 0; k < 8; k++) arbre(h(1, 59), h(34, 62), h(1, 1.9));
      for (let k = 0; k < 16; k++) b.rocher(["#5d7f3f", "#6f8d49", "#4f7038"][k % 3], h(0, 60), -0.55, (k % 2 ? 1 : -1) * h(5.4, 7.5) - (k % 2 ? -8 : 0), h(0.25, 0.6), 0.7);
      // Mobilier de chantier, différent par tronçon
      const fourgon = (x, z, c) => {
        b.boite(c, x, 0.75, z, 4.6, 1.9, 1.9).boite(c, x + 2.7, 0.35, z, 1, 1.1, 1.9).boite("#23313d", x + 2.35, 1.2, z, 0.62, 0.7, 1.92, 0.25);
        for (const dx of [-1.5, 2.2]) for (const dz of [-0.95, 0.95]) b.cyl("#1b1d1f", [x + dx, -0.2, z + dz - 0.1], [x + dx, -0.2, z + dz + 0.1], 0.38, 0.38, 14);
        b.boite("#ff9d1c", x + 1.2, 1.8, z, 0.5, 0.18, 1.2);
      };
      const mat = (x, z) => {
        b.cyl("#d8a315", [x, -0.6, z], [x, 6.6, z], 0.09, 0.06, 8).boite("#d8a315", x, -0.3, z, 1.5, 0.5, 0.9);
        b.boite("#2b2f31", x, 6.8, z, 0.3, 0.5, 1.9);
        for (const d of [-0.62, 0, 0.62]) l.boite("#ffffff", x - 0.05, 6.75, z - Math.sign(z) * 0.18 + d, 0.42, 0.34, 0.44);
      };
      mat(34, -9.6);
      if (i % 2) mat(12, -14);
      if (i === 0 || i === 3) fourgon(20, -15.5, i ? "#f4f4ef" : "#e2571c");
      if (i === 1) for (let k = 0; k < 4; k++) for (let j = 0; j < 6 - k; j++) b.boite(j % 2 ? "#a59d92" : "#b4aca0", 40, -0.45 + k * 0.24, 11.2 + (j + k / 2) * 0.32, 2.5, 0.21, 0.27);
      if (i === 2) {
        // Mini-pelle
        const x = 22, z = -9.4;
        b.boite("#22262a", x, -0.35, z - 0.7, 2.4, 0.5, 0.42).boite("#22262a", x, -0.35, z + 0.7, 2.4, 0.5, 0.42).boite("#f2b90f", x - 0.2, 0.35, z, 1.9, 0.8, 1.6).boite("#22313c", x + 0.1, 1.25, z - 0.3, 1, 1.1, 0.9).boite("#f2b90f", x + 0.1, 1.86, z - 0.3, 1.1, 0.1, 1);
        b.cyl("#f2b90f", [x + 0.7, 0.6, z + 0.35], [x + 2.1, 2.3, z + 0.35], 0.16, 0.13, 6).cyl("#f2b90f", [x + 2.1, 2.3, z + 0.35], [x + 3.1, 0.6, z + 0.35], 0.13, 0.1, 6).boite("#3a3f42", x + 3, 0.3, z + 0.35, 0.6, 0.5, 0.7, 0.5);
      }
      if (i === 4) {
        // Base vie et machine à café, de l'autre côté de la voie pour ne jamais masquer la machine
        b.boite("#f0efe8", 24, 0.75, -14.5, 6, 2.5, 2.4).boite("#2c6fb4", 24, 2.05, -14.5, 6.1, 0.14, 2.5).boite("#2a3a46", 23, 0.9, -13.28, 1.3, 0.9, 0.04).boite("#dd450e", 25.6, 0.45, -13.28, 0.9, 1.9, 0.05);
        b.boite("#7a5a3c", 27.8, 0.1, -12.5, 1.4, 0.08, 0.7).cyl("#7a5a3c", [27.8, -0.6, -12.5], [27.8, 0.1, -12.5], 0.05).cyl("#c3221c", [27.6, 0.14, -12.5], [27.6, 0.62, -12.5], 0.14, 0.12, 12);
      }
      if (i === 5) for (let k = 0; k < 7; k++) b.rocher(["#8c857b", "#7d766c", "#99928a"][k % 3], 38 + h(-3, 3), -0.7, 10.5 + h(-1, 1), h(0.8, 1.7), 0.7);
      // Panneau
      const zP = i % 2 ? 6.3 : -6,
        p = new THREE.Mesh(new THREE.BoxGeometry(3, 1.4, 0.06), [MAT_PEINT, MAT_PEINT, MAT_PEINT, MAT_PEINT, paneaux[i], paneaux[i]]);
      p.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(p.geometry.attributes.position.count * 3).fill(0.6), 3));
      p.position.set(48, 1.35, zP);
      p.rotation.y = Math.PI / 2 - (zP > 0 ? 0.6 : 2.5) + (zP > 0 ? 0 : 0);
      for (const d of [-1.1, 1.1]) b.cyl("#8d9699", [48 + d * 0.55, -0.7, zP - d * 0.8 * Math.sign(zP)], [48 + d * 0.55, 1.6, zP - d * 0.8 * Math.sign(zP)], 0.045);
      const m = new THREE.Mesh(b.geo(), MAT_PEINT);
      m.castShadow = m.receiveShadow = true;
      g.add(m, new THREE.Mesh(l.geo(), this.matLampe), p);
      this.scene.add(g);
      return g;
    });
    // Compagnons le long de la piste
    this.foule = [0, 1, 2, 3].map((i) => {
      const m = new THREE.InstancedMesh(geoCompagnon(i), MAT_PEINT, 14);
      m.frustumCulled = false;
      m.castShadow = true;
      this.scene.add(m);
      return m;
    });
    this.places = this.foule.flatMap((m, j) => Array.from({ length: 14 }, (_, k) => ({ m, k, x: (k * 25.7 + j * 6.1 + Math.random() * 3) % LONG, z: j === 3 ? -5.2 - Math.random() * 1.2 : 6.1 + Math.random() * 1.6, d: Math.random() * 0.25, r: Math.random() })));
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.E = new THREE.Euler();
    this.V = new THREE.Vector3();
    this.S = new THREE.Vector3(1, 1, 1);
  }

  /** Soumet au virage tout ce qui ne l'est pas encore (le sol, uni, et le ciel restent droits). */
  courber(racine) {
    this.ombre ||= deformer(new THREE.MeshDepthMaterial(), { uCourbe: this.uCourbe }, "", "");
    racine.traverse((o) => {
      if (!o.material || o.material === this.matSol) return;
      for (const m of [].concat(o.material)) {
        if (m.isShaderMaterial || m.isPointsMaterial) return;
        if (!m.userData.courbe) deformer(m, { uCourbe: this.uCourbe }, "", ""), (m.needsUpdate = true);
      }
      if (o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = this.ombre;
      o.frustumCulled = false;
    });
  }

  pluie() {
    const n = 1500,
      p = new Float32Array(n * 6),
      b = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 70 - 18,
        y = Math.random() * 20,
        z = Math.random() * 44 - 22;
      p.set([x, y, z, x, y, z], i * 6);
      b[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("bout", new THREE.BufferAttribute(b, 1));
    this.uPluie = { temps: { value: 0 }, force: { value: 0 }, vent: { value: 4 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uPluie,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float bout; uniform float temps,vent; varying float vA;
        void main(){ vec3 p=position; float y=mod(p.y-temps*19.,20.); p.x-=(20.-y)*vent*.09; p.y=y-.6+bout*.75; p.x+=bout*vent*.09*.75; vA=1.-bout*.8; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: "uniform float force; varying float vA; void main(){ gl_FragColor=vec4(.8,.88,.95,.42*vA*force); }",
    });
    this.gouttes = new THREE.LineSegments(g, m);
    this.gouttes.frustumCulled = false;
    this.scene.add(this.gouttes);
  }

  regler(nom) {
    const a = (this.a = AMBIANCES[nom]),
      u = this.uCiel;
    u.zenith.value.set(a.zenith);
    u.horizon.value.set(a.horizon);
    u.sol.value.set(a.horizon);
    u.astre.value.set(a.lumiere);
    u.soleil.value.set(...a.soleil);
    u.etoiles.value = a.etoiles;
    u.nuages.value = a.nuages;
    this.scene.fog.color.set(a.horizon).lerp(new THREE.Color(a.zenith), 0.12);
    [this.scene.fog.near, this.scene.fog.far] = a.brume;
    this.hemi.color.set(a.ciel);
    this.hemi.groundColor.set(a.terre);
    this.hemi.intensity = a.amb;
    this.soleil.color.set(a.lumiere);
    this.soleil.intensity = a.force;
    this.soleil.position.set(...a.soleil).normalize().multiplyScalar(46).add(this.soleil.target.position);
    this.contrejour.color.set(a.ciel);
    this.contrejour.intensity = a.projecteurs ? 0.65 : 0.82;
    this.scene.environmentIntensity = a.env;
    this.matSol.color.set(a.sol);
    this.matLampe.color.set(a.lampes).multiplyScalar(a.projecteurs ? 1.9 : 0.55);
    this.projos.forEach((l) => (l.intensity = (a.projecteurs || 0) * 260));
    this.gouttes.visible = !!a.pluie;
    this.uPluie.force.value = a.pluie || 0;
  }

  /** dist : mètres parcourus ; liesse : 0..1, ardeur de la foule. */
  maj(dt, dist, phase, liesse, vitesse) {
    this.dist = dist;
    const mod = (v, n) => ((v % n) + n) % n;
    this.uVoie.uDist.value = dist;
    this.traverses.position.x = -mod(dist, 0.6);
    this.pierres.position.x = -mod(dist, 12);
    this.texLit.offset.y = -mod(dist, 1);
    this.texSol.offset.x = mod(dist / 6, 1);
    this.troncons.forEach((g, i) => (g.position.x = mod(i * TRONCON - dist, LONG) - 120));
    this.uCiel.temps.value += dt;
    this.uCiel.eclair.value *= Math.exp(-dt * 7);
    this.uPluie.temps.value += dt;
    this.uPluie.vent.value = 3 + vitesse * 1.2;
    this.cap += 2 * this.uCourbe.value * vitesse * dt;
    this.collines.rotation.y = dist * 0.00004 + this.cap;
    for (const p of this.places) {
      const x = mod(p.x - dist, LONG) - 120,
        s = Math.abs(Math.sin((phase + p.d) * Math.PI)) * (0.05 + 0.55 * liesse * (0.6 + p.r * 0.6));
      this.E.set(0, (p.z > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(phase * Math.PI + p.r * 6) * 0.2 * liesse, Math.sin(phase * Math.PI * 0.5 + p.r) * 0.12 * liesse);
      p.m.setMatrixAt(p.k, this.M.compose(this.V.set(x, -0.6 + s, p.z), this.Q.setFromEuler(this.E), this.S));
    }
    this.foule.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  foudre() {
    this.uCiel.eclair.value = 1.1;
  }
}
