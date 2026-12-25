// Le modèle de la démonstration : des signaux inventés, une addition, des sommets.
// Tout est calculé dans la page ; rien n'est enregistré ni envoyé.
export const CARTE = { l: 12, p: 8 }, SEMAINES = 8, MAX = 64;
export const PARTICIPATION = 5, CONVICTION = 55; // minimums d'exemple : le prototype n'en fixe pas
const PORTEE = 0.95, RAYON = 1.55, HAUT = 2.7, PENTE = 5.2;

export const THEMES = [
  { id: "parcours", nom: "Parcours client", x: 3.6, z: 2.5 },
  { id: "satisfaction", nom: "Satisfaction", x: 4.1, z: -1.5 },
  { id: "offres", nom: "Offres", x: -4.6, z: -2.2 },
  { id: "vente", nom: "Vente", x: -4.2, z: 3.2 },
  { id: "concurrence", nom: "Concurrence", x: -1.2, z: -3.2 },
];

// [thème, semaine, conviction, x, z, texte]
export const EXEMPLES = [
  ["parcours", 1, 45, 1.85, 1.25, "Des clients qui déménagent rappellent deux fois."],
  ["satisfaction", 2, 55, 3.95, 0.40, "La date du changement d’adresse est mal comprise."],
  ["parcours", 3, 50, 2.25, 0.55, "Le formulaire redemande la nouvelle adresse à la fin."],
  ["satisfaction", 4, 60, 3.75, 1.20, "La confirmation part encore à l’ancienne adresse."],
  ["parcours", 5, 70, 2.75, 0.95, "Un dossier de déménagement reste bloqué sans alerte."],
  ["satisfaction", 6, 80, 3.30, 0.75, "Les avis baissent chez ceux qui viennent de déménager."],
  ["parcours", 6, 65, 2.90, 0.40, "Les équipes ressaisissent l’adresse à la main."],
  ["satisfaction", 7, 75, 3.20, 1.15, "Des clients fidèles partent juste après un déménagement."],
  ["parcours", 8, 72, 2.70, 0.70, "Le délai annoncé n’est plus tenu depuis le nouveau formulaire."],
  ["offres", 1, 50, -4.70, -1.20, "Le futur tarif demande de longues explications."],
  ["offres", 2, 40, -3.70, -0.80, "On confond l’ancienne et la nouvelle formule."],
  ["offres", 3, 55, -4.20, -1.00, "La date de début n’est pas claire pour tous."],
  ["offres", 5, 45, -4.00, -0.50, "Le mot « révision » inquiète au téléphone."],
  ["offres", 7, 50, -4.50, -0.60, "Les questions portent surtout sur la première facture."],
  ["vente", 2, 85, -3.80, 1.90, "Le service de dépannage se propose tout seul."],
  ["vente", 4, 90, -4.20, 2.10, "Le dépannage plaît aux clients déjà équipés."],
  ["vente", 6, 80, -3.70, 2.30, "Deux options vendues ensemble simplifient l’échange."],
  ["concurrence", 3, 35, -2.00, -2.60, "Une offre rivale revient dans les conversations."],
  ["concurrence", 5, 40, -0.40, -3.00, "On nous demande de nous aligner sur un prix vu ailleurs."],
  ["concurrence", 8, 45, -1.20, -2.30, "Des clients comparent avant même de nous appeler."],
  ["parcours", 2, 30, 5.20, 3.20, "Le bouton de retour fait perdre la saisie."],
  ["parcours", 6, 35, 2.40, 3.30, "La pièce jointe est refusée sur téléphone."],
  ["satisfaction", 4, 35, 5.10, -2.40, "L’accueil du matin est jugé plus agréable."],
  ["satisfaction", 7, 40, 2.40, -2.70, "Le message d’attente semble trop long."],
].map(([theme, semaine, conviction, x, z, texte]) => ({ theme, semaine, conviction, x, z, texte }));

export const nomTheme = (id) => THEMES.find((t) => t.id === id).nom;
export const themeProche = (x, z) => THEMES.reduce((a, b) => (Math.hypot(x - a.x, z - a.z) <= Math.hypot(x - b.x, z - b.z) ? a : b));

// Force en un point : somme des convictions, affaiblies par la distance.
export function force(signaux, x, z, poids = (s) => s.conviction / 100) {
  let f = 0;
  for (const s of signaux) f += poids(s) * Math.exp(-((x - s.x) ** 2 + (z - s.z) ** 2) / (2 * PORTEE * PORTEE));
  return f;
}
export const altitude = (f) => HAUT * (1 - Math.exp(-f / PENTE));
export const GLSL = `const float DS=${(2 * PORTEE * PORTEE).toFixed(4)},HAUT=${HAUT.toFixed(2)},PENTE=${PENTE.toFixed(2)};`;

export const mediane = (v) => { const t = [...v].sort((a, b) => a - b), m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
export const autour = (signaux, x, z) => signaux.filter((s) => Math.hypot(s.x - x, s.z - z) <= RAYON);

// Même calcul et même formulation que le prototype : écart absolu à la médiane.
export function ecart(valeur, med) { const diff = Math.round(Math.abs(valeur - med)); return `${diff} point${diff > 1 ? "s" : ""} d’écart`; }

// Un sommet : un maximum local qui réunit au moins trois signaux.
export function sommets(signaux) {
  const pas = 0.2, nx = Math.round(CARTE.l / pas), nz = Math.round(CARTE.p / pas), g = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) g.push(force(signaux, i * pas - CARTE.l / 2, j * pas - CARTE.p / 2));
  const v = (i, j) => (i < 0 || j < 0 || i > nx || j > nz ? -1 : g[j * (nx + 1) + i]), trouves = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const h = v(i, j);
    if (h < 0.4) continue;
    let max = true;
    for (let b = -1; b <= 1 && max; b++) for (let a = -1; a <= 1; a++) if ((a || b) && v(i + a, j + b) > h) { max = false; break; }
    if (max) trouves.push({ x: i * pas - CARTE.l / 2, z: j * pas - CARTE.p / 2, force: h });
  }
  const gardes = [];
  for (const s of trouves.sort((a, b) => b.force - a.force)) {
    if (gardes.some((k) => Math.hypot(k.x - s.x, k.z - s.z) < 1.3)) continue;
    s.signaux = autour(signaux, s.x, s.z);
    if (s.signaux.length < 3) continue;
    s.moyenne = Math.round(s.signaux.reduce((t, k) => t + k.conviction, 0) / s.signaux.length);
    gardes.push(s);
  }
  return gardes;
}

// Les quatre conditions affichées par le prototype pour ouvrir un atelier de décodage.
export const conditions = (s, seuil, prioritaire) => ({ participation: s.signaux.length >= PARTICIPATION, conviction: s.moyenne >= CONVICTION, seuil: s.force >= seuil, metier: prioritaire });
