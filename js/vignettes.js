// Petites illustrations SVG des menus : portraits casqués des joueurs et affiches des chantiers.
const TRAIT = "#1c0f33";
const CASQUES = ["#ffd93b", "#ffffff", "#ff7a3d", "#4bb8ff", "#5fe0a0", "#ff7fb6"],
  PEAUX = ["#ffd9b8", "#f2b98c", "#c98a5c", "#8d5a3a", "#5f3b28"],
  YEUX = [
    '<circle cx="41" cy="54" r="4"/><circle cx="59" cy="54" r="4"/>',
    '<path d="M36 55q5-7 10 0M54 55q5-7 10 0" fill="none" stroke-width="4"/>',
    '<g fill="#fff"><circle cx="40" cy="54" r="8"/><circle cx="60" cy="54" r="8"/></g><circle cx="42" cy="55" r="3"/><circle cx="58" cy="55" r="3"/>',
    '<path d="M31 48h38v5q-3 9-10 9t-9-8q-2 8-9 8t-10-9z"/>',
  ],
  BOUCHES = [
    '<path d="M41 67q9 9 18 0" fill="none" stroke-width="4"/>',
    '<path d="M40 66h20q-2 11-10 11t-10-11z" fill="#fff" stroke-width="3.5"/>',
    '<path d="M32 69q9-9 18-2q9-7 18 2q-9 5-18 0q-9 5-18 0z" stroke-width="2"/>',
    '<path d="M43 70h14" fill="none" stroke-width="4"/>',
  ];

/** Toujours le même visage pour la même identité. L'identité vient du réseau : elle ne sert que de tirage. */
export function portrait(id, file = "G") {
  let n = 7;
  for (const c of String(id)) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const tirer = (l) => {
    const v = l[n % l.length];
    n = Math.floor(n / l.length) + 11;
    return v;
  };
  const casque = tirer(CASQUES), peau = tirer(PEAUX), yeux = tirer(YEUX), bouche = tirer(BOUCHES);
  return `<svg class="${file === "D" ? "D" : "G"}" viewBox="0 0 100 100" aria-hidden="true"><g fill="${TRAIT}" stroke="${TRAIT}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 104q2-24 38-24t38 24z" fill="#ff7a3d"/><path d="M29 84l5 18M71 84l-5 18" stroke="#fff3a1" stroke-width="7"/>
    <circle cx="50" cy="56" r="26" fill="${peau}"/>${yeux}${bouche}
    <path d="M23 41q0-29 27-29t27 29z" fill="${casque}"/><path d="M43 13h14v20h-14z" fill="${casque}"/><path d="M15 41q35-9 70 0v6q-35-8-70 0z" fill="${casque}"/>
  </g></svg>`;
}
export const PLACE_LIBRE = `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="7 7" stroke-linecap="round"><path d="M12 100q2-20 38-20t38 20"/><path d="M25 50q1 32 25 32t25-32"/><path d="M23 41q0-29 27-29t27 29M15 45q35-9 70 0"/></g></svg>`;

/* ------------------------------------------------------------- affiches */

const rayons = (x, y, couleur, n = 16) =>
  `<path fill="${couleur}" d="${Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n, b = a + Math.PI / n, p = (t) => `${(x + 260 * Math.cos(t)).toFixed(1)} ${(y + 260 * Math.sin(t)).toFixed(1)}`;
    return `M${x} ${y}L${p(a)}L${p(b)}z`;
  }).join("")}"/>`;
const voie = (sol, talus) =>
  `<path d="M0 112q50-9 100-9t100 9v48H0z" fill="${sol}"/><path d="M86 105h28l56 55H30z" fill="${talus}"/>
   <g stroke="${TRAIT}" stroke-linecap="round"><path d="M84 113h32M76 122h48M66 134h68M52 149h96" stroke="#7a4a2c" stroke-width="6"/><path d="M93 105L62 160M107 105l31 55" stroke="#e9edf5" stroke-width="5"/></g>`;
const cadre = (contenu) => `<svg viewBox="0 5 200 124" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${contenu}</svg>`;
const T = `stroke="${TRAIT}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

const AFFICHES = {
  aube: () => cadre(`<path fill="#ff9d7a" d="M0 0h200v160H0z"/>${rayons(100, 104, "#ffb98a")}
    <g class="sujet"><circle cx="100" cy="86" r="41" fill="#ffe35c" ${T}/><path d="M85 80q4-6 9 0M106 80q4-6 9 0M88 94q12 9 24 0" fill="none" ${T}/></g>${voie("#8a5fa8", "#b9a3c4")}`),
  // Un aiguillage : la voie déviée, en jaune, quitte la voie directe.
  jour: () => cadre(`<path fill="#66c8f5" d="M0 0h200v160H0z"/><path d="M142 36q2-11 13-9q7-12 19-3q12-2 12 12z" fill="#fff"/>
    <path d="M0 62q50-8 100-8t100 8v98H0z" fill="#6fc77a"/><path d="M76 55h18q3 9 14 14q36-12 92-14v26q-66 6-64 56v23H34z" fill="#cfc3b4"/>
    <g stroke="${TRAIT}" fill="none"><path d="M77 63h16M74 72h25M69 83h38M65 95h53M60 109h64M54 124h76M118 71l14 17M144 65l9 15M171 62l6 14" stroke="#7a4a2c" stroke-width="6" stroke-linecap="round"/>
    <g stroke-width="9.5"><path d="M81 55L62 134M89 55l29 79M65 121C72 92 110 68 204 60M113 121C106 100 130 78 204 71"/></g><g stroke="#e9edf5" stroke-width="4.5"><path d="M81 55L62 134M89 55l29 79"/><path d="M65 121C72 92 110 68 204 60M113 121C106 100 130 78 204 71" stroke="#ffd93b"/></g></g>
    <g class="sujet"><path d="M32 74v46M20 120h24" fill="none" ${T}/><path d="M8 20h48v54H8z" fill="#ff7a3d" ${T}/><path d="M22 66V31M14 38l8-8 8 8M22 64q1-13 22-13M38 43l8 8-8 8" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g>`),
  nuit: () => cadre(`<path fill="#2a2370" d="M0 0h200v160H0z"/><g fill="#fff"><circle cx="24" cy="26" r="2.5"/><circle cx="58" cy="14" r="2"/><circle cx="102" cy="22" r="2.5"/><circle cx="182" cy="66" r="2"/><circle cx="72" cy="48" r="2"/></g>
    <path d="M44 56L132 112H12z" fill="#fff3a1" opacity=".45"/>${voie("#1c1a4d", "#575089")}
    <path d="M36 62v58M22 120h28" fill="none" ${T}/><path d="M24 40l29 6-5 21-29-7z" fill="#ffd93b" ${T}/>
    <g class="sujet"><path d="M152 18a34 34 0 1 0 24 52a29 29 0 0 1-24-52z" fill="#ffe9a8" ${T}/></g>`),
  orage: () => cadre(`<path fill="#5a5f96" d="M0 0h200v160H0z"/><path d="M0 0h200v30q-50 18-100 8T0 34z" fill="#41457a"/><g stroke="#b9c4f2" stroke-width="3" stroke-linecap="round"><path d="M22 58l-9 22M44 78l-9 22M170 60l-9 22M188 84l-9 22M150 90l-6 15M60 96l-6 15"/></g>${voie("#3d4a63", "#8c8fae")}
    <g class="sujet"><path d="M104 60L74 100h20l-10 34 40-46h-21l15-28z" fill="#ffe35c" ${T}/><path d="M50 66q-18-2-16-20t23-16q10-22 34-16t25 20q28-8 34 12t-18 20z" fill="#eef0ff" ${T}/></g>`),
  directeur: () => cadre(`<path fill="#d8324a" d="M0 0h200v160H0z"/>${rayons(100, 78, "#ee4c5c")}
    <g class="sujet"><path d="M34 164q4-40 66-40t66 40z" fill="#2b2540" ${T}/><path d="M80 126l20 22 20-22z" fill="#fff" ${T}/><path d="M94 138h12l6 26H88z" fill="#ffd93b" ${T}/>
    <circle cx="100" cy="86" r="41" fill="#f2b98c" ${T}/><path d="M72 76l20 8M128 76l-20 8" fill="none" stroke="${TRAIT}" stroke-width="8" stroke-linecap="round"/><circle cx="84" cy="91" r="4.5" fill="${TRAIT}"/><circle cx="116" cy="91" r="4.5" fill="${TRAIT}"/><path d="M83 113q17-15 34 0z" fill="#fff" ${T}/>
    <path d="M58 64q0-46 42-46t42 46z" fill="#fff" ${T}/><path d="M89 20h22v30H89z" fill="#fff" ${T}/><path d="M46 64q54-13 108 0v9q-54-12-108 0z" fill="#fff" ${T}/></g>`),
};
export const affiche = (decor) => (AFFICHES[decor] || AFFICHES.jour)();
