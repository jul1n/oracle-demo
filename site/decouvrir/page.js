import { THEMES, EXEMPLES, SEMAINES, MAX, PARTICIPATION, CONVICTION, nomTheme, themeProche, sommets, conditions, autour, mediane, ecart } from "./modele.js";

const $ = (s) => document.querySelector(s), racine = document.documentElement;
const nb = (v) => v.toFixed(1).replace(".", ","), pluriel = (n, m) => `${n} ${m}${n > 1 ? "s" : ""}`;
const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- Thème ---- */
let scene = null;
const bouton = $("#theme");
function theme(sombre, garder) {
  if (sombre) racine.dataset.theme = "sombre"; else delete racine.dataset.theme;
  bouton.textContent = sombre ? "Thème clair" : "Thème sombre";
  if (garder) try { localStorage.setItem("oracle-decouvrir-theme", sombre ? "sombre" : "clair"); } catch { /* stockage refusé */ }
  scene?.theme(sombre);
}
bouton.hidden = false; theme(racine.dataset.theme === "sombre");
bouton.addEventListener("click", () => theme(racine.dataset.theme !== "sombre", true));

/* ---- État ---- */
let signaux = EXEMPLES.map((s) => ({ ...s })), semaine = 4, seuil = 3, choisi = null, liste = [], lecture = 0;
const prioritaires = []; // sommets que le visiteur a déclarés prioritaires
const hote = $("#scene"), calque = $("#etiquettes"), fiche = $("#fiche"), message = $("#message");
const actifs = () => signaux.filter((s) => s.semaine <= semaine && !(s.chute > 0));
const proche = (a, b, r = 1.3) => Math.hypot(a.x - b.x, a.z - b.z) < r;
const estPrioritaire = (s) => prioritaires.some((p) => proche(p, s));

/* ---- Étiquettes des sommets : de vrais boutons posés sur la 3D ---- */
let boutons = [];
function etiqueter() {
  while (boutons.length < liste.length) {
    const b = document.createElement("button"); b.type = "button"; b.className = "sommet";
    b.addEventListener("click", () => ouvrir(liste[boutons.indexOf(b)]));
    calque.append(b); boutons.push(b);
  }
  boutons.forEach((b, i) => {
    const s = liste[i]; b.hidden = !s; if (!s) return;
    const c = conditions(s, seuil, estPrioritaire(s)), ouvert = Object.values(c).every(Boolean);
    b.classList.toggle("haut", c.seuil); b.classList.toggle("ouvert", ouvert);
    b.setAttribute("aria-pressed", String(!!choisi && proche(choisi, s, 0.05)));
    b.innerHTML = ouvert ? "<b>Atelier ouvert</b>" : `<b>${s.signaux.length}</b> signaux`;
    b.setAttribute("aria-label", `Lire le sommet ${themesDe(s)} : ${s.signaux.length} signaux, force ${nb(s.force)}`);
  });
  placer();
}
function placer(montre = 1) {
  if (!scene) return;
  calque.classList.toggle("cache", montre < 0.6);
  const pris = [];
  liste.map((s, i) => ({ p: scene.projeter(s.x, s.z, 0.6), b: boutons[i] })).sort((a, b) => b.p.y - a.p.y).forEach(({ p, b }) => {
    if (!b) return;
    b.style.visibility = p.x < -10 || p.x > hote.clientWidth + 10 ? "hidden" : "";
    const l = b.offsetWidth || 90, x = Math.max(l / 2 + 4, Math.min(hote.clientWidth - l / 2 - 4, p.x));
    let y = p.y;
    for (const q of pris) if (Math.abs(q.x - x) < (q.l + l) / 2 + 4 && Math.abs(q.y - y) < 36) y = q.y - 36;
    pris.push({ x, y, l });
    b.style.transform = `translate(${x.toFixed(1)}px,${Math.max(scrollY < 80 ? 168 : 100, y).toFixed(1)}px) translate(-50%,-100%)`;
  });
}
const themesDe = (s) => [...new Set(s.signaux.map((k) => k.theme))].map(nomTheme).join(" et ");

/* ---- Lecture d'un sommet ---- */
function ouvrir(s, focus = true) {
  choisi = s; remplir(); fiche.hidden = false; scene.eclairer(s.signaux); scene.regarder(s); etiqueter();
  if (focus) $("#fiche-titre").focus({ preventScroll: true });
}
function fermer() { const s = choisi; choisi = null; fiche.hidden = true; scene.eclairer([]); scene.regarder(null); etiqueter(); if (s) boutons[liste.findIndex((k) => proche(k, s))]?.focus({ preventScroll: true }); }
function remplir() {
  const s = choisi, c = conditions(s, seuil, estPrioritaire(s));
  $("#fiche-titre").textContent = themesDe(s);
  const etat = (id, ok, texte) => { const li = $(id); li.classList.toggle("ok", ok); li.querySelector("span").textContent = texte; li.querySelector("i").textContent = ok ? "Oui" : "Non"; };
  etat("#c1", c.participation, `Participation : ${pluriel(s.signaux.length, "signal").replace("signals", "signaux")}, ${PARTICIPATION} demandés`);
  etat("#c2", c.conviction, `Conviction moyenne : ${s.moyenne} %, ${CONVICTION} % demandés`);
  etat("#c3", c.seuil, `Force : ${nb(s.force)}, seuil réglé à ${nb(seuil)}`);
  $("#metier").checked = c.metier;
  const manque = Object.values(c).filter((v) => !v).length;
  $("#verdict").textContent = manque ? `Pas d’atelier : il manque ${pluriel(manque, "condition")}.` : "L’atelier s’ouvre : on cherche à comprendre, rien n’est décidé d’avance.";
  $("#verdict").classList.toggle("ok", !manque);
  $("#contenu").replaceChildren(...[...s.signaux].sort((a, b) => a.semaine - b.semaine).map((k) => {
    const li = document.createElement("li"), t = document.createElement("span"), d = document.createElement("small");
    t.textContent = k.texte; d.textContent = `Semaine ${k.semaine}, conviction ${k.conviction} %`; if (k.mien) li.className = "mien"; li.append(t, d); return li;
  }));
}
$("#fermer").addEventListener("click", fermer);
fiche.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
$("#metier").addEventListener("change", (e) => {
  const i = prioritaires.findIndex((p) => proche(p, choisi));
  if (e.target.checked && i < 0) prioritaires.push({ x: choisi.x, z: choisi.z }); else if (i >= 0) prioritaires.splice(i, 1);
  remplir(); etiqueter(); juger();
});

/* ---- Recalcul après chaque changement ---- */
function recalculer() {
  for (const s of signaux) s.actif = s.semaine <= semaine;
  scene.signaux(signaux);
  liste = sommets(actifs());
  if (choisi) { const s = liste.find((k) => proche(k, choisi)); if (s) { choisi = s; remplir(); scene.eclairer(s.signaux); } else { choisi = null; fiche.hidden = true; scene.eclairer([]); scene.regarder(null); } }
  etiqueter();
}
function compter() {
  const hauts = liste.filter((s) => s.force >= seuil).length;
  $("#bilan").textContent = `${actifs().length} signaux, ${pluriel(liste.length, "sommet")}, ${hauts} au-dessus du seuil.`;
  juger();
}
// Le jugement du métier porte sur le plus haut sommet.
function juger() {
  const s = liste[0]; if (!s) return;
  const c = conditions(s, seuil, estPrioritaire(s)), manque = Object.values(c).filter((v) => !v).length;
  $("#juger").textContent = c.metier ? "Retirer la priorité" : "Juger ce sujet prioritaire";
  $("#jugement").textContent = manque ? `Il manque ${pluriel(manque, "condition")} au plus haut sommet.` : "Les quatre conditions sont réunies : l’atelier s’ouvre.";
}
$("#juger").addEventListener("click", () => {
  const s = liste[0], i = prioritaires.findIndex((p) => proche(p, s));
  if (i < 0) prioritaires.push({ x: s.x, z: s.z }); else prioritaires.splice(i, 1);
  if (choisi) remplir(); etiqueter(); juger();
});

/* ---- Déposer ---- */
const intensite = $("#intensite");
const themeChoisi = () => THEMES.find((t) => t.id === $("#sujet").value);
function deposer(x, z, theme) {
  if (signaux.length >= MAX) { message.textContent = "La carte est pleine. Effacez vos signaux pour continuer."; return; }
  const conviction = +intensite.value, voisins = autour(actifs(), x, z), s = { theme: theme.id, semaine, conviction, x, z, texte: "Votre signal", mien: true, actif: true };
  signaux.push(s); scene.viser(x, z); $("#effacer").hidden = false;
  scene.deposer(s, () => {
    recalculer(); compter();
    message.textContent = voisins.length ? `Votre écart à la médiane des signaux voisins : ${ecart(conviction, mediane(voisins.map((v) => v.conviction)))}.` : `Premier signal à cet endroit. Seul, il reste une bosse. Plantez-en d’autres autour.`;
  });
  scene.signaux(signaux);
}
let rang = 0;
$("#depot").addEventListener("submit", (e) => { e.preventDefault(); const t = themeChoisi(), a = rang * 2.4, r = 0.32 * Math.sqrt(rang++); deposer(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r * 0.8, t); });
$("#sujet").addEventListener("change", () => { const t = themeChoisi(); scene.viser(t.x, t.z); });
intensite.addEventListener("input", () => { $("#v-intensite").textContent = `${intensite.value} %`; scene.intensite(+intensite.value); });
$("#effacer").addEventListener("click", () => { signaux = signaux.filter((s) => !s.mien); rang = 0; recalculer(); compter(); $("#effacer").hidden = true; message.textContent = "Vos signaux sont effacés. Il reste les exemples."; $("#deposer").focus(); });

/* ---- Temps et seuil ---- */
const temps = $("#temps"), jouer = $("#jouer");
function allerA(n) { semaine = n; temps.value = n; temps.setAttribute("aria-valuetext", `Semaine ${n} sur ${SEMAINES}`); $("#v-temps").textContent = `${n}/${SEMAINES}`; recalculer(); compter(); }
function arreter() { clearInterval(lecture); lecture = 0; jouer.textContent = "Avancer"; }
temps.addEventListener("input", () => { arreter(); allerA(+temps.value); });
jouer.addEventListener("click", () => {
  if (lecture) return arreter();
  allerA(semaine >= SEMAINES ? 1 : semaine + 1); jouer.textContent = "Arrêter";
  lecture = setInterval(() => { if (document.hidden) return; if (semaine < SEMAINES) allerA(semaine + 1); if (semaine >= SEMAINES) arreter(); }, 900);
});
$("#seuil").addEventListener("input", (e) => { seuil = +e.target.value; $("#v-seuil").textContent = nb(seuil); e.target.setAttribute("aria-valuetext", nb(seuil)); scene.seuil(seuil); if (choisi) remplir(); etiqueter(); compter(); });
$("#gauche").addEventListener("click", () => scene.tourner(-0.45));
$("#droite").addEventListener("click", () => scene.tourner(0.45));

$("#fond").addEventListener("click", (e) => { const oui = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", oui); scene.fond(oui); });

/* ---- Vote à l'aveugle : question et réponse collective du prototype ---- */
const estimation = $("#estimation"), moi = $("#moi"), CONSENSUS = 38;
const bouger = () => { moi.style.left = `${estimation.value}%`; moi.firstChild.textContent = `${estimation.value} %`; if ($("#bande").classList.contains("net")) dire(); };
const dire = () => { $("#retour").textContent = `Votre écart à la médiane : ${ecart(+estimation.value, CONSENSUS)}. Le prototype l’affiche de la même façon.`; };
estimation.value = 50; estimation.addEventListener("input", bouger);
$("#partager").addEventListener("click", () => { $("#bande").classList.add("net"); $("#autres").hidden = false; dire(); $("#partager").hidden = true; estimation.focus({ preventScroll: true }); });

/* ---- Le défilement raconte : chaque étape est un état de la même scène ---- */
const DEPART = { a: -0.3, h: 0.78, zoom: 1, x: 0, z: 0, relief: 1, socle: 0.5, pli: 0, coupe: 4, leve: 1 };
const SOMMET = { x: 2.9, z: 0.7 };
const RECIT = [
  [0, DEPART], [0.2, { a: 0, h: 1.5, zoom: 0.98, relief: 0, socle: 0, leve: 0 }], [0.27, {}],
  [0.42, { a: 0.5, h: 0.42, zoom: 0.55, x: 0.25, z: 1.6, relief: 1, socle: 0.5 }], [0.5, {}],
  [0.58, { a: -0.35, h: 0.5, zoom: 0.62, ...SOMMET, leve: 1 }], [0.8, { a: 0.35 }],
  [0.94, { a: -0.12, h: 0.3, zoom: 0.6, coupe: 0.8, x: 3.5 }], [1, {}],
];
const ATELIER = [
  [0, { ...DEPART, a: -0.5, h: 0.62, zoom: 0.7, x: 2.2, z: 0.5 }], [0.35, { a: 0.1, h: 0.42, zoom: 0.58, ...SOMMET }], [0.62, { a: 0.5, h: 0.6 }], [0.72, {}],
  [0.84, { a: 0.1, h: 1.05, zoom: 0.9, x: 0, z: 0, relief: 0, socle: 0, leve: 0 }], [1, { a: 0.45, h: 0.75, zoom: 0.8, pli: 0.97 }],
];
for (const suite of [RECIT, ATELIER]) suite.forEach((e, i) => { e[1] = { ...(i ? suite[i - 1][1] : {}), ...e[1] }; });
function etat(suite, p) {
  const i = Math.max(1, suite.findIndex(([t]) => t >= p)), [t0, a] = suite[i - 1], [t1, b] = suite[i], u = Math.max(0, Math.min(1, (p - t0) / (t1 - t0))), k = u * u * (3 - 2 * u), r = {};
  for (const c in b) r[c] = a[c] + (b[c] - a[c]) * k;
  return r;
}
const recit = $("#recit"), atelier = $("#atelier"), feuille = $("#feuille");
let dernier = 0, semaineVue = 4;
const avance = (el) => { const r = el.getBoundingClientRect(); return (innerHeight - r.top) / r.height; }; // 0 : le bloc entre par le bas ; 1 : sa fin touche le bas
function defiler() {
  const v = avance(atelier), dans = v > 0, p = Math.max(0, Math.min(1, dans ? v : avance(recit)));
  scene.aller(etat(dans ? ATELIER : RECIT, p));
  const loin = scrollY > innerHeight * 0.45; racine.classList.toggle("loin", loin); scene.reculer(loin);
  const n = dans ? SEMAINES : p < 0.45 ? 4 : Math.max(1, Math.min(SEMAINES, 1 + Math.floor((p - 0.55) / 0.028)));
  if (n !== semaineVue) { semaineVue = n; arreter(); allerA(n); }
  $("#compteur").textContent = semaine;
  if (Math.abs(scrollY - dernier) > 60) { dernier = scrollY; scene.recentrer(); if (choisi && scrollY > 80) { choisi = null; fiche.hidden = true; scene.eclairer([]); scene.regarder(null); etiqueter(); } }
}
function surveiller() {
  const vus = new Set();
  new IntersectionObserver((l) => {
    for (const e of l) if (e.isIntersecting) vus.add(e.target); else vus.delete(e.target);
    scene.montrer(vus.size > 0); $("#regie").inert = calque.inert = !vus.size;
  }).observe(feuille);
  if (reduit) return;
  racine.classList.add("anime");
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) vus.add(e.target); else vus.delete(e.target); scene.montrer(vus.size > 0); $("#regie").inert = calque.inert = !vus.size; });
  io.observe(recit); io.observe(atelier);
  addEventListener("scroll", defiler, { passive: true }); addEventListener("resize", defiler); defiler();
}

/* ---- La 3D arrive après le texte ---- */
async function demarrer() {
  document.querySelectorAll("[data-js]").forEach((e) => { e.hidden = false; }); bouger();
  try {
    const image = $("#carte");
    const [{ creerScene }, altitudes] = await Promise.all([import("./scene.js"), fetch("relief.bin").then((r) => { if (!r.ok) throw new Error("relief absent"); return r.arrayBuffer(); }), image.decode()]);
    scene = creerScene(hote, { reduit, image, altitudes: new Uint16Array(altitudes), surImage: placer, surTerrain(x, z) { const t = themeProche(x, z); $("#sujet").value = t.id; deposer(x, z, t); } });
  } catch { $("#sans3d").hidden = false; return; }
  scene.theme(racine.dataset.theme === "sombre");
  // Le navigateur peut avoir gardé d'anciens réglages après un rechargement.
  intensite.value = 70; $("#seuil").value = seuil; $("#sujet").value = "parcours";
  document.querySelectorAll("[data-3d]").forEach((e) => { e.hidden = false; });
  hote.classList.add("prete"); allerA(4); surveiller();
}
requestAnimationFrame(() => setTimeout(demarrer, 0));
