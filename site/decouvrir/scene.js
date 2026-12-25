// Le relief en 3D. Le terrain est calculé par la carte graphique à partir de la liste des signaux ;
// l'image n'est redessinée que lorsqu'une chose bouge.
import * as THREE from "./vendor/three.module.min.js";
import { CARTE, MAX, THEMES, GLSL, force, altitude } from "./modele.js";

const FOCALE = 27, L = CARTE.l, P = CARTE.p, NX = 241, NZ = 161, VRAI = 1.5; // relief accentué environ 1,6 fois
const v3 = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const TEINTES = {
  clair: { papier: "#fbfaf4", encre: "#1b2326", pierre: "#8d9a99", rouge: "#d3003f", force: 1, ombre: 0.34 },
  sombre: { papier: "#c9cfcb", encre: "#0c1214", pierre: "#55625f", rouge: "#d3003f", force: 0.74, ombre: 0.6 },
};

const SOMMET = `${GLSL}
uniform vec4 uS[${MAX}],uOnde;uniform int uN;uniform float uLeve,uRelief,uSocle,uPli,uCoupe;uniform sampler2D uAlt;
attribute vec2 aMur;varying float vF,vY,vSol,vMur,vPan,vOmbre;varying vec2 vP,vG;
vec3 bosse(vec2 p){float f=0.;vec2 g=vec2(0.);for(int i=0;i<${MAX};i++){if(i>=uN)break;vec2 d=p-uS[i].xy;float e=uS[i].z*exp(-dot(d,d)/DS);f+=e;g-=2.*d/DS*e;}return vec3(f,g);}
float sol(vec2 p){return texture2D(uAlt,vec2(p.x/${L}.+.5,p.y/${P}.+.5)).r*${VRAI}*uRelief;}
float alti(vec2 p){return sol(p)+HAUT*(1.-exp(-bosse(p).x/PENTE))*uLeve;}
void main(){vec2 p=vec2(position.x,min(position.z,uCoupe));vec3 r=bosse(p);float s=sol(p),y=s+HAUT*(1.-exp(-r.x/PENTE))*uLeve;
vG=r.yz*HAUT/PENTE*exp(-r.x/PENTE)*uLeve;float d=distance(p,uOnde.xy);y+=uOnde.w*exp(-pow((d-uOnde.z)*2.2,2.))*.16;
float o=0.;vec3 l=normalize(vec3(-.72,.6,-.5));for(int k=1;k<6;k++){float t=float(k)*.38;vec2 q=p+l.xz*t;if(abs(q.x)<${L / 2}.&&abs(q.y)<${P / 2}.)o=max(o,(alti(q)-y-l.y*t)/(.12+t*.16));}
vOmbre=clamp(o,0.,1.);vF=r.x*uLeve;vP=p;vMur=aMur.x;vSol=s;if(aMur.y>1.5)y=-uSocle;else if(aMur.y>.5)y=s;vY=y;
float k=(position.x+${L / 2}.)/2.,n=min(floor(k),5.),c=k-n,imp=mod(n,2.),phi=uPli*1.47;vPan=sin(phi)*(imp>.5?-1.:1.);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*cos(phi),y+(imp>.5?1.-c:c)*2.*sin(phi),p.y,1.);}`;

const FOND = `precision highp float;${GLSL}
uniform vec3 uPapier,uEncre,uPierre,uRouge;uniform float uSeuil,uVoir,uFond,uForce,uRelief,uPli;uniform sampler2D uNoms,uCarte,uAlt;uniform vec4 uVise;
varying float vF,vY,vSol,vMur,vPan,vOmbre;varying vec2 vP,vG;
float trait(float f,float pas,float e){float q=f/pas,w=max(fwidth(q),1e-4);return (1.-smoothstep(e-.5,e+.5,abs(fract(q+.5)-.5)/w))*(1.-smoothstep(.35,.8,w));}
float trame(vec2 p,float d){vec2 q=mat2(.7071,.7071,-.7071,.7071)*p*8.5;float w=max(fwidth(q.x),fwidth(q.y));float a=1.-smoothstep(-w,w,length(fract(q)-.5)-sqrt(d)*.62);return mix(a,d*.95,smoothstep(.45,1.1,w));}
void main(){vec3 c;
if(!gl_FrontFacing&&vMur<.01){gl_FragColor=vec4(uPapier*uForce*(.86+.1*vPan),1.);return;}
if(vMur>.01){float reel=step(vY,vSol+.002);c=mix(uPapier,uPierre,.55+.18*trait(vY,.12,.6)+.25*step(vY,0.));
if(reel<.5){float h=vY-vSol;c=mix(uPapier,uRouge,max(trame(vP.xx+vec2(0.,vY),.42),trait(h,.2,.8)));}
if(vMur>1.5)c*=.86;c*=1.-.8*(1.-smoothstep(0.,1.6,abs(vY-vSol)/max(fwidth(vY),1e-4)))*uVoir*step(.02,vF);}
else{vec2 uv=vec2(vP.x/${L}.+.5,vP.y/${P}.+.5);c=texture2D(uCarte,vec2(uv.x,1.-uv.y)).rgb;
float a=texture2D(uAlt,uv).r,m=745.8+a*713.9;vec2 e=vec2(1./${NX}.,1./${NZ}.);
vec2 g=vec2(texture2D(uAlt,uv+vec2(e.x,0.)).r-texture2D(uAlt,uv-vec2(e.x,0.)).r,texture2D(uAlt,uv+vec2(0.,e.y)).r-texture2D(uAlt,uv-vec2(0.,e.y)).r)*${VRAI}/.1;
vec3 cb=mix(uPapier,vec3(.80,.87,.79),smoothstep(.0,.35,a));cb=mix(cb,vec3(.95,.90,.74),smoothstep(.3,.75,a));cb=mix(cb,vec3(.62,.38,.2),trait(m,10.,.35)*.4+trait(m,50.,.8)*.55);
c=mix(c,cb,uFond);
vec3 n=normalize(vec3(-g.x*uRelief-vG.x,1.,-g.y*uRelief-vG.y)),l=normalize(vec3(-.72,.6,-.5));float j=clamp(dot(n,l),0.,1.)/.565;
c*=mix(1.,.62+.4*j,.8);c*=1.-.3*vOmbre;c*=1.+.2*vPan;
float d=clamp((vF-.12)/4.6,0.,1.);c=mix(c,uRouge,trame(vP,d*.8)*step(.001,d));
if(vF>.2)c=mix(c,uRouge*.75,trait(vF,.5,.55)*.8*uVoir);
float s=abs(vF-uSeuil)/max(fwidth(vF),1e-4);if(vF>.2)c=mix(c,uEncre,(1.-smoothstep(1.4,2.5,s))*uVoir);
vec4 t=texture2D(uNoms,vec2(uv.x,1.-uv.y));c=mix(c,uPapier,smoothstep(0.,.5,t.g)*.8*uVoir);c=mix(c,uRouge*.9,t.r*uVoir);
float k=(vP.x+${L / 2}.)/2.,pli=1.-smoothstep(0.,.02,abs(k-floor(k+.5))*2.);if(k>.2&&k<5.8)c*=1.-.16*pli;
float r=distance(vP,uVise.xy),w=fwidth(r);c=mix(c,uRouge,(1.-smoothstep(w,w*2.2,abs(r-uVise.z)))*uVise.w);
vec2 b=vec2(${L / 2}.,${P / 2}.)-abs(vP);float mg=min(b.x,b.y);c=mix(c,uPapier*.98,1.-step(.13,mg));c=mix(c,uEncre,step(.075,mg)*(1.-step(.095,mg)));}
gl_FragColor=vec4(c*uForce,1.);}`;

function geometrie() {
  const nx = 240, nz = 160, pos = [], mur = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos.push((i / nx - 0.5) * L, 0, (j / nz - 0.5) * P); mur.push(0, 0); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // Chaque mur a deux bandes : le vrai sol, et ce que les signaux ajoutent.
  const bord = (n, f, face) => { for (const [h, b] of [[0, 1], [1, 2]]) { const d = pos.length / 3; for (let i = 0; i <= n; i++) { const [x, z] = f(i / n); pos.push(x, 0, z, x, 0, z); mur.push(face, h, face, b); if (i < n) { const k = d + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } };
  bord(nx, (t) => [(t - 0.5) * L, P / 2], 1); bord(nx, (t) => [(0.5 - t) * L, -P / 2], 1);
  bord(nz, (t) => [L / 2, (0.5 - t) * P], 2); bord(nz, (t) => [-L / 2, (t - 0.5) * P], 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aMur", new THREE.Float32BufferAttribute(mur, 2)); g.setIndex(idx);
  return g;
}

// Surimpression rouge : les thèmes simulés, imprimés par-dessus la vraie carte.
function toponymes() {
  const c = document.createElement("canvas"); c.width = 2048; c.height = Math.round((2048 * P) / L);
  const x = c.getContext("2d"), u = 2048 / L;
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  x.textAlign = "center"; x.textBaseline = "middle"; x.font = '700 54px "Gill Sans","Gill Sans MT",Calibri,sans-serif'; x.lineJoin = "round";
  if ("letterSpacing" in x) x.letterSpacing = "7px";
  for (const t of THEMES) { const X = (t.x + L / 2) * u, Y = (t.z + P / 2) * u, m = t.nom.toUpperCase(); x.lineWidth = 20; x.strokeStyle = "#0f0"; x.strokeText(m, X, Y); x.fillStyle = "#ff0"; x.fillText(m, X, Y); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

export function creerScene(hote, { reduit, image: imageCarte, altitudes, surTerrain, surImage }) {
  const norme = Float32Array.from(altitudes, (v) => (v / 10 - 745.8) / 713.9);
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.5, 90), bloc = new THREE.Group();
  monde.add(bloc, new THREE.HemisphereLight(0xffffff, 0x9fb5ac, 2.4));
  const soleil = new THREE.DirectionalLight(0xffffff, 1.8); soleil.position.set(-7, 6, -5); monde.add(soleil);

  const relief = new THREE.DataTexture(Uint16Array.from(norme, (v) => THREE.DataUtils.toHalfFloat(v)), NX, NZ, THREE.RedFormat, THREE.HalfFloatType);
  relief.minFilter = relief.magFilter = THREE.LinearFilter; relief.needsUpdate = true;
  const carte = new THREE.Texture(imageCarte); carte.anisotropy = 8; carte.needsUpdate = true;
  const u = {
    uS: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, uN: { value: 0 }, uLeve: { value: 0 }, uRelief: { value: 0 }, uSocle: { value: 0 }, uPli: { value: 1 }, uCoupe: { value: P / 2 }, uOnde: { value: new THREE.Vector4() },
    uAlt: { value: relief }, uCarte: { value: carte }, uNoms: { value: toponymes() }, uFond: { value: 0 }, uForce: { value: 1 }, uSeuil: { value: 3 }, uVoir: { value: 1 }, uVise: { value: new THREE.Vector4() },
    uPapier: { value: null }, uEncre: { value: null }, uPierre: { value: null }, uRouge: { value: null },
  };
  const terrain = new THREE.Mesh(geometrie(), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SOMMET, fragmentShader: FOND, side: THREE.DoubleSide }));
  terrain.frustumCulled = false; bloc.add(terrain);

  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(L + 5, P + 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { o: { value: 0.3 } },
    vertexShader: "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 p;uniform float o;void main(){vec2 q=max(abs(p-vec2(.35,-.3))-vec2(${(L / 2 - 0.5).toFixed(1)},${(P / 2 - 0.5).toFixed(1)}),0.);gl_FragColor=vec4(.03,.09,.08,o*pow(1.-smoothstep(0.,2.3,length(q)),1.6));}` }));
  ombre.rotation.x = -Math.PI / 2; bloc.add(ombre);

  // Une balise par signal : une tige et une tête.
  const mat = () => new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const tetes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 16, 12), mat(), MAX), tiges = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0), mat(), MAX);
  tetes.frustumCulled = tiges.frustumCulled = false; bloc.add(tetes, tiges);
  const guide = new THREE.Group(), boule = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), new THREE.MeshLambertMaterial({ color: "#d3003f" })), fil = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8).translate(0, 0.5, 0), boule.material);
  guide.add(boule, fil); guide.renderOrder = 20; bloc.add(guide);

  let teinte = TEINTES.clair, signaux = [], choisis = new Set(), visible = true, image = 0, avant = 0, sale = true, foyer = null, recul = false;
  // But : l'état demandé par le défilement. Vue : l'état montré, qui le rejoint en douceur.
  const but = { a: -0.3, h: 0.78, zoom: 1, x: 0, z: 0, relief: 1, socle: 0.5, pli: 0, coupe: P / 2, leve: 1 };
  const vue = { ...but, ...(reduit ? {} : { a: 0.25, h: 1.15, relief: 0, socle: 0, pli: 0.97, leve: 0 }) };
  const main = { a: 0, h: 0, ba: 0, bh: 0, px: 0, py: 0, bpx: 0, bpy: 0, dx: 0, dy: 0, fond: 0, bfond: 0, seuil: 3, bseuil: 3, onde: 9 };
  const vise = { x: THEMES[0].x, z: THEMES[0].z, i: 0.7, bx: THEMES[0].x, bz: THEMES[0].z, bi: 0.7 };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), T = new THREE.Vector3(), couleur = new THREE.Color();
  function reel(x, z) {
    const i = Math.max(0, Math.min(NX - 1.001, (x / L + 0.5) * NX - 0.5)), j = Math.max(0, Math.min(NZ - 1.001, (z / P + 0.5) * NZ - 0.5)), a = i | 0, b = j | 0, s = i - a, t = j - b, k = b * NX + a;
    return ((norme[k] * (1 - s) + norme[k + 1] * s) * (1 - t) + (norme[k + NX] * (1 - s) + norme[k + NX + 1] * s) * t) * VRAI * vue.relief;
  }
  const sol = (x, z) => reel(x, z) + altitude(force(signaux, x, z, (s) => s.g * s.conviction / 100)) * Math.max(0, vue.leve);

  function cadrer() {
    const { clientWidth: l, clientHeight: h } = hote;
    if (!l || !h) return;
    camera.aspect = l / h; rendu.setSize(l, h, false); demander();
  }

  // Distance où toute la feuille tient dans l'image, puis rapprochement voulu par l'étape.
  const COINS = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [[(x * L) / 2, -0.4, (z * P) / 2], [(x * L) / 2, 0.7, (z * P) / 2]]));
  function placerOeil(a, h) {
    const tan = Math.tan((FOCALE * Math.PI) / 360), sa = Math.sin(a), ca = Math.cos(a), sh = Math.sin(h), ch = Math.cos(h), etroit = Math.min(1, camera.aspect / 1.25);
    let d = 0;
    for (const [x, y, z] of COINS) { const X = x * ca - z * sa, Y = y * ch - (x * sa + z * ca) * sh, Z = (x * sa + z * ca) * ch + y * sh; d = Math.max(d, Z + Math.abs(X) / (tan * camera.aspect * 0.97), Z + Math.abs(Y) / (tan * 0.71)); }
    d *= vue.zoom + (1 - vue.zoom) * (1 - etroit) * 0.6; d *= 0.62 + 0.38 * etroit; // sur un écran étroit, on s'approche
    const f = 1 - etroit, x = vue.x + (2.6 - vue.x) * f * (vue.zoom > 0.9 ? 1 : 0) * (1 - vue.pli), z = vue.z, y = vue.zoom < 0.9 ? 0.6 * vue.relief : 0.2;
    camera.position.set(x + sa * ch * d, y + sh * d, z + ca * ch * d); camera.lookAt(x, y, z);
    const l = hote.clientWidth, H = hote.clientHeight;
    camera.setViewOffset(l, H, main.dx, main.dy + H * 0.055, l, H);
  }

  function dessiner(t) {
    image = 0;
    const dt = avant ? Math.min(0.05, (t - avant) / 1000) : 0.016; avant = t;
    const k = (v) => (reduit ? 1 : 1 - Math.exp(-dt * v));
    let bouge = false;
    const vers = (o, c, b, v) => { const e = b - o[c]; if (Math.abs(e) < 0.0008) o[c] = b; else { o[c] += e * k(v); bouge = true; } };
    const ressort = (o, c, w, b, f, am) => { if (reduit) { o[c] = b; o[w] = 0; return; } o[w] += ((b - o[c]) * f - o[w] * am) * dt; o[c] += o[w] * dt; if (Math.abs(b - o[c]) + Math.abs(o[w]) > 0.002) bouge = true; else { o[c] = b; o[w] = 0; } };
    const cible = foyer ? { ...but, ...foyer } : but;
    vers(vue, "pli", cible.pli, 3.4);
    const ouvert = vue.pli < 0.3; // la feuille s'ouvre d'abord, le relief monte ensuite
    for (const c of ["a", "h", "zoom", "x", "z", "coupe"]) vers(vue, c, cible[c], 5);
    for (const c of ["relief", "socle", "leve"]) { if (cible[c] <= vue[c] || ouvert) vers(vue, c, cible[c], c === "leve" ? 3 : 4.5); }
    for (const s of signaux) {
      if (s.chute > 0) { s.vc += dt * 14; s.chute = reduit ? 0 : Math.max(0, s.chute - s.vc * dt); bouge = true; if (!s.chute) impact(s); continue; }
      ressort(s, "g", "vg", s.actif ? 1 : 0, 60, s.mien ? 7.5 : 12);
    }
    if (main.onde < 9) { main.onde += dt * 6.5; bouge = true; }
    vers(main, "seuil", main.bseuil, 14); vers(main, "fond", main.bfond, 5); vers(main, "a", main.ba, 9); vers(main, "h", main.bh, 9); vers(main, "px", main.bpx, 5); vers(main, "py", main.bpy, 5);
    vers(main, "dx", foyer && hote.clientWidth > 640 ? 170 : 0, 6); vers(main, "dy", hote.clientWidth <= 640 && (foyer || recul) ? hote.clientHeight * 0.17 : 0, 6);
    vers(vise, "x", vise.bx, 12); vers(vise, "z", vise.bz, 12); vers(vise, "i", vise.bi, 14);

    const leve = Math.max(0, vue.leve), plat = Math.max(0, 1 - vue.pli * 3), montre = leve * plat;
    u.uN.value = signaux.length; u.uLeve.value = leve; u.uRelief.value = vue.relief; u.uSocle.value = vue.socle; u.uPli.value = vue.pli; u.uCoupe.value = vue.coupe; u.uSeuil.value = main.seuil; u.uFond.value = main.fond; u.uVoir.value = montre;
    u.uOnde.value.z = main.onde; u.uOnde.value.w = main.onde < 9 ? Math.max(0, 1 - main.onde / 9) : 0;
    ombre.position.y = -vue.socle - 0.01; ombre.scale.x = 0.25 + 0.75 * Math.cos(vue.pli * 1.47);
    signaux.forEach((s, i) => {
      u.uS.value[i].set(s.x, s.z, (s.g * s.conviction) / 100, 0);
      const e = (s.z > vue.coupe ? 0 : 1) * montre * (s.chute > 0 ? 1.7 : Math.max(0, Math.min(1, s.g * 1.4)) * (choisis.has(s) ? 1.45 : s.mien ? 1.3 : 1)), haut = choisis.has(s) ? 0.46 : 0.28;
      s.y = sol(s.x, s.z) + s.chute;
      tetes.setMatrixAt(i, M.compose(V.set(s.x, s.y + haut * Math.min(1, e), s.z), Q, T.setScalar(Math.max(e, 0.0001))));
      tiges.setMatrixAt(i, M.compose(V.set(s.x, s.y, s.z), Q, T.set(Math.max(e, 0.0001), Math.max(haut * Math.min(1, e), 0.0001), Math.max(e, 0.0001))));
      couleur.set(s.mien ? "#d3003f" : choisis.has(s) ? "#ffd84a" : "#ffffff"); tetes.setColorAt(i, couleur); tiges.setColorAt(i, couleur.set(teinte.encre));
    });
    tetes.count = tiges.count = signaux.length; tetes.instanceMatrix.needsUpdate = tiges.instanceMatrix.needsUpdate = true;
    if (tetes.instanceColor) tetes.instanceColor.needsUpdate = tiges.instanceColor.needsUpdate = true;
    const hg = 0.45 + vise.i * 1.2, voit = montre > 0.6 && vise.z < vue.coupe;
    guide.visible = voit; guide.position.set(vise.x, sol(vise.x, vise.z), vise.z); boule.position.y = hg; boule.scale.setScalar(0.7 + vise.i * 0.5); fil.scale.y = hg;
    u.uVise.value.set(vise.x, vise.z, 0.2 + vise.i * 0.45, voit ? 1 : 0);

    placerOeil(vue.a + main.a + main.px * 0.09, Math.max(0.2, Math.min(1.54, vue.h + main.h - main.py * 0.05)));
    rendu.render(monde, camera); surImage?.(montre); sale = false;
    if (bouge) demander(); else avant = 0;
  }
  const demander = () => { sale = true; if (!image && visible && !document.hidden) image = requestAnimationFrame(dessiner); };
  function impact(s) { s.vg = reduit ? 0 : 3; if (!reduit) { u.uOnde.value.set(s.x, s.z, 0, 1); main.onde = 0; } s.fini?.(); s.fini = null; }

  /* ---- Pointeur : survoler vise, toucher dépose, glisser tourne ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2();
  function viser(e) {
    if (vue.leve < 0.5 || vue.pli > 0.05) return null;
    const r = el.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    rayon.setFromCamera(point, camera);
    const { origin: o, direction: d } = rayon.ray;
    if (d.y >= 0) return null;
    for (let t = (5 - o.y) / d.y, fin = -o.y / d.y + 0.05; t <= fin; t += 0.06) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (Math.abs(x) < L / 2 - 0.25 && Math.abs(z) < P / 2 - 0.25 && z < vue.coupe && y <= sol(x, z) + 0.02) return { x, z };
    }
    return null;
  }
  let prise = null;
  el.addEventListener("pointerdown", (e) => { if (e.button) return; prise = { x: e.clientX, y: e.clientY, a: main.ba, h: main.bh, tire: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (prise) {
      const dx = e.clientX - prise.x, dy = e.clientY - prise.y;
      if (Math.hypot(dx, dy) > 7) prise.tire = true;
      if (prise.tire) { main.ba = Math.max(-1.3, Math.min(1.3, prise.a - dx * 0.005)); if (e.pointerType !== "touch") main.bh = Math.max(-0.5, Math.min(0.7, prise.h + dy * 0.004)); el.style.cursor = "grabbing"; demander(); }
      return;
    }
    if (e.pointerType === "touch") return;
    const v = viser(e); el.style.cursor = v ? "crosshair" : "grab";
    if (v) { vise.bx = v.x; vise.bz = v.z; }
    if (!reduit) { main.bpx = point.x; main.bpy = point.y; }
    demander();
  });
  el.addEventListener("pointerup", (e) => { const p = prise; prise = null; el.style.cursor = ""; if (p && !p.tire) { const v = viser(e); if (v) surTerrain(v.x, v.z); } });
  el.addEventListener("pointercancel", () => { prise = null; });
  el.addEventListener("pointerleave", () => { main.bpx = main.bpy = 0; demander(); });

  new ResizeObserver(cadrer).observe(hote);
  document.addEventListener("visibilitychange", () => { avant = 0; if (sale) demander(); });

  const api = {
    signaux(liste) { for (const s of liste) if (s.g === undefined) Object.assign(s, { g: 0, vg: 0, vc: 0, chute: 0 }); signaux = liste; demander(); },
    deposer(s, fini) { Object.assign(s, { g: 0, vg: 0, vc: 2, chute: 0.45 + (s.conviction / 100) * 1.35 + 0.6, fini }); if (reduit) { s.chute = 0; impact(s); } demander(); },
    viser(x, z) { vise.bx = x; vise.bz = z; demander(); },
    intensite(v) { vise.bi = v / 100; demander(); },
    seuil(v) { main.bseuil = v; demander(); },
    eclairer(liste) { choisis = new Set(liste); demander(); },
    tourner(a) { main.ba = Math.max(-1.3, Math.min(1.3, main.ba + a)); demander(); },
    fond(v) { main.bfond = v ? 1 : 0; demander(); },
    aller(etat) { Object.assign(but, etat); demander(); },
    regarder(s) { foyer = s ? { x: s.x, z: s.z, zoom: 0.62 } : null; demander(); },
    reculer(v) { recul = v; },
    recentrer() { main.ba = main.bh = 0; },
    montrer(v) { visible = v; if (v && sale) { avant = 0; demander(); } },
    projeter(x, z, haut = 0.45) { V.set(x, sol(x, z) + haut, z).project(camera); return { x: (V.x * 0.5 + 0.5) * hote.clientWidth, y: (0.5 - V.y * 0.5) * hote.clientHeight }; },
    theme(sombre) {
      teinte = sombre ? TEINTES.sombre : TEINTES.clair;
      u.uPapier.value = v3(teinte.papier); u.uEncre.value = v3(teinte.encre); u.uPierre.value = v3(teinte.pierre); u.uRouge.value = v3(teinte.rouge); u.uForce.value = teinte.force; ombre.material.uniforms.o.value = teinte.ombre; demander();
    },
  };
  hote.prepend(el); api.theme(false); cadrer();
  return api;
}
