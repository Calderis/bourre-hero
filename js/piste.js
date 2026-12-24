// La file de rail vue du poste de bourrage, dessinée sur le téléphone.
import { GESTES } from "./partition.js";
import { COULEURS, ENCRE, picto } from "./dessin.js";
import { NOTES_TEXTE } from "./juge.js";

const POLICE = '"Barlow Condensed", "Arial Narrow", sans-serif';
const mouvement = matchMedia("(prefers-reduced-motion: reduce)");
const TEINTES = ["#ffa0a6", "#d9c4fa", "#a1f2c3", "#ffe35c"];

export class Piste {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext("2d");
    this.coup = 0;
    this.tremble = 0;
    this.verdicts = [];
    this.faits = new Map();
    this.cailloux = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 0.4 + Math.random(), Math.random()]);
  }
  preparer(niveau, file) {
    this.niv = niveau;
    this.notes = niveau.notes.filter((n) => n.file === file);
    this.faits.clear();
    this.verdicts = [];
    this.tenue = null;
    this.coup = this.tremble = -Infinity;
    // Assez de recul pour lire, moins de battements quand le tempo est lent.
    this.recul = Math.max(4, Math.min(7, niveau.tempo.at(-1)[1] / 26));
  }
  frappe() {
    this.coup = performance.now();
  }
  secoue() {
    this.tremble = performance.now();
  }
  prise(note) {
    this.tenue = note.i;
  }
  verdict(note, grade, ecart, raison, gain) {
    if (this.tenue === note.i) this.tenue = null;
    this.faits.set(note.i, { grade, quand: performance.now() });
    const detail = raison || (grade && grade < 3 && "td".includes(note.k) ? (ecart < 0 ? "un peu tôt" : "un peu tard") : "");
    this.verdicts = [{ grade, detail, gain, quand: performance.now(), k: note.k }];
  }
  dimensionner() {
    const r = Math.min(devicePixelRatio || 1, 2),
      w = this.c.clientWidth,
      h = this.c.clientHeight;
    if (this.c.width !== Math.round(w * r) || this.c.height !== Math.round(h * r)) {
      this.c.width = Math.round(w * r);
      this.c.height = Math.round(h * r);
    }
    this.g.setTransform(r, 0, 0, r, 0, 0);
    if (w !== this.largeur || h !== this.hauteur) {
      this.largeur = w;
      this.hauteur = h;
      this.fond = this.g.createLinearGradient(0, 0, 0, h);
      this.fond.addColorStop(0, "#39245b");
      this.fond.addColorStop(0.55, "#26183d");
      this.fond.addColorStop(1, "#181126");
    }
    return [w, h];
  }
  dessiner(t, partie) {
    const [W, H] = this.dimensionner(),
      g = this.g,
      n = this.niv,
      ici = n.battement(t),
      ms = performance.now();
    if (!W || !H) return;
    const calme = mouvement.matches;
    const ev = n.evenements.find((e) => ici >= e.b && ici < e.b + e.duree);
    const inverse = ev?.type === "inverse";
    const demi = Math.min(W * 0.44, 246),
      yFrappe = H - Math.max(H * 0.24, 67),
      yLoin = H * 0.13,
      K = 2.1,
      sLoin = 1 / (1 + K),
      yFuite = (yLoin - sLoin * yFrappe) / (1 - sLoin);
    const proj = (b) => {
      const z = Math.max(-0.42, (b - ici) / this.recul),
        s = 1 / (1 + z * K);
      return { y: yFuite + (yFrappe - yFuite) * s, s, z };
    };

    const rouge = partie.etat < 0.3;
    g.fillStyle = this.fond;
    g.fillRect(0, 0, W, H);
    g.save();
    if (inverse) {
      g.translate(0, H);
      g.scale(1, -1);
    }
    const tr = !calme && ms - this.tremble < 160 ? (Math.random() - 0.5) * 7 : 0;
    g.translate(W / 2 + tr, 0);

    // Banquette de ballast
    const haut = proj(ici + this.recul * 1.6),
      bas = { y: H + 40, s: (H + 40 - yFuite) / (yFrappe - yFuite) };
    g.fillStyle = "#302344";
    g.beginPath();
    g.moveTo(-demi * 1.25 * haut.s, haut.y);
    g.lineTo(demi * 1.25 * haut.s, haut.y);
    g.lineTo(demi * 1.25 * bas.s, bas.y);
    g.lineTo(-demi * 1.25 * bas.s, bas.y);
    g.fill();
    const boucle = this.recul * 2;
    for (const [x, b, r, v] of this.cailloux) {
      const p = proj(ici - 0.8 + ((((b * boucle - ici) % boucle) + boucle) % boucle));
      if (p.z > 1.5) continue;
      g.fillStyle = v > 0.5 ? "#45335f" : "#291d3b";
      g.fillRect((x - 0.5) * demi * 2.4 * p.s, p.y, 7 * r * p.s, 4 * r * p.s);
    }
    // Traverses au demi-temps
    for (let b = Math.ceil(ici * 2 - 2) / 2; b < ici + this.recul * 1.5; b += 0.5) {
      const p = proj(b),
        fort = Number.isInteger(b);
      g.fillStyle = fort ? "#655278" : "#4d3e64";
      g.fillRect(-demi * 0.98 * p.s, p.y - 5 * p.s, demi * 1.96 * p.s, 10 * p.s);
    }
    // Rails
    for (const c of [-1, 1]) {
      const x = c * demi * 0.66;
      g.fillStyle = "#aa96bf";
      g.beginPath();
      g.moveTo((x - 6) * haut.s, haut.y);
      g.lineTo((x + 6) * haut.s, haut.y);
      g.lineTo((x + 7) * bas.s, bas.y);
      g.lineTo((x - 7) * bas.s, bas.y);
      g.fill();
    }

    // Ligne de frappe et bourroirs
    const enfonce = Math.max(0, 1 - (ms - this.coup) / 170),
      tenu = this.tenue !== null,
      dernier = this.verdicts[0],
      impact = dernier && ms - dernier.quand < 250 ? dernier : null,
      touche = tenu ? COULEURS.h : impact ? TEINTES[impact.grade] : TEINTES[3],
      demiZone = demi * 1.065;
    g.fillStyle = touche;
    g.globalAlpha = 0.12 + 0.32 * Math.max(enfonce, tenu ? 1 : 0);
    g.fillRect(-demiZone, yFrappe - 29, demiZone * 2, 58);
    g.globalAlpha = 1;
    g.strokeStyle = touche;
    g.lineWidth = impact?.grade === 3 ? 3 : 2;
    g.beginPath();
    g.roundRect(-demiZone, yFrappe - 29, demiZone * 2, 58, 8);
    g.stroke();
    g.fillRect(-demiZone - 3, yFrappe - 3, 17, 6);
    g.fillRect(demiZone - 14, yFrappe - 3, 17, 6);
    if (!calme && impact?.grade >= 2) this.etincelles(demi, yFrappe, impact, (ms - impact.quand) / 250);

    // Notes, du fond vers l'avant
    const visibles = [];
    for (const x of this.notes) {
      if (x.b + x.l < ici - 1.2) continue;
      if (x.b > ici + this.recul * 1.45) break;
      visibles.push(x);
    }
    const suivante = visibles.find((x) => !this.faits.has(x.i) && this.tenue !== x.i);
    for (const x of visibles.reverse()) {
      const f = this.faits.get(x.i);
      if (f && f.grade) {
        const a = (ms - f.quand) / 200;
        if (!calme && a < 1) this.eclat(proj(Math.max(x.b, ici)), a, x, demi);
        continue;
      }
      const p = proj(this.tenue === x.i ? ici : x.b);
      if (ev?.type === "brouillard" && p.z > 0.3) continue;
      g.globalAlpha = f ? 0.25 : Math.min(1, (1.45 - p.z) * 3);
      if (x.l) {
        const q = proj(x.b + x.l);
        g.fillStyle = COULEURS[x.k];
        g.globalAlpha *= 0.55;
        g.beginPath();
        g.moveTo(-demi * 0.5 * p.s, p.y);
        g.lineTo(demi * 0.5 * p.s, p.y);
        g.lineTo(demi * 0.5 * q.s, q.y);
        g.lineTo(-demi * 0.5 * q.s, q.y);
        g.fill();
        g.globalAlpha = f ? 0.25 : 1;
      }
      this.note(x, p, demi, x === suivante, calme ? 0 : ms / 1000, inverse);
      g.globalAlpha = 1;
    }

    // Têtes de bourrage de part et d'autre
    const plonge = tenu ? 1 : calme ? 0 : enfonce;
    for (const c of [-1, 1]) {
      g.fillStyle = "#ff905a";
      const x = c * demi * 0.96;
      g.fillRect(x - 7, yFrappe - 72 + plonge * 21, 14, 33);
      g.fillStyle = "#c9b9d8";
      g.fillRect(x - 3, yFrappe - 40 + plonge * 21, 6, 21);
      g.beginPath();
      g.moveTo(x - 4, yFrappe - 19 + plonge * 21);
      g.lineTo(x + 4, yFrappe - 19 + plonge * 21);
      g.lineTo(x + 8, yFrappe - 4 + plonge * 21);
      g.lineTo(x - 8, yFrappe - 4 + plonge * 21);
      g.fill();
    }
    g.restore();

    this.textes(W, H, yFrappe, ev, inverse, ms, ici, t, calme);
    if (rouge) {
      g.lineWidth = 4;
      g.strokeStyle = "#ff9a90";
      g.strokeRect(2, 2, W - 4, H - 4);
      g.fillStyle = "#512824";
      g.fillRect(W / 2 - 67, 8, 134, 26);
      g.fillStyle = "#ffbab2";
      this.phrase("Machine fragile", W / 2, 21, 125, 18);
    }
  }
  note(x, p, demi, prochaine, phase, inverse) {
    const g = this.g,
      s = p.s,
      l = demi * 1.8 * s,
      h = 55 * s;
    const y = p.y + (x.k === "s" && prochaine ? Math.sin(phase * 40) * 3 * s : 0);
    g.fillStyle = "#0008";
    g.beginPath();
    g.roundRect(-l / 2, y - h / 2 + 5 * s, l, h, 7 * s);
    g.fill();
    g.fillStyle = COULEURS[x.k];
    g.beginPath();
    g.roundRect(-l / 2, y - h / 2, l, h, 7 * s);
    g.fill();
    if (prochaine) {
      g.lineWidth = 2 * s;
      g.strokeStyle = "#fff5db";
      g.stroke();
    }
    g.save();
    g.translate(0, y);
    if (inverse) g.scale(1, -1);
    const texte = GESTES[x.k].ordre;
    g.font = `700 ${34 * s}px ${POLICE}`;
    g.textBaseline = "middle";
    const lt = g.measureText(texte).width,
      c = 40 * s,
      total = lt + c + 12 * s;
    if (x.k === "d") {
      // Deux coups : la traverse est fendue de chaque côté du texte.
      const v = total / 2 + 14 * s;
      g.fillStyle = ENCRE.d;
      const trait = Math.max(0, l / 2 - v - 4 * s);
      g.fillRect(-l / 2 + 4 * s, -3 * s, trait, 6 * s);
      g.fillRect(v, -3 * s, trait, 6 * s);
    }
    const aGauche = x.k !== "g" || x.sens < 0;
    picto(g, x, aGauche ? -total / 2 + c / 2 : total / 2 - c / 2, 0, c, ENCRE[x.k], phase);
    g.fillStyle = ENCRE[x.k];
    g.textAlign = "left";
    g.fillText(texte, aGauche ? -total / 2 + c + 12 * s : -total / 2, 2 * s);
    g.restore();
  }
  eclat(p, a, x, demi) {
    const g = this.g;
    g.globalAlpha = 1 - a;
    g.strokeStyle = COULEURS[x.k];
    g.lineWidth = 8 * (1 - a) + 1;
    const l = demi * 1.8 * (1 + a * 0.25),
      h = 58 * (1 + a * 1.2);
    g.strokeRect(-l / 2, p.y - h / 2, l, h);
    g.globalAlpha = 1;
  }
  etincelles(demi, y, impact, a) {
    const g = this.g, ampleur = 1 - (1 - a) ** 2;
    g.globalAlpha = 1 - a;
    g.lineWidth = impact.grade === 3 ? 3 : 2;
    g.strokeStyle = TEINTES[impact.grade];
    g.beginPath();
    for (const sens of [-1, 1]) {
      for (const pente of [-1, -0.5, 0.25, 1]) {
        const x = sens * (demi * 0.78 + (10 + 16 * ampleur) * (1 - Math.abs(pente) / 2));
        g.moveTo(x, y + pente * (10 + 26 * ampleur));
        g.lineTo(x + sens * (7 + 7 * (1 - a)), y + pente * (16 + 34 * ampleur));
      }
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  textes(W, H, yFrappe, ev, inverse, ms, ici, t, calme) {
    const g = this.g;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (t < 0) {
      const y = H * 0.41;
      g.fillStyle = "#201330f5";
      g.beginPath();
      const l = Math.min(W - 16, 280);
      g.roundRect((W - l) / 2, y - 45, l, 97, 9);
      g.fill();
      g.strokeStyle = "#ba90dc";
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = TEINTES[3];
      this.phrase(String(Math.min(3, Math.ceil(-t / 0.8))), W / 2, y - 15, l - 20, 46);
      g.fillStyle = "#f7f3e8";
      this.phrase("Jouez quand la note atteint la ligne", W / 2, y + 26, l - 20, 22);
    }
    const v = this.verdicts[0];
    if (t >= 0 && (!v || ms - v.quand >= 650)) {
      const y = Math.min(H - 16, yFrappe + 50);
      g.fillStyle = TEINTES[3];
      this.phrase("Ligne de frappe", W / 2, inverse ? H - y : y, W - 24, 19);
    }
    if (v) {
      const a = (ms - v.quand) / 650;
      if (a < 1) {
        g.globalAlpha = calme || a < 0.65 ? 1 : (1 - a) / 0.35;
        const taille = Math.min(v.grade === 3 ? 44 : 39, Math.max(22, H * 0.075), W * 0.13);
        // En paysage, garder le conseil sur la même ligne que le gain.
        const compact = H - yFrappe < taille + 68;
        const bas = Math.min(H - taille / 2 - 7, yFrappe + 37 + taille / 2);
        const y = (inverse ? H - bas : bas) + (calme ? 0 : (inverse ? -1 : 1) * Math.max(0, 1 - a * 7) * 4);
        const texte = NOTES_TEXTE[v.grade] + (v.gain ? " +" + v.gain : "") + (compact && v.detail ? " · " + v.detail : "");
        g.font = `700 ${taille}px ${POLICE}`;
        const l = Math.min(W - 14, g.measureText(texte).width + 25), h = taille + 8;
        g.save();
        g.translate(W / 2, y);
        if (!calme && v.grade === 3) g.rotate(-0.027);
        g.beginPath();
        g.roundRect(-l / 2, -h / 2, l, h, 5);
        g.lineWidth = 3;
        g.strokeStyle = "#21142d";
        g.fillStyle = TEINTES[v.grade];
        g.stroke();
        g.fill();
        g.fillStyle = "#21142d";
        this.phrase(texte, 0, 0, l - 14, taille);
        g.restore();
        if (v.detail && !compact) {
          g.font = `600 21px ${POLICE}`;
          g.lineWidth = 6;
          const yDetail = y + (inverse ? -1 : 1) * (taille / 2 + 12);
          g.strokeStyle = "#21142d";
          g.fillStyle = "#fff3dc";
          g.strokeText(v.detail, W / 2, yDetail);
          g.fillText(v.detail, W / 2, yDetail);
        }
        g.globalAlpha = 1;
      }
    }
    if (ev) {
      const y = H * 0.33,
        ouvert = Math.min(1, (ici - ev.b) * 2.5, (ev.b + ev.duree - ici) * 2.5);
      if (ev.type === "reunion") {
        g.fillStyle = "#f3f3ee";
        g.fillRect(W * 0.08, H * 0.16, W * 0.84, H * 0.4 * ouvert);
        g.fillStyle = "#1d2124";
        if (ouvert > 0.9) {
          g.font = `700 52px ${POLICE}`;
          g.fillText("RÉUNION", W / 2, H * 0.3);
          this.phrase("Continuez, je regarde", W / 2, H * 0.4, W * 0.76, 26);
        }
      } else {
        g.fillStyle = "#b01822";
        g.fillRect(0, y - 34 * ouvert, W, 68 * ouvert);
        g.fillStyle = "#fff";
        if (ouvert > 0.9) this.phrase(ev.texte, W / 2, y, W * 0.92, 28);
      }
    }
  }
  phrase(t, x, y, large, taille) {
    this.g.font = `700 ${taille}px ${POLICE}`;
    const l = this.g.measureText(t).width;
    if (l > large) this.g.font = `700 ${(taille * large) / l}px ${POLICE}`;
    this.g.fillText(t, x, y);
  }
}
