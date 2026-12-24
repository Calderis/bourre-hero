// Couleurs et pictogrammes des gestes, communs au téléphone et au grand écran.
export const COULEURS = {
  t: "#ff9069", // orange machine
  d: "#ffcf59", // jaune hachures
  h: "#83cfff", // bleu obligation
  g: "#72e0a4", // vert voie libre
  s: "#c5a4f6", // violet manœuvre
};
export const ENCRE = { t: "#1b0d06", d: "#231a02", h: "#04172a", g: "#04200f", s: "#170630" };

/** Chevrons de balise de virage, pointés vers `sens`, centrés en (x, y). */
export function chevrons(g, x, y, h, sens, n, couleur, phase = 0) {
  const l = h * 0.34,
    pas = h * 0.62;
  g.fillStyle = couleur;
  const alpha = g.globalAlpha;
  for (let i = 0; i < n; i++) {
    const c = x + sens * (i - (n - 1) / 2) * pas;
    g.globalAlpha = alpha * (0.35 + 0.65 * Math.max(0, Math.cos((phase - i / n) * Math.PI * 2)));
    g.beginPath();
    g.moveTo(c - sens * l, y - h / 2);
    g.lineTo(c, y - h / 2);
    g.lineTo(c + sens * l, y);
    g.lineTo(c, y + h / 2);
    g.lineTo(c - sens * l, y + h / 2);
    g.lineTo(c, y);
    g.fill();
  }
  g.globalAlpha = alpha;
}

/** Pictogramme centré en (x, y), dans un carré de côté c. */
export function picto(g, n, x, y, c, couleur, phase = 0) {
  g.save();
  g.translate(x, y);
  g.fillStyle = g.strokeStyle = couleur;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.lineWidth = c * 0.13;
  const u = c / 2;
  const burin = (dx) => {
    g.fillRect(dx - u * 0.11, -u * 0.9, u * 0.22, u * 1.15);
    g.beginPath();
    g.moveTo(dx - u * 0.16, u * 0.2);
    g.lineTo(dx + u * 0.16, u * 0.2);
    g.lineTo(dx + u * 0.34, u * 0.9);
    g.lineTo(dx - u * 0.34, u * 0.9);
    g.fill();
  };
  if (n.k === "t") burin(0);
  if (n.k === "d") burin(-u * 0.42), burin(u * 0.42);
  if (n.k === "h") {
    // Compactage : flèche vers le bas sur un lit de ballast.
    g.beginPath();
    g.moveTo(0, -u * 0.85);
    g.lineTo(0, u * 0.25);
    g.moveTo(-u * 0.42, -u * 0.12);
    g.lineTo(0, u * 0.3);
    g.lineTo(u * 0.42, -u * 0.12);
    g.moveTo(-u * 0.75, u * 0.8);
    g.lineTo(u * 0.75, u * 0.8);
    g.stroke();
  }
  if (n.k === "g") {
    g.scale(n.sens, 1);
    g.beginPath();
    g.moveTo(-u * 0.85, 0);
    g.lineTo(u * 0.75, 0);
    g.moveTo(u * 0.2, -u * 0.55);
    g.lineTo(u * 0.8, 0);
    g.lineTo(u * 0.2, u * 0.55);
    g.stroke();
  }
  if (n.k === "s") {
    g.rotate(Math.sin(phase * 22) * 0.16);
    g.beginPath();
    g.moveTo(-u * 0.9, 0);
    for (let i = 1; i < 6; i++) g.lineTo(-u * 0.9 + i * u * 0.36, (i % 2 ? -1 : 1) * u * 0.62);
    g.stroke();
  }
  g.restore();
}
