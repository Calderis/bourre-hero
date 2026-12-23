// Grand écran : salle, partie, score collectif, bilan. Seul maître du temps et de la musique.
import QRCode from "../vendor/qrcode.js";
import { CONFIG } from "./config.js";
import { NIVEAUX } from "./partition.js";
import { ouvrirSalle, dansArtefact } from "./reseau.js";
import { Juge, Interimaire, JugeVirage, pencheur, POINTS, SEUIL } from "./juge.js";
import { Sono, rendreMorceau } from "./musique.js";
import { Scene3D } from "./scene.js";
import { Plan } from "./plan.js";
import { inscrire } from "./machine.js";
import { classement, crediter, place, distance, relance, rangTexte, nettoyer } from "./classement.js";

const $ = (s) => document.querySelector("#ecran " + s);
const nombre = (n) => Math.round(n).toLocaleString("fr-FR");
const E = {
  phase: "salon", // salon | chargement | jeu | fin
  niveau: 0,
  joueurs: new Map(), // identité → joueur
  liens: new Map(), // lien réseau → identité
  clavier: false,
  entreprise: "",
};
let salle, sono, scene, plan, partie = null, dernier = 0;

export async function demarrer() {
  await Promise.allSettled([document.fonts.load('700 20px "Barlow Condensed"'), document.fonts.load('900 40px "Big Shoulders Stencil"')]);
  try {
    scene = new Scene3D($("#scene"));
  } catch (e) {
    console.error(e);
    $("#aide-lancement").textContent = "L’affichage 3D (WebGL) est indisponible dans ce navigateur. Activez l’accélération matérielle puis rechargez la page.";
    $("#demarrer").disabled = true;
    return;
  }
  plan = new Plan($("#plan"));
  $("#niveaux-ecran").replaceChildren(
    ...NIVEAUX.map((n, i) => {
      const b = document.createElement("button");
      b.innerHTML = "<b></b><span></span><i aria-hidden='true'></i>";
      b.children[0].textContent = n.nom;
      b.children[1].textContent = n.sous;
      b.children[2].innerHTML = [1, 2, 3, 4, 5].map((k) => `<u class="${k <= n.niveau ? "oui" : ""}"></u>`).join("");
      b.setAttribute("aria-label", `${n.nom}, ${n.sous}, difficulté ${n.niveau} sur 5`);
      b.onclick = () => choisir(i);
      return b;
    }),
  );
  $("#demarrer").onclick = $("#rejouer-ecran").onclick = lancer;
  $("#suivant-ecran").onclick = () => (choisir(E.niveau + 1), lancer());
  $("#retour-ecran").onclick = $("#quitter").onclick = auSalon;
  $("#clavier").onclick = basculerClavier;
  $("#plein-ecran").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()?.catch(() => {}));
  let repos;
  addEventListener("pointermove", () => {
    $("#quitter").classList.add("vu");
    clearTimeout(repos);
    repos = setTimeout(() => $("#quitter").classList.remove("vu"), 1800);
  });
  ecouterClavier();
  const champ = $("#entreprise");
  champ.oninput = () => nommer(champ.value);
  champ.onchange = champ.onblur = () => (champ.value = E.entreprise);
  // Accolades obligatoires : un gestionnaire « on… » qui renvoie false annule la frappe.
  champ.onkeydown = (e) => {
    if (e.key === "Enter") champ.blur();
  };
  try {
    nommer(sessionStorage.getItem("bh-entreprise"));
  } catch {}
  choisir(0);
  afficherClassement();
  vue("accueil");
  requestAnimationFrame(boucle);
  salle = await ouvrirSalle({ arrivee: () => {}, depart: partir, message: recevoir, etat: etatSalle, code: afficherCode });
  afficherCode();
}

function vue(v) {
  document.getElementById("ecran").dataset.vue = v;
  scene.vue = v;
  scene.cadrer(...(v === "accueil" ? [innerWidth > 1050 ? 0.05 : 0.14, 0.05] : v === "jeu" ? [0, 0.07] : [0.18, 0]));
}
addEventListener("resize", () => scene && vue(document.getElementById("ecran").dataset.vue));

/* ------------------------------------------------------------ entreprise */

/** Nom choisi par le chef de chantier : peint sur le train, crédité des mètres bourrés. */
function nommer(nom) {
  if (E.phase === "jeu" || E.phase === "chargement") return;
  const n = nettoyer(nom);
  if (n === E.entreprise) return;
  E.entreprise = n;
  try {
    sessionStorage.setItem("bh-entreprise", n);
  } catch {}
  inscrire(n);
  if (document.activeElement !== $("#entreprise")) $("#entreprise").value = n;
  afficherClassement();
  actualiser();
}

/** Les cinq premières, plus la nôtre si elle est plus loin. */
function afficherClassement() {
  const tout = classement(),
    nous = place(E.entreprise)?.id;
  for (const ol of document.querySelectorAll("#ecran .palmares")) {
    const lignes = tout.map((e, i) => [e, i]).filter(([e, i]) => i < 5 || e.id === nous);
    ol.replaceChildren(
      ...lignes.map(([e, i]) => {
        const li = document.createElement("li");
        if (e.id === nous) li.className = "nous";
        for (const t of [rangTexte(i + 1), e.nom, distance(e.metres)]) li.append(Object.assign(document.createElement("span"), { textContent: t }));
        return li;
      }),
    );
  }
  $("#classement").classList.toggle("vide", !tout.length);
}

/** Mètres de voie parcourus depuis le premier temps. */
const metresBourres = (p) => p.niv.foulee * Math.max(0, Math.min(p.niv.battements, p.niv.battement(p.casse ? p.arret : maintenant())));

/** Une seule fois par chantier, qu'il soit mené au bout, cassé ou abandonné. */
function compter(p) {
  if (p.metres != null) return;
  p.metres = Math.round(metresBourres(p));
  crediter(p.entreprise, p.metres);
  afficherClassement();
}

/* ---------------------------------------------------------------- salle */

let adresseLocale = "";
async function afficherCode() {
  $("#code-salle strong").textContent = salle?.code ?? "····";
  if (!salle) return;
  let base = CONFIG.adressePublique || location.href.split("#")[0];
  const local = !CONFIG.adressePublique && /^(localhost|127\.|\[::1\])/.test(location.hostname);
  if (local) {
    // Le petit serveur fourni connaît l'adresse Wi-Fi de l'ordinateur ; sinon on la demande.
    adresseLocale ||= await fetch("adresse-locale").then((r) => (r.ok ? r.text() : "")).catch(() => "");
    if (!/^[\w.-]+(:\d+)?$/.test(adresseLocale)) adresseLocale = "";
    $("#adresse").hidden = false;
    const champ = $("#adresse-champ");
    if (document.activeElement !== champ) champ.value = adresseLocale;
    champ.oninput = () => {
      adresseLocale = champ.value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      dessinerQR();
    };
  }
  function dessinerQR() {
    const b = local && adresseLocale ? base.replace(location.host, adresseLocale) : base;
    const lien = `${b}#m-${salle.code}`;
    const q = QRCode(0, "M");
    q.addData(lien);
    q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    $("#qr").innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code pour rejoindre la partie" shape-rendering="crispEdges"><path d="${d}" fill="#1f2427"/></svg>`;
    $("#qr").title = lien;
  }
  dessinerQR();
}
function etatSalle(texte, ok) {
  $("#etat-salle").textContent = texte;
  $("#etat-salle").classList.toggle("ok", ok);
}

const equipe = (f) => [...E.joueurs.values()].filter((j) => j.file === f && !j.absent);
const presents = () => [...E.joueurs.values()].filter((j) => !j.absent);
const envoyer = (j, m) => j.lien && salle.envoyer(j.lien, m);

/** Un téléphone verrouillé ne ferme pas sa liaison : au bout de 8 s de silence, on le considère parti. */
const oublies = new Set();
setInterval(() => {
  for (const j of E.joueurs.values())
    if (j.lien && performance.now() - j.vu > 8000) {
      const l = j.lien;
      partir(l);
      oublies.add(l);
    }
}, 1000);

function recevoir(lien, m) {
  if (m?.t === "ping") {
    salle.envoyer(lien, { t: "pong", a: +m.a, b: performance.now() });
    const j = E.joueurs.get(E.liens.get(lien));
    if (j) j.vu = performance.now();
    else if (oublies.has(lien)) salle.envoyer(lien, { t: "qui" });
    return;
  }
  if (m?.t === "salut") return arriver(lien, String(m.id).slice(0, 24), String(m.nom || "Anonyme").slice(0, 14));
  const j = E.joueurs.get(E.liens.get(lien));
  if (!j) return;
  if (m.t === "res" && partie) return resultat(j, m.i | 0, Math.max(0, Math.min(3, m.g | 0)), +m.d || 0);
  if (m.t === "prise" && partie) return prise(j, m.i | 0);
  if (m.t === "penche") return void (j.penche = Math.max(-1, Math.min(1, +m.v || 0)));
  if (m.t === "geste" && !partie) return essai(j, m.k, Math.sign(m.s));
  if (m.t === "changer" && E.phase !== "jeu") {
    j.file = j.file === "G" ? "D" : "G";
    presenter(j);
    return actualiser();
  }
  if (m.t === "chef" && j.chef) {
    if (m.a === "niveau") choisir(m.v | 0);
    if (m.a === "entreprise") nommer(m.v);
    if (m.a === "lancer") lancer();
    if (m.a === "suivant") choisir(E.niveau + 1), lancer();
    if (m.a === "salon") auSalon();
  }
}
function arriver(lien, id, nom) {
  let j = E.joueurs.get(id);
  if (!j) {
    if (presents().length >= CONFIG.joueursMax) return salle.envoyer(lien, { t: "complet" });
    j = { id, nom, file: equipe("G").length <= equipe("D").length ? "G" : "D" };
    E.joueurs.set(id, j);
    sono?.bruit("sifflet", { v: 0.5 });
  }
  Object.assign(j, { nom, lien, absent: false, vu: performance.now() });
  E.liens.set(lien, id);
  oublies.delete(lien);
  if (![...E.joueurs.values()].some((x) => x.chef && !x.absent && x.lien)) nommerChef(j);
  j.stats ||= vierge();
  presenter(j);
  actualiser();
  if (partie) envoyer(j, messagePartie()), relayer(j.file);
}
function nommerChef(j) {
  E.joueurs.forEach((x) => (x.chef = false));
  j.chef = true;
}
function partir(lien) {
  const j = E.joueurs.get(E.liens.get(lien));
  E.liens.delete(lien);
  if (!j || j.lien !== lien) return;
  j.absent = true;
  j.lien = null;
  if (j.chef) {
    const s = presents().find((x) => x.lien);
    if (s) nommerChef(s), presenter(s);
  }
  if (partie) relayer(j.file);
  if (E.phase === "salon") setTimeout(() => j.absent && E.phase === "salon" && (E.joueurs.delete(j.id), actualiser()), 6000);
  actualiser();
}
const presenter = (j) => envoyer(j, { t: "toi", file: j.file, chef: !!j.chef, nom: j.nom, phase: E.phase });

function actualiser() {
  for (const f of ["G", "D"]) {
    const ul = $(`#equipes [data-file="${f}"] ul`),
      l = [...E.joueurs.values()].filter((j) => j.file === f && !j.bot);
    ul.previousElementSibling.textContent = (f === "G" ? "File gauche" : "File droite") + (l.length > 1 ? `, ${l.length} compagnons` : "");
    ul.replaceChildren(
      ...(l.length ? l : [null]).map((j) => {
        const li = document.createElement("li");
        li.textContent = j ? j.nom + (j.chef ? " (chef)" : "") : "Poste libre. À défaut, un intérimaire s’en charge.";
        li.className = j ? (j.chef ? "chef " : "") + (j.absent ? "absent" : "") : "vide";
        if (j) li.dataset.id = j.id;
        return li;
      }),
    );
  }
  const n = presents().filter((j) => !j.bot).length;
  $("#demarrer").disabled = E.phase === "chargement" || !n || !E.entreprise;
  $("#demarrer").textContent = E.phase === "chargement" ? "Chauffe du moteur…" : "Lancer le chantier";
  $("#aide-lancement").textContent = E.muet ? "Cliquez une fois sur cet écran : le navigateur attend un geste ici pour ouvrir le son." : !n ? "Il faut au moins un téléphone, ou le clavier, pour démarrer." : !E.entreprise ? "Nommez votre entreprise : sur le téléphone du chef de chantier, ou ci-dessus." : n === 1 ? "Seul ? Un intérimaire tiendra l’autre file." : "";
  $("#suivant-ecran").hidden = E.niveau >= NIVEAUX.length - 1;
  salle?.diffuser({ t: "salon", n, niveau: E.niveau, phase: E.phase, muet: !!E.muet, entreprise: E.entreprise });
}

function choisir(i) {
  if (E.phase === "jeu" || E.phase === "chargement" || !NIVEAUX[i]) return;
  E.niveau = i;
  [...$("#niveaux-ecran").children].forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  if (E.phase === "salon") scene.ambiance(NIVEAUX[i].decor);
  actualiser();
  // Le morceau se prépare pendant que l'équipe se compose.
  clearTimeout(choisir.m);
  choisir.m = setTimeout(() => rendreMorceau(NIVEAUX[i]), 500);
}

function essai(j, k, sens) {
  if (!["tape", "double", "long", "glisse", "secoue", "penche"].includes(k)) return;
  scene.geste(j.file, k, sens);
  const li = [...document.querySelectorAll("#equipes li")].find((l) => l.dataset.id === j.id);
  if (li) li.classList.remove("bouge"), void li.offsetWidth, li.classList.add("bouge");
  if (k !== "penche") sono?.bruit({ tape: "frappe", double: "double", long: "compacte", glisse: "glisse", secoue: "vapeur" }[k], { v: 0.7, pan: j.file === "D" ? 1 : -1, vitesse: k === "long" ? 2 : 1 });
}

/* ---------------------------------------------------------------- partie */

const vierge = () => ({ points: 0, g: [0, 0, 0, 0], serie: 0 });

async function allumerSon() {
  sono ||= new Sono();
  // Sans clic préalable sur cette page, le navigateur peut garder le son coupé.
  await Promise.race([sono.reveiller(), new Promise((r) => setTimeout(r, 400))]);
  const ouvert = sono.ctx.state === "running";
  if (ouvert && E.muet) (E.muet = false), actualiser();
  return ouvert;
}
addEventListener("pointerdown", () => scene && allumerSon());
addEventListener("keydown", () => scene && allumerSon());

async function lancer() {
  if (E.phase === "chargement" || E.phase === "jeu" || !E.entreprise || !presents().some((j) => !j.bot)) return;
  if (!(await allumerSon())) {
    E.muet = true;
    return actualiser();
  }
  E.muet = false;
  E.phase = "chargement";
  actualiser();
  const niv = NIVEAUX[E.niveau],
    [tampon] = await Promise.all([rendreMorceau(niv), sono.pret]);
  for (const [id, j] of E.joueurs) if (j.absent || j.bot) E.joueurs.delete(id);
  E.phase = "jeu";
  scene.preparer(niv);
  const debut = sono.jouer(tampon, 3.4);
  partie = {
    id: Math.random().toString(36).slice(2, 8),
    entreprise: E.entreprise,
    niv,
    debut,
    score: 0,
    combo: 0,
    comboMax: 0,
    integrite: 1,
    synchro: 0.2,
    synchros: [],
    notes: new Map(), // indice → { recus, somme, ecarts, clos }
    prochaine: 0,
    prochainDevers: 0,
    virage: -1,
    pertes: [],
    tenues: { G: 0, D: 0 },
    juges: [],
    compte: 3,
    evenement: -1,
  };
  for (const j of E.joueurs.values()) {
    j.stats = vierge();
    if (j.local) jugerIci(j);
  }
  relayer("G");
  relayer("D");
  salle.diffuser(messagePartie());
  // L'horloge audio met quelques images à se stabiliser : on recale une fois avant le premier temps.
  setTimeout(() => {
    if (!partie || partie.debut !== debut) return;
    partie.debut = sono.debutEntendu();
    salle.diffuser({ t: "cale", debut: partie.debut });
  }, 1500);
  $("#h-niveau").textContent = niv.nom;
  $("#pertes").replaceChildren();
  $("#virage").hidden = true;
  vue("jeu");
  scene.synchro = 0;
  sono.bruit("klaxon", { v: 0.6 });
  $("#ecran :focus")?.blur?.();
}
/** Clavier et intérimaire sont jugés sur place ; les téléphones se jugent eux-mêmes. */
function jugerIci(j) {
  j.juge = new Juge(partie.niv, j.file, (r) => resultat(j, r.i, r.grade, r.ecart * 1000), (n) => prise(j, n.i));
  if (maintenant() > 0) j.juge.sauter(maintenant() + 0.2);
  const niv = partie.niv,
    mains = j.bot ? new Interimaire(j.juge, 0.9) : j.juge,
    virages = new JugeVirage(niv, j.file, (r) => resultat(j, r.i, r.grade, 0)),
    auto = j.bot && pencheur(niv, j.file);
  virages.sauter(maintenant());
  j.tic = {
    tick(t) {
      mains.tick(t);
      if (auto) j.penche = auto(t);
      virages.tick(t, j.penche || 0);
    },
  };
  partie.juges.push(j.tic);
}
/** Une file sans personne : l'intérimaire arrive. Quelqu'un revient : il rend le poste. */
function relayer(f) {
  const id = "bot" + f,
    bot = E.joueurs.get(id),
    humains = equipe(f).some((j) => !j.bot);
  if (!humains && (!bot || bot.absent)) {
    const j = { ...(bot || { id, nom: "L’intérimaire", file: f, bot: true, stats: vierge() }), absent: false };
    E.joueurs.set(id, j);
    jugerIci(j);
  } else if (humains && bot && !bot.absent) {
    bot.absent = true;
    partie.juges = partie.juges.filter((x) => x !== bot.tic);
  }
}
const messagePartie = () => ({ t: "partie", id: partie.id, niveau: E.niveau, debut: partie.debut });

function dossier(i) {
  let d = partie.notes.get(i);
  if (!d) partie.notes.set(i, (d = { recus: 0, somme: 0, ecarts: [], rates: 0, meilleur: 0 }));
  return d;
}

function prise(j, i) {
  const n = partie.niv.notes[i];
  if (!n || n.file !== j.file) return;
  if (partie.tenues[n.file]++ === 0) {
    const stop = sono.bruit("compacte", { v: 0.8, pan: n.file === "D" ? 1 : -1 });
    setTimeout(() => {
      stop();
      if (partie) partie.tenues[n.file] = 0;
    }, Math.max(100, (n.tf - maintenant()) * 1000));
  }
}

function resultat(j, i, grade, ecart) {
  const n = partie.niv.tout[i];
  if (!n || n.file !== j.file) return;
  const d = dossier(i);
  if (d.clos || (d.par ||= new Set()).has(j.id)) return;
  d.par.add(j.id);
  const multi = multiplicateur();
  j.stats.g[grade]++;
  j.stats.serie = grade ? j.stats.serie + 1 : 0;
  j.stats.points += POINTS[grade] * multi;
  d.recus++;
  if (!grade) d.rates++;
  else {
    d.somme += POINTS[grade];
    d.ecarts.push(ecart);
    d.meilleur = Math.max(d.meilleur, grade);
  }
  const taille = Math.max(d.recus, equipe(n.file).length),
    part = (d.recus - d.rates) / taille,
    pan = n.file === "D" ? 1 : -1;
  if (grade) {
    // Le premier coup réussi déclenche la machine ; les suivants l'amplifient.
    const premier = d.recus - d.rates === 1;
    if (premier) {
      scene.reussite(n, grade, Math.max(part, taille < 3 ? 1 : 0.3));
      if (n.k !== "v") plan.coup(n.file, n, grade);
    } else if (d.recus % Math.ceil(taille / 8) === 0) scene.reussite(n, grade, part * 0.5);
    if (d.recus - d.rates <= 4) {
      const v = premier ? 0.95 : 0.35;
      const son = { t: grade === 3 ? "parfait" : "frappe", d: "double", h: "frappe", g: "glisse", s: "vapeur", v: "glisse" }[n.k];
      sono.bruit(son, { v, pan, vitesse: premier ? 1 : 0.94 + Math.random() * 0.12 });
    }
  }
  if (d.recus >= taille) clore(i);
}

const multiplicateur = () => (partie.combo >= 40 ? 4 : partie.combo >= 20 ? 3 : partie.combo >= 8 ? 2 : 1);

/** Bilan collectif d'une note, quand toute la file a répondu ou que le temps est écoulé. */
function clore(i) {
  const n = partie.niv.tout[i],
    d = dossier(i),
    p = partie,
    // Des joueurs ont pu partir après avoir répondu : on ne divise jamais par moins que les réponses reçues.
    taille = Math.max(1, d.recus, equipe(n.file).length);
  if (d.clos) return;
  d.clos = true;
  const reussis = d.recus - d.rates,
    taux = reussis / taille;
  d.moyenne = d.ecarts.length ? d.ecarts.reduce((a, b) => a + b, 0) / d.ecarts.length : 0;
  p.score += (d.somme / taille) * multiplicateur();
  // Synchro : précision du groupe, resserrée par la dispersion des frappes.
  const dispersion = d.ecarts.length > 1 ? Math.sqrt(d.ecarts.reduce((s, e) => s + (e - d.moyenne) ** 2, 0) / d.ecarts.length) : 0;
  let q = (d.somme / taille / 100) * Math.max(0.35, 1 - dispersion / 170);
  if (n.duo != null) {
    const autre = p.notes.get(n.duo);
    if (autre?.clos) {
      const ecart = Math.abs(d.moyenne - autre.moyenne);
      if (taux > 0.5 && autre.taux > 0.5 && ecart < 45) {
        q = Math.min(1, q + 0.35);
        p.score += 50 * multiplicateur();
        p.duos = (p.duos || 0) + 1;
        if (p.duos % 6 === 0) annoncer("Synchro !");
      } else q *= 0.75;
    }
  }
  d.taux = taux;
  p.synchro += (q - p.synchro) * 0.13;
  p.synchros.push(p.synchro);
  if (taux >= 0.5) {
    p.combo++;
    p.comboMax = Math.max(p.comboMax, p.combo);
    p.integrite = Math.min(1, p.integrite + (p.niv.soin / 100) * (0.6 + 0.4 * multiplicateur()));
    if ([20, 40, 80, 120].includes(p.combo)) annoncer(p.combo + " d’affilée");
    if (!scene.statuts.has(i)) scene.reussite(n, 1, taux);
  } else {
    if (p.combo >= 20) scene.semer(10);
    p.combo = 0;
    // Un virage raté vaut une mesure entière : il coûte plus cher qu'une frappe.
    p.integrite -= (p.niv.casse / 100) * (0.6 + 0.8 * (1 - taux)) * (n.k === "v" ? 1.5 : 1);
    scene.echec(n, true);
    if (n.k !== "v") plan.coup(n.file, n, 0);
    sono.bruit(n.k === "v" ? "crisse" : "rate", { v: 0.75, pan: n.file === "D" ? 1 : -1 });
    sono.bruit("boulon", { v: 0.5, vitesse: 0.9 + Math.random() * 0.3 });
  }
  etatMachine();
}

/** Pièces perdues ou remontées selon l'état ; une pièce tous les 4 points environ. */
function etatMachine() {
  const p = partie;
  if (p.integrite <= 0) return casser();
  const vise = Math.floor((1 - p.integrite) * 25);
  if (scene.perdues.size < vise && scene.horloge - (p.derniere ?? -9) > 0.5) {
    p.derniere = scene.horloge;
    const x = scene.perdre();
    if (x) {
      p.pertes.push(x.libelle);
      signaler(x.libelle + (x.humain ? " éjecté" : ""), false);
      sono.bruit("casse", { v: 0.85, vitesse: 0.9 + Math.random() * 0.25 });
      if (x.humain) sono.bruit("cri", { v: 0.8, vitesse: 0.9 + Math.random() * 0.3 });
    }
  } else if (scene.perdues.size > vise + 2 && p.combo >= 6 && scene.horloge - (p.derniere ?? -9) > 1.4) {
    p.derniere = scene.horloge;
    const l = scene.reparer();
    if (l) {
      signaler(l + (/opérateur|conducteur|chef/i.test(l) ? " de retour" : " : remontage express"), true);
      sono.bruit("repare", { v: 0.6 });
    }
  }
}
function signaler(texte, bon) {
  const l = document.createElement("p");
  l.textContent = texte;
  if (bon) l.className = "retour";
  $("#pertes").append(l);
  while ($("#pertes").children.length > 4) $("#pertes").firstChild.remove();
  setTimeout(() => l.remove(), 3000);
}
function annoncer(texte, duree = 0.8) {
  const a = $("#annonce");
  a.textContent = texte;
  a.className = texte.length > 14 ? "long" : "";
  a.style.setProperty("--duree", duree + "s");
  void a.offsetWidth;
  a.classList.add("vu");
}

function crierVirage(sens) {
  annoncer(sens < 0 ? "À gauche !" : "À droite !", 1.1);
  sono.bruit("virage", { v: 0.7, pan: sens });
}
/** Virage : klaxon et annonce avant, puis décompte des joueurs penchés du bon côté. */
function suivreVirage(p, b, ms) {
  const v = p.niv.virageEn(b),
    k = v ? p.niv.virages.findIndex((x) => x.b === v.b) : -1,
    el = $("#virage");
  const tous = presents(),
    bons = v ? tous.filter((j) => (j.penche || 0) * v.sens >= SEUIL).length : 0;
  scene.calage = v && tous.length ? bons / tous.length : 1;
  el.hidden = !v || b < v.b - 3;
  if (!v) return;
  if (k !== p.virage && b >= v.b - 3) {
    p.virage = k;
    p.crisse = ms;
    el.dataset.sens = v.sens;
    el.querySelector("strong").textContent = v.sens < 0 ? "Virage à gauche" : "Virage à droite";
    if (p.annonce !== k) crierVirage(v.sens);
  }
  // Deux virages qui s'enchaînent : le second s'annonce avant la fin du premier.
  if (v.puis && b >= v.b + v.l - 2 && p.annonce !== k + 1) {
    p.annonce = k + 1;
    crierVirage(v.puis);
  }
  const moitie = bons * 2 >= tous.length;
  el.querySelector("span").textContent = tous.length < 2 ? (bons ? "Bien penché" : "Penchez") : `${bons} sur ${tous.length} bien penchés`;
  el.dataset.n = moitie ? "bon" : v.actif ? "mauvais" : "";
  if (v.actif && b > v.b + 1 && !moitie && ms - p.crisse > 1300) {
    p.crisse = ms;
    sono.bruit("crisse", { v: 0.4, pan: -v.sens, vitesse: 0.9 + Math.random() * 0.2 });
  }
}

const maintenant = () => (performance.now() - partie.debut) / 1000;

function casser() {
  partie.casse = true;
  partie.arret = maintenant();
  sono.caler();
  sono.bruit("casse", { v: 1, vitesse: 0.7 });
  scene.effondrement();
  annoncer("Arrêt de chantier", 2.6);
  terminer(3400);
}

function terminer(delai = 0) {
  if (partie.finie) return;
  partie.finie = true;
  $("#virage").hidden = true;
  const p = partie;
  setTimeout(() => partie === p && bilan(), delai);
}

const MENTIONS = [
  [0, "Arrêt de chantier", "La machine est rentrée par la route, en plusieurs voyages."],
  [0.35, "Toléré", "Ça passe. À 40 km/h et sans passagers."],
  [0.58, "Conforme", "La voie est droite, à quelques traverses près."],
  [0.76, "Homologué", "Géométrie dans les tolérances, public debout."],
  [0.9, "Chef-d’œuvre", "Le train suivant s’est arrêté pour applaudir."],
];

function bilan() {
  const p = partie,
    tous = [...E.joueurs.values()],
    clos = [...p.notes.values()].filter((d) => d.clos).length;
  const precision = (l) => {
    const g = l.reduce((s, j) => s.map((v, k) => v + j.stats.g[k]), [0, 0, 0, 0]),
      n = g.reduce((a, b) => a + b, 0);
    return { g, p: n ? (g[3] * 100 + g[2] * 70 + g[1] * 40) / n / 100 : 0 };
  };
  compter(p);
  const societe = place(p.entreprise);
  $("#b-distance").textContent = societe ? `${p.entreprise} : +${distance(p.metres)}, ${distance(societe.metres)} au compteur.` : "";
  $("#b-relance").textContent = societe ? relance(societe) : "";
  const tout = precision(tous).p,
    m = p.casse ? MENTIONS[0] : MENTIONS.findLast(([s]) => tout >= Math.max(0, s) && s > 0) || MENTIONS[1];
  $("#b-niveau").textContent = p.niv.nom + (p.casse ? `, interrompu après ${clos} coups sur ${p.niv.tout.length}` : "");
  $("#b-mention").textContent = m[1];
  $("#b-phrase").textContent = m[2];
  $("#b-score strong").textContent = nombre(p.score);
  const cellules = (tr, l) => l.forEach((t, i) => (tr.insertCell().textContent = t));
  const corps = $("#b-equipes tbody");
  corps.replaceChildren();
  for (const f of ["G", "D"]) {
    const { g, p: x } = precision(tous.filter((j) => j.file === f));
    cellules(corps.insertRow(), [f === "G" ? "File gauche" : "File droite", Math.round(x * 100) + " %", g[3], g[0]]);
  }
  const syn = p.synchros.length ? p.synchros.reduce((a, b) => a + b, 0) / p.synchros.length : 0;
  cellules(corps.insertRow(), ["Synchro moyenne", Math.round(syn * 100) + " %", "", ""]);
  cellules(corps.insertRow(), ["Plus longue série", p.comboMax, "", ""]);
  const rang = tous.filter((j) => !j.bot).sort((a, b) => b.stats.points - a.stats.points);
  $("#b-podium").replaceChildren(
    ...rang.slice(0, 5).map((j) => {
      const li = document.createElement("li");
      for (const t of [j.nom, nombre(j.stats.points)]) li.append(Object.assign(document.createElement("span"), { textContent: t }));
      return li;
    }),
  );
  const compte = new Map();
  p.pertes.forEach((x) => compte.set(x, (compte.get(x) || 0) + 1));
  $("#b-pertes").replaceChildren(
    ...(compte.size ? [...compte].slice(0, 8).map(([x, n]) => x + (n > 1 ? " ×" + n : "")) : ["Rien. Pas même un boulon."]).map((t) => Object.assign(document.createElement("li"), { textContent: t })),
  );
  rang.forEach((j, i) => envoyer(j, { t: "fin", mention: m[1], points: Math.round(j.stats.points), rang: i + 1, sur: rang.length, g: j.stats.g, suite: E.niveau < NIVEAUX.length - 1, societe: societe && { nom: p.entreprise, gain: p.metres, total: societe.metres, rang: societe.rang, sur: societe.sur, relance: relance(societe) } }));
  partie = null;
  E.phase = "fin";
  sono.stop(0.6);
  if (m[0] >= 0.58) scene.fete();
  vue("bilan");
  actualiser();
}

function auSalon() {
  if (E.phase === "chargement") return;
  sono?.stop(0.3);
  // Chantier arrêté en route : les mètres déjà bourrés restent acquis.
  if (partie) compter(partie);
  partie = null;
  E.phase = "salon";
  for (const [id, j] of E.joueurs) if (j.absent || j.bot) E.joueurs.delete(id);
  scene.synchro = 0;
  scene.restaurer();
  scene.ambiance(NIVEAUX[E.niveau].decor);
  vue("accueil");
  actualiser();
}

/* ---------------------------------------------------------------- clavier */

/** Les deux mains sont prises : une seule paire de touches penche les deux files. */
const VIRAGES = { KeyQ: -1, KeyE: 1 };
const pencherClavier = (v) => ["G", "D"].forEach((f) => E.joueurs.has("clavier" + f) && (E.joueurs.get("clavier" + f).penche = v));
const TOUCHES = {
  KeyS: ["G", "appui"], KeyA: ["G", "glisse", -1], KeyD: ["G", "glisse", 1], KeyW: ["G", "secoue"],
  ArrowDown: ["D", "appui"], ArrowLeft: ["D", "glisse", -1], ArrowRight: ["D", "glisse", 1], ArrowUp: ["D", "secoue"],
};
function basculerClavier() {
  E.clavier = !E.clavier;
  $("#clavier").setAttribute("aria-pressed", E.clavier);
  $("#clavier").textContent = E.clavier ? "Ranger le clavier" : "Jouer au clavier";
  for (const f of ["G", "D"])
    if (E.clavier) E.joueurs.set("clavier" + f, { id: "clavier" + f, nom: f === "G" ? "Clavier, main gauche" : "Clavier, flèches", file: f, local: true, stats: vierge() });
    else E.joueurs.delete("clavier" + f);
  const azerty = /^fr/i.test(navigator.language);
  $("#touches").hidden = !E.clavier;
  $("#touches").textContent = `File gauche : S taper, maintenir   ${azerty ? "Q" : "A"} / D glisser   ${azerty ? "Z" : "W"} secouer (marteler)\nFile droite : ↓ taper, maintenir   ← / → glisser   ↑ secouer (marteler)\nVirages, les deux files : ${azerty ? "A" : "Q"} / E pencher à gauche / à droite, sans lâcher`;
  actualiser();
}
function ecouterClavier() {
  addEventListener("keydown", (e) => {
    if (e.code === "Escape" && partie) return auSalon();
    if (VIRAGES[e.code] && E.clavier && !e.target.matches?.("input")) return e.preventDefault(), pencherClavier(VIRAGES[e.code]);
    const [f, a, s] = TOUCHES[e.code] || [];
    const j = f && E.joueurs.get("clavier" + f);
    if (!j || e.target.matches?.("input")) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!partie) return E.phase === "salon" && essai(j, { appui: "tape", glisse: "glisse", secoue: "secoue" }[a], s);
    const t = maintenant();
    if (a === "appui") j.juge.appui(t);
    if (a === "glisse") j.juge.glisse(t, s);
    if (a === "secoue") j.juge.secousse(t, 0.26);
  });
  addEventListener("keyup", (e) => {
    if (VIRAGES[e.code] && E.joueurs.get("clavierG")?.penche === VIRAGES[e.code]) pencherClavier(0);
    const [f, a] = TOUCHES[e.code] || [];
    const j = f && E.joueurs.get("clavier" + f);
    if (partie && j && a === "appui") j.juge.relache(maintenant());
  });
}

/* ---------------------------------------------------------------- boucle */

let hudAvant = 0;
function boucle(ms) {
  requestAnimationFrame(boucle);
  const dt = Math.min(0.1, (ms - dernier) / 1000 || 0.016);
  dernier = ms;
  const p = partie;
  const tous = presents();
  scene.penche = tous.length ? tous.reduce((s, j) => s + (j.penche || 0), 0) / tous.length : 0;
  if (!p) return scene.maj({ dt });
  const t = maintenant(),
    b = p.niv.battement(t);
  if (!p.finie) {
    for (const j of p.juges) j.tick(t);
    // Clôture des notes dont tout le monde n'a pas répondu (réseau, abandon, distraction).
    while (p.prochaine < p.niv.notes.length && p.niv.notes[p.prochaine].tf + 0.65 < t) {
      clore(p.prochaine++);
      if (partie !== p || p.finie) break;
    }
    while (partie === p && !p.finie && p.niv.devers[p.prochainDevers]?.tf + 0.65 < t) clore(p.niv.devers[p.prochainDevers++].i);
    suivreVirage(p, b, ms);
    if (p.compte > 0 && -t < p.compte * 0.8) {
      annoncer(p.compte === 3 ? "3" : p.compte === 2 ? "2" : "1", 0.7);
      sono.bruit("top", { v: 0.7 });
      p.compte--;
    } else if (p.compte === 0 && t >= 0) {
      p.compte = -1;
      annoncer("Bourrez !", 1);
      sono.bruit("depart", { v: 0.6 });
    }
    const ev = p.niv.evenements.findIndex((e) => b >= e.b && b < e.b + 1);
    if (ev >= 0 && ev !== p.evenement) {
      p.evenement = ev;
      annoncer(p.niv.evenements[ev].texte, 2.4);
      scene.colere = 2;
      sono.bruit("sifflet", { v: 0.7 });
    }
    if (t > p.niv.duree + 0.6) terminer(700);
  }
  scene.synchro += (p.synchro - scene.synchro) * Math.min(1, dt * 3);
  scene.integrite = Math.max(0, p.integrite);
  scene.maj({ t, b, enJeu: true, dt });
  plan.dessiner(p.niv, b, scene.statuts, p.tenues);
  if (ms - hudAvant < 80) return;
  hudAvant = ms;
  $("#h-score").textContent = nombre(p.score);
  const x = multiplicateur();
  $("#h-combo").textContent = "×" + x;
  $("#h-combo").dataset.x = x;
  const s = Math.round(p.synchro * 100),
    e = Math.round(Math.max(0, p.integrite) * 100);
  $("#j-synchro b").style.width = s + "%";
  $("#j-synchro em").textContent = s + " %";
  $("#j-etat b").style.width = e + "%";
  $("#j-etat em").textContent = e + " %";
  $("#j-etat").dataset.n = e < 35 ? "bas" : e < 65 ? "moyen" : "haut";
  if (ms - (p.envoi || 0) > 400) {
    p.envoi = ms;
    salle?.diffuser({ t: "etat", e: +p.integrite.toFixed(2), c: p.combo });
  }
}
export { E, dansArtefact };
