// Particules (fumée, étincelles, confettis) et solides éjectés (ballast, boulons, pièces de la machine).
import * as THREE from "../vendor/three.module.js";
import { COURBE } from "./decor.js";

/** Hauteur du sol à la distance |z| de l'axe de la voie. */
export const sol = (z) => {
  const a = Math.abs(z);
  return a < 1.75 ? -0.24 : a < 2.9 ? -0.24 - (a - 1.75) * 0.33 : -0.6;
};
const h = (a, b) => a + Math.random() * (b - a);

export class Nuage {
  constructor(scene, n, additif, courbe) {
    this.n = n;
    this.i = 0;
    this.p = Array.from({ length: n }, () => ({ vie: 0 }));
    const g = (this.geo = new THREE.BufferGeometry());
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    this.tai = new Float32Array(n);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("couleur", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("taille", new THREE.BufferAttribute(this.tai, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { echelle: { value: 900 }, uCourbe: courbe },
      vertexShader: `attribute vec4 couleur; attribute float taille; uniform float echelle,uCourbe; varying vec4 vC;
        void main(){ vC=couleur; vec3 p=position; ${COURBE} vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=min(400.,taille*echelle/max(.1,-m.z)); gl_Position=projectionMatrix*m; }`,
      fragmentShader: additif
        ? `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); gl_FragColor=vec4(vC.rgb*(1.+2.*a*a),a*vC.a); }`
        : `varying vec4 vC; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; float a=smoothstep(1.,.25,d); gl_FragColor=vec4(vC.rgb*(.82-.35*q.y),a*vC.a); }`,
      transparent: true,
      depthWrite: false,
      blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additif ? 6 : 5;
    scene.add(this.points);
    this.teinte = new THREE.Color();
  }
  emettre(x, y, z, vx, vy, vz, { vie = 1, taille = 0.3, croit = 0, couleur = "#fff", a = 1, poids = 0, frein = 0 } = {}) {
    const p = this.p[this.i];
    this.i = (this.i + 1) % this.n;
    this.teinte.set(couleur);
    Object.assign(p, { x, y, z, vx, vy, vz, vie, max: vie, taille, croit, r: this.teinte.r, g: this.teinte.g, b: this.teinte.b, a, poids, frein });
  }
  maj(dt, defile) {
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.vie <= 0) {
        if (this.tai[i]) this.tai[i] = 0;
        continue;
      }
      p.vie -= dt;
      p.vy -= p.poids * dt;
      const k = Math.exp(-p.frein * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      p.x += (p.vx - defile) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.poids > 0 && p.y < sol(p.z)) (p.y = sol(p.z)), (p.vy *= -0.4), (p.vx *= 0.6);
      p.taille += p.croit * dt;
      const f = Math.max(0, p.vie / p.max);
      this.pos.set([p.x, p.y, p.z], i * 3);
      this.col.set([p.r, p.g, p.b, p.a * Math.min(1, f * 1.6)], i * 4);
      this.tai[i] = p.taille;
    }
    for (const a of ["position", "couleur", "taille"]) this.geo.attributes[a].needsUpdate = true;
  }
}

/** Petits solides instanciés, avec rebond : cailloux, boulons, confettis. */
export class Eclats {
  constructor(scene, geo, mat, n, { rebond = 0.35, poids = 9.8, flotte = 0 } = {}) {
    this.m = new THREE.InstancedMesh(geo, mat, n);
    this.m.frustumCulled = false;
    this.m.castShadow = !flotte;
    this.n = n;
    this.i = 0;
    this.opt = { rebond, poids, flotte };
    this.p = Array.from({ length: n }, () => ({ vie: 0 }));
    this.mat4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) this.m.setMatrixAt(i, this.zero);
    this.teinte = new THREE.Color();
    scene.add(this.m);
  }
  lancer(x, y, z, vx, vy, vz, { taille = 1, vie = 5, couleur } = {}) {
    const k = this.i;
    this.i = (this.i + 1) % this.n;
    Object.assign(this.p[k], { x, y, z, vx, vy, vz, taille, vie, rx: h(0, 6), ry: h(0, 6), wx: h(-14, 14), wy: h(-14, 14) });
    if (couleur) {
      this.m.setColorAt(k, this.teinte.set(couleur));
      this.m.instanceColor.needsUpdate = true;
    }
  }
  maj(dt, defile) {
    const { rebond, poids, flotte } = this.opt;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.vie <= 0) {
        if (p.vu) this.m.setMatrixAt(i, this.zero), (p.vu = false);
        continue;
      }
      p.vie -= dt;
      p.vy -= poids * dt;
      if (flotte) {
        const k = Math.exp(-flotte * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
        p.x += Math.sin(p.rx + p.vie * 3) * dt * 0.6;
      }
      p.x += (p.vx - defile) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = sol(p.z) + 0.03;
      if (p.y < s) {
        p.y = s;
        p.vy = Math.abs(p.vy) > 0.6 ? -p.vy * rebond : 0;
        p.vx *= 0.55;
        p.vz *= 0.55;
        p.wx *= 0.5;
        p.wy *= 0.5;
      }
      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
      this.m.setMatrixAt(i, this.mat4.compose(this.v.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(p.rx, p.ry, 0)), this.s.setScalar(p.taille * Math.min(1, p.vie * 2))));
      p.vu = true;
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

/** Morceaux de machine (ou opérateurs) en liberté. */
export class Epaves {
  constructor(scene) {
    this.scene = scene;
    this.l = [];
  }
  lancer(objet, v, w, { rayon = 0.3, roule = false, parachute = null, vie = 14 } = {}) {
    this.scene.add(objet);
    const e = { o: objet, v, w, rayon, roule, parachute, vie };
    this.l.push(e);
    return e;
  }
  vider() {
    this.l.forEach((e) => this.scene.remove(e.o));
    this.l = [];
  }
  maj(dt, defile, sautBattement) {
    this.l = this.l.filter((e) => {
      const { o, v, w } = e;
      e.vie -= dt;
      if (e.parachute && v.y < 0 && !e.ouvert) {
        e.ouvert = 0.01;
        e.parachute.visible = true;
      }
      if (e.ouvert) {
        e.ouvert = Math.min(1, e.ouvert + dt * 3);
        e.parachute.scale.setScalar(e.ouvert);
        v.y += (-1.5 - v.y) * Math.min(1, dt * 4);
        v.x *= Math.exp(-dt);
        v.z = Math.sin(e.vie * 1.6) * 1.1;
        o.rotation.set(Math.sin(e.vie * 1.6) * 0.22, o.rotation.y, 0);
      } else v.y -= 9.8 * dt;
      o.position.x += (v.x - defile) * dt;
      o.position.y += v.y * dt;
      o.position.z += v.z * dt;
      if (!e.ouvert) {
        o.rotation.x += w.x * dt;
        o.rotation.y += w.y * dt;
        o.rotation.z += w.z * dt;
      }
      const s = sol(o.position.z) + e.rayon;
      if (o.position.y < s) {
        o.position.y = s;
        if (v.y < -1.2) {
          v.y *= e.roule ? -0.55 : -0.38;
          e.touche?.(o.position, -v.y);
        } else v.y = sautBattement && e.ouvert ? 2 : 0;
        const f = e.roule ? 0.995 : 0.6;
        v.x *= f;
        v.z *= f;
        if (!e.roule) w.multiplyScalar(0.55);
      }
      const reste = e.vie > 0 && o.position.x > -110;
      if (!reste) this.scene.remove(o);
      return reste;
    });
  }
}
