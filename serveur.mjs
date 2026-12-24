// Petit serveur de fichiers pour jouer sur le Wi-Fi local : node serveur.mjs [port]
// Il ne fait que distribuer la page ; le jeu et la synchronisation se passent entre les navigateurs.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = dirname(fileURLToPath(import.meta.url)),
  PORT = +process.argv[2] || 8080;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const ip = () =>
  Object.values(networkInterfaces())
    .flat()
    .find((i) => i.family === "IPv4" && !i.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(i.address))?.address;

createServer(async (req, res) => {
  let chemin;
  try {
    chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    return res.writeHead(400).end();
  }
  if (chemin === "/adresse-locale") return res.writeHead(200, { "content-type": "text/plain" }).end(ip() ? `${ip()}:${PORT}` : "");
  const f = normalize(join(RACINE, chemin.endsWith("/") ? chemin + "index.html" : chemin));
  // Seuls les fichiers de la page sont servis, jamais ce qui se trouve autour.
  if (!f.startsWith(RACINE + sep) || !TYPES[extname(f)]) return res.writeHead(404).end();
  try {
    const contenu = await readFile(f);
    res.writeHead(200, { "content-type": TYPES[extname(f)], "cache-control": "no-cache" }).end(contenu);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORT, () => {
  console.log(`\n  Ballast Hero\n\n  Grand écran :  http://localhost:${PORT}\n  Téléphones  :  ${ip() ? `http://${ip()}:${PORT}  (même Wi-Fi, ou scannez le QR code)` : "aucun réseau Wi-Fi détecté"}\n`);
});
