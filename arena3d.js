// Nocautecel · Ringue 3D (híbrido A+B+C) e pancadaria por rounds.
// Só desenho: os celulares 3D são caixas procedurais com altura, largura e espessura da ficha oficial (catalogo.js).
// Tela, câmera e cor do corpo são genéricas. Quem acerta cada round é quem vence aquele critério no comparador.
// A "barra de vida" é só diversão: o placar sério continua no bilhete, na fita métrica e na bilheteria.

const RM = matchMedia("(prefers-reduced-motion: reduce)");
let reduzido = RM.matches;
if (RM.addEventListener) RM.addEventListener("change", e => { reduzido = e.matches; });

/* ---------- C) Profundidade CSS 3D: inclinação que segue o ponteiro (só mouse, sem movimento reduzido) ---------- */
(function inclina(){
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  const SEL = ".desafiante,.ingresso,.inst,.chips button,.r3d-ctrl button,.r3d-rounds button,.bilhete .comprar,.bilhete .faixa";
  let alvo = null, raf = 0, ev = null;
  const solta = n => { n.classList.remove("t3d-on"); n.style.removeProperty("--rx"); n.style.removeProperty("--ry"); };
  document.addEventListener("pointermove", e => { if (reduzido) return; ev = e; if (!raf) raf = requestAnimationFrame(aplica); }, {passive:true});
  document.documentElement.addEventListener("pointerleave", () => { if (alvo) solta(alvo); alvo = null; });
  function aplica(){
    raf = 0;
    const n = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
    if (alvo && alvo !== n) solta(alvo);
    alvo = n;
    if (!n) return;
    const b = n.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width - .5, y = (ev.clientY - b.top) / b.height - .5;
    const forca = n.matches(".desafiante,.ingresso") ? 6 : 4;
    n.style.setProperty("--rx", (-y * forca).toFixed(2) + "deg");
    n.style.setProperty("--ry", (x * forca).toFixed(2) + "deg");
    n.style.setProperty("--mx", ((x + .5) * 100).toFixed(1) + "%");
    n.classList.add("t3d-on");
  }
})();

/* ---------- Site todo em 3D: rolagem move o palco de fundo, placas entram em perspectiva, brilho segue o ponteiro ---------- */
(function cena(){
  const raiz = document.documentElement;
  let raf = 0;
  const rola = () => { raf = 0; const y = window.scrollY || 0; raiz.style.setProperty("--rolagem", y.toFixed(0) + "px"); raiz.style.setProperty("--rolagem-graus", (reduzido ? 0 : Math.sin(y / 900) * 6).toFixed(2) + "deg"); };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(rola); }, {passive:true});
  rola();
  const PLACAS = ".slip, #pesagem, .instrumentos, #fita, #replay, #bilheteria, .laudo";
  const placas = [...document.querySelectorAll(PLACAS)];
  if ("IntersectionObserver" in window && !reduzido){
    placas.forEach(p => { if (p.getBoundingClientRect().top > innerHeight) p.classList.add("fora-de-cena"); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.remove("fora-de-cena"); io.unobserve(e.target); } }), {rootMargin:"0px 0px -8% 0px"});
    placas.forEach(p => io.observe(p));
  }
  if (matchMedia("(hover:hover) and (pointer:fine)").matches){
    let ev = null, r2 = 0;
    document.addEventListener("pointermove", e => { ev = e; if (!r2) r2 = requestAnimationFrame(() => {
      r2 = 0; const n = ev.target && ev.target.closest ? ev.target.closest(PLACAS) : null; if (!n) return;
      const b = n.getBoundingClientRect();
      n.style.setProperty("--mx", ((ev.clientX - b.left) / b.width * 100).toFixed(1) + "%");
      n.style.setProperty("--my", ((ev.clientY - b.top) / b.height * 100).toFixed(1) + "%");
    }); }, {passive:true});
  }
})();

/* ---------- A+B) Ringue 3D ---------- */
const CDNS = [
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js",
  "https://unpkg.com/three@0.170.0/build/three.module.min.js"
];
const CORES = ["#8CD8FF", "#FF6B86", "#C4A8FF"];
const USOS = ["economia", "leveza", "foto", "bateria", "anos"];
const ROT = {economia:"PREÇO", leveza:"NO BOLSO", foto:"ZOOM", bateria:"BATERIA", anos:"DURAR ANOS"};
const ROPE = 300;                       // meio-lado do ringue, em mm de cena (o ringue é estilizado; os celulares, não)
const API = () => window.NOCAUTECEL;
const CANCELA = {cancelado:true};

const sec = document.getElementById("ringue3d");
if (sec) ringue(sec);

function temWebGL(){
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch(e){ return false; }
}

function ringue(sec){
  const palco = sec.querySelector(".r3d-palco"), canvas = sec.querySelector("canvas");
  const hud = sec.querySelector(".r3d-hud"), barras = sec.querySelector(".r3d-barras");
  const grito = sec.querySelector(".r3d-grito"), grito2 = sec.querySelector(".r3d-grito2");
  const carimbo = sec.querySelector(".r3d-carimbo"), flash = sec.querySelector(".r3d-flash");
  const aviso = sec.querySelector(".r3d-fallback"), vivo = document.getElementById("r3d-live");
  const B = n => sec.querySelector('[data-r3d="' + n + '"]');
  let T = null, pronto = false, carregando = false, visivel = false, rodando = false;
  let modo2d = false;
  try { modo2d = localStorage.getItem("nocautecel:r3d") === "2d"; } catch(e){}
  const webgl = temWebGL();
  if (!webgl) modo2d = true;

  let renderer, scene, camera, relogio = 0, ultimo = 0;
  let lutadores = [], montadoDe = "", usoDe = "", campeaoDe = null, lutaPendente = false, jaLutou = false;
  let token = 0, tweens = [], escalaTempo = 1, congelaAte = 0, tremor = 0, giro = false, vista = "frente";
  const cam = {theta:0, phi:1.18, r:700, alvo:{theta:0, phi:1.18, r:700}, y:82};
  let arrasto = null;
  let faiscas, ondas = [], luzImpacto, luzOuro, luzAura, cinto, regua, estrelas = [], pops = [];
  let cordas = [];
  const postes = [];
  function mostraRingue(v){ const vis = v !== "perfil"; postes.forEach(p => p.visible = vis); cordas.forEach(c => c.g.visible = vis); if (regua) regua.visible = vis; }

  /* ---- som sintetizado (Web Audio), desligado por padrão ---- */
  const som = {ligado:false, ctx:null,
    garante(){ if (!this.ctx){ const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); } if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); return this.ctx; },
    ruido(dur, freq, vol){
      const c = this.ctx; if (!c || !this.ligado) return;
      const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(freq, c.currentTime); f.frequency.exponentialRampToValueAtTime(120, c.currentTime + dur);
      const g = c.createGain(); g.gain.value = vol;
      s.connect(f).connect(g).connect(c.destination); s.start();
    },
    tom(freq, dur, vol, tipo, ate){
      const c = this.ctx; if (!c || !this.ligado) return;
      const o = c.createOscillator(), g = c.createGain(); o.type = tipo || "sine";
      o.frequency.setValueAtTime(freq, c.currentTime); if (ate) o.frequency.exponentialRampToValueAtTime(ate, c.currentTime + dur);
      g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur);
      o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
    },
    soco(f){ this.ruido(.16 + .08 * f, 2400, .55 * Math.min(1.4, f)); this.tom(110, .18, .5, "sine", 45); },
    sino(){ this.tom(880, 1.4, .22, "sine"); this.tom(1318, 1.1, .12, "sine"); this.tom(2220, .6, .05, "triangle"); },
    ko(){ this.tom(70, 1.2, .8, "sine", 28); this.ruido(.9, 900, .6); setTimeout(() => this.sino(), 350); }
  };

  /* ---- controles ---- */
  const marca = (n, v) => { const b = B(n); if (b) b.setAttribute("aria-pressed", v ? "true" : "false"); };
  sec.querySelector(".r3d-ctrl").addEventListener("click", ev => {
    const b = ev.target.closest("button[data-r3d]"); if (!b) return;
    const q = b.dataset.r3d;
    if (q === "modo"){ alternaModo(); return; }
    if (q === "som"){ som.ligado = !som.ligado; if (som.ligado) som.garante(); b.textContent = "Som: " + (som.ligado ? "ON" : "OFF"); marca("som", som.ligado); return; }
    if (q === "trocar"){
      const esc = document.getElementById("escolha");
      if (esc){ esc.open = true; esc.scrollIntoView({block:"start", behavior: reduzido ? "auto" : "smooth"}); const busca = esc.querySelector("input[type=search],input[type=text]"); if (busca) setTimeout(() => busca.focus({preventScroll:true}), 400); }
      return;
    }
    if (modo2d) return;
    if (q === "lutar"){ if (som.ligado) som.garante(); luta(); return; }
    if (q === "giro"){ giro = !giro; marca("giro", giro); liga(); return; }
    poeVista(q);
  });
  const rbox = sec.querySelector(".r3d-rounds");
  if (rbox) rbox.addEventListener("click", ev => {
    const b = ev.target.closest("button[data-uso]"); if (!b || modo2d || !pronto) return;
    rapido(b.dataset.uso);
  });

  function alternaModo(){
    modo2d = !modo2d;
    if (!webgl) modo2d = true;
    try { localStorage.setItem("nocautecel:r3d", modo2d ? "2d" : "3d"); } catch(e){}
    aplicaModo();
    if (!modo2d){ carrega(); liga(); }
  }
  function aplicaModo(){
    sec.classList.toggle("modo-2d", modo2d);
    const b = B("modo"); if (b){ b.textContent = modo2d ? "Ver em 3D" : "Ver em 2D"; b.setAttribute("aria-pressed", modo2d ? "true" : "false"); }
    if (!webgl){ aviso.hidden = false; aviso.innerHTML = 'Este aparelho não abriu o 3D (WebGL indisponível). A <a href="#pesagem">pesagem em escala</a> logo abaixo mostra as mesmas medidas.'; if (b) b.disabled = true; }
  }
  aplicaModo();

  /* ---- só carrega o Three.js quando o ringue chega perto da tela ---- */
  if ("IntersectionObserver" in window){
    new IntersectionObserver(es => es.forEach(e => {
      visivel = e.isIntersecting;
      if (visivel){ carrega(); liga(); if (pronto && lutaPendente && !reduzido){ lutaPendente = false; luta(); } }
    }), {rootMargin:"200px 0px"}).observe(palco);
  } else { visivel = true; carrega(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) liga(); });
  addEventListener("nocautecel:arena", ev => { placar(); sincroniza(ev.detail || {}); });
  function placar(){
    const el = document.getElementById("r3d-placar"), api = API();
    if (!el || !api) return;
    el.textContent = "";
    api.chaves().forEach((k, i) => {
      if (i){ const x = document.createElement("i"); x.textContent = "×"; x.setAttribute("aria-hidden", "true"); el.appendChild(x); }
      const s = document.createElement("span"); s.style.setProperty("--c", CORES[i]); s.textContent = api.aparelhos[k] ? (api.aparelhos[k].curto || api.aparelhos[k].nome) : k; el.appendChild(s);
    });
  }
  placar();

  async function carrega(){
    if (pronto || carregando || modo2d) return;
    carregando = true;
    for (const u of CDNS){ try { T = await import(u); break; } catch(e){} }
    if (!T){ carregando = false; aviso.hidden = false; aviso.innerHTML = 'Sem conexão com a biblioteca 3D agora. A <a href="#pesagem">pesagem em escala</a> logo abaixo mostra as mesmas medidas.'; return; }
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
    try { monta(); } catch(e){ console.warn("Ringue 3D:", e); aviso.hidden = false; aviso.textContent = "O 3D não abriu neste aparelho. Use a pesagem em escala logo abaixo."; carregando = false; return; }
    pronto = true; carregando = false;
    if (API() && API().rodada()) sincroniza({uso: API().rodada().uso, inicial:true});
    liga();
  }

  /* ---------- cena ---------- */
  function monta(){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer = new T.WebGLRenderer({canvas, antialias: dpr < 2, alpha:false, powerPreference:"high-performance"});
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    scene = new T.Scene();
    scene.background = new T.Color(0x07090D);
    scene.fog = new T.Fog(0x07090D, 1400, 2600);
    camera = new T.PerspectiveCamera(36, 1, 5, 5000);

    // reflexo dos metais: um "estúdio" mínimo, sem baixar HDR
    const pm = new T.PMREMGenerator(renderer), env = new T.Scene(), cubo = new T.BoxGeometry(1, 1, 1);
    env.add(new T.Mesh(new T.BoxGeometry(10, 10, 10), new T.MeshBasicMaterial({color:0x0c1016, side:T.BackSide})));
    [[0, 4.6, 0, 6, .2, 6, [4, 4, 4]], [-4.8, 1, 0, .2, 3, 5, [.55, .85, 1.2]], [4.8, 1, 0, .2, 3, 5, [1.3, .8, .45]], [0, 1.2, -4.8, 5, 2, .2, [1.1, .9, .5]], [0, .6, 4.8, 4, 1, .2, [.6, .6, .7]]]
      .forEach(([x, y, z, w, h, d, c]) => { const m = new T.Mesh(cubo, new T.MeshBasicMaterial({color:new T.Color().setRGB(c[0], c[1], c[2])})); m.position.set(x, y, z); m.scale.set(w, h, d); env.add(m); });
    scene.environment = pm.fromScene(env, .04).texture;
    if ("environmentIntensity" in scene) scene.environmentIntensity = .8;

    scene.add(new T.HemisphereLight(0x9fbfff, 0x080a0e, .55));
    const chave = new T.DirectionalLight(0xffffff, 1.1); chave.position.set(150, 600, 700); scene.add(chave);
    luzOuro = new T.SpotLight(0xD9B872, 0, 0, .28, .55, 0); luzOuro.position.set(0, 900, 120); scene.add(luzOuro, luzOuro.target);
    luzImpacto = new T.PointLight(0xffa040, 0, 520, 0); scene.add(luzImpacto);
    luzAura = new T.PointLight(0xffd27a, 0, 360, 0); scene.add(luzAura);

    montaRingue();
    faiscas = criaFaiscas(320);
    for (let i = 0; i < 6; i++){
      const m = new T.Mesh(new T.RingGeometry(.82, 1, 56), new T.MeshBasicMaterial({color:0xffc060, transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide}));
      m.visible = false; scene.add(m); ondas.push({m, t:0, dur:1, max:1});
    }
    cinto = criaCinturao(); cinto.visible = false; scene.add(cinto);
    regua = criaRegua(); scene.add(regua);
    for (let i = 0; i < 2; i++){
      const g = new T.Group();
      for (let s = 0; s < 5; s++){ const e = new T.Mesh(new T.OctahedronGeometry(5.5), new T.MeshStandardMaterial({color:0xFFD76A, emissive:0xB08A20, emissiveIntensity:1.2, metalness:.4, roughness:.3})); g.add(e); }
      g.visible = false; scene.add(g); estrelas.push(g);
    }

    // arrastar para girar 360°
    canvas.addEventListener("pointerdown", e => { arrasto = {x:e.clientX, y:e.clientY, id:e.pointerId, tipo:e.pointerType}; canvas.classList.add("pega"); });
    addEventListener("pointermove", e => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y; arrasto.x = e.clientX; arrasto.y = e.clientY;
      cam.alvo.theta -= dx * .008; cam.theta = cam.alvo.theta;
      if (arrasto.tipo === "mouse"){ cam.alvo.phi = Math.min(1.5, Math.max(.55, cam.alvo.phi - dy * .005)); cam.phi = cam.alvo.phi; }
      liga();
    }, {passive:true});
    const fim = () => { arrasto = null; canvas.classList.remove("pega"); };
    addEventListener("pointerup", fim); addEventListener("pointercancel", fim);
    canvas.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft"){ cam.alvo.theta += .3; liga(); } else if (e.key === "ArrowRight"){ cam.alvo.theta -= .3; liga(); }
    });

    new ResizeObserver(redimensiona).observe(palco);
    redimensiona();
  }

  function textura(w, h, desenha){
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    desenha(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  function montaRingue(){
    const L = ROPE * 2 + 90;
    const lona = textura(1024, 1024, (g, w, h) => {
      g.fillStyle = "#0D1117"; g.fillRect(0, 0, w, h);
      const rg = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * .6); rg.addColorStop(0, "#1A2230"); rg.addColorStop(1, "#080B10");
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(231,237,244,.10)"; g.lineWidth = 3; g.strokeRect(70, 70, w - 140, h - 140);
      g.strokeStyle = "rgba(0,229,255,.35)"; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, 210, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(217,184,114,.5)"; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2, 228, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "rgba(231,237,244,.10)"; g.font = '900 112px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("NOCAUTECEL", w / 2, h / 2);
      [["#8CD8FF", 0, 1], ["#FF6B86", 1, 1], ["#C4A8FF", 1, 0], ["#E7EDF4", 0, 0]].forEach(([c, x, y]) => {
        g.fillStyle = c; g.globalAlpha = .28; g.beginPath();
        const cx = x ? w : 0, cy = y ? h : 0, sx = x ? -1 : 1, sy = y ? -1 : 1;
        g.moveTo(cx, cy); g.lineTo(cx + sx * 190, cy); g.lineTo(cx, cy + sy * 190); g.fill(); g.globalAlpha = 1;
      });
    });
    const saia = textura(512, 64, (g, w, h) => {
      g.fillStyle = "#0A0D12"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#B3122E"; g.fillRect(0, 6, w, 8); g.fillStyle = "#D9B872"; g.fillRect(0, h - 12, w, 4);
      g.fillStyle = "rgba(231,237,244,.55)"; g.font = '800 26px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("NOCAUTECEL · O CINTURÃO É DE QUEM TEM FICHA", w / 2, h / 2 + 2);
    });
    const mSaia = new T.MeshStandardMaterial({map:saia, roughness:.8});
    const mLona = new T.MeshStandardMaterial({map:lona, roughness:.92, metalness:0});
    const base = new T.Mesh(new T.BoxGeometry(L, 46, L), [mSaia, mSaia, mLona, mSaia, mSaia, mSaia]);
    base.position.y = -23; scene.add(base);
    const chao = new T.Mesh(new T.CircleGeometry(1500, 48), new T.MeshStandardMaterial({color:0x06080b, roughness:1}));
    chao.rotation.x = -Math.PI / 2; chao.position.y = -46; scene.add(chao);

    const P = ROPE + 12, metal = new T.MeshStandardMaterial({color:0xb9c3cf, metalness:1, roughness:.25});
    const quinas = [[-P, P, "#8CD8FF"], [P, P, "#FF6B86"], [P, -P, "#C4A8FF"], [-P, -P, "#E7EDF4"]];
    quinas.forEach(([x, z, c]) => {
      const poste = new T.Mesh(new T.CylinderGeometry(8, 9, 190, 16), metal); poste.position.set(x, 95, z); scene.add(poste); postes.push(poste);
      const pad = new T.Mesh(new T.BoxGeometry(24, 150, 24), new T.MeshStandardMaterial({color:c, roughness:.5, emissive:c, emissiveIntensity:.18}));
      pad.position.set(x * .985, 100, z * .985); scene.add(pad); postes.push(pad);
    });
    const cor = [0xE0263F, 0xD9B872, 0xE0263F];
    [[0, P], [P, 0], [0, -P], [-P, 0]].forEach(([x, z], lado) => {
      const g = new T.Group(); g.position.set(x, 0, z);
      [62, 106, 150].forEach((y, i) => {
        const c = new T.Mesh(new T.CylinderGeometry(i === 1 ? 3.6 : 3, i === 1 ? 3.6 : 3, P * 2, 10), new T.MeshStandardMaterial({color:cor[i], roughness:.35, metalness:i === 1 ? .8 : .2, emissive:cor[i], emissiveIntensity:.12}));
        c.rotation.z = Math.PI / 2; if (lado % 2) c.rotation.y = Math.PI / 2;
        c.position.y = y; g.add(c);
      });
      scene.add(g); cordas.push({g, x, z, t:9, eixo: lado % 2 ? "x" : "z", sinal: lado === 0 || lado === 1 ? 1 : -1});
    });
  }

  function criaRegua(){
    const tex = textura(96, 1024, (g, w, h) => {
      g.fillStyle = "rgba(7,9,13,.82)"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#B7C2CE"; g.fillStyle = "#E7EDF4"; g.font = '600 30px "Chivo Mono", monospace'; g.textBaseline = "middle";
      for (let mm = 0; mm <= 180; mm += 5){
        const y = h - (mm / 180) * h, maior = mm % 10 === 0;
        g.lineWidth = maior ? 3 : 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(maior ? 34 : 18, y); g.stroke();
        if (mm % 20 === 0 && mm > 0 && mm < 180) g.fillText(String(mm), 40, y);
      }
      g.fillStyle = "#00E5FF"; g.fillText("mm", 34, 24);
    });
    const m = new T.Mesh(new T.PlaneGeometry(20, 180), new T.MeshBasicMaterial({map:tex, transparent:true}));
    m.position.y = 90; return m;
  }

  function forma(w, h, r){
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function placa(w, h, r){
    const g = new T.ShapeGeometry(forma(w, h, r), 10), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
    return g;
  }

  function desenhaTela(f, info){
    const a = f.a, W = 512, H = Math.round(512 * a.alt / a.larg), cor = CORES[f.i];
    const c = f.telaCanvas || document.createElement("canvas"); c.width = W; c.height = H; f.telaCanvas = c;
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0b1018"); bg.addColorStop(1, "#05070a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, H * .34, 10, W / 2, H * .34, W * .9); glow.addColorStop(0, cor + "55"); glow.addColorStop(1, "transparent");
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = "#000"; g.beginPath(); g.arc(W / 2, 40, 13, 0, Math.PI * 2); g.fill();          // câmera frontal genérica
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = "#B7C2CE"; g.font = '600 30px "Chivo Mono", monospace'; g.fillText(String(a.marca).toUpperCase(), W / 2, 120);
    g.fillStyle = cor; g.font = '900 ' + (String(a.sigla).length > 5 ? 120 : 150) + 'px "Big Shoulders Display", Impact, sans-serif';
    g.fillText(a.sigla, W / 2, H * .30);
    g.fillStyle = "#E7EDF4"; g.font = '800 46px "Big Shoulders Display", Impact, sans-serif'; quebra(g, a.nome, W / 2, H * .30 + 62, W - 60, 48);
    const linhas = [
      fmtN(a.alt) + " × " + fmtN(a.larg) + " × " + fmtN(a.esp) + " mm",
      a.peso == null ? "peso não consta" : a.peso + " g",
      a.bateria == null ? (a.batNota || "mAh não consta") : fmtN(a.bateria) + " mAh",
      a.zoom ? a.zoom + "x zoom óptico" : (a.zoom === 0 ? "sem teleobjetiva" : "zoom não consta")
    ];
    g.font = '500 30px "Chivo Mono", monospace'; g.fillStyle = "#B7C2CE";
    linhas.forEach((t, i) => g.fillText(t, W / 2, H * .56 + i * 44));
    g.fillStyle = "#E7EDF4"; g.font = '700 32px "Chivo Mono", monospace';
    quebra(g, info.preco, W / 2, H * .56 + 4 * 44 + 18, W - 50, 36);
    // placar de rounds e cinturão
    const yb = H - 150;
    g.fillStyle = "rgba(231,237,244,.08)"; g.fillRect(40, yb, W - 80, 70);
    g.fillStyle = cor; g.font = '800 44px "Big Shoulders Display", Impact, sans-serif'; g.fillText("ROUNDS " + info.vit + "/" + info.total, W / 2, yb + 50);
    if (info.campeao){
      const ouro = g.createLinearGradient(0, H - 70, 0, H - 20); ouro.addColorStop(0, "#F3DC97"); ouro.addColorStop(1, "#9C8250");
      g.fillStyle = ouro; g.fillRect(70, H - 72, W - 140, 50);
      g.fillStyle = "#241C0E"; g.font = '900 38px "Big Shoulders Display", Impact, sans-serif'; g.fillText("CINTURÃO", W / 2, H - 33);
    }
    if (f.telaTex) f.telaTex.needsUpdate = true;
  }
  function quebra(g, t, x, y, larg, lh){
    const ps = String(t).split(" "); let l = "", n = 0;
    for (const p of ps){ const tt = l ? l + " " + p : p; if (g.measureText(tt).width > larg && l){ g.fillText(l, x, y + n * lh); l = p; n++; if (n > 1) return; } else l = tt; }
    g.fillText(l, x, y + n * lh);
  }
  const fmtN = n => n == null ? "?" : Number(n).toLocaleString("pt-BR");

  function criaCelular(k, i){
    const a = API().aparelhos[k], alt = a.alt, larg = a.larg, esp = a.esp;
    const raio = Math.min(larg * .14, 12), bev = Math.min(1.4, esp * .18);
    const corpo = new T.Group();
    const cor = new T.Color(CORES[i]);
    const mMoldura = new T.MeshStandardMaterial({color:new T.Color(0xc9d1db).lerp(cor, .35), metalness:1, roughness:.26, emissive:0x000000});
    const geo = new T.ExtrudeGeometry(forma(larg - 2 * bev, alt - 2 * bev, Math.max(1, raio - bev)), {depth:Math.max(.2, esp - 2 * bev), bevelEnabled:true, bevelThickness:bev, bevelSize:bev, bevelSegments:3, curveSegments:10});
    geo.translate(0, 0, -Math.max(.2, esp - 2 * bev) / 2);
    const molde = new T.Mesh(geo, mMoldura); corpo.add(molde);
    const f = {k, i, a, alt, larg, esp, corpo};
    desenhaTela(f, {preco:"", vit:0, total:0});
    f.telaTex = new T.CanvasTexture(f.telaCanvas); f.telaTex.colorSpace = T.SRGBColorSpace; f.telaTex.anisotropy = 4;
    f.mTela = new T.MeshStandardMaterial({map:f.telaTex, emissiveMap:f.telaTex, emissive:0xffffff, emissiveIntensity:.95, roughness:.12, metalness:0});
    const tela = new T.Mesh(placa(larg - 3, alt - 3, Math.max(1, raio - 1.5)), f.mTela); tela.position.z = esp / 2 + .12; corpo.add(tela);
    const mCostas = new T.MeshStandardMaterial({color:new T.Color(0x111319).lerp(cor, .22), metalness:.35, roughness:.18});
    const costas = new T.Mesh(placa(larg - 3, alt - 3, Math.max(1, raio - 1.5)), mCostas); costas.position.z = -esp / 2 - .12; costas.rotation.y = Math.PI; corpo.add(costas);
    // módulo de câmera genérico (não reproduz o desenho real do aparelho)
    const iw = larg * .38, ih = larg * .42;
    const ilha = new T.Mesh(new T.ExtrudeGeometry(forma(iw, ih, iw * .22), {depth:1.4, bevelEnabled:true, bevelThickness:.5, bevelSize:.5, bevelSegments:2}), new T.MeshStandardMaterial({color:0x1a1d24, metalness:.6, roughness:.3}));
    ilha.rotation.y = Math.PI; ilha.position.set(larg / 2 - iw / 2 - 5, alt / 2 - ih / 2 - 6, -esp / 2 - .2); corpo.add(ilha);
    const mLente = new T.MeshStandardMaterial({color:0x05060a, metalness:.5, roughness:.05}), mAnel = new T.MeshStandardMaterial({color:0xd0d6de, metalness:1, roughness:.2});
    [[-.22, .2], [-.22, -.22], [.22, .0]].forEach(([dx, dy], j) => {
      if (j === 2 && !a.zoom) return;
      const rr = iw * .17, l = new T.Mesh(new T.CylinderGeometry(rr, rr, 2.6, 24), mLente);
      l.rotation.x = Math.PI / 2; l.position.set(ilha.position.x - dx * iw, ilha.position.y + dy * ih, -esp / 2 - 2.4); corpo.add(l);
      const an = new T.Mesh(new T.TorusGeometry(rr, .7, 8, 24), mAnel); an.position.copy(l.position); an.position.z -= 1.3; corpo.add(an);
    });
    corpo.position.y = alt / 2;
    const body = new T.Group(); body.add(corpo);
    const root = new T.Group(); root.add(body); scene.add(root);
    const sombra = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({map:texSombra(), transparent:true, depthWrite:false, opacity:.85}));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = .6; scene.add(sombra);
    const spot = new T.SpotLight(CORES[i], 2.4, 0, .34, .7, 0); spot.position.set(0, 760, 160); scene.add(spot, spot.target);
    Object.assign(f, {root, body, sombra, spot, mMoldura, base:new T.Vector3(), canto:new T.Vector3(), off:new T.Vector3(), linha:new T.Vector3(),
      yaw:0, yawAlvo:0, yawLuta:0, spin:0, lift:0, tiltX:0, tiltZ:0, lean:0, hp:100, caido:false, respira:true, choque:0});
    return f;
  }
  let _sombra = null;
  function texSombra(){
    if (_sombra) return _sombra;
    _sombra = textura(128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); r.addColorStop(0, "rgba(0,0,0,.85)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    return _sombra;
  }

  function criaCinturao(){
    const g = new T.Group();
    const couro = new T.MeshStandardMaterial({color:0x17120b, roughness:.55, metalness:.25, side:T.DoubleSide});
    const ouro = new T.MeshStandardMaterial({color:0xE9CB78, metalness:1, roughness:.2, emissive:0x3a2a08});
    g.add(new T.Mesh(new T.CylinderGeometry(1, 1, .34, 56, 1, true), couro));
    [-.17, .17].forEach(y => { const t = new T.Mesh(new T.TorusGeometry(1.005, .022, 8, 72), ouro); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); });
    const frente = new T.Group();
    const pl = new T.Mesh(new T.CylinderGeometry(.46, .46, .09, 8), ouro); pl.rotation.x = Math.PI / 2; pl.rotation.y = Math.PI / 8; pl.position.z = 1.03; frente.add(pl);
    const miolo = new T.Mesh(new T.CylinderGeometry(.29, .29, .1, 40), new T.MeshStandardMaterial({color:0xC0182F, metalness:.7, roughness:.25, emissive:0x2a0006})); miolo.rotation.x = Math.PI / 2; miolo.position.z = 1.07; frente.add(miolo);
    const estrela = new T.Mesh(new T.OctahedronGeometry(.14), ouro); estrela.scale.z = .35; estrela.position.z = 1.13; frente.add(estrela);
    g.add(frente);
    [-1, 1].forEach(s => { const p = new T.Group(); p.rotation.y = s * .95; const m = new T.Mesh(new T.CylinderGeometry(.2, .2, .07, 6), ouro); m.rotation.x = Math.PI / 2; m.position.z = 1.02; p.add(m); g.add(p); });
    return g;
  }

  function criaFaiscas(n){
    const pos = new Float32Array(n * 3).fill(-9999), col = new Float32Array(n * 3), vel = new Float32Array(n * 3), cor0 = new Float32Array(n * 3), vida = new Float32Array(n), vida0 = new Float32Array(n), sobe = new Uint8Array(n);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    const sprite = textura(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.35, "rgba(255,220,160,.8)"); r.addColorStop(1, "rgba(255,120,0,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    const pts = new T.Points(geo, new T.PointsMaterial({size:9, map:sprite, vertexColors:true, transparent:true, depthWrite:false, blending:T.AdditiveBlending, sizeAttenuation:true}));
    pts.frustumCulled = false; scene.add(pts);
    let prox = 0;
    return {
      solta(p, qtd, paleta, subir){
        for (let j = 0; j < qtd; j++){
          const i = prox; prox = (prox + 1) % n;
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          const v = subir ? 60 + Math.random() * 120 : 180 + Math.random() * 420, th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI;
          vel[i * 3] = Math.cos(th) * Math.sin(ph) * v * (subir ? .4 : 1); vel[i * 3 + 1] = subir ? v : Math.abs(Math.cos(ph)) * v * .9 + 80; vel[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * v * (subir ? .4 : 1);
          const c = paleta[(Math.random() * paleta.length) | 0];
          cor0[i * 3] = c[0]; cor0[i * 3 + 1] = c[1]; cor0[i * 3 + 2] = c[2];
          vida[i] = vida0[i] = (subir ? .7 : .45) + Math.random() * .5; sobe[i] = subir ? 1 : 0;
        }
      },
      passo(dt){
        let algum = false;
        for (let i = 0; i < n; i++){
          if (vida[i] <= 0) continue;
          algum = true; vida[i] -= dt;
          if (vida[i] <= 0){ pos[i * 3 + 1] = -9999; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
          if (!sobe[i]) vel[i * 3 + 1] -= 900 * dt;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          if (pos[i * 3 + 1] < 1){ pos[i * 3 + 1] = 1; vel[i * 3 + 1] *= -.35; vel[i * 3] *= .6; vel[i * 3 + 2] *= .6; }
          const k = vida[i] / vida0[i];
          col[i * 3] = cor0[i * 3] * k; col[i * 3 + 1] = cor0[i * 3 + 1] * k; col[i * 3 + 2] = cor0[i * 3 + 2] * k;
        }
        if (algum){ geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
        return algum;
      }
    };
  }

  /* ---------- montar os lutadores conforme a arena do comparador ---------- */
  function reconstroi(){
    lutadores.forEach(f => { scene.remove(f.root, f.sombra, f.spot, f.spot.target); f.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (f.telaTex) f.telaTex.dispose(); });
    const ch = API().chaves().filter(k => API().aparelhos[k]);
    lutadores = ch.map((k, i) => criaCelular(k, i));
    const n = lutadores.length;
    const P = ROPE + 12;
    const retrato = (palco.clientWidth || 800) < (palco.clientHeight || 450) * 1.05;   // celular em pé: lutadores mais juntos
    const bases = n === 2 ? (retrato ? [[-88, 40], [88, 40]] : [[-120, 40], [120, 40]])
      : (retrato ? [[-98, 70], [98, 70], [0, -85]] : [[-150, 75], [150, 75], [0, -110]]);
    // Celular em pé: cantos mais perto do centro, para os lutadores caberem no quadro durante o "Lutar!".
    const cx0 = retrato ? 175 : P - 55, cz0 = retrato ? 150 : P - 55;
    const cantos = [[-cx0, cz0], [cx0, cz0], [cx0, -cz0]];
    lutadores.forEach((f, i) => {
      f.base.set(bases[i][0], 0, bases[i][1]);
      f.canto.set(cantos[i][0] - bases[i][0], 0, cantos[i][1] - bases[i][1]);
      f.linha.set((i - (n - 1) / 2) * 150 - bases[i][0], 0, 40 - bases[i][1]);
    });
    const cx = lutadores.reduce((s, f) => s + f.base.x, 0) / n, cz = lutadores.reduce((s, f) => s + f.base.z, 0) / n;
    lutadores.forEach(f => { f.yawLuta = Math.atan2(cx - f.base.x, cz - f.base.z) * .5; f.yawAlvo = f.yaw = f.yawLuta; f.lean = .12; });
    const maxX = Math.max(...lutadores.map(f => Math.abs(f.base.x) + f.larg)) + 40;
    regua.position.set(-maxX - 18, 90, 40);
    montadoDe = ch.join(); usoDe = API().rodada() ? API().rodada().uso : "";
    // barras de vida
    barras.textContent = "";
    barras.style.setProperty("--n", n);
    lutadores.forEach((f, i) => {
      const d = document.createElement("div");
      d.className = "r3d-barra s" + i + (n === 2 && i === 1 ? " dir" : "");
      d.style.setProperty("--c", CORES[i]);
      d.innerHTML = '<b></b><span class="r3d-vida"><u></u><i></i></span>';
      d.querySelector("b").textContent = f.a.curto || f.a.nome;
      barras.appendChild(d); f.barra = d;
    });
    atualizaTelas();
    canvas.setAttribute("aria-label", "Ringue 3D com " + lutadores.map(f => f.a.nome + " (" + fmtN(f.a.alt) + " × " + fmtN(f.a.larg) + " × " + fmtN(f.a.esp) + " mm)").join(", ") + ", em escala real entre si.");
    rboxAtualiza();
    enquadra();
    poseInicial();
  }

  function rboxAtualiza(){
    if (!rbox) return;
    const R = calculaRounds();
    rbox.querySelectorAll("button[data-uso]").forEach(b => {
      const rd = R.rounds.find(x => x.uso === b.dataset.uso), s = b.querySelector("small");
      if (!s) return;
      s.textContent = !rd ? "" : rd.tipo === "golpe" ? "golpe do " + API().aparelhos[rd.att].curto : rd.tipo === "empate" ? "empate" : "sem dado comparável";
    });
  }

  function atualizaTelas(){
    const R = calculaRounds(), camp = campeao(R);
    lutadores.forEach(f => desenhaTela(f, {preco:API().precoTxt(f.k), vit:R.vit[f.k] || 0, total:R.rounds.length, campeao:f.k === camp}));
  }

  function calculaRounds(){
    const api = API(), ch = lutadores.map(f => f.k), out = [], vit = {};
    ch.forEach(k => vit[k] = 0);
    for (const uso of USOS){
      const c = api.criterios[uso]; if (!c) continue;
      let r; try { r = api.calcula(uso, []); } catch(e){ continue; }
      const rot = ROT[uso] || c.curto.toUpperCase();
      const comDado = ch.filter(k => r.valor(k) != null);
      if (r.semPreco || !comDado.length){ out.push({uso, rot, tipo:r.empatePreco ? "empate" : "sem-dado", a:ch[0], b:ch[1], texto:r.empatePreco ? "EMPATE NO PREÇO" : uso === "economia" ? "SEM PREÇO RECENTE COMPARÁVEL" : "SEM DADO NA FICHA"}); continue; }
      const ord = comDado.slice().sort((x, y) => c.menorGanha ? r.valor(x) - r.valor(y) : r.valor(y) - r.valor(x));
      const att = ord[0];
      if (ord.length >= 2 && r.valor(ord[1]) === r.valor(att)){ out.push({uso, rot, tipo:"empate", a:att, b:ord[1], texto:"EMPATE: " + textoValor(uso, r.valor(att))}); continue; }
      let tgt = ord[ord.length - 1], semAlvo = false;
      if (tgt === att){ tgt = ch.find(k => k !== att); semAlvo = true; }
      const va = r.valor(att), vt = semAlvo ? null : r.valor(tgt);
      const rel = vt == null ? .5 : Math.abs(va - vt) / Math.max(Math.abs(va), Math.abs(vt), 1);
      const dano = Math.round(14 + 20 * Math.min(1, rel * (uso === "anos" ? 40 : 2)));
      vit[att]++;
      out.push({uso, rot, tipo:"golpe", att, tgt, dano, texto:textoGolpe(uso, va, vt)});
    }
    return {rounds:out, vit};
  }
  const ano = v => new Date(v).getFullYear();
  function textoValor(uso, v){
    return uso === "economia" ? API().brl(v) : uso === "leveza" ? v + " g" : uso === "foto" ? (v ? v + "x" : "sem tele") : uso === "bateria" ? fmtN(v) + " mAh" : "até " + ano(v);
  }
  function textoGolpe(uso, va, vt){
    if (vt == null) return ROT[uso] + " " + textoValor(uso, va) + " · RIVAL SEM DADO";
    if (uso === "economia") return "PREÇO CRÍTICO! " + API().brl(vt - va) + " MAIS BARATO";
    return ROT[uso] + " " + textoValor(uso, va) + " × " + textoValor(uso, vt);
  }
  function campeao(R){
    const rd = API().rodada();
    if (rd && !rd.semPreco && rd.campeao && rd.valor(rd.campeao) != null && lutadores.some(f => f.k === rd.campeao)) return rd.campeao;
    let best = null; lutadores.forEach(f => { if (best == null || (R.vit[f.k] || 0) > (R.vit[best] || 0)) best = f.k; });
    return best;
  }

  /* ---------- poses e câmera ---------- */
  function enquadra(){
    if (!camera) return;
    const w = palco.clientWidth || 800, h = palco.clientHeight || 450, asp = w / h;
    const vt = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), ht = vt * asp;
    // Enquadra também os cantos, de onde os lutadores saem no "Lutar!", e a linha da vista de espessura.
    const alcance = f => vista === "perfil"
      ? Math.abs(f.base.x + f.linha.x) + f.larg * .75
      : Math.max(Math.abs(f.base.x), Math.abs(f.base.x + f.canto.x)) + f.larg * .75;
    const meia = Math.max(...lutadores.map(alcance), 120) + 70;
    const base = Math.max(meia / ht, 230 / vt);
    const r = vista === "frente" || vista === "costas" ? base : vista === "perfil" ? base * (asp < 1 ? .9 : .82) : base;
    cam.alvo.r = Math.min(1700, Math.max(430, r));
  }
  function redimensiona(){
    if (!renderer) return;
    const w = palco.clientWidth, h = palco.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    enquadra(); liga();
  }
  function poeVista(v){
    vista = v;
    mostraRingue(v);   // vista de espessura: sem postes nem cordas na frente
    ["frente", "costas", "perfil"].forEach(n => marca(n, n === v));
    if (!lutadores.length) return;
    if (v === "frente"){ cam.alvo.theta = 0; cam.alvo.phi = 1.18; }
    if (v === "costas"){ cam.alvo.theta = Math.PI; cam.alvo.phi = 1.2; }
    if (v === "perfil"){ cam.alvo.theta = 0; cam.alvo.phi = 1.42; }
    // ângulo atual mais próximo, para não dar volta inteira
    const d = cam.alvo.theta - cam.theta; cam.alvo.theta = cam.theta + Math.atan2(Math.sin(d), Math.cos(d));
    enquadra();
    const emLuta = tweens.length > 0;
    lutadores.forEach(f => {
      if (v === "perfil"){ f.yawAlvo = Math.PI / 2; f.lean = 0; }
      else if (v === "costas"){ f.yawAlvo = Math.PI + f.yawLuta * .3; f.lean = .08; }
      else { f.yawAlvo = f.yawLuta; f.lean = .12; }
    });
    if (!emLuta && v === "perfil"){ cancela(); lutadores.forEach(f => { f.caido = false; f.tiltX = f.tiltZ = f.lift = 0; }); estrelas.forEach(s => s.visible = false); tween(500, p => lutadores.forEach(f => f.off.lerp(f.linha, p)), sai).catch(() => {}); }
    else if (!emLuta && !lutadores.some(f => f.caido)) tween(500, p => lutadores.forEach(f => f.off.lerp(new T.Vector3(), p)), sai).catch(() => {});
    liga();
  }
  function poseInicial(){
    lutadores.forEach(f => { f.off.set(0, 0, 0); f.caido = false; f.tiltX = f.tiltZ = f.lift = f.spin = 0; f.hp = 100; f.mMoldura.emissive.setHex(0); });
    estrelas.forEach(s => s.visible = false);
    carimbo.classList.remove("vai");
    barrasVida();
    poeCinto(campeao(calculaRounds()), false);
  }
  function poeCinto(k, desce){
    const f = lutadores.find(x => x.k === k);
    if (!f){ cinto.visible = false; luzOuro.intensity = 0; return; }
    cinto.userData.f = f; cinto.visible = true;
    cinto.scale.setScalar(f.larg * .56);
    cinto.userData.y = desce ? f.alt + 420 : f.alt + 46;
    lutadores.forEach(x => { x.spot.intensity = x === f ? 1.2 : 1.6; });
    luzOuro.intensity = 7;
  }

  /* ---------- motor de animação ---------- */
  const sai = x => 1 - Math.pow(1 - x, 3), entra = x => x * x, volta = x => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  function tween(dur, fn, ease){
    const meu = token;
    return new Promise((res, rej) => { tweens.push({t:0, dur, fn, ease:ease || (x => x), res, rej, meu}); liga(); });
  }
  const espera = ms => tween(ms, () => {});
  function cancela(){ token++; escalaTempo = 1; luzAura.intensity = 0; }
  const vivoTxt = t => { if (vivo) vivo.textContent = t; };

  function grita(t, extra){
    const el = extra ? grito2 : grito;
    el.textContent = t; el.classList.remove("vai"); void el.offsetWidth; el.classList.add("vai");
  }
  function barrasVida(){
    lutadores.forEach(f => {
      if (!f.barra) return;
      f.barra.querySelector("i").style.width = f.hp + "%";
      f.barra.querySelector("u").style.width = f.hp + "%";
      f.barra.classList.toggle("ko", f.hp <= 0);
    });
  }
  function projeta(v){
    const p = v.clone().project(camera);
    return {x:(p.x * .5 + .5) * palco.clientWidth, y:(-p.y * .5 + .5) * palco.clientHeight};
  }
  function popup(p, txt, i){
    const el = document.createElement("span"); el.className = "r3d-pop"; el.style.setProperty("--c", CORES[i] || "#D9B872"); el.textContent = txt;
    hud.appendChild(el); pops.push({el, p:p.clone(), t:0, dur:1500});
  }
  function pisca(p){
    const s = projeta(p); flash.style.setProperty("--fx", s.x + "px"); flash.style.setProperty("--fy", s.y + "px");
    flash.classList.remove("vai"); void flash.offsetWidth; flash.classList.add("vai");
  }
  function onda(p, cor, max){
    const o = ondas.find(x => !x.m.visible) || ondas[0];
    o.m.visible = true; o.m.position.copy(p); o.m.material.color.set(cor); o.t = 0; o.dur = 520; o.max = max;
  }
  const FOGO = [[1, .55, .1], [1, .8, .3], [1, .35, .05], [1, .95, .7]];
  function impacto(p, forca, corAtacante){
    if (!reduzido){ congelaAte = relogio + 60 * Math.min(2, forca); tremor = Math.max(tremor, 16 * forca); }
    onda(p, 0xFFB347, 150 * forca); onda(p, corAtacante, 95 * forca);
    const c = new T.Color(corAtacante);
    faiscas.solta(p, Math.round(46 * forca), FOGO.concat([[c.r, c.g, c.b]]));
    luzImpacto.position.copy(p); luzImpacto.intensity = 9 * forca;
    pisca(p); som.soco(forca);
  }
  const posAtual = f => new T.Vector3(f.base.x + f.off.x, 0, f.base.z + f.off.z);

  async function ataque(A, Alvo, golpe, o){
    const forca = o.forca || 1;
    const pa = posAtual(A), pt = posAtual(Alvo), dir = pt.clone().sub(pa); dir.y = 0;
    const dist = dir.length(); dir.normalize();
    const contato = Math.max(0, dist - (A.larg + Alvo.larg) * .42 - 4);
    const o0 = A.off.clone();
    A.respira = Alvo.respira = false;
    A.yawAlvo = Math.atan2(dir.x, dir.z) * .8;
    await tween(170 * (o.lento || 1), p => { A.off.copy(o0).addScaledVector(dir, -28 * p); A.tiltX = -.25 * p; A.lift = golpe === "voadora" ? 6 * p : 0; }, sai);
    const o1 = A.off.clone(), lado = dir.x >= 0 ? -1 : 1;
    await tween((golpe === "voadora" ? 280 : golpe === "gancho" ? 220 : 150) * (o.lento || 1), p => {
      A.off.copy(o1).addScaledVector(dir, (contato + 28) * p);
      A.tiltX = -.25 + .75 * p;
      if (golpe === "gancho"){ A.spin = Math.PI * 2 * p; A.lift = Math.sin(p * Math.PI) * 36 + 30 * p; }
      if (golpe === "voadora"){ A.lift = Math.sin(p * Math.PI) * 120 + 20 * p; A.tiltZ = 1.2 * p * lado; }
    }, entra);
    const imp = posAtual(Alvo).addScaledVector(dir, -Alvo.larg * .3); imp.y = Math.min(A.alt, Alvo.alt) * .62 + A.lift * .5;
    impacto(imp, forca, CORES[A.i]);
    Alvo.hp = Math.max(0, Alvo.hp - (o.dano || 0)); barrasVida();
    if (o.texto) popup(imp.clone().add(new T.Vector3(0, 40, 0)), o.texto + (o.dano ? " · −" + o.dano + "%" : ""), A.i);
    Alvo.choque = 1;
    // empurrão até as cordas, com rebote
    const tS = Alvo.off.clone(), destino = tS.clone().addScaledVector(dir, 95 * forca);
    const lim = ROPE - 34, mundo = Alvo.base.clone().add(destino);
    let corda = null;
    if (Math.abs(mundo.x) > lim){ corda = cordas.find(c => c.eixo === "x" && Math.sign(c.x) === Math.sign(mundo.x)); destino.x = Math.sign(mundo.x) * lim - Alvo.base.x; }
    if (Math.abs(mundo.z) > lim){ corda = cordas.find(c => c.eixo === "z" && Math.sign(c.z) === Math.sign(mundo.z)); destino.z = Math.sign(mundo.z) * lim - Alvo.base.z; }
    const aI = A.off.clone(), aL = A.lift, aZ = A.tiltZ;
    await Promise.all([
      tween(380 * (o.lento || 1), p => { Alvo.off.lerpVectors(tS, destino, sai(p)); Alvo.tiltX = -.55 * Math.sin(p * Math.PI); Alvo.tiltZ = .3 * Math.sin(p * Math.PI * 2) * lado; Alvo.lift = Math.sin(p * Math.PI) * 18 * forca; }),
      tween(400 * (o.lento || 1), p => { A.off.lerpVectors(aI, o0, p); A.lift = aL * (1 - p); A.tiltZ = aZ * (1 - p); A.tiltX = .5 * (1 - p); if (golpe === "gancho") A.spin = Math.PI * 2; }, sai)
    ]);
    A.spin = 0;
    if (o.ko) return {dir};
    if (corda){ corda.t = 0; som.tom(70, .25, .3, "sine", 40); }
    const volta1 = destino.clone().lerp(tS, corda ? .9 : .4);
    await tween(corda ? 320 : 260, p => { Alvo.off.lerpVectors(destino, volta1, corda ? volta(p) : sai(p)); Alvo.tiltX = corda ? .25 * Math.sin(p * Math.PI) : 0; Alvo.tiltZ = 0; Alvo.lift = 0; });
    await tween(260, p => Alvo.off.lerpVectors(volta1, tS, sai(p)));
    A.yawAlvo = A.yawLuta; A.respira = Alvo.respira = true;
    return {dir};
  }

  async function choqueMutuo(A, Bf, texto){
    const pa = posAtual(A), pb = posAtual(Bf), meio = pa.clone().lerp(pb, .5);
    const oa = A.off.clone(), ob = Bf.off.clone();
    const da = meio.clone().sub(pa).setLength(Math.max(0, pa.distanceTo(meio) - A.larg * .55)), db = meio.clone().sub(pb).setLength(Math.max(0, pb.distanceTo(meio) - Bf.larg * .55));
    await tween(220, p => { A.off.copy(oa).addScaledVector(da, p); Bf.off.copy(ob).addScaledVector(db, p); A.tiltX = Bf.tiltX = .5 * p; }, entra);
    meio.y = Math.min(A.alt, Bf.alt) * .6; impacto(meio, .8, "#E7EDF4"); popup(meio.clone().add(new T.Vector3(0, 40, 0)), texto, -1);
    await tween(420, p => { A.off.copy(oa).addScaledVector(da, 1 - sai(p)); Bf.off.copy(ob).addScaledVector(db, 1 - sai(p)); A.tiltX = Bf.tiltX = .5 * (1 - p) - .2 * Math.sin(p * Math.PI); });
  }

  const GOLPES = ["investida", "gancho", "voadora"];
  async function round(rd, n){
    const F = k => lutadores.find(f => f.k === k);
    grita((n != null ? "ROUND " + (n + 1) + " · " : "") + rd.rot);
    await espera(620);
    if (rd.tipo === "sem-dado"){ popup(new T.Vector3(0, 150, 40), rd.texto, -1); await espera(900); return null; }
    if (rd.tipo === "empate"){ await choqueMutuo(F(rd.a), F(rd.b), rd.texto); await espera(250); return null; }
    await ataque(F(rd.att), F(rd.tgt), GOLPES[(n || 0) % 3], {dano:rd.dano, texto:rd.texto});
    return rd;
  }

  async function luta(){
    if (!pronto || !lutadores.length) return;
    cancela();
    const meu = token;
    jaLutou = true;
    if (vista !== "frente") poeVista("frente");
    try {
      poseInicial(); cinto.visible = false; luzOuro.intensity = 0; sec.dataset.fase = "luta";
      lutadores.forEach(f => { f.off.copy(f.canto); f.yawAlvo = f.yawLuta; f.respira = false; f.spot.intensity = 2.4; });
      const R = calculaRounds(), camp = campeao(R);
      grita("GONGO!"); som.sino();
      await tween(950, p => lutadores.forEach(f => { f.off.copy(f.canto).multiplyScalar(1 - p); f.lift = Math.abs(Math.sin(p * Math.PI * 3)) * 14 * (1 - p); f.lean = .25 * p; }), sai);
      grita("ENCARADA");
      await tween(1150, p => lutadores.forEach((f, i) => { const a = p * Math.PI * 2 + i * 2.1, env = Math.sin(p * Math.PI); f.off.set(Math.cos(a) * 16 * env, 0, Math.sin(a) * 10 * env); f.tiltZ = Math.sin(p * Math.PI * 4) * .06; }));
      lutadores.forEach(f => { f.respira = true; f.tiltZ = 0; });
      let anterior = null;
      for (let n = 0; n < R.rounds.length; n++){
        const rd = R.rounds[n];
        if (rd.tipo === "golpe" && anterior){
          if (anterior.att === rd.att) setTimeout(() => meu === token && grita("COMBO!", true), 700);
          else if (anterior.att === rd.tgt && anterior.tgt === rd.att) setTimeout(() => meu === token && grita("CONTRA-GOLPE!", true), 700);
        }
        const r = await round(rd, n);
        if (r) anterior = r;
        await espera(300);
      }
      await finale(camp, R);
    } catch(e){ if (e !== CANCELA) console.warn(e); }
  }

  async function finale(k, R){
    const C = lutadores.find(f => f.k === k); if (!C) return;
    const perdedores = lutadores.filter(f => f !== C);
    grita("GOLPE FINAL!");
    C.respira = false;
    const cor = new T.Color(0xD9B872);
    await tween(950, p => {
      C.lean = .25 - .4 * p; C.lift = 10 * p; C.mMoldura.emissive.copy(cor).multiplyScalar(.55 * p);
      luzAura.position.set(C.base.x + C.off.x, C.alt * .6, C.base.z + C.off.z + 30); luzAura.intensity = 5 * p;
      if (Math.random() < .5) faiscas.solta(new T.Vector3(C.base.x + C.off.x + (Math.random() - .5) * C.larg, 4, C.base.z + C.off.z), 3, [[1, .85, .4], [1, .7, .2]], true);
    });
    escalaTempo = reduzido ? 1 : .32;
    const alvo = perdedores.slice().sort((a, b) => posAtual(a).distanceTo(posAtual(C)) - posAtual(b).distanceTo(posAtual(C)))[0];
    const {dir} = await ataque(C, alvo, "gancho", {dano:0, texto:"", forca:1.7, ko:true, lento:1});
    escalaTempo = 1;
    som.ko();
    await Promise.all(perdedores.map(f => {
      const d = posAtual(f).sub(posAtual(C)); d.y = 0; d.normalize(); if (!d.lengthSq()) d.copy(dir);
      const o0 = f.off.clone(), destino = o0.clone().addScaledVector(d, 45);
      const lim = ROPE - 95, m = f.base.clone().add(destino);
      if (Math.abs(m.x) > lim) destino.x = Math.sign(m.x) * lim - f.base.x;
      if (Math.abs(m.z) > lim) destino.z = Math.sign(m.z) * lim - f.base.z;
      if (f.base.z + destino.z > 120) destino.z = 120 - f.base.z;          // não cai para fora do quadro, na frente da câmera
      f.respira = false; f.yawAlvo = Math.atan2(-d.x, -d.z);   // de frente para quem bateu: cai de costas
      return tween(650, p => { f.off.lerpVectors(o0, destino, sai(p)); f.tiltX = -1.5 * (p < .8 ? entra(p / .8) : 1) + (p > .8 ? Math.sin((p - .8) / .2 * Math.PI) * .12 : 0); f.lift = Math.sin(Math.min(1, p * 1.25) * Math.PI) * 40; f.tiltZ = 0; })
        .then(() => { f.caido = true; f.tiltX = -Math.PI / 2; f.lift = 0; f.hp = 0; barrasVida(); faiscas.solta(posAtual(f).add(new T.Vector3(0, 6, 0)), 22, [[.8, .8, .9], [1, .8, .5]]); tremor = reduzido ? 0 : 10; });
    }));
    perdedores.slice(0, 2).forEach((f, i) => { estrelas[i].visible = true; estrelas[i].userData.f = f; });
    carimbo.classList.remove("vai"); void carimbo.offsetWidth; carimbo.classList.add("vai");
    grita("NOCAUTE!", true);
    // campeão vai ao centro, de frente para o público, e o cinturão desce
    const c0 = C.off.clone(), c1 = new T.Vector3(-C.base.x * .5, 0, 60 - C.base.z);
    C.yawAlvo = 0;
    await tween(700, p => { C.off.lerpVectors(c0, c1, sai(p)); C.lean = -.15 + .15 * p; C.lift = 10 * (1 - p); });
    poeCinto(k, true);
    luzAura.intensity = 2.5;
    sec.dataset.fase = "cinturao";
    const rd = API().rodada(), titulo = rd && !rd.semPreco && rd.campeao === k ? rd.c.titulo : "mais rounds vencidos";
    setTimeout(() => grita("CINTURÃO: " + (C.a.curto || C.a.nome).toUpperCase()), 600);
    vivoTxt("Nocaute: " + C.a.nome + " leva o cinturão (" + titulo + "). Rounds vencidos: " + lutadores.map(f => (f.a.curto || f.a.nome) + " " + (R.vit[f.k] || 0)).join(", ") + ".");
    const b = B("lutar"); if (b) b.textContent = "Rever pancadaria";
    C.respira = true;
  }

  async function rapido(uso){
    if (!pronto) return;
    cancela();
    try {
      if (vista === "perfil") poeVista("frente");
      lutadores.forEach(f => { f.off.set(0, 0, 0); f.caido = false; f.tiltX = f.tiltZ = f.lift = f.spin = 0; f.hp = 100; f.respira = true; f.yawAlvo = f.yawLuta; f.mMoldura.emissive.setHex(0); });
      estrelas.forEach(s => s.visible = false); carimbo.classList.remove("vai"); luzAura.intensity = 0; barrasVida();
      const R = calculaRounds(), rd = R.rounds.find(x => x.uso === uso);
      if (!rd) return;
      const n = USOS.indexOf(uso);
      const r = await round(rd, null);
      if (r){ grita("VENCE O ROUND: " + (API().aparelhos[r.att].curto || "").toUpperCase(), true); vivoTxt("Round " + rd.rot.toLowerCase() + ": " + API().aparelhos[r.att].nome + " vence. " + rd.texto + "."); }
      else vivoTxt("Round " + rd.rot.toLowerCase() + ": " + rd.texto.toLowerCase() + ".");
      void n;
      await espera(600);
      poeCinto(campeao(R), false);
    } catch(e){ if (e !== CANCELA) console.warn(e); }
  }

  function sincroniza(d){
    if (!pronto || !API()) return;
    const ch = API().chaves().join();
    if (ch !== montadoDe){
      cancela(); reconstroi();
      if (reduzido){ lutaPendente = false; return; }
      if (visivel) luta(); else lutaPendente = true;
    } else if (d.uso && d.uso !== usoDe){
      usoDe = d.uso; atualizaTelas(); rboxAtualiza();
      if (!reduzido || jaLutou) rapido(d.uso); else poeCinto(campeao(calculaRounds()), false);
    }
  }

  /* ---------- laço de desenho: só roda com o ringue na tela ---------- */
  function liga(){
    if (rodando || !pronto || modo2d || document.hidden || !visivel) return;
    rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro);
  }
  function quadro(agora){
    if (!pronto || modo2d || document.hidden || !visivel){ rodando = false; return; }
    requestAnimationFrame(quadro);
    const dtReal = Math.min(50, agora - ultimo); ultimo = agora; relogio += dtReal;
    const parado = relogio < congelaAte, dt = parado ? 0 : dtReal * escalaTempo, s = dt / 1000;
    // tweens
    for (let i = tweens.length - 1; i >= 0; i--){
      const tw = tweens[i];
      if (tw.meu !== token){ tweens.splice(i, 1); tw.rej(CANCELA); continue; }
      tw.t += dt; const p = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ease(p));
      if (p >= 1){ tweens.splice(i, 1); tw.res(); }
    }
    // lutadores
    const tt = relogio / 1000;
    lutadores.forEach((f, i) => {
      const bob = f.respira && !f.caido && !reduzido ? Math.sin(tt * 4 + i * 1.7) * 2.2 : 0;
      f.yaw += (f.yawAlvo - f.yaw) * Math.min(1, dtReal / 1000 * 7);
      f.root.position.set(f.base.x + f.off.x, 0, f.base.z + f.off.z);
      f.root.rotation.y = f.yaw + f.spin;
      f.body.position.y = f.lift + bob + (f.caido ? f.esp / 2 : 0);
      f.body.rotation.x = (f.caido ? 0 : f.lean) + f.tiltX + (f.respira && !f.caido && !reduzido ? Math.sin(tt * 4 + i) * .02 : 0);
      f.body.rotation.z = f.tiltZ;
      if (f.choque > 0){ f.choque = Math.max(0, f.choque - dtReal / 220); f.mTela.emissive.setRGB(1, 1 - f.choque * .85, 1 - f.choque * .85); f.mTela.emissiveIntensity = .95 + f.choque * 1.6; }
      const lx = f.root.position.x, lz = f.root.position.z, sc = Math.max(.4, 1 - f.lift / 200);
      f.sombra.position.set(lx, .6, lz); f.sombra.scale.set((f.caido ? f.larg * 1.4 : f.larg * 1.7) * sc, (f.caido ? f.alt * 1.2 : f.esp * 5 + 34) * sc, 1);
      f.sombra.rotation.z = -f.yaw;
      f.spot.target.position.set(lx, 60, lz); f.spot.position.set(lx, 760, lz + 160);
    });
    // cinturão
    if (cinto.visible && cinto.userData.f){
      const f = cinto.userData.f, alvoY = f.alt + 46 + Math.sin(tt * 2) * 5;
      cinto.userData.y += (alvoY - cinto.userData.y) * Math.min(1, dtReal / 1000 * (reduzido ? 30 : 4.5));
      cinto.position.set(f.root.position.x, cinto.userData.y + f.body.position.y, f.root.position.z);
      if (!reduzido) cinto.rotation.y += dtReal / 1000 * .9; else cinto.rotation.y = 0;
      luzOuro.position.set(cinto.position.x, 900, cinto.position.z + 140); luzOuro.target.position.set(cinto.position.x, 60, cinto.position.z);
    }
    // estrelas do nocaute
    estrelas.forEach((g, j) => {
      if (!g.visible || !g.userData.f) return;
      const f = g.userData.f, topo = new T.Vector3(0, f.alt * .5, 0); f.body.children[0].localToWorld(topo);
      g.children.forEach((e, n) => { const a = tt * 3 + n * 1.2566 + j; e.position.set(topo.x + Math.cos(a) * 26, topo.y + 22 + Math.sin(tt * 5 + n) * 4, topo.z + Math.sin(a) * 26); e.rotation.y = a * 2; });
    });
    faiscas.passo(s);
    ondas.forEach(o => {
      if (!o.m.visible) return;
      o.t += dtReal * (escalaTempo < 1 ? .5 : 1); const p = Math.min(1, o.t / o.dur);
      o.m.scale.setScalar(6 + o.max * sai(p)); o.m.material.opacity = (1 - p) * .9; o.m.quaternion.copy(camera.quaternion);
      if (p >= 1) o.m.visible = false;
    });
    luzImpacto.intensity *= Math.exp(-dtReal / 90);
    cordas.forEach(c => {
      c.t += dtReal / 1000; const v = c.t < 1.2 ? Math.sin(c.t * 26) * Math.exp(-c.t * 5) * 14 : 0;
      if (c.eixo === "x") c.g.position.x = c.x + v * Math.sign(c.x); else c.g.position.z = c.z + v * Math.sign(c.z);
    });
    // câmera
    if (giro && !reduzido && !arrasto) cam.alvo.theta += dtReal / 1000 * .35;
    const k = Math.min(1, dtReal / 1000 * 4);
    cam.theta += (cam.alvo.theta - cam.theta) * k; cam.phi += (cam.alvo.phi - cam.phi) * k; cam.r += (cam.alvo.r - cam.r) * k;
    camera.position.set(Math.sin(cam.phi) * Math.sin(cam.theta) * cam.r, cam.y + Math.cos(cam.phi) * cam.r, Math.sin(cam.phi) * Math.cos(cam.theta) * cam.r);
    if (tremor > .1){ camera.position.x += (Math.random() - .5) * tremor; camera.position.y += (Math.random() - .5) * tremor; tremor *= Math.exp(-dtReal / 70); }
    camera.lookAt(0, cam.y, 0);
    regua.quaternion.copy(camera.quaternion);
    // popups seguem o ponto do golpe
    for (let i = pops.length - 1; i >= 0; i--){
      const pp = pops[i]; pp.t += dtReal; const p = pp.t / pp.dur;
      const sc = projeta(pp.p.clone().add(new T.Vector3(0, p * 50, 0)));
      const meiaL = (pp.el.offsetWidth || 120) / 2 + 6;
      sc.x = Math.min(palco.clientWidth - meiaL, Math.max(meiaL, sc.x)); sc.y = Math.max(70, sc.y);
      pp.el.style.transform = "translate(" + sc.x.toFixed(1) + "px," + sc.y.toFixed(1) + "px) translate(-50%,-50%) scale(" + (p < .12 ? .6 + p / .12 * .4 : 1).toFixed(2) + ")";
      pp.el.style.opacity = p > .75 ? String(Math.max(0, (1 - p) / .25)) : "1";
      if (p >= 1){ pp.el.remove(); pops.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }
}
