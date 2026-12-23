// Téléphone : rejoint la salle, affiche sa file de rail, reconnaît les gestes et juge le rythme sur place.
import { NIVEAUX, GESTES } from "./partition.js";
import { rejoindreSalle, Horloge, dansArtefact } from "./reseau.js";
import { Juge, Interimaire, JugeVirage, pencheur, SEUIL } from "./juge.js";
import { Inclinometre } from "./inclinaison.js";
import { Piste } from "./piste.js";
import { distance, rangTexte, nettoyer } from "./classement.js";

const $ = (s) => document.querySelector("#manette " + s);
const memo = {
  lire: (k) => { try { return localStorage.getItem("bh-" + k) || ""; } catch { return ""; } },
  poste: (v) => { try { return v ? sessionStorage.setItem("bh-poste", v) : sessionStorage.getItem("bh-poste"); } catch {} },
  ecrire: (k, v) => { try { localStorage.setItem("bh-" + k, v); } catch {} },
};
// Identité propre à l'onglet : elle survit à un rechargement, mais deux onglets restent deux joueurs.
const identite = (() => {
  const n = Math.random().toString(36).slice(2, 10);
  try {
    const v = sessionStorage.getItem("bh-moi") || n;
    sessionStorage.setItem("bh-moi", v);
    return v;
  } catch { return n; }
})();
const PRENOMS = ["Momo", "Lulu", "Dédé", "Zaza", "Kiki", "Jojo", "Titi", "Nono", "Fifi", "Gégé", "Mimi", "Bébert"];

let entreprise = "", frappeNom;
let lien, horloge, piste, code, robot, prenom = "", partie = null, juge = null, interim = null, moi = { file: null, chef: false }, biais = 0, ecarts = [];
let virages = null, pencheAuto = null;
const incl = new Inclinometre();

export function demarrer(codeUrl, mode) {
  robot = mode === "robot";
  code = codeUrl;
  piste = new Piste($("#piste"));
  $("#code").value = code.toUpperCase();
  $("#prenom").value = memo.lire("prenom");
  $("#entree").addEventListener("submit", (e) => {
    e.preventDefault();
    embaucher();
  });
  $("#changer").onclick = () => lien.envoyer({ t: "changer" });
  $("#secousse-active").onclick = activerSecousse;
  $("#lancer").onclick = () => {
    envoyerSociete();
    lien.envoyer({ t: "chef", a: "lancer" });
  };
  // Le nom s'écrit sur le train pendant qu'on le tape.
  $("#societe").oninput = () => {
    $("#lancer").disabled = !nettoyer($("#societe").value);
    clearTimeout(frappeNom);
    frappeNom = setTimeout(envoyerSociete, 350);
  };
  $("#societe").onchange = envoyerSociete;
  // Accolades obligatoires : un gestionnaire « on… » qui renvoie false annule la frappe.
  $("#societe").onkeydown = (e) => {
    if (e.key === "Enter") e.target.blur();
  };
  $("#rejouer").onclick = () => lien.envoyer({ t: "chef", a: "lancer" });
  $("#suivant").onclick = () => lien.envoyer({ t: "chef", a: "suivant" });
  $("#salon-retour").onclick = () => lien.envoyer({ t: "chef", a: "salon" });
  $("#arreter").onclick = () => lien.envoyer({ t: "chef", a: "salon" });
  $("#niveaux").replaceChildren(
    ...NIVEAUX.map((n, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = "<b></b><span></span>";
      b.children[0].textContent = n.nom;
      b.children[1].textContent = n.sous;
      b.onclick = () => lien.envoyer({ t: "chef", a: "niveau", v: i });
      return b;
    }),
  );
  ecouterGestes();
  requestAnimationFrame(boucle);
  $("#entree button").disabled = false;
  // Page rechargée en cours de chantier : on reprend son poste sans rien demander.
  if (robot || memo.poste() === code) embaucher();
}

function envoyerSociete() {
  clearTimeout(frappeNom);
  const n = nettoyer($("#societe").value);
  if (n) memo.ecrire("societe", n);
  lien.envoyer({ t: "chef", a: "entreprise", v: n });
}

function vue(nom) {
  document.getElementById("manette").dataset.vue = nom;
  // Au salon le pavé se loge dans le cadre d'échauffement ; en partie il couvre l'écran.
  const hote = nom === "salon" ? $("#geste") : document.getElementById("manette");
  if ($("#pave").parentNode !== hote) hote.append($("#pave"));
}

/* ------------------------------------------------------------ connexion */

function embaucher() {
  code = $("#code").value.trim().toLowerCase();
  if (!/^[a-z]{4}$/.test(code)) return ($("#avis").textContent = "Le code compte quatre lettres : il est affiché sur le grand écran.");
  prenom = ($("#prenom").value.trim() || (robot ? "Robot " : "") + PRENOMS[(Math.random() * PRENOMS.length) | 0]).slice(0, 14);
  if (!robot) memo.ecrire("prenom", prenom);
  $("#avis").textContent = "";
  $("#entree button").disabled = true;
  activerSecousse(true);
  veille();
  lien?.fermer();
  lien = rejoindreSalle(code, {
    message: recevoir,
    etat(e) {
      if (e === "relie") {
        horloge.demarrer();
        saluer();
      }
      if (e === "introuvable") $("#avis").textContent = "Salle " + code.toUpperCase() + " introuvable. Vérifiez le code sur le grand écran ; nouvel essai en cours.";
      if (e === "connexion") $("#avis").textContent = "Connexion au chantier…";
      $("#coupure").hidden = e === "relie" || !moi.file;
      if (e === "introuvable" && !moi.file) $("#entree button").disabled = false;
    },
  });
  horloge = new Horloge((m) => lien.envoyer(m));
}

const saluer = () => lien.envoyer({ t: "salut", id: identite, nom: prenom });

let verrou = null;
async function veille() {
  try {
    verrou = await navigator.wakeLock?.request("screen");
  } catch {}
}
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && lien && veille());

function recevoir(m) {
  if (m.t === "pong") return horloge.recevoir(m);
  if (m.t === "qui") return saluer();
  if (m.t === "complet") {
    $("#avis").textContent = "Le chantier est complet.";
    return void ($("#entree button").disabled = false);
  }
  if (m.t === "toi") {
    moi = m;
    memo.poste(code);
    document.getElementById("manette").dataset.file = m.file;
    $("#poste-nom").textContent = m.nom;
    $("#poste-file").textContent = m.file === "G" ? "File gauche" : "File droite";
    $("#poste-role").textContent = m.file === "G" ? "Vous pilotez les bourroirs du rail gauche." : "Vous pilotez les bourroirs du rail droit.";
    $("#chef").hidden = !m.chef;
    $("#attente").hidden = m.chef;
    $("#fin-chef").hidden = !m.chef;
    $("#arreter").hidden = !m.chef;
    if (!partie) vue(m.phase === "fin" && $("#fin-mention").textContent ? "fin" : "salon");
  }
  if (m.t === "salon") {
    $("#equipage").textContent = m.n + (m.n > 1 ? " joueurs sur le chantier" : " joueur sur le chantier");
    [...$("#niveaux").children].forEach((b, i) => b.setAttribute("aria-pressed", i === m.niveau));
    entreprise = m.entreprise || "";
    // Le champ du chef suit l'écran, sauf pendant qu'il y écrit ; vide, il propose le dernier nom utilisé.
    if (document.activeElement !== $("#societe")) $("#societe").value = entreprise || memo.lire("societe");
    $("#lancer").disabled = m.phase === "chargement" || !nettoyer($("#societe").value);
    // Le navigateur du grand écran n'ouvre le son qu'après un clic sur sa propre page.
    $("#avis-son").hidden = !m.muet;
    $("#lancer").textContent = m.phase === "chargement" ? "Chauffe du moteur…" : "Lancer le chantier";
    $("#attente").textContent = (entreprise ? entreprise + ". " : "") + "Prochain chantier : " + NIVEAUX[m.niveau].nom + ". Le chef de chantier lance la partie.";
    if (m.phase === "salon" && partie) finirPartie();
    if (m.phase === "salon") vue("salon");
  }
  if (m.t === "partie") commencer(m);
  if (m.t === "cale" && partie) partie.debut = m.debut;
  if (m.t === "etat" && partie) Object.assign(partie, { etat: m.e, combo: m.c });
  if (m.t === "fin") resultat(m);
}

/* --------------------------------------------------------------- partie */

function commencer(m) {
  if (partie?.id === m.id) return void (partie.debut = m.debut);
  const niv = NIVEAUX[m.niveau];
  partie = { id: m.id, niv, debut: m.debut, etat: 1, combo: 0, serie: 0, points: 0 };
  juge = new Juge(niv, moi.file, surResultat, (note) => {
    piste.prise(note);
    lien.envoyer({ t: "prise", i: note.i });
  });
  if (temps() > 0) juge.sauter(temps() + 0.4);
  interim = robot ? new Interimaire(juge, 0.88) : null;
  virages = new JugeVirage(niv, moi.file, surResultat);
  if (temps() > 0) virages.sauter(temps());
  pencheAuto = robot ? pencheur(niv, moi.file) : null;
  ecarts = [];
  piste.preparer(niv, moi.file);
  vue("jeu");
}
function finirPartie() {
  partie = juge = interim = virages = pencheAuto = null;
  $("#leviers").classList.remove("vu");
}
/** Instant du morceau tel que l'oreille l'entend, corrigé de l'habitude du joueur. */
const temps = () => (horloge.maintenant() - partie.debut) / 1000 - biais;

function surResultat(r) {
  const p = partie;
  p.serie = r.grade ? p.serie + 1 : 0;
  lien.envoyer({ t: "res", i: r.i, g: r.grade, d: Math.round(r.ecart * 1000) });
  piste.verdict(r.note, r.grade, r.ecart, r.raison);
  if (r.grade) navigator.vibrate?.(r.grade === 3 ? 25 : 12);
  else navigator.vibrate?.([40, 40, 60]);
  // Auto-calage : si tout tombe régulièrement tôt ou tard (enceinte Bluetooth, télé lente), on suit le joueur.
  if (!robot && r.grade && "td".includes(r.note.k)) {
    ecarts.push(r.ecart);
    if (ecarts.length >= 8) {
      const m = ecarts.slice().sort((a, b) => a - b)[ecarts.length >> 1];
      if (Math.abs(m) > 0.012) biais = Math.max(-0.2, Math.min(0.2, biais + m * 0.6));
      ecarts = [];
    }
  }
}

function resultat(m) {
  finirPartie();
  $("#fin-mention").textContent = m.mention;
  $("#fin-score").textContent = m.points.toLocaleString("fr-FR");
  $("#fin-rang").textContent = m.rang === 1 && m.points ? "Compagnon du mois" : m.sur === 1 ? "" : m.rang + "e sur " + m.sur;
  $("#fin-detail").replaceChildren(
    ...["Parfaits", "Bien", "Limite", "Ratés"].map((nom, i) => {
      const d = document.createElement("div");
      d.innerHTML = "<dt></dt><dd></dd>";
      d.children[0].textContent = nom;
      d.children[1].textContent = m.g[3 - i];
      return d;
    }),
  );
  const s = m.societe;
  $("#fin-societe").textContent = s ? `${s.nom} : +${distance(s.gain)}, ${distance(s.total)} au total, ${rangTexte(s.rang)} sur ${s.sur}. ${s.relance}` : "";
  $("#suivant").hidden = !m.suite;
  vue("fin");
}

/* --------------------------------------------------------------- gestes */

function ecouterGestes() {
  const zone = $("#pave"),
    doigts = new Map();
  const instant = (e) => {
    // timeStamp = moment réel du contact, avant la file d'attente du navigateur.
    const age = performance.now() - e.timeStamp;
    return age >= 0 && age < 200 ? age / 1000 : 0;
  };
  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    zone.setPointerCapture?.(e.pointerId);
    const d = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, age0: performance.now() - instant(e) * 1000, glisse: false, sens: 0, vire: 0, ext: e.clientX, exty: e.clientY, sy: 0 };
    doigts.set(e.pointerId, d);
    piste.frappe();
    if (partie) juge.appui(temps() - instant(e));
    else d.essai = setTimeout(() => essayer("long"), 420);
  });
  zone.addEventListener("pointermove", (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) return;
    const dx = e.clientX - d.x0,
      dy = e.clientY - d.y0;
    if (!d.glisse && Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      d.glisse = true;
      const sens = Math.sign(dx);
      if (partie) {
        // Le geste compte à mi-chemin entre le contact et le franchissement du seuil.
        const demi = (performance.now() - d.age0) / 2000;
        juge.glisse(temps() - Math.min(0.09, demi), sens);
      } else {
        clearTimeout(d.essai);
        d.faitGlisse = sens;
      }
    }
    // Frotter l'écran vaut une secousse : pour les téléphones sans capteur et les mains prises.
    for (const [axe, cle, s] of [["clientX", "ext", "sens"], ["clientY", "exty", "sy"]]) {
      const v = e[axe] - d[cle];
      if (Math.abs(v) > 26) {
        const n = Math.sign(v);
        if (d[s] && n !== d[s]) secouer(0.22), d.vire++;
        d[s] = n;
        d[cle] = e[axe];
      } else if (d[s] && Math.sign(v) === d[s]) d[cle] = e[axe];
    }
  });
  const fin = (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) return;
    doigts.delete(e.pointerId);
    clearTimeout(d.essai);
    if (partie) return juge.relache(temps());
    if (d.vire > 1) return;
    if (d.faitGlisse) return essayer("glisse", d.faitGlisse);
    if (performance.now() - d.age0 < 420) {
      const t = performance.now();
      if (t - (ecouterGestes.dernier || 0) < 330) essayer("double"), (ecouterGestes.dernier = 0);
      else essayer("tape"), (ecouterGestes.dernier = t);
    }
  };
  zone.addEventListener("pointerup", fin);
  zone.addEventListener("pointercancel", fin);
  for (const ev of ["contextmenu", "selectstart", "dblclick", "gesturestart"]) document.addEventListener(ev, (e) => e.target.closest?.("#pave") && e.preventDefault());
  zone.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  // Sans capteur d'inclinaison, un levier de chaque côté : un pouce le tient, l'autre continue à jouer.
  for (const b of $("#leviers").children) {
    const sens = +b.dataset.sens,
      lacher = () => incl.levier === sens && (incl.levier = 0);
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      incl.levier = sens;
    });
    b.addEventListener("pointerup", lacher);
    b.addEventListener("pointercancel", lacher);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  }
}

let dernierPic = 0;
function secouer(energie) {
  piste.secoue();
  if (partie) juge.secousse(temps(), energie);
  else if (performance.now() - dernierPic > 500) {
    dernierPic = performance.now();
    essayer("secoue");
  }
}

let capteur = false;
async function activerSecousse(discret) {
  const bouton = $("#secousse-active"),
    M = window.DeviceMotionEvent,
    O = window.DeviceOrientationEvent;
  if (capteur || robot) return;
  const dispo = M && window.isSecureContext && matchMedia("(pointer: coarse)").matches;
  if (!dispo) return void (bouton.hidden = true);
  try {
    if (dansArtefact()) {
      const p = await window.claude.use("permissions");
      if (p && discret !== true) await p.request(["motion"]);
    }
    // iOS : secousse et inclinaison se demandent ensemble, pendant l'appui sur le bouton.
    const accords = await Promise.all([M, O].map((x) => x?.requestPermission?.() ?? "granted"));
    if (accords.some((a) => a !== "granted")) throw 0;
  } catch {
    return void (bouton.hidden = false);
  }
  incl.ecouter();
  let signe = 0,
    t0 = 0;
  addEventListener("devicemotion", (e) => {
    const a = e.acceleration?.x != null ? e.acceleration : null;
    if (!a) return;
    if (!capteur) {
      capteur = true;
      bouton.hidden = true;
    }
    // On compte les allers-retours francs sur l'axe dominant.
    const axe = Math.abs(a.x) > Math.abs(a.y) ? a.x : a.y,
      t = performance.now();
    if (Math.abs(axe) > 9 && Math.sign(axe) !== signe && t - t0 > 45) {
      signe = Math.sign(axe);
      t0 = t;
      secouer(0.26);
    }
  });
  setTimeout(() => (bouton.hidden = capteur || !dansArtefact()), 1200);
}

/** Au salon, chaque geste est nommé et fait réagir la machine sur le grand écran. */
function essayer(nom, sens) {
  if (!moi.file || document.getElementById("manette").dataset.vue !== "salon") return;
  const g = Object.values(GESTES).find((x) => x.nom === nom);
  $("#geste-nom").textContent = g.ordre.toLowerCase().replace(/^./, (c) => c.toUpperCase()) + (sens ? (sens > 0 ? " à droite" : " à gauche") : "");
  $("#geste-action").textContent = g.action;
  $("#geste").dataset.geste = nom;
  $("#geste").classList.remove("vu");
  void $("#geste").offsetWidth;
  $("#geste").classList.add("vu");
  lien.envoyer({ t: "geste", k: nom, s: sens || 0 });
}

/* --------------------------------------------------------------- boucle */

/** Prévient le grand écran quand l'inclinaison change de cran, pas à chaque image. */
let cran = 0, cranQuand = 0, essaiSens = 0;
function annoncerPenche(p) {
  const a = Math.abs(p),
    c = Math.sign(p) * (a >= 0.8 ? 1 : a >= SEUIL ? 0.5 : a > 0.2 ? 0.25 : 0),
    ms = performance.now();
  if (c === cran || ms - cranQuand < 120 || !moi.file) return;
  cran = c;
  cranQuand = ms;
  lien.envoyer({ t: "penche", v: c });
  const s = a >= SEUIL ? Math.sign(p) : a > 0.2 ? essaiSens : 0;
  if (s && s !== essaiSens) essayer("penche", s);
  essaiSens = s;
}

let imageAvant = 0;
function boucle(ms) {
  requestAnimationFrame(boucle);
  const dt = Math.min(0.1, (ms - imageAvant) / 1000);
  imageAvant = ms;
  const libre = incl.maj(dt);
  if (!partie) return annoncerPenche(libre);
  const t = temps(),
    p = pencheAuto ? pencheAuto(t) : libre;
  annoncerPenche(p);
  if (interim) interim.tick(t);
  else juge.tick(t);
  virages.tick(t, p);
  $("#leviers").classList.toggle("vu", !incl.capteur && !robot && !!partie.niv.virageEn(partie.niv.battement(t)));
  piste.dessiner(t, partie, p);
}
