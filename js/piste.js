// La file de rail vue du poste de bourrage, dessinée sur le téléphone.
import { GESTES } from "./partition.js";
import { COULEURS, ENCRE, picto, chevrons } from "./dessin.js";
import { NOTES_TEXTE, SEUIL } from "./juge.js";

const POLICE = '"Lilita One", "Arial Black", sans-serif';
const CONTOUR = "#1c0f33";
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
    this.devers = null;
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
    if (note.k === "v") return void (this.devers = { grade, quand: performance.now() });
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
      this.fond.addColorStop(0, "#6a35c9");
      this.fond.addColorStop(0.5, "#43239c");
      this.fond.addColorStop(1, "#2a1670");
    }
    return [w, h];
  }
  /** Écart de la voie, en demi-largeurs, à la profondeur z : la courbure à venir, intégrée deux fois. */
  tracer(ici) {
    const N = 16;
    let cap = 0,
      x = 0;
    const l = [0];
    for (let i = 0; i < N * 1.7; i++) {
      cap += this.niv.courbe(ici + ((i + 0.5) / N) * this.recul) / N;
      x += cap / N;
      l.push(x * 3.4);
    }
    return (z) => {
      const i = Math.max(0, Math.min(l.length - 1.001, z * N)),
        k = Math.floor(i);
      return l[k] + (l[k + 1] - l[k]) * (i - k);
    };
  }
  dessiner(t, partie, penche = 0) {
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
      return { x: ecart(z) * demi * s, y: yFuite + (yFrappe - yFuite) * s, s, z };
    };
    const ecart = this.tracer(ici),
      virage = n.virageEn(ici),
      cale = !!virage && penche * virage.sens >= SEUIL;

    const rouge = partie.etat < 0.3;
    g.fillStyle = this.fond;
    g.fillRect(0, 0, W, H);
    g.save();
    if (inverse) {
      g.translate(0, H);
      g.scale(1, -1);
    }
    const tr = !calme && ms - this.tremble < 160 ? (Math.random() - 0.5) * 7 : 0;
    // La vue penche à l'inverse du téléphone : la voie reste d'aplomb, et on sent que l'inclinaison est lue.
    g.translate(W / 2 + tr, yFrappe);
    g.rotate(calme ? 0 : -penche * 0.07 * (inverse ? -1 : 1));
    g.translate(0, -yFrappe);

    // Banquette de ballast, en tranches pour suivre la courbe
    const bas = { x: 0, y: H + 60, s: (H + 60 - yFuite) / (yFrappe - yFuite) },
      tranches = [bas, ...Array.from({ length: 17 }, (_, i) => proj(ici + this.recul * 0.1 * i))];
    const ruban = (x0, x1, l = tranches) => {
      g.beginPath();
      for (const p of l) g.lineTo(p.x + x0 * p.s, p.y);
      for (const p of l.toReversed()) g.lineTo(p.x + x1 * p.s, p.y);
      g.fill();
    };
    g.fillStyle = "#331a72";
    ruban(-demi * 1.25, demi * 1.25);
    const boucle = this.recul * 2;
    for (const [x, b, r, v] of this.cailloux) {
      const p = proj(ici - 0.8 + ((((b * boucle - ici) % boucle) + boucle) % boucle));
      if (p.z > 1.5) continue;
      g.fillStyle = v > 0.5 ? "#4c2e95" : "#28135c";
      g.fillRect(p.x + (x - 0.5) * demi * 2.4 * p.s, p.y, 7 * r * p.s, 4 * r * p.s);
    }
    // Traverses au demi-temps
    for (let b = Math.ceil(ici * 2 - 2) / 2; b < ici + this.recul * 1.5; b += 0.5) {
      const p = proj(b),
        fort = Number.isInteger(b);
      g.fillStyle = fort ? "#7650c4" : "#543597";
      g.fillRect(p.x - demi * 0.98 * p.s, p.y - 5 * p.s, demi * 1.96 * p.s, 10 * p.s);
    }
    // Rails : verts quand on prend bien le virage, rouges quand on le laisse filer
    const large = virage?.actif ? 9 : 6.5;
    g.fillStyle = !virage?.actif ? "#e6dcfb" : cale ? "#46d389" : "#ff6a5e";
    for (const c of [-1, 1]) ruban(c * demi * 0.66 - large, c * demi * 0.66 + large);

    // Ligne de frappe et bourroirs
    const enfonce = Math.max(0, 1 - (ms - this.coup) / 170),
      tenu = this.tenue !== null,
      dernier = this.verdicts[0],
      impact = dernier && ms - dernier.quand < 250 ? dernier : null,
      touche = tenu ? COULEURS.h : impact ? TEINTES[impact.grade] : TEINTES[3],
      demiZone = demi * 1.065;
    g.fillStyle = touche;
    g.globalAlpha = 0.12 + 0.32 * Math.max(enfonce, tenu ? 1 : 0);
    g.beginPath();
    g.roundRect(-demiZone, yFrappe - 29, demiZone * 2, 58, 16);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = touche;
    g.beginPath();
    g.roundRect(-demiZone, yFrappe - 29, demiZone * 2, 58, 16);
    g.strokeStyle = CONTOUR;
    g.lineWidth = 10;
    g.stroke();
    g.strokeStyle = touche;
    g.lineWidth = impact?.grade === 3 ? 6 : 4;
    g.stroke();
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
        const fin = x.b + x.l,
          deb = this.tenue === x.i ? ici : x.b;
        g.fillStyle = COULEURS[x.k];
        g.globalAlpha *= 0.55;
        ruban(-demi * 0.5, demi * 0.5, Array.from({ length: 7 }, (_, i) => proj(deb + ((fin - deb) * i) / 6)));
        g.globalAlpha = f ? 0.25 : 1;
      }
      this.note(x, p, demi, x === suivante, calme ? 0 : ms / 1000, inverse);
      g.globalAlpha = 1;
    }

    // Têtes de bourrage de part et d'autre
    const plonge = tenu ? 1 : calme ? 0 : enfonce;
    for (const c of [-1, 1]) {
      const x = c * demi * 0.96;
      g.fillStyle = "#ff7a3d";
      g.strokeStyle = CONTOUR;
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(x - 8, yFrappe - 74 + plonge * 21, 16, 35, 5);
      g.stroke();
      g.fill();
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
    if (virage) this.balise(W, H, virage, penche, cale, ici, ms, inverse);
    if (rouge) {
      g.lineWidth = 6;
      g.strokeStyle = "#ff5d6e";
      g.strokeRect(3, 3, W - 6, H - 6);
      this.plaque(W / 2 - 78, 10, 156, 32, "#ff5d6e", 11);
      g.fillStyle = CONTOUR;
      g.textAlign = "center";
      g.textBaseline = "middle";
      this.phrase("Machine fragile", W / 2, 26, 140, 17);
    }
  }
  note(x, p, demi, prochaine, phase, inverse) {
    const g = this.g,
      s = p.s,
      l = demi * 1.8 * s,
      h = 55 * s;
    const y = p.y + (x.k === "s" && prochaine ? Math.sin(phase * 40) * 3 * s : 0);
    g.save();
    g.translate(p.x, y);
    // Touche en relief : tranche d'encre dessous, contour épais, liseré clair sur la prochaine.
    g.fillStyle = CONTOUR;
    g.beginPath();
    g.roundRect(-l / 2 - 4 * s, -h / 2 - 4 * s, l + 8 * s, h + 14 * s, 17 * s);
    g.fill();
    g.fillStyle = COULEURS[x.k];
    g.beginPath();
    g.roundRect(-l / 2, -h / 2, l, h, 13 * s);
    g.fill();
    if (prochaine) {
      g.lineWidth = 4 * s;
      g.strokeStyle = "#fff";
      g.stroke();
    }
    if (inverse) g.scale(1, -1);
    const texte = GESTES[x.k].ordre;
    g.font = `400 ${31 * s}px ${POLICE}`;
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
    g.beginPath();
    g.roundRect(p.x - l / 2, p.y - h / 2, l, h, 16);
    g.stroke();
    g.globalAlpha = 1;
  }
  /** Panneau de virage : de quel côté pencher, et une bille qui roule comme le téléphone. */
  balise(W, H, v, penche, cale, ici, ms, inverse) {
    const g = this.g,
      l = Math.min(W - 24, 430),
      h = Math.max(46, Math.min(70, H * 0.088)),
      x = (W - l) / 2,
      y = inverse ? H - h - 62 : Math.max(56, H * 0.075),
      cote = v.sens < 0 ? "À GAUCHE" : "À DROITE",
      d = this.devers && ms - this.devers.quand < 480 ? this.devers.grade : null,
      reste = Math.ceil(v.b - ici),
      alerte = v.actif && !cale;
    let texte = !v.actif ? `VIRAGE ${cote} DANS ${reste}` : cale ? "TIENS BON" : `PENCHE ${cote}`;
    if (v.puis && ici > v.b + v.l - 2) texte = v.puis < 0 ? "PUIS À GAUCHE" : "PUIS À DROITE";
    else if (d !== null && v.actif) texte = NOTES_TEXTE[d];
    const vert = v.actif && (d === null ? cale : d > 0),
      fond = vert ? "#a1f2c3" : alerte || d === 0 ? "#ff7c88" : "#ffe35c",
      encre = CONTOUR;
    this.plaque(x, y, l, h + 34, "#4a2a92", 16);
    this.plaque(x, y, l, h, fond, 16);
    const place = h * 1.7,
      sens = v.puis && ici > v.b + v.l - 2 ? v.puis : v.sens;
    chevrons(g, sens < 0 ? x + place / 2 + 6 : x + l - place / 2 - 6, y + h / 2, h * 0.56, sens, 3, encre, mouvement.matches ? 0 : ms / 600);
    g.fillStyle = encre;
    g.textAlign = "center";
    g.textBaseline = "middle";
    this.phrase(texte, x + l / 2 + (sens < 0 ? 1 : -1) * (place / 2), y + h / 2 + 2, l - place - 22, h * 0.62);
    // Bille : elle roule du côté qui descend, la zone à atteindre est verte.
    const cy = y + h + 16,
      demi = l / 2 - 14,
      cx = W / 2,
      z0 = cx + v.sens * demi * SEUIL,
      z1 = cx + v.sens * demi;
    g.fillStyle = CONTOUR;
    g.beginPath();
    g.roundRect(cx - demi, cy - 6, demi * 2, 12, 6);
    g.fill();
    g.fillStyle = "#46d389";
    g.beginPath();
    g.roundRect(Math.min(z0, z1), cy - 8, Math.abs(z1 - z0), 16, 8);
    g.fill();
    g.fillStyle = "#fff";
    g.strokeStyle = CONTOUR;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx + penche * demi, cy, 11, 0, 7);
    g.fill();
    g.stroke();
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
      const l = Math.min(W - 24, 300);
      this.plaque((W - l) / 2, y - 48, l, 103, "#4a2a92", 20);
      g.fillStyle = TEINTES[3];
      this.phrase(String(Math.min(3, Math.ceil(-t / 0.8))), W / 2, y - 15, l - 20, 46);
      g.fillStyle = "#f7f3e8";
      this.phrase("Jouez quand la note atteint la ligne", W / 2, y + 26, l - 26, 18);
    }
    const v = this.verdicts[0];
    if (t >= 0 && (!v || ms - v.quand >= 650)) {
      const y = Math.min(H - 16, yFrappe + 50);
      g.fillStyle = "#dccffa";
      this.phrase("Ligne de frappe", W / 2, inverse ? H - y : y, W - 24, 16);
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
        g.font = `400 ${taille}px ${POLICE}`;
        const l = Math.min(W - 14, g.measureText(texte).width + 25), h = taille + 8;
        g.save();
        g.translate(W / 2, y);
        if (!calme && v.grade === 3) g.rotate(-0.027);
        this.plaque(-l / 2, -h / 2, l, h, TEINTES[v.grade], 14);
        g.fillStyle = CONTOUR;
        this.phrase(texte, 0, 0, l - 14, taille);
        g.restore();
        if (v.detail && !compact) {
          g.font = `400 18px ${POLICE}`;
          g.lineWidth = 6;
          const yDetail = y + (inverse ? -1 : 1) * (taille / 2 + 12);
          g.strokeStyle = CONTOUR;
          g.fillStyle = "#fff";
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
          g.font = `400 52px ${POLICE}`;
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
  /** Panneau plein, cerné d'encre et posé sur sa tranche. */
  plaque(x, y, l, h, couleur, rayon) {
    const g = this.g;
    g.fillStyle = CONTOUR;
    g.beginPath();
    g.roundRect(x - 4, y - 4, l + 8, h + 12, rayon + 4);
    g.fill();
    g.fillStyle = couleur;
    g.beginPath();
    g.roundRect(x, y, l, h, rayon);
    g.fill();
  }
  phrase(t, x, y, large, taille) {
    this.g.font = `400 ${taille}px ${POLICE}`;
    const l = this.g.measureText(t).width;
    if (l > large) this.g.font = `400 ${(taille * large) / l}px ${POLICE}`;
    this.g.fillText(t, x, y);
  }
}
