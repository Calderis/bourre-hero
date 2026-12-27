// Liaison écran ↔ téléphones. L'écran est l'hôte ; chaque téléphone lui parle directement (étoile).
// Trois transports derrière la même interface :
//   direct  : WebRTC de navigateur à navigateur (PeerJS ; son serveur public ne sert qu'à la mise en relation)
//   salon   : canal temps réel fourni par la page quand elle est hébergée comme artefact Claude
//   onglets : BroadcastChannel, pour jouer ou tester dans plusieurs onglets du même navigateur
import { CONFIG } from "./config.js";
const ALPHABET = "abcdefghjkmnpqrstuvwxyz";
const PREFIXE = "bourre-hero-1-";
export const dansArtefact = () => typeof window.claude?.use === "function";

export function codeAleatoire() {
  const v = crypto.getRandomValues(new Uint32Array(4));
  return [...v].map((n) => ALPHABET[n % ALPHABET.length]).join("");
}

function chargerPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = new URL("../vendor/peerjs.min.js", import.meta.url);
    s.onload = () => ok(window.Peer);
    s.onerror = () => ko(new Error("PeerJS introuvable"));
    document.head.append(s);
  });
}

/**
 * Options réseau de PeerJS. Avec un relais configuré, la liaison passe même entre deux réseaux qui
 * s'ignorent (4G, Wi-Fi d'entreprise). S'il ne répond pas, on garde les serveurs par défaut de PeerJS.
 */
async function optionsPeer() {
  let relais = CONFIG.relais;
  if (!relais?.length) return { debug: 0 };
  try {
    if (typeof relais === "string") {
      const r = await fetch(relais, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      relais = await r.json();
    }
    if (!Array.isArray(relais) || !relais.length) throw new Error("liste vide");
    return { debug: 0, config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, ...relais], sdpSemantics: "unified-plan" } };
  } catch (e) {
    console.warn("Relais indisponible :", e.message);
    return { debug: 0, sansRelais: true };
  }
}

/* ------------------------------------------------------------------ écran */

/**
 * Ouvre une salle. `sur` = { arrivee(id), depart(id), message(id, msg), etat(texte, enLigne) }
 * Renvoie { code, envoyer(id, msg), diffuser(msg) }.
 */
export async function ouvrirSalle(sur) {
  const code = codeMemorise();
  const salle = { code, liens: new Map() };
  salle.envoyer = (id, m) => salle.liens.get(id)?.(m);
  salle.diffuser = (m) => salle.liens.forEach((f) => f(m));
  const relie = (id, envoi) => {
    const connu = salle.liens.has(id);
    salle.liens.set(id, envoi);
    if (!connu) sur.arrivee(id);
  };
  const delie = (id) => {
    if (salle.liens.delete(id)) sur.depart(id);
  };
  if (dansArtefact()) await hoteSalon(salle, sur, relie, delie);
  else {
    hoteOnglets(salle, sur, relie, delie);
    hoteDirect(salle, sur, relie, delie);
  }
  return salle;
}

function codeMemorise() {
  try {
    const c = sessionStorage.getItem("bh-code");
    if (c) return c;
    const n = codeAleatoire();
    sessionStorage.setItem("bh-code", n);
    return n;
  } catch {
    return codeAleatoire();
  }
}

function hoteOnglets(salle, sur, relie, delie) {
  if (!window.BroadcastChannel) return;
  const canal = new BroadcastChannel(PREFIXE + salle.code);
  canal.onmessage = ({ data }) => {
    if (data?.vers !== "hote") return;
    const id = "o:" + data.de;
    if (data.fin) return delie(id);
    relie(id, (m) => canal.postMessage({ vers: data.de, m }));
    if (data.m) sur.message(id, data.m);
  };
}

async function hoteDirect(salle, sur, relie, delie) {
  sur.etat("Ouverture de la salle…", false);
  let Peer;
  try {
    Peer = await chargerPeer();
  } catch {
    return sur.etat("Mise en relation indisponible", false);
  }
  const { sansRelais, ...options } = await optionsPeer();
  // Même jeton à chaque reprise : le serveur nous rend notre code au lieu de le croire pris par un autre.
  const jeton = codeAleatoire() + codeAleatoire();
  let essais = 0,
    minuteur = 0;
  const ouvrir = () => {
    const pair = new Peer(PREFIXE + salle.code, { ...options, token: jeton });
    salle.pair = pair;
    // Une seule reprise à la fois. Les liaisons déjà établies survivent à la perte du serveur de
    // mise en relation : on s'y reconnecte sans jamais détruire un pair encore utilisable.
    const reprendre = () => {
      if (salle.pair !== pair || minuteur) return;
      minuteur = setTimeout(() => {
        minuteur = 0;
        if (pair.destroyed) ouvrir();
        else if (pair.disconnected) pair.reconnect();
      }, Math.min(15000, 1500 * ++essais));
    };
    pair.on("open", () => {
      essais = 0;
      sur.etat(sansRelais ? "Salle ouverte, relais indisponible : même Wi-Fi conseillé" : "Salle ouverte", true);
    });
    pair.on("connection", (c) => {
      const id = "d:" + c.peer;
      c.on("open", () => relie(id, (m) => c.open && c.send(m)));
      c.on("data", (m) => sur.message(id, m));
      c.on("close", () => delie(id));
      c.on("error", () => delie(id));
      c.on("iceStateChanged", (e) => ["failed", "closed"].includes(e) && delie(id));
    });
    pair.on("disconnected", () => {
      if (salle.pair !== pair) return;
      sur.etat("Service de mise en relation injoignable, nouvel essai…", false);
      reprendre();
    });
    pair.on("error", (e) => {
      if (salle.pair !== pair) return;
      if (e.type === "unavailable-id" && !salle.liens.size) {
        // Code déjà pris (ou page rechargée trop vite) : on en tire un autre.
        salle.pair = null;
        pair.destroy();
        salle.code = codeAleatoire();
        try {
          sessionStorage.setItem("bh-code", salle.code);
        } catch {}
        hoteOnglets(salle, sur, relie, delie);
        sur.code?.(salle.code);
        return ouvrir();
      }
      if (["network", "server-error", "socket-error", "socket-closed", "unavailable-id"].includes(e.type)) reprendre();
    });
  };
  ouvrir();
}

async function hoteSalon(salle, sur, relie, delie) {
  sur.etat("Ouverture de la salle…", false);
  const room = await window.claude.use("room");
  if (!room) return sur.etat("Liaison indisponible ici", false);
  try {
    const r = await room.join(salle.code);
    const parPair = new Map();
    const diffuse = (a, m) => r.emit("h", { a, m }).catch(() => {});
    r.on("j", ({ peer, data }) => {
      if (!data?.m) return;
      const id = "s:" + peer;
      parPair.set(peer, id);
      relie(id, (m) => diffuse(peer, m));
      sur.message(id, data.m);
    });
    r.onPeers(({ left }) => left.forEach((p) => parPair.has(p.peer) && delie(parPair.get(p.peer))));
    r.onConnection((c) => sur.etat(c ? "Salle ouverte" : "Reconnexion…", c));
    // Un seul message pour tout le monde : le canal est déjà une diffusion.
    salle.diffuser = (m) => salle.liens.size && diffuse("*", m);
  } catch (e) {
    sur.etat("Salle refusée : " + (e.code || e.message), false);
  }
}

/* -------------------------------------------------------------- téléphone */

/**
 * Rejoint la salle `code`. `sur` = { message(msg), etat(e) }, où e vaut
 * "connexion", "relie", "perdu", "introuvable" (aucune salle à ce code), "injoignable" (serveur de mise en
 * relation muet) ou "bloque" (salle trouvée, mais le réseau empêche la liaison directe).
 * Renvoie { envoyer(msg), fermer() }.
 */
export function rejoindreSalle(code, sur) {
  let envoi = null,
    ferme = false,
    coupe = () => {};
  const file = [];
  const lien = {
    envoyer(m) {
      if (envoi) envoi(m);
      else if (file.length < 50) file.push(m);
    },
    fermer() {
      ferme = true;
      coupe();
    },
  };
  const pret = (f) => {
    envoi = f;
    sur.etat("relie");
    file.splice(0).forEach(f);
  };
  const perdu = () => {
    if (ferme) return;
    envoi = null;
    sur.etat("perdu");
  };

  (async () => {
    sur.etat("connexion");
    if (dansArtefact()) return salon();
    if (await onglets()) return;
    direct();
  })();

  async function salon() {
    const room = await window.claude.use("room");
    if (!room) return sur.etat("introuvable");
    try {
      const r = await room.join(code);
      let moi = null;
      const moiMeme = () => (moi ??= r.peers().find((p) => p.sameTab)?.peer);
      r.on("h", ({ data }) => data?.m && (data.a === "*" || data.a === moiMeme()) && sur.message(data.m));
      const f = (m) => r.emit("j", { m }).catch(() => {});
      r.onConnection((c) => (c ? pret(f) : perdu()));
      coupe = () => r.leave();
    } catch {
      sur.etat("introuvable");
    }
  }

  // Même navigateur que l'écran ? On répond en quelques millisecondes, sans réseau.
  function onglets() {
    if (!window.BroadcastChannel) return false;
    return new Promise((ok) => {
      const canal = new BroadcastChannel(PREFIXE + code),
        moi = codeAleatoire() + codeAleatoire();
      let trouve = false;
      canal.onmessage = ({ data }) => {
        if (data?.vers !== moi) return;
        if (!trouve) {
          trouve = true;
          pret((m) => canal.postMessage({ vers: "hote", de: moi, m }));
          coupe = () => canal.postMessage({ vers: "hote", de: moi, fin: true });
          addEventListener("pagehide", coupe);
          ok(true);
        }
        sur.message(data.m);
      };
      canal.postMessage({ vers: "hote", de: moi, m: { t: "ping", a: performance.now() } });
      setTimeout(() => {
        if (trouve) return;
        canal.close();
        ok(false);
      }, 350);
    });
  }

  async function direct() {
    let Peer;
    try {
      Peer = await chargerPeer();
    } catch {
      return sur.etat("introuvable");
    }
    let essais = 0;
    const appeler = async () => {
      const { sansRelais, ...options } = await optionsPeer();
      if (ferme) return;
      const pair = new Peer(options);
      let relance = false,
        relie = false;
      const recommencer = (etat) => {
        if (relance || ferme) return;
        relance = true;
        clearTimeout(garde);
        envoi = null;
        pair.destroy();
        sur.etat(etat);
        setTimeout(appeler, Math.min(6000, 700 * ++essais));
      };
      coupe = () => pair.destroy();
      addEventListener("pagehide", coupe, { once: true });
      const garde = setTimeout(() => recommencer(pair.open ? "bloque" : "injoignable"), 12000);
      pair.on("open", () => {
        const c = pair.connect(PREFIXE + code, { reliable: true, serialization: "json" });
        c.on("open", () => {
          clearTimeout(garde);
          essais = 0;
          relie = true;
          pret((m) => c.open && c.send(m));
        });
        c.on("data", (m) => sur.message(m));
        c.on("close", () => recommencer(relie ? "perdu" : "bloque"));
        c.on("iceStateChanged", (e) => e === "failed" && recommencer(relie ? "perdu" : "bloque"));
      });
      pair.on("error", (e) => {
        // Une fois relié, le serveur de mise en relation ne sert plus : sa perte ne coupe pas la liaison.
        if (relie) return;
        recommencer(e.type === "peer-unavailable" ? "introuvable" : ["webrtc", "browser-incompatible"].includes(e.type) ? "bloque" : "injoignable");
      });
    };
    appeler();
  }
  return lien;
}

/* --------------------------------------------------------------- horloge */

/** Estime l'heure de l'écran depuis le téléphone (ping-pong, on garde l'aller-retour le plus court). */
export class Horloge {
  constructor(envoyer) {
    this.envoyer = envoyer;
    this.mesures = [];
    this.decalage = 0;
    this.latence = null;
  }
  demarrer() {
    this.arreter();
    let n = 0;
    const tour = () => {
      this.envoyer({ t: "ping", a: performance.now() });
      this.minuteur = setTimeout(tour, ++n < 10 ? 160 : 2500);
    };
    tour();
  }
  arreter() {
    clearTimeout(this.minuteur);
  }
  recevoir({ a, b }) {
    const r = performance.now(),
      ar = r - a;
    if (ar < 0 || ar > 4000) return;
    this.mesures.push({ ar, d: b + ar / 2 - r });
    if (this.mesures.length > 14) this.mesures.shift();
    const m = this.mesures.reduce((x, y) => (y.ar < x.ar ? y : x));
    this.decalage = m.d;
    this.latence = Math.round(m.ar);
  }
  /** Heure de l'écran, en millisecondes. */
  maintenant() {
    return performance.now() + this.decalage;
  }
}
