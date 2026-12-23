// La file de rail vue du poste de bourrage, dessinée sur le téléphone.
import { GESTES } from "./partition.js";
import { COULEURS, ENCRE, picto } from "./dessin.js";
import { NOTES_TEXTE } from "./juge.js";

const POLICE = '"Barlow Condensed", "Arial Narrow", sans-serif';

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
  verdict(note, grade, ecart, raison) {
    if (this.tenue === note.i) this.tenue = null;
    this.faits.set(note.i, { grade, quand: performance.now() });
    const detail = raison || (grade && grade < 3 && "td".includes(note.k) ? (ecart < 0 ? "un peu tôt" : "un peu tard") : "");
    this.verdicts = [{ grade, detail, quand: performance.now(), k: note.k }];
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
    return [w, h];
  }
  dessiner(t, partie) {
    const [W, H] = this.dimensionner(),
      g = this.g,
      n = this.niv,
      ici = n.battement(t),
      ms = performance.now();
    const ev = n.evenements.find((e) => ici >= e.b && ici < e.b + e.duree);
    const inverse = ev?.type === "inverse";
    const demi = Math.min(W * 0.46, 230),
      yFrappe = H * 0.79,
      yLoin = H * 0.13,
      K = 2.1,
      sLoin = 1 / (1 + K),
      yFuite = (yLoin - sLoin * yFrappe) / (1 - sLoin);
    const proj = (b) => {
      const z = Math.max(-0.42, (b - ici) / this.recul),
        s = 1 / (1 + z * K);
      return { y: yFuite + (yFrappe - yFuite) * s, s, z };
    };

    const rouge = partie.etat < 0.3 ? 0.25 + 0.2 * Math.sin(ms / 90) : 0;
    g.fillStyle = "#1d2124";
    g.fillRect(0, 0, W, H);
    g.save();
    if (inverse) {
      g.translate(0, H * 1.0);
      g.scale(1, -1);
    }
    const tr = ms - this.tremble < 160 ? (Math.random() - 0.5) * 12 : 0;
    g.translate(W / 2 + tr, 0);

    // Banquette de ballast
    const haut = proj(ici + this.recul * 1.6),
      bas = { y: H + 40, s: (H + 40 - yFuite) / (yFrappe - yFuite) };
    g.fillStyle = "#33383b";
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
      g.fillStyle = v > 0.5 ? "#454c50" : "#262a2d";
      g.fillRect((x - 0.5) * demi * 2.4 * p.s, p.y, 7 * r * p.s, 4 * r * p.s);
    }
    // Traverses au demi-temps
    for (let b = Math.ceil(ici * 2 - 2) / 2; b < ici + this.recul * 1.5; b += 0.5) {
      const p = proj(b),
        fort = Number.isInteger(b);
      g.fillStyle = fort ? "#8b9296" : "#646b6f";
      g.fillRect(-demi * 0.98 * p.s, p.y - 7 * p.s, demi * 1.96 * p.s, 14 * p.s);
    }
    // Rails
    for (const c of [-1, 1]) {
      const x = c * demi * 0.66;
      g.fillStyle = "#c9ced1";
      g.beginPath();
      g.moveTo((x - 6) * haut.s, haut.y);
      g.lineTo((x + 6) * haut.s, haut.y);
      g.lineTo((x + 7) * bas.s, bas.y);
      g.lineTo((x - 7) * bas.s, bas.y);
      g.fill();
    }

    // Ligne de frappe et bourroirs
    const enfonce = Math.max(0, 1 - (ms - this.coup) / 170),
      tenu = this.tenue !== null;
    g.fillStyle = tenu ? COULEURS.h : "#ffffff";
    g.globalAlpha = 0.22 + 0.5 * Math.max(enfonce, tenu ? 1 : 0);
    g.fillRect(-demi * 1.02, yFrappe - 30, demi * 2.04, 60);
    g.globalAlpha = 1;
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.strokeRect(-demi * 1.02, yFrappe - 30, demi * 2.04, 60);

    // Notes, du fond vers l'avant
    const visibles = [];
    for (const x of this.notes) {
      if (x.b + x.l < ici - 1.2) continue;
      if (x.b > ici + this.recul * 1.45) break;
      visibles.push(x);
    }
    let suivante = visibles.find((x) => !this.faits.has(x.i) && this.tenue !== x.i);
    for (const x of visibles.reverse()) {
      const f = this.faits.get(x.i);
      if (f && f.grade) {
        const a = (ms - f.quand) / 200;
        if (a < 1) this.eclat(proj(Math.max(x.b, ici)), a, x, demi);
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
      this.note(x, p, demi, x === suivante, ms / 1000, inverse);
      g.globalAlpha = 1;
    }

    // Têtes de bourrage de part et d'autre
    const plonge = tenu ? 1 : enfonce;
    for (const c of [-1, 1]) {
      g.fillStyle = "#f0561c";
      const x = c * demi * 0.9;
      g.fillRect(x - 13, yFrappe - 92 + plonge * 26, 26, 44);
      g.fillStyle = "#aab2b6";
      g.fillRect(x - 5, yFrappe - 50 + plonge * 26, 10, 26);
      g.beginPath();
      g.moveTo(x - 7, yFrappe - 26 + plonge * 26);
      g.lineTo(x + 7, yFrappe - 26 + plonge * 26);
      g.lineTo(x + 13, yFrappe + plonge * 26);
      g.lineTo(x - 13, yFrappe + plonge * 26);
      g.fill();
    }
    g.restore();

    this.textes(W, H, yFrappe, partie, ev, inverse, ms, ici);
    if (rouge) {
      g.fillStyle = `rgba(214,38,30,${rouge * 0.6})`;
      g.fillRect(0, 0, W, 10);
      g.fillRect(0, H - 10, W, 10);
      g.fillRect(0, 0, 10, H);
      g.fillRect(W - 10, 0, 10, H);
    }
  }
  note(x, p, demi, prochaine, phase, inverse) {
    const g = this.g,
      s = p.s,
      l = demi * 1.8 * s,
      h = 58 * s;
    const y = p.y + (x.k === "s" && prochaine ? Math.sin(phase * 40) * 3 * s : 0);
    g.fillStyle = "#0008";
    g.fillRect(-l / 2, y - h / 2 + 7 * s, l, h);
    g.fillStyle = COULEURS[x.k];
    g.fillRect(-l / 2, y - h / 2, l, h);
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
      g.fillRect(-l / 2, -3 * s, l / 2 - v, 6 * s);
      g.fillRect(v, -3 * s, l / 2 - v, 6 * s);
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
  textes(W, H, yFrappe, partie, ev, inverse, ms, ici) {
    const g = this.g;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (ici < 0 || (ici < 8 && !this.faits.size)) {
      const t = ici < 0 ? "Tout l’écran sert de pédale" : "Attention…";
      g.font = `700 30px ${POLICE}`;
      g.fillStyle = "#fff";
      g.fillRect(W / 2 - g.measureText(t).width / 2 - 14, H * 0.46 - 25, g.measureText(t).width + 28, 48);
      g.fillStyle = "#1d2124";
      g.fillText(t, W / 2, H * 0.46);
    }
    const v = this.verdicts[0];
    if (v) {
      const a = (ms - v.quand) / 650;
      if (a < 1) {
        g.globalAlpha = a < 0.6 ? 1 : (1 - a) / 0.4;
        const y = (inverse ? H - yFrappe - 74 : Math.min(yFrappe + 66, H - 30)) - a * 8;
        g.font = `700 ${v.grade === 3 ? 54 : 44}px ${POLICE}`;
        g.lineWidth = 8;
        g.strokeStyle = "#1d2124";
        g.fillStyle = ["#ff6a5e", "#d9dee0", "#fff", "#ffd23c"][v.grade];
        g.strokeText(NOTES_TEXTE[v.grade], W / 2, y);
        g.fillText(NOTES_TEXTE[v.grade], W / 2, y);
        if (v.detail) {
          g.font = `600 21px ${POLICE}`;
          g.lineWidth = 6;
          g.strokeText(v.detail, W / 2, y + 34);
          g.fillText(v.detail, W / 2, y + 34);
        }
        g.globalAlpha = 1;
      }
    }
    if (partie.serie > 4) {
      const y = 34;
      g.textAlign = "left";
      g.font = `700 26px ${POLICE}`;
      g.lineWidth = 7;
      g.strokeStyle = "#1d2124";
      g.fillStyle = "#fff";
      g.strokeText(partie.serie + " d’affilée", 16, y);
      g.fillText(partie.serie + " d’affilée", 16, y);
      g.textAlign = "center";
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
