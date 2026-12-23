// Inclinaison du téléphone, de -1 (penché à gauche) à +1 (à droite). Sans capteur, deux leviers à l'écran la remplacent.
const RAD = Math.PI / 180;
const PLEIN = 26; // degrés pour une inclinaison complète : au-delà, le téléphone risque de basculer en paysage

export class Inclinometre {
  constructor() {
    this.capteur = false;
    this.cible = 0;
    this.levier = 0;
    this.valeur = 0;
  }
  ecouter() {
    if (this.branche) return;
    this.branche = true;
    addEventListener("deviceorientation", (e) => {
      if (e.beta == null || e.gamma == null) return;
      this.capteur = true;
      // Hauteur du bord droit de l'écran par rapport au gauche : juste dans toutes les tenues,
      // téléphone à plat comme debout façon volant, en portrait comme en paysage.
      const b = e.beta * RAD,
        g = e.gamma * RAD,
        a = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD,
        droite = -Math.cos(b) * Math.sin(g) * Math.cos(a) - Math.sin(b) * Math.sin(a);
      const degres = Math.asin(Math.max(-1, Math.min(1, -droite))) / RAD;
      this.cible = Math.max(-1, Math.min(1, degres / PLEIN));
    });
  }
  /** Lissage court : une frappe du doigt ne doit pas passer pour un virage. */
  maj(dt) {
    this.valeur += ((this.levier || this.cible) - this.valeur) * (1 - Math.exp(-dt / 0.07));
    return this.valeur;
  }
}
