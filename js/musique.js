// Musique et bruitages, entièrement synthétisés : aucun fichier son, aucun droit à régler.
// Chaque morceau est rendu à l'avance, par segments de quelques secondes calculés en parallèle, puis joué
// comme un simple tampon : la 3D peut ramer, le rythme ne bouge pas.

const DEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => {
  if (typeof s === "number") return s;
  const [, l, a, o] = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  return DEMI[l] + (a === "#" ? 1 : a === "b" ? -1 : 0) + 12 * (+o + 1);
};
const hz = (m) => 440 * 2 ** ((midi(m) - 69) / 12);

const PERCUSSIONS_ET_NOTES = ["grosseCaisse", "claire", "charley", "ferraille", "timbale", "basse", "acide", "piano", "siffle", "accordeon", "plaque", "cuivre", "puce", "montee", "sirene"];

class Orchestre {
  /** `segment` = [début, fin] en secondes : seules les notes qui commencent dedans sont jouées. */
  constructor(ctx, temps, balance = 0, segment = null) {
    this.ctx = ctx;
    this.temps = temps;
    this.balance = balance;
    this.origine = segment ? segment[0] : 0;
    if (segment)
      for (const nom of PERCUSSIONS_ET_NOTES) {
        const jouer = Orchestre.prototype[nom];
        this[nom] = (b, ...reste) => {
          const t = this.t(b);
          if (t >= 0 && t < segment[1] - segment[0]) jouer.call(this, b, ...reste);
        };
      }
    const g = (v, vers) => {
      const n = ctx.createGain();
      n.gain.value = v;
      if (vers) n.connect(vers);
      return n;
    };
    const comp = ctx.destination;
    this.batterie = g(1, comp);
    this.musique = g(1, comp);
    this.espace = g(1);
    const rev = ctx.createConvolver();
    rev.buffer = this.reponse(1.6);
    this.espace.connect(rev);
    rev.connect(g(0.5, comp));
    const n = ctx.sampleRate * 2;
    this.bruit = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.bruit.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  reponse(duree) {
    const n = (this.ctx.sampleRate * duree) | 0,
      b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
    return b;
  }
  /** Battement → secondes, avec croches ternaires si le morceau balance. */
  t(b) {
    const e = Math.floor(b),
      f = b - e;
    return -this.origine + this.temps(e + (this.balance ? (f < 0.5 ? f * (1 + 2 * this.balance) : 0.5 + this.balance + (f - 0.5) * (1 - 2 * this.balance)) : f));
  }
  sortie(bus, pan = 0, envoi = 0) {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    let s = g;
    if (pan) {
      s = this.ctx.createStereoPanner();
      s.pan.value = pan;
      g.connect(s);
    }
    s.connect(bus);
    if (envoi) {
      const e = this.ctx.createGain();
      e.gain.value = envoi;
      s.connect(e);
      e.connect(this.espace);
    }
    return g;
  }
  enveloppe(p, t, v, attaque, duree, chute) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + attaque);
    p.setValueAtTime(v, t + Math.max(attaque, duree));
    p.exponentialRampToValueAtTime(0.0001, t + Math.max(attaque, duree) + chute);
  }
  osc(type, f, t, fin, vers, det = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = det;
    o.connect(vers);
    o.start(t);
    o.stop(fin);
    return o;
  }
  souffle(t, duree, vers) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.bruit;
    s.loop = true;
    s.connect(vers);
    s.start(t, Math.random() * 1.5);
    s.stop(t + duree);
    return s;
  }
  filtre(type, f, q, vers) {
    const x = this.ctx.createBiquadFilter();
    x.type = type;
    x.frequency.value = f;
    x.Q.value = q;
    x.connect(vers);
    return x;
  }

  /* ---- percussions */
  grosseCaisse(b, v = 1, dur = 0.3) {
    const t = this.t(b),
      g = this.sortie(this.batterie);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const o = this.osc("sine", 50, t, t + dur, g);
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    const c = this.sortie(this.batterie);
    c.gain.setValueAtTime(v * 0.35, t);
    c.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    this.souffle(t, 0.03, this.filtre("highpass", 2500, 0.5, c));
    const d = this.musique.gain;
    d.setTargetAtTime(1 - 0.45 * v, t, 0.004);
    d.setTargetAtTime(1, t + 0.07, 0.07);
  }
  claire(b, v = 0.7, ton = 190) {
    const t = this.t(b),
      g = this.sortie(this.batterie, 0, 0.12);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    this.souffle(t, 0.2, this.filtre("bandpass", 2600, 0.6, g));
    const h = this.sortie(this.batterie);
    h.gain.setValueAtTime(v * 0.7, t);
    h.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    this.osc("triangle", ton, t, t + 0.12, h).frequency.exponentialRampToValueAtTime(ton * 0.7, t + 0.08);
  }
  charley(b, v = 0.25, dur = 0.04, pan = 0.2) {
    const t = this.t(b),
      g = this.sortie(this.batterie, pan);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    this.souffle(t, dur + 0.01, this.filtre("highpass", 8000, 0.7, g));
  }
  /** Coup de métal : la signature sonore du chantier. */
  ferraille(b, f = 420, v = 0.3, dur = 0.16, pan = 0) {
    const t = this.t(b),
      g = this.sortie(this.batterie, pan, 0.25);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const bp = this.filtre("bandpass", f * 4, 1.2, g);
    for (const r of [1, 1.483, 2.127, 2.761, 3.94]) this.osc("square", f * r, t, t + dur, bp);
  }
  timbale(b, n, v = 0.8) {
    const t = this.t(b),
      g = this.sortie(this.batterie, 0, 0.35),
      f = hz(n);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    this.osc("sine", f, t, t + 0.75, g).frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.3);
    this.osc("triangle", f * 1.5, t, t + 0.2, g);
  }

  /* ---- hauteurs */
  basse(b, l, n, v = 0.5, type = "triangle", coupe = 700) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique),
      f = this.filtre("lowpass", coupe, 1, g);
    this.enveloppe(g.gain, t, v, 0.008, fin - t - 0.03, 0.05);
    this.osc(type, hz(n), t, fin + 0.1, f);
    this.osc("sine", hz(n), t, fin + 0.1, f);
  }
  acide(b, l, n, v = 0.4, ouvre = 1400, reso = 14) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique),
      f = this.filtre("lowpass", 200, reso, g);
    f.frequency.setValueAtTime(ouvre, t);
    f.frequency.exponentialRampToValueAtTime(160, t + 0.2);
    this.enveloppe(g.gain, t, v, 0.004, fin - t - 0.03, 0.04);
    this.osc("sawtooth", hz(n), t, fin + 0.06, f);
  }
  piano(b, l, notes, v = 0.14, pan = 0) {
    // Piano électrique : modulation de fréquence légère.
    const t = this.t(b),
      fin = this.t(b + l);
    for (const n of notes) {
      const f = hz(n),
        g = this.sortie(this.musique, pan, 0.25);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.3, t + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + 0.7, fin + 0.15));
      const o = this.osc("sine", f, t, Math.max(t + 0.75, fin + 0.2), g),
        m = this.ctx.createGain();
      m.gain.setValueAtTime(f * 1.4, t);
      m.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.35);
      m.connect(o.frequency);
      this.osc("sine", f * 2, t, fin + 0.2, m);
    }
  }
  siffle(b, l, n, v = 0.16) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, -0.15, 0.4);
    this.enveloppe(g.gain, t, v, 0.04, fin - t - 0.06, 0.08);
    const o = this.osc("sine", hz(n), t, fin + 0.1, g);
    o.frequency.setValueAtTime(hz(n) * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.05);
    const m = this.ctx.createGain();
    m.gain.value = hz(n) * 0.012;
    m.connect(o.frequency);
    this.osc("sine", 5.6, t + 0.12, fin + 0.1, m);
    const s = this.sortie(this.musique);
    this.enveloppe(s.gain, t, v * 0.12, 0.03, fin - t - 0.06, 0.05);
    this.souffle(t, fin - t + 0.05, this.filtre("bandpass", hz(n), 12, s));
  }
  accordeon(b, l, n, v = 0.12, pan = 0) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, pan, 0.16),
      f = this.filtre("lowpass", 3800, 0.6, g);
    this.enveloppe(g.gain, t, v, 0.018, fin - t - 0.035, 0.05);
    for (const [type, d, o] of [["sawtooth", -13, 1], ["sawtooth", 0, 1], ["sawtooth", 14, 1], ["square", 3, 2]]) {
      const x = this.ctx.createGain();
      x.gain.value = o === 2 ? 0.18 : 0.42;
      x.connect(f);
      this.osc(type, hz(n) * o, t, fin + 0.06, x, d);
    }
  }
  plaque(b, l, notes, v = 0.1, coupe = 2400, type = "sawtooth", envoi = 0.3) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, 0, envoi),
      f = this.filtre("lowpass", coupe, 2, g);
    f.frequency.setValueAtTime(coupe, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(200, coupe * 0.3), fin + 0.05);
    this.enveloppe(g.gain, t, v, 0.006, fin - t - 0.03, 0.12);
    for (const n of notes) for (const d of [-9, 9]) this.osc(type, hz(n), t, fin + 0.18, f, d);
  }
  cuivre(b, l, n, v = 0.16, pan = 0) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, pan, 0.3),
      f = this.filtre("lowpass", 500, 1.5, g);
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(2900, t + 0.07);
    f.frequency.linearRampToValueAtTime(1500, Math.max(t + 0.1, fin));
    this.enveloppe(g.gain, t, v, 0.03, fin - t - 0.04, 0.09);
    for (const d of [-8, 0, 9]) this.osc("sawtooth", hz(n), t, fin + 0.12, f, d);
    this.osc("sawtooth", hz(n) / 2, t, fin + 0.12, f, 4);
  }
  puce(b, l, n, v = 0.08, pan = 0, type = "square") {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, pan, 0.2);
    this.enveloppe(g.gain, t, v, 0.004, (fin - t) * 0.6, 0.06);
    this.osc(type, hz(n), t, fin + 0.1, this.filtre("lowpass", 5200, 0.7, g));
  }
  montee(b, l, v = 0.2) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, 0, 0.3),
      f = this.filtre("bandpass", 300, 2.5, g);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(v, fin);
    g.gain.linearRampToValueAtTime(0, fin + 0.02);
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(7000, fin);
    this.souffle(t, fin - t + 0.03, f);
  }
  sirene(b, l, bas, haut, v = 0.06, cycles = 2) {
    const t = this.t(b),
      fin = this.t(b + l),
      g = this.sortie(this.musique, 0.3, 0.4);
    this.enveloppe(g.gain, t, v, 0.05, fin - t - 0.1, 0.1);
    const o = this.osc("square", bas, t, fin + 0.1, this.filtre("lowpass", 2200, 1, g));
    for (let i = 0; i < cycles * 2; i++) o.frequency.linearRampToValueAtTime(i % 2 ? bas : haut, t + ((fin - t) * (i + 1)) / (cycles * 2));
  }
  melodie(b0, texte, joue) {
    // « A4.5 » = la 4, une croche ; « -1 » = un temps de silence.
    let b = b0;
    for (const m of texte.trim().split(/\s+/)) {
      const [, n, l] = /^([A-G][#b]?\d|-)(?::)?([\d.]+)$/.exec(m.replace(/^([A-G][#b]?\d)/, "$1:"));
      if (n !== "-") joue(b, +l * 0.94, n);
      b += +l;
    }
  }
}

/* ===================================================================== morceaux */

const MORCEAUX = {
  // Fa majeur, balancé, on n'est pas réveillé.
  lundi(o, mesures) {
    const accords = [["F2", ["A3", "C4", "E4"]], ["D2", ["F3", "A3", "C4"]], ["G2", ["F3", "Bb3", "D4"]], ["C2", ["E3", "Bb3", "D4"]], ["A2", ["G3", "C4", "E4"]], ["D2", ["F3", "A3", "C4"]], ["Bb1", ["F3", "A3", "D4"]], ["C2", ["E3", "Bb3", "D4"]]];
    const chant = ["A41.5 C5.5 D51.5 -.5", "C51 A41 F41.5 -.5", "Bb41.5 D5.5 F51.5 -.5", "E51 D5.5 C52 -.5", "E51.5 C5.5 E51 G51", "F51 D51 A41.5 -.5", "D5.5 F5.5 D5.5 Bb4.5 A41 G41", "G41 Bb41 E41.5 -.5"];
    // Le réveil, puis la cafetière.
    for (let i = 0; i < 8; i++) if (i % 4 < 3) o.puce(i * 0.5, 0.25, "B6", 0.05);
    for (let m = 0; m < mesures; m++) {
      const b = m * 4,
        [r, a] = accords[m % 8],
        fin = m === mesures - 1;
      if (fin) {
        o.piano(b, 4, ["F3", "A3", "C4", "E4", "G4"], 0.13);
        o.basse(b, 3.5, "F2", 0.5);
        o.siffle(b, 2, "A5", 0.12);
        break;
      }
      if (m >= 1) {
        o.piano(b, 1.4, a, 0.11, 0.15);
        o.piano(b + 1.5, 0.4, a, 0.08, 0.15);
        o.piano(b + 2.5, 1.2, a, 0.09, 0.15);
      }
      if (m >= 2) {
        const n = midi(r);
        o.basse(b, 1.4, n, 0.5);
        o.basse(b + 2, 0.9, n + 7, 0.42);
        o.basse(b + 3, 0.45, n + 12, 0.36);
        o.basse(b + 3.5, 0.45, n + 10, 0.36);
        for (let i = 0; i < 4; i++) {
          o.charley(b + i, 0.09);
          o.charley(b + i + 0.5, 0.15);
        }
        o.grosseCaisse(b, 0.75);
        o.grosseCaisse(b + 2.5, 0.55);
        o.claire(b + 1, 0.26, 240);
        o.claire(b + 3, 0.3, 240);
        o.ferraille(b + 3.5, 900, 0.05, 0.1, -0.4);
      }
      if (m >= 6) o.melodie(b, chant[(m - 6) % 8], (x, l, n) => o.siffle(x, l, n, m >= 14 ? 0.15 : 0.12));
      if (m >= 14) o.melodie(b, chant[(m - 6) % 8], (x, l, n) => o.piano(x, l, [midi(n) - 12], 0.07, -0.3));
    }
  },

  // La mineur, accordéon de guinguette, la cadence monte sans relâche.
  cadence(o, mesures) {
    const A = [["A2", "E2", ["A3", "C4", "E4"]], ["A2", "E2", ["A3", "C4", "E4"]], ["E2", "B2", ["G#3", "B3", "D4"]], ["E2", "B2", ["G#3", "B3", "D4"]], ["D2", "A2", ["A3", "D4", "F4"]], ["A2", "E2", ["A3", "C4", "E4"]], ["E2", "B2", ["G#3", "B3", "D4"]], ["A2", "E2", ["A3", "C4", "E4"]]];
    const B = [["C3", "G2", ["G3", "C4", "E4"]], ["G2", "D3", ["G3", "B3", "F4"]], ["G2", "D3", ["G3", "B3", "F4"]], ["C3", "G2", ["G3", "C4", "E4"]], ["F2", "C3", ["A3", "C4", "F4"]], ["C3", "G2", ["G3", "C4", "E4"]], ["E2", "B2", ["G#3", "B3", "D4"]], ["A2", "E2", ["A3", "C4", "E4"]]];
    const ca = ["A4.5 B4.5 C5.5 D5.5 E51 E51", "F5.5 E5.5 D5.5 C5.5 B41 A41", "G#4.5 B4.5 E5.5 D5.5 C51 B41", "B4.5 C5.5 D5.5 B4.5 G#41 E41", "D5.5 E5.5 F5.5 G5.5 A51 F51", "E5.5 D5.5 C5.5 B4.5 A41 C51", "B4.5 C5.5 B4.5 A4.5 G#4.5 F#4.5 G#4.5 B4.5", "A41 E5.5 E5.5 A51 -1"];
    const cb = ["G51 E5.5 F5.5 G5.5 A5.5 G51", "F51 D5.5 E5.5 F5.5 G5.5 F51", "B4.5 D5.5 F5.5 A5.5 G51 F51", "E5.5 F5.5 E5.5 D5.5 C51.5 -.5", "A51 F5.5 G5.5 A5.5 Bb5.5 A51", "G51 E5.5 F5.5 G51 E51", "G#5.5 F5.5 E5.5 D5.5 C5.5 B4.5 A4.5 G#4.5", "A41 A51 A41 -1"];
    for (let m = 0; m < mesures; m++) {
      const b = m * 4,
        p = m - 2,
        enB = p >= 0 && Math.floor(p / 8) % 2 === 1,
        [r, q, a] = (enB ? B : A)[((p % 8) + 8) % 8];
      if (m === mesures - 1) {
        for (const n of ["A3", "C4", "E4", "A4", "E5", "A5"]) o.accordeon(b, 0.8, n, 0.07);
        o.basse(b, 0.8, "A2", 0.55);
        o.grosseCaisse(b, 1);
        o.puce(b + 2, 0.5, "A6", 0.07, 0, "sine");
        break;
      }
      o.basse(b, 0.7, r, 0.55);
      o.basse(b + 2, 0.7, q, 0.5);
      for (const x of [1, 3]) for (const n of a) o.accordeon(b + x, 0.32, n, 0.045, 0.3);
      if (enB || p >= 16) for (const x of [0.5, 1.5, 2.5, 3.5]) for (const n of a) o.accordeon(b + x, 0.2, n, 0.02, 0.4);
      o.grosseCaisse(b, 0.7);
      o.grosseCaisse(b + 2, 0.6);
      if (p >= 0) {
        o.claire(b + 1, 0.3, 260);
        o.claire(b + 3, 0.34, 260);
        for (let i = 0; i < 8; i++) o.charley(b + i / 2, i % 2 ? 0.16 : 0.07);
        o.melodie(b, (enB ? cb : ca)[p % 8], (x, l, n) => {
          o.accordeon(x, l, n, 0.17, -0.1);
          if (p >= 16) o.accordeon(x, l, midi(n) + 12, 0.05, -0.35);
          if (p >= 24) o.puce(x, l, midi(n) + 12, 0.035, 0.4);
        });
      } else {
        // Clé contre rail, pour donner la mesure.
        for (const x of [0, 0.75, 1.5, 2, 3]) o.puce(b + x, 0.2, "E7", 0.06, 0.3, "sine");
      }
      if (p % 8 === 7) o.montee(b + 2, 2, 0.12);
    }
  },

  // Mi phrygien, 128, projecteurs et meuleuses.
  nuit(o, mesures) {
    const ligne = ["E1", "E1", "E2", "E1", "F1", "E1", "E2", "G1", "E1", "E1", "D2", "E1", "F1", "F2", "E1", "B1"];
    const pads = [["E3", "B3", "E4", "G4"], ["F3", "C4", "F4", "A4"], ["D3", "A3", "D4", "F4"], ["E3", "B3", "E4", "G#4"]];
    for (let m = 0; m < mesures; m++) {
      const b = m * 4,
        pause = m === 13 || (m >= 22 && m < 24),
        plein = m >= 2 && !pause,
        fin = m === mesures - 1;
      if (fin) {
        o.grosseCaisse(b, 1);
        o.ferraille(b, 180, 0.6, 1.4);
        o.plaque(b, 2, ["E2", "E3", "B3", "E4"], 0.1, 1800);
        break;
      }
      if (!pause) for (let i = 0; i < 4; i++) o.grosseCaisse(b + i, 1, 0.26);
      for (let i = 0; i < 4; i++) if (plein) o.charley(b + i + 0.5, 0.26, 0.09);
      if (m >= 6) for (let i = 0; i < 16; i++) o.charley(b + i / 4, 0.05 + 0.04 * (i % 2), 0.025, -0.3);
      if (plein && m >= 4) {
        o.claire(b + 1, 0.42, 170);
        o.claire(b + 3, 0.42, 170);
      }
      // Ligne acide : le filtre s'ouvre au fil du morceau.
      const ouvre = 500 + 1900 * Math.min(1, m / 30) + (m % 4) * 180;
      for (let i = 0; i < 16; i++) {
        if (pause && i % 4) continue;
        o.acide(b + i / 4, i % 5 === 3 ? 0.4 : 0.2, midi(ligne[(i + (m % 2) * 3) % 16]) + 12, i % 4 === 2 ? 0.34 : 0.24, ouvre * (i % 3 ? 0.7 : 1.15));
      }
      // Percussions de chantier
      for (const [x, f, p] of [[0.75, 330, -0.5], [1.75, 440, 0.5], [2.5, 330, -0.5], [3.25, 550, 0.4], [3.75, 390, 0.6]]) if (m >= 2) o.ferraille(b + x, f, 0.13, 0.12, p);
      if (m % 4 === 3) for (let i = 0; i < 4; i++) o.ferraille(b + 3 + i / 4, 260 + i * 90, 0.16, 0.1, i % 2 ? 0.5 : -0.5);
      if (m >= 10) {
        o.plaque(b, 3.7, pads[(m >> 1) % 4], pause ? 0.07 : 0.035, pause ? 2600 : 1300, "sawtooth", 0.5);
        for (const x of [0.75, 2.25, 3]) if (plein) o.plaque(b + x, 0.18, pads[(m >> 1) % 4].map((n) => midi(n) + 12), 0.045, 3400);
      }
      if (m >= 24 && plein) for (const [x, n] of [[0, "E5"], [0.75, "F5"], [1.5, "E5"], [2.5, "B4"], [3.25, "D5"]]) o.puce(b + x, 0.3, n, 0.075, 0.2, "sawtooth");
      if (m === 1 || m === 13 || m === 23) o.montee(b, 4, 0.3);
    }
  },

  // Ré mineur, 166, le bip de recul en alarme permanente.
  retard(o, mesures) {
    const racines = ["D2", "D2", "Bb1", "C2"];
    const arp = { D2: ["D5", "F5", "A5", "D6"], Bb1: ["D5", "F5", "Bb5", "D6"], C2: ["E5", "G5", "C6", "E6"] };
    const chant = ["D51.5 F5.5 A51 G5.5 F5.5", "E51.5 F5.5 D52", "Bb41.5 D5.5 F51 E5.5 D5.5", "C51 E51 G51 A51", "A51.5 G5.5 F51 E5.5 D5.5", "F51 E51 D51 A41", "Bb4.5 C5.5 D5.5 F5.5 Bb51 A51", "G5.5 F5.5 E5.5 C5.5 D52"];
    for (let m = 0; m < mesures; m++) {
      const b = m * 4,
        r = racines[(m >> 1) % 4 === 3 ? 2 + (m % 2) : (m >> 1) % 3 === 2 ? 2 : 0],
        n = midi(r),
        intro = m < 2,
        calme = [17, 19, 34, 36].includes(m);
      if (m === mesures - 1) {
        o.grosseCaisse(b, 1);
        o.plaque(b, 1, ["D3", "A3", "D4", "F4"], 0.14, 3000);
        o.ferraille(b, 220, 0.5, 1.2);
        o.sirene(b + 0.5, 3, 700, 220, 0.05, 0.5);
        break;
      }
      // Bip de recul
      if (m < 4 || calme) for (const x of [0, 2]) o.puce(b + x, 1, "A5", 0.075, 0.4, "square");
      if (!intro) {
        o.grosseCaisse(b, 1, 0.22);
        if (!calme) o.grosseCaisse(b + 2.5, 0.9, 0.22);
        o.claire(b + 1, 0.7);
        o.claire(b + 3, 0.7);
        if (m % 2) o.claire(b + 3.75, 0.25);
        o.claire(b + 1.75, 0.16);
        for (let i = 0; i < 8; i++) o.charley(b + i / 2, i % 2 ? 0.2 : 0.12, 0.035);
      }
      if (m >= 2) {
        // Basse râpeuse
        for (const [x, l, d] of [[0, 1.4, 0], [1.5, 0.9, 0], [2.5, 0.45, 12], [3, 0.45, 0], [3.5, 0.45, 7]]) {
          o.basse(b + x, l, n + d, 0.3, "sawtooth", 620);
          o.basse(b + x, l, n + d + 0.14, 0.2, "sawtooth", 900);
        }
      }
      if (m >= 4 && !calme) for (let i = 0; i < 16; i++) o.puce(b + i / 4, 0.22, arp[r][[0, 1, 2, 3, 2, 1, 2, 0][i % 8]], 0.026 + (i % 4 ? 0 : 0.014), i % 2 ? 0.5 : -0.5);
      if (m >= 12 && !calme)
        o.melodie(b, chant[m % 8], (x, l, k) => {
          o.plaque(x, l, [k], 0.085, 4200, "sawtooth", 0.25);
          if (m >= 28) o.plaque(x, l, [midi(k) - 12], 0.06, 2600, "square", 0.1);
        });
      if (m % 8 === 7 || m === 3) {
        o.montee(b + 1, 3, 0.2);
        for (let i = 0; i < 8; i++) o.claire(b + 2 + i / 4, 0.18 + i * 0.05);
      }
      if (calme) o.sirene(b, 4, 480, 760, 0.05, 2);
    }
  },

  // Do mineur harmonique : marche d'inspection, puis panique générale.
  directeur(o, mesures) {
    const accords = [["C2", ["C4", "Eb4", "G4"]], ["Ab1", ["C4", "Eb4", "Ab4"]], ["F2", ["C4", "F4", "Ab4"]], ["G1", ["B3", "D4", "G4"]]];
    const theme = ["C41 C4.5 Eb4.5 D41 B31", "C41.5 G4.5 Ab42", "F41 F4.5 Ab4.5 G41 Eb41", "D41 B31 G31 B31"];
    const fuite = ["C5.5 D5.5 Eb5.5 G5.5 Ab5.5 G5.5 Eb5.5 D5.5", "C5.5 Eb5.5 Ab5.5 G5.5 F5.5 Eb5.5 D5.5 C5.5", "F5.5 Ab5.5 C6.5 Ab5.5 G5.5 F5.5 Eb5.5 D5.5", "B4.5 D5.5 F5.5 Ab5.5 G5.5 F5.5 D5.5 B4.5"];
    for (let m = 0; m < mesures; m++) {
      const b = m * 4,
        [r, a] = accords[m % 4],
        n = midi(r),
        marche = m < 4 || (m >= 20 && m < 24) || (m >= 38 && m < 40),
        rapide = !marche;
      if (m >= mesures - 2) {
        if (m === mesures - 2) {
          for (const [x, k] of [[0, "C4"], [0.5, "C4"], [1, "G3"], [2, "C4"]]) {
            o.cuivre(b + x, 0.4, k, 0.2);
            o.timbale(b + x, "C2", 0.9);
            o.plaque(b + x, 0.4, ["C3", "Eb4", "G4"], 0.1, 3000);
          }
          o.ferraille(b + 2, 160, 0.7, 1.8);
        }
        continue;
      }
      if (marche) {
        // Ses pas, dans le couloir.
        for (const x of [0, 1, 2, 3]) {
          o.timbale(b + x, x % 2 ? "G1" : "C2", x ? 0.6 : 0.85);
          o.ferraille(b + x, 700, 0.06, 0.06);
        }
        o.claire(b + 3.5, 0.2);
        o.claire(b + 3.75, 0.28);
        o.plaque(b, 3.6, a.map((k) => midi(k) - 12), 0.05, 1100, "sawtooth", 0.5);
        o.melodie(b, theme[m % 4], (x, l, k) => {
          o.cuivre(x, l, k, 0.2, -0.1);
          o.cuivre(x, l, midi(k) - 12, 0.14, 0.2);
        });
      }
      if (rapide) {
        for (const x of [0, 1, 2, 3]) o.grosseCaisse(b + x, 0.95, 0.2);
        if (m >= 28) for (const x of [0.5, 1.5, 2.5, 3.5]) o.grosseCaisse(b + x, 0.6, 0.12);
        o.claire(b + 1, 0.6);
        o.claire(b + 3, 0.6);
        for (let i = 0; i < 8; i++) {
          o.charley(b + i / 2, i % 2 ? 0.22 : 0.1, 0.04);
          o.basse(b + i / 2, 0.42, n + (i % 2 ? 12 : 0), 0.42, "sawtooth", 800);
        }
        for (const x of m % 2 ? [0, 1.5, 3] : [0, 1.5, 2.5]) o.plaque(b + x, 0.3, a, 0.075, 3600);
        if (m >= 8)
          o.melodie(b, fuite[m % 4], (x, l, k) => {
            o.puce(x, l, k, 0.085, 0.15);
            if (m >= 28) o.puce(x + 0.25, 0.22, midi(k) + 12, 0.035, -0.5);
          });
        o.melodie(b, theme[m % 4], (x, l, k) => m >= 12 && o.cuivre(x, l, midi(k) + (m >= 40 ? 12 : 0), 0.12, -0.25));
        o.timbale(b, n + 12, 0.5);
      }
      if ([3, 19, 23, 37, 39].includes(m)) {
        o.montee(b, 4, 0.24);
        for (let i = 0; i < 8; i++) o.timbale(b + 2 + i / 4, "G2", 0.3 + i * 0.06);
      }
    }
  },
};

const BALANCE = { lundi: 0.1 };
const cache = new Map();

/** Rend le morceau d'un niveau (promesse mise en cache). */
export function rendreMorceau(niveau) {
  if (!cache.has(niveau.id))
    cache.set(
      niveau.id,
      (async () => {
        const sr = 44100,
          PAS = 3,
          QUEUE = 4.5,
          total = niveau.duree + 2.5,
          sortie = [new Float32Array(Math.ceil(total * sr)), new Float32Array(Math.ceil(total * sr))];
        const segments = [];
        for (let d = 0; d < niveau.duree + 0.5; d += PAS) segments.push(d);
        const ouvrier = async () => {
          for (let d; (d = segments.shift()) !== undefined; ) {
            const ctx = new OfflineAudioContext(2, (PAS + QUEUE) * sr, sr);
            MORCEAUX[niveau.id](new Orchestre(ctx, niveau.temps, BALANCE[niveau.id] || 0, [d, d + PAS]), niveau.mesures.length);
            const bout = await ctx.startRendering(),
              o = Math.round(d * sr);
            for (let c = 0; c < 2; c++) {
              const e = bout.getChannelData(c),
                v = sortie[c],
                n = Math.min(e.length, v.length - o);
              for (let i = 0; i < n; i++) v[o + i] += e[i];
            }
          }
        };
        await Promise.all(Array.from({ length: Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)) }, ouvrier));
        return normaliser(await mastering(sortie, sr), 0.15);
      })().catch((e) => {
        cache.delete(niveau.id);
        throw e;
      }),
    );
  return cache.get(niveau.id);
}

/** Compression d'ensemble : elle doit entendre le morceau entier, pas un segment. */
function mastering([g, d], sr) {
  const ctx = new OfflineAudioContext(2, g.length, sr),
    b = ctx.createBuffer(2, g.length, sr),
    s = ctx.createBufferSource(),
    c = ctx.createDynamicsCompressor();
  b.copyToChannel(g, 0);
  b.copyToChannel(d, 1);
  c.threshold.value = -16;
  c.ratio.value = 4;
  c.attack.value = 0.004;
  c.release.value = 0.16;
  s.buffer = b;
  s.connect(c).connect(ctx.destination);
  s.start();
  return ctx.startRendering();
}

/** Ramène tous les morceaux au même volume perçu, puis arrondit les crêtes. */
function normaliser(buf, cible) {
  let s = 0,
    n = 0;
  const c = [...Array(buf.numberOfChannels)].map((_, i) => buf.getChannelData(i));
  for (let i = 0; i < c[0].length; i += 7) {
    const v = c[0][i];
    if (Math.abs(v) > 0.004) (s += v * v), n++;
  }
  const k = cible / Math.sqrt(s / Math.max(1, n));
  for (const d of c) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k * 1.1) / 1.1;
  return buf;
}

/* ===================================================================== bruitages */

const BRUITS = {
  frappe: [0.35, (o) => {
    o.grosseCaisse(0, 0.8, 0.16);
    o.ferraille(0, 420, 0.5, 0.2);
    o.ferraille(0.012, 870, 0.25, 0.08);
  }],
  parfait: [0.6, (o) => {
    o.grosseCaisse(0, 1, 0.18);
    o.ferraille(0, 440, 0.5, 0.26);
    o.puce(0, 0.1, "A5", 0.22, 0, "sine");
    o.puce(0.03, 0.3, "E6", 0.14, 0, "sine");
  }],
  double: [0.4, (o) => {
    for (const x of [0, 0.09]) {
      o.ferraille(x, 560, 0.45, 0.12);
      o.claire(x, 0.35, 260);
    }
  }],
  compacte: [2.4, (o) => {
    // Vibration hydraulique
    const g = o.sortie(o.musique),
      f = o.filtre("lowpass", 420, 6, g);
    g.gain.setValueAtTime(0, 0);
    g.gain.linearRampToValueAtTime(0.5, 0.05);
    g.gain.setValueAtTime(0.5, 2);
    g.gain.linearRampToValueAtTime(0, 2.35);
    const x = o.osc("sawtooth", 35, 0, 2.4, f);
    x.frequency.linearRampToValueAtTime(58, 2);
    o.osc("square", 70, 0, 2.4, f);
    const s = o.sortie(o.musique);
    s.gain.setValueAtTime(0.12, 0);
    s.gain.linearRampToValueAtTime(0.02, 2.2);
    s.gain.linearRampToValueAtTime(0, 2.35);
    o.souffle(0, 2.4, o.filtre("bandpass", 2400, 1.5, s));
  }],
  glisse: [0.5, (o) => {
    const g = o.sortie(o.musique, 0, 0.3);
    o.enveloppe(g.gain, 0, 0.35, 0.02, 0.16, 0.2);
    for (const r of [1, 1.31, 1.87]) o.osc("sawtooth", 620 * r, 0, 0.45, o.filtre("bandpass", 1900, 5, g)).frequency.exponentialRampToValueAtTime(1500 * r, 0.24);
    o.ferraille(0.22, 300, 0.4, 0.2);
  }],
  vapeur: [0.9, (o) => {
    const g = o.sortie(o.musique);
    g.gain.setValueAtTime(0.7, 0);
    g.gain.exponentialRampToValueAtTime(0.001, 0.85);
    o.souffle(0, 0.9, o.filtre("highpass", 1800, 0.6, g));
    o.ferraille(0, 240, 0.5, 0.25);
  }],
  rate: [0.5, (o) => {
    o.ferraille(0, 130, 0.7, 0.3);
    const g = o.sortie(o.musique);
    o.enveloppe(g.gain, 0, 0.3, 0.005, 0.05, 0.35);
    const x = o.osc("triangle", 170, 0, 0.45, g);
    for (let i = 0; i < 8; i++) x.frequency.linearRampToValueAtTime(i % 2 ? 160 - i * 9 : 90, 0.05 * (i + 1));
  }],
  boulon: [0.8, (o) => {
    for (const [x, f] of [[0, 2100], [0.16, 2350], [0.27, 2200], [0.35, 2500], [0.41, 2420]]) o.ferraille(x, f, 0.14 * (1 - x), 0.09);
  }],
  casse: [1.6, (o) => {
    for (let i = 0; i < 9; i++) o.ferraille(i * 0.085 * (1 + i * 0.06), 110 + ((i * 97) % 340), 0.6 * (1 - i * 0.08), 0.32, i % 2 ? 0.4 : -0.4);
    o.grosseCaisse(0, 1, 0.4);
    const g = o.sortie(o.musique);
    g.gain.setValueAtTime(0.5, 0);
    g.gain.exponentialRampToValueAtTime(0.001, 0.6);
    o.souffle(0, 0.7, o.filtre("lowpass", 1400, 0.7, g));
  }],
  cri: [1.1, (o) => {
    const g = o.sortie(o.musique, 0, 0.5);
    o.enveloppe(g.gain, 0, 0.32, 0.03, 0.55, 0.45);
    const x = o.osc("sawtooth", 420, 0, 1.1, o.filtre("bandpass", 1150, 3, g));
    x.frequency.linearRampToValueAtTime(980, 0.22);
    x.frequency.exponentialRampToValueAtTime(260, 1.05);
    const v = o.ctx.createGain();
    v.gain.value = 38;
    v.connect(x.frequency);
    o.osc("sine", 9, 0, 1.1, v);
  }],
  repare: [0.7, (o) => {
    for (const [x, n] of [[0, "C5"], [0.08, "E5"], [0.16, "G5"], [0.24, "C6"]]) o.puce(x, 0.2, n, 0.16);
    o.ferraille(0.3, 500, 0.4, 0.2);
  }],
  klaxon: [0.9, (o) => {
    for (const n of ["F4", "A4", "D5"]) o.cuivre(0, 0.6, n, 0.2);
  }],
  sifflet: [0.7, (o) => {
    const g = o.sortie(o.musique, 0, 0.3);
    o.enveloppe(g.gain, 0, 0.25, 0.01, 0.4, 0.1);
    const x = o.osc("square", 2350, 0, 0.6, o.filtre("bandpass", 2400, 4, g)),
      m = o.ctx.createGain();
    m.gain.value = 170;
    m.connect(x.frequency);
    o.osc("square", 27, 0, 0.6, m);
  }],
  virage: [0.6, (o) => {
    o.cuivre(0, 0.14, "A4", 0.2);
    o.cuivre(0.18, 0.3, "D5", 0.24);
  }],
  crisse: [1, (o) => {
    // Boudin de roue contre le rail
    const g = o.sortie(o.musique, 0, 0.35);
    o.enveloppe(g.gain, 0, 0.3, 0.05, 0.6, 0.3);
    for (const f of [2130, 2890, 3420]) {
      const x = o.osc("sawtooth", f, 0, 1, o.filtre("bandpass", f, 9, g));
      for (let i = 1; i < 7; i++) x.frequency.linearRampToValueAtTime(f * (i % 2 ? 1.05 : 0.97), i * 0.15);
    }
    o.ferraille(0, 190, 0.4, 0.3);
  }],
  top: [0.2, (o) => o.puce(0, 0.08, "A5", 0.3)],
  depart: [0.4, (o) => o.puce(0, 0.25, "A6", 0.3)],
};

/** Joue la musique et les bruitages en direct. */
export class Sono {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
    this.maitre = this.ctx.createDynamicsCompressor();
    this.maitre.threshold.value = -8;
    this.maitre.ratio.value = 8;
    this.maitre.connect(this.ctx.destination);
    this.busMusique = this.ctx.createGain();
    this.busMusique.gain.value = 0.85;
    this.busMusique.connect(this.maitre);
    this.busBruits = this.ctx.createGain();
    this.busBruits.gain.value = 0.5;
    this.busBruits.connect(this.maitre);
    this.bruits = {};
    this.pret = Promise.allSettled(
      Object.entries(BRUITS).map(async ([nom, [duree, f]]) => {
        const c = new OfflineAudioContext(2, Math.ceil((duree + 0.1) * 44100), 44100);
        f(new Orchestre(c, (b) => b));
        this.bruits[nom] = await c.startRendering();
      }),
    );
  }
  reveiller() {
    return this.ctx.state === "running" ? Promise.resolve() : this.ctx.resume();
  }
  /** pan : -1 file gauche, +1 file droite. Renvoie une fonction d'arrêt. */
  bruit(nom, { v = 1, pan = 0, vitesse = 1 } = {}) {
    const b = this.bruits[nom];
    if (!b || this.ctx.state !== "running") return () => {};
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      p = this.ctx.createStereoPanner();
    s.buffer = b;
    s.playbackRate.value = vitesse;
    g.gain.value = v;
    p.pan.value = pan * 0.55;
    s.connect(g).connect(p).connect(this.busBruits);
    s.start();
    return () => {
      g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      s.stop(this.ctx.currentTime + 0.25);
    };
  }
  /** Lance le morceau dans `dans` secondes ; renvoie l'heure (performance.now, ms) où le premier temps sera entendu. */
  jouer(tampon, dans) {
    this.stop(0.05);
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    s.buffer = tampon;
    s.connect(g).connect(this.busMusique);
    this.source = s;
    this.gainMorceau = g;
    this.t0 = this.ctx.currentTime + dans;
    s.start(this.t0);
    return this.debutEntendu();
  }
  /** Correspondance horloge audio → horloge de la page, latence de sortie comprise. */
  debutEntendu() {
    const ANTICIPATION = 13; // ms ajoutées par les deux compresseurs (mesuré)
    const o = this.ctx.getOutputTimestamp?.();
    if (o?.performanceTime > 0 && o.contextTime > 0) return o.performanceTime + (this.t0 - o.contextTime) * 1000 + ANTICIPATION;
    return performance.now() + (this.t0 - this.ctx.currentTime + (this.ctx.outputLatency || this.ctx.baseLatency || 0)) * 1000 + ANTICIPATION;
  }
  /** Ralentit la bande comme un moteur qui cale. */
  caler() {
    const t = this.ctx.currentTime;
    this.source?.playbackRate.setValueAtTime(1, t);
    this.source?.playbackRate.exponentialRampToValueAtTime(0.05, t + 1.6);
    this.gainMorceau?.gain.setTargetAtTime(0, t + 1.2, 0.2);
    this.source?.stop(t + 2.2);
    this.source = null;
  }
  stop(fondu = 0.3) {
    if (!this.source) return;
    const t = this.ctx.currentTime;
    this.gainMorceau.gain.setTargetAtTime(0, t, fondu / 3);
    this.source.stop(t + fondu + 0.05);
    this.source = null;
  }
}
