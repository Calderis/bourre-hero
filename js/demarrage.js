// Aiguillage : la même page sert d'écran principal ou de manette, selon l'adresse (#m-code = téléphone).
const lire = () => /^#m(?:-([a-z]{4}))?(?:-(robot))?$/i.exec(location.hash);

async function aiguiller() {
  const m = lire();
  const tactile = matchMedia("(pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600;
  const manette = m || (tactile && location.hash !== "#ecran");
  document.documentElement.dataset.role = manette ? "manette" : "ecran";
  document.getElementById(manette ? "manette" : "ecran").hidden = false;
  if (manette) (await import("./manette.js")).demarrer((m?.[1] || "").toLowerCase(), m?.[2]);
  else (await import("./ecran.js")).demarrer();
}
// Un appui avant la fin du chargement ne doit pas envoyer le formulaire (la page se rechargerait).
addEventListener("submit", (e) => e.preventDefault());
addEventListener("hashchange", () => location.reload());
aiguiller();
