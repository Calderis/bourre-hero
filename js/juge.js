// Jugement du rythme. Tourne au plus près du doigt : sur le téléphone, ou sur l'écran pour le clavier et l'intérimaire.
// Tous les instants sont en secondes de morceau (0 = premier temps).
import { fenetres } from "./partition.js";

export const NOTES_TEXTE = ["RATÉ", "LIMITE", "BIEN", "PARFAIT"];
export const POINTS = [0, 40, 70, 100];

export class Juge {
  /** surResultat({ i, note, grade, ecart, raison }) ; surDebut(note) quand un appui long est pris. */
  constructor(niveau, file, surResultat, surDebut = () => {}) {
    this.f = fenetres(niveau);
    this.notes = niveau.notes.filter((n) => n.file === file).map((n) => ({ n, premier: null, tenu: false, energie: 0, fini: false }));
    this.debut = 0;
    this.surResultat = surResultat;
    this.surDebut = surDebut;
  }
  /** Rejoindre en cours de route : ce qui est passé ne compte pas. */
  sauter(t) {
    for (const x of this.notes) if (x.n.t < t) x.fini = true;
  }
  *enCours() {
    while (this.debut < this.notes.length && this.notes[this.debut].fini) this.debut++;
    for (let i = this.debut; i < this.notes.length && i < this.debut + 14; i++) if (!this.notes[i].fini) yield this.notes[i];
  }
  grade(ecart) {
    const e = Math.abs(ecart);
    return e <= this.f[0] ? 3 : e <= this.f[1] ? 2 : e <= this.f[2] ? 1 : 0;
  }
  finir(x, grade, ecart, raison) {
    x.fini = true;
    this.surResultat({ i: x.n.i, note: x.n, grade, ecart, raison });
  }
  proche(t, filtre, marge = this.f[2]) {
    let mieux = null;
    for (const x of this.enCours()) {
      if (x.n.t - t > marge) break;
      if (x.tenu || !filtre(x.n.k) || Math.abs(t - x.n.t) > marge) continue;
      if (!mieux || Math.abs(t - x.n.t) < Math.abs(t - mieux.n.t)) mieux = x;
    }
    return mieux;
  }
  appui(t) {
    for (const x of this.enCours())
      if (x.premier !== null) {
        this.finir(x, Math.max(1, this.grade(x.premier)), x.premier);
        return x.n;
      }
    const x = this.proche(t, () => true);
    if (!x) return null;
    const ecart = t - x.n.t;
    if (x.n.k === "t") this.finir(x, this.grade(ecart), ecart);
    else if (x.n.k === "d") x.premier = ecart;
    else if (x.n.k === "h") {
      x.tenu = true;
      x.premierAppui = ecart;
      this.surDebut(x.n, this.grade(ecart));
    } else return null;
    return x.n;
  }
  relache(t) {
    for (const x of this.enCours())
      if (x.tenu) {
        const fait = (t - x.n.t) / (x.n.tf - x.n.t);
        if (x.n.tf - t < 0.25) this.finir(x, this.grade(x.premierAppui), x.premierAppui);
        else this.finir(x, fait > 0.6 ? 1 : 0, 0, "lâché trop tôt");
        return;
      }
  }
  glisse(t, sens) {
    const x = this.proche(t, (k) => k === "g", this.f[2] * 1.35);
    if (!x) return null;
    const ecart = t - x.n.t;
    if (x.n.sens !== sens) this.finir(x, 0, ecart, "mauvais sens");
    else this.finir(x, Math.max(1, this.grade(ecart * 0.8)), ecart);
    return x.n;
  }
  secousse(t, energie) {
    for (const x of this.enCours()) {
      if (x.n.k !== "s" || t < x.n.t - 0.22 || t > x.n.tf + 0.12) continue;
      x.energie += energie;
      if (x.energie >= 1) {
        const part = (t - x.n.t) / (x.n.tf - x.n.t);
        this.finir(x, part < 0.62 ? 3 : part < 0.9 ? 2 : 1, 0);
      }
      return x;
    }
    return null;
  }
  tick(t) {
    for (const x of this.enCours()) {
      const { k } = x.n;
      if (k === "h" && x.tenu) {
        if (t >= x.n.tf) this.finir(x, this.grade(x.premierAppui), x.premierAppui);
      } else if (k === "s") {
        if (t > x.n.tf + 0.12) this.finir(x, x.energie > 0.55 ? 1 : 0, 0, "bourroir coincé");
      } else if (k === "d" && x.premier !== null) {
        if (t > x.n.t + x.premier + 0.42) this.finir(x, 1, x.premier, "un seul coup");
      } else if (t > x.n.t + this.f[2] * (k === "g" ? 1.35 : 1)) this.finir(x, 0, 0, "");
    }
  }
}

/** L'intérimaire : remplace un joueur absent, ou teste la salle. `talent` entre 0 et 1. */
export class Interimaire {
  constructor(juge, talent = 0.9) {
    this.juge = juge;
    this.plan = [];
    for (const { n } of juge.notes) {
      if (Math.random() > talent + 0.06) continue;
      const e = (Math.random() + Math.random() - 1) * 0.16 * (1.15 - talent),
        t = n.t + e;
      if (n.k === "t") this.plan.push([t, (j) => j.appui(t)], [t + 0.06, (j) => j.relache(t + 0.06)]);
      if (n.k === "d") this.plan.push([t, (j) => j.appui(t)], [t + 0.13, (j) => j.appui(t + 0.13)]);
      if (n.k === "h") this.plan.push([t, (j) => j.appui(t)]);
      if (n.k === "g") this.plan.push([t, (j) => j.glisse(t, n.sens)]);
      if (n.k === "s") for (let i = 0; i < 5; i++) this.plan.push([n.t + i * 0.09, (j) => j.secousse(n.t + i * 0.09, 0.25)]);
    }
    this.plan.sort((a, b) => a[0] - b[0]);
  }
  tick(t) {
    while (this.plan.length && this.plan[0][0] <= t) this.plan.shift()[1](this.juge);
    this.juge.tick(t);
  }
}
