// Bandeau du bas : la voie vue de dessus, façon plan de chantier. Rail gauche en haut, rail droit en bas.
import { COULEURS, ENCRE, picto, chevrons } from "./dessin.js";

export class Plan {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext("2d");
    this.coups = { G: 0, D: 0 };
    this.eclats = [];
  }
  coup(file, note, grade) {
    this.coups[file] = performance.now();
    this.eclats.push({ file, k: note.k, grade, q: performance.now() });
    if (this.eclats.length > 12) this.eclats.shift();
  }
  dessiner(niv, b, statuts, tenues) {
    const r = Math.min(devicePixelRatio || 1, 2),
      W = this.c.clientWidth,
      H = this.c.clientHeight,
      g = this.g;
    if (this.c.width !== Math.round(W * r) || this.c.height !== Math.round(H * r)) {
      this.c.width = Math.round(W * r);
      this.c.height = Math.round(H * r);
    }
    g.setTransform(r, 0, 0, r, 0, 0);
    g.fillStyle = "#f6f7f5";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#1f2427";
    g.fillRect(0, 0, W, 3);
    const x0 = W * 0.2,
      pas = Math.max(80, (W * 0.8) / 9),
      X = (t) => x0 + (t - b) * pas,
      yG = H * 0.3,
      yD = H * 0.74,
      e = H * 0.3,
      ms = performance.now();
    // Traverses : une par demi-temps, renforcée sur le premier temps de chaque mesure
    for (let t = Math.floor((b - x0 / pas) * 2) / 2; t < b + (W - x0) / pas + 1; t += 0.5) {
      const un = Number.isInteger(t),
        mes = un && ((t % 4) + 4) % 4 === 0;
      g.fillStyle = mes ? "#a7afb0" : un ? "#cbd0cf" : "#e0e3e1";
      g.fillRect(X(t) - pas * 0.085, H * 0.09, pas * 0.17, H * 0.86);
      if (mes && t >= 0) {
        g.fillStyle = "#1f2427";
        g.font = '600 15px "Barlow Condensed", sans-serif';
        g.textAlign = "center";
        g.fillText("PK " + (t / 4 + 1), X(t) + pas * 0.25, H * 0.545);
      }
    }
    for (const y of [yG, yD]) {
      g.fillStyle = "#1f2427";
      g.fillRect(0, y - 4, W, 2);
      g.fillRect(0, y + 2, W, 2);
    }
    // Virages : ruban de balises entre les deux files
    for (const v of niv.virages) {
      if (v.b > b + 10 || v.b + v.l < b - 3) continue;
      const a = X(v.b),
        l = X(v.b + v.l) - a,
        h = H * 0.12,
        y = H * 0.52,
        texte = v.sens < 0 ? "PENCHEZ À GAUCHE" : "PENCHEZ À DROITE";
      g.fillStyle = "#1f2427";
      g.fillRect(a, y - h / 2, l, h);
      g.save();
      g.beginPath();
      g.rect(a, y - h / 2, l, h);
      g.clip();
      g.font = `700 ${h * 0.82}px "Barlow Condensed", sans-serif`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      const lt = g.measureText(texte).width;
      for (let x = a + 14; x < a + l; x += lt + h * 5.4) {
        chevrons(g, x + h * 1.5, y, h * 0.6, v.sens, 4, "#f2b90f", ms / 600);
        g.fillStyle = "#fff";
        g.fillText(texte, x + h * 3.6, y + 1);
      }
      g.restore();
      g.textBaseline = "alphabetic";
    }
    // Zone de bourrage
    g.fillStyle = "#1f242714";
    g.fillRect(x0 - pas * 0.3, 0, pas * 0.6, H);
    for (const [file, y] of [["G", yG], ["D", yD]]) {
      const p = Math.max(0, 1 - (ms - this.coups[file]) / 160),
        t = tenues[file] ? 1 : p;
      g.lineWidth = 4 + t * 4;
      g.strokeStyle = t ? "#dd450e" : "#1f2427";
      const c = e * (0.56 - 0.07 * t);
      g.strokeRect(x0 - c, y - c, 2 * c, 2 * c);
    }
    // Notes
    for (const n of niv.notes) {
      if (n.b > b + 10) break;
      const st = statuts.get(n.i);
      if (n.b + n.l < b - 2.5 || st === "ok") continue;
      const y = n.file === "G" ? yG : yD,
        x = n.k === "h" && b > n.b && st !== "rate" ? x0 : X(n.b),
        c = e * 0.94;
      g.globalAlpha = st === "rate" ? 0.3 : 1;
      if (n.l) {
        g.fillStyle = COULEURS[n.k];
        g.globalAlpha *= 0.45;
        g.fillRect(x, y - c * 0.3, X(n.b + n.l) - x, c * 0.6);
        g.globalAlpha = st === "rate" ? 0.3 : 1;
      }
      g.fillStyle = COULEURS[n.k];
      g.fillRect(x - c / 2, y - c / 2, c, c);
      picto(g, n, x, y, c * 0.62, ENCRE[n.k], ms / 1000);
      if (n.duo != null && n.file === "G" && !st) {
        // Trait de liaison : les deux files frappent ensemble.
        g.fillStyle = COULEURS[n.k];
        g.fillRect(x - 3, yG + c / 2, 6, yD - yG - c);
      }
      g.globalAlpha = 1;
    }
    this.eclats = this.eclats.filter((k) => ms - k.q < 260);
    for (const k of this.eclats) {
      const a = (ms - k.q) / 260,
        y = k.file === "G" ? yG : yD,
        c = e * (0.5 + a * 0.5);
      g.globalAlpha = 1 - a;
      g.lineWidth = 7 * (1 - a) + 1;
      g.strokeStyle = k.grade ? COULEURS[k.k] : "#c3221c";
      g.strokeRect(x0 - c, y - c, c * 2, c * 2);
      g.globalAlpha = 1;
    }
    g.font = '700 21px "Barlow Condensed", sans-serif';
    g.textAlign = "left";
    g.textBaseline = "middle";
    for (const [t, y] of [["File gauche", yG], ["File droite", yD]]) {
      const l = g.measureText(t).width;
      g.fillStyle = "#1f2427";
      g.fillRect(0, y - 16, l + 30, 32);
      g.fillStyle = "#fff";
      g.fillText(t, 16, y + 1);
    }
  }
}
