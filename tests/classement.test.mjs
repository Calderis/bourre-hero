import test from "node:test";
import assert from "node:assert/strict";
import { classement, classer, contribuer, enregistrer, noter, place } from "../js/classement.js";
import { NIVEAUX } from "../js/partition.js";
import { POINTS } from "../js/juge.js";

const joueur = (nom, points = 0) => ({ nom, stats: { points, brut: 0, apport: 0, record: 0 } });

test("les cinq niveaux offrent 10 000 points par file, virages compris", () => {
  for (const niveau of NIVEAUX) {
    for (const file of ["G", "D"]) {
      const notes = niveau.tout.filter((n) => n.file === file);
      assert.ok(notes.some((n) => n.k === "v"));
      const { stats } = joueur("Lou");
      let gains = 0;
      for (const _ of notes) gains += noter(stats, POINTS[3], notes.length);
      assert.equal(stats.points, 10000, niveau.nom + " " + file);
      assert.equal(gains, stats.points);
    }
  }
});

test("les gestes rapportent des points selon la précision, un raté ne rapporte rien", () => {
  const { stats } = joueur("Lou");
  assert.deepEqual(POINTS.map((v) => noter(stats, v, 4)), [0, 1000, 1750, 2500]);
  assert.equal(stats.points, 5250);
});

test("le multiplicateur et la taille de file s'appliquent aux contributions, même si un joueur ne répond pas", () => {
  const a = joueur("A", 500), b = joueur("B", 300), c = joueur("C");
  const gain = contribuer(new Map([[a, 100], [b, 70], [c, 0]]), 4, 3);
  assert.equal(gain, 127.5);
  assert.deepEqual([a.stats.apport, b.stats.apport, c.stats.apport], [75, 52.5, 0]);
  assert.equal(a.stats.points, 500);
  assert.equal(classer([a, b, c])[1].bilan.apport, 53);
});

test("le premier voit son avance, les suivants voient l'écart à combler, les intérimaires sont exclus", () => {
  const bot = { ...joueur("Intérimaire", 8000), bot: true };
  const places = classer([joueur("C", 100), bot, joueur("A", 500), joueur("B", 300)]);
  assert.deepEqual(places.map(({ bilan: b }) => [b.rang, b.sur, b.rival, b.ecart]), [
    [1, 3, "B", 200], [2, 3, "A", -200], [3, 3, "B", -200],
  ]);
});

test("les ex æquo partagent une place et un joueur seul n'a pas de rival", () => {
  const places = classer([joueur("A", 200), joueur("B", 200), joueur("C", 90), joueur("D", 90)]);
  assert.deepEqual(places.map(({ bilan: b }) => [b.rang, b.ecart]), [[1, 0], [1, 0], [3, -110], [3, -110]]);
  assert.equal(classer([joueur("Lou")])[0].bilan.rival, undefined);
  assert.deepEqual(classer([]), []);
});

test("les joueurs de même prénom gardent leur numéro en se dépassant", () => {
  const a = joueur("Lou", 10), b = joueur("Lou", 20);
  assert.deepEqual(classer([a, b]).map((p) => p.nom), ["Lou · 2", "Lou"]);
  a.stats.points = 30;
  assert.deepEqual(classer([a, b]).map((p) => p.nom), ["Lou", "Lou · 2"]);
  assert.equal(classer([a, b])[0].bilan.rival, "Lou · 2");
});

test("après reconnexion le gain affiché ne recompte pas les points déjà obtenus", () => {
  const reprise = { brut: 500 };
  assert.equal(noter(reprise, 100, 42), 239);
  assert.equal(reprise.points, 1429);
});

test("une entreprise garde son meilleur score, sans cumul", () => {
  assert.equal(enregistrer("Bétonneurs SA", "lundi", 1200.4), true);
  assert.equal(enregistrer("betonneurs  sa", "lundi", 800), false);
  assert.equal(enregistrer("Bétonneurs SA", "lundi", 1200), false);
  assert.deepEqual(classement("lundi").map((e) => [e.nom, e.score]), [["Bétonneurs SA", 1200]]);
  assert.equal(enregistrer("Bétonneurs SA", "lundi", 1500), true);
  assert.equal(place("Bétonneurs SA", "lundi").score, 1500);
});

test("chaque niveau a son propre classement", () => {
  enregistrer("Voie Libre", "lundi", 2000);
  enregistrer("Voie Libre", "nuit", 300);
  assert.deepEqual(classement("lundi").map((e) => e.nom), ["Voie Libre", "Bétonneurs SA"]);
  assert.deepEqual(place("Bétonneurs SA", "lundi").devant, { nom: "Voie Libre", score: 2000 });
  assert.deepEqual(classement("nuit").map((e) => e.score), [300]);
  assert.equal(place("Bétonneurs SA", "nuit"), null);
  assert.deepEqual(classement("retard"), []);
});

test("un score nul ou sans nom n'entre pas au classement", () => {
  assert.equal(enregistrer("Rien SA", "retard", 0), false);
  assert.equal(enregistrer("  ", "retard", 500), false);
  assert.deepEqual(classement("retard"), []);
});
