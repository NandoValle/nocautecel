// Montadores da arena: tudo que depende de QUAIS aparelhos estão na disputa.
// Usa as globais do script principal (aparelhos, CHAVES, P, criterios, cor, fotoDe, brl, fmt, dataBR, link, el, K, CHAO).

function htmlEsc(t){ return String(t).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]); }
// Campo que não consta na ficha (null) vira texto honesto, nunca "null g".
function pesoTxt(a){ return a.peso == null ? "peso não consta" : a.peso + " g"; }
function capTxt(it){ return it.gb == null ? null : it.gb >= 1024 ? fmt(it.gb / 1024) + " TB" : it.gb + " GB"; }
const tiraAcento = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function creditoFoto(a){
  const f = a.foto;
  if (!f) return "sem foto livre · silhueta em escala";
  if (f.tipo === "ia") return "Ilustração gerada por IA · confira o desenho e a cor na fonte oficial";
  return "foto " + f.autor + ", " + f.lic + (f.nota ? " · " + f.nota : "");
}

// Silhueta em escala para quem não tem foto livre: proporção das medidas oficiais.
function silhueta(k){
  const a = aparelhos[k], w = 60, h = Math.min(80, Math.round(w * a.alt / a.larg));
  return '<svg class="silhueta" viewBox="0 0 60 80" role="img" aria-label="Silhueta em escala do ' + htmlEsc(a.nome) + ', sem foto de licença livre">' +
    '<rect x="' + ((60 - Math.min(w, 80 * a.larg / a.alt)) / 2) + '" y="' + (80 - h) / 2 + '" width="' + Math.min(w, 80 * a.larg / a.alt) + '" height="' + h + '" rx="6"/>' +
    '<text x="30" y="44" text-anchor="middle" font-size="8">' + htmlEsc(a.sigla) + '</text></svg>';
}

// ---------- Seletor: 2 ou 3 do catálogo, ordenados do mais caro ao mais barato ----------
function montaCatalogo(aoMudar){
  const lista = document.getElementById("catalogo");
  if (!lista) return;
  lista.textContent = "";
  const chaves = Object.keys(aparelhos).filter(k => P.itens[k]).sort((a, b) => aparelhos[a].nome.localeCompare(aparelhos[b].nome, "pt-BR"));
  chaves.forEach(k => {
    const a = aparelhos[k], it = P.itens[k], li = document.createElement("li");
    const f = fotoDe(k);
    li.innerHTML = '<label class="opcao"><input type="checkbox" value="' + k + '">' +
      (f ? '<img class="mini-foto" src="' + f + '" alt="' + htmlEsc(a.foto && a.foto.alt ? a.foto.alt : a.nome) + '" loading="lazy" decoding="async" width="60" height="80">' : '<span class="mini-foto">' + silhueta(k) + '</span>') +
      '<span class="txt">' + htmlEsc(a.nome) + '<small>' + (precoVisivel(k) ? brl(it.preco) + ' · ' + htmlEsc(rotuloColeta(it)) : 'consulte o preço na loja') + (capTxt(it) ? ' · ' + capTxt(it) : '') +
      (it.suspeito && precoVisivel(k) ? ' · <em>preço a conferir</em>' : '') + (a.foto?.tipo === 'ia' ? ' · ilustração IA' : '') + '</small></span></label>';
    li.dataset.marca = a.marca;
    li.dataset.busca = tiraAcento(a.nome + " " + a.curto + " " + a.marca);
    lista.appendChild(li);
  });
  montaFiltro(lista, chaves);
  lista.addEventListener("change", ev => {
    const caixa = ev.target;
    if (!caixa.matches("input")) return;
    const marcados = [...lista.querySelectorAll("input:checked")].map(i => i.value);
    const aviso = document.getElementById("escolha-aviso");
    if (marcados.length < 2){
      caixa.checked = true;
      aviso.textContent = "A arena precisa de pelo menos 2 aparelhos. Marque outro antes de tirar este.";
      aviso.hidden = false;
      return;
    }
    aviso.hidden = true;
    aoMudar(marcados);
  });
}

// Com dezenas de aparelhos, a lista precisa de marca e busca. Os já escolhidos nunca somem.
let filtroMarca = "", filtroTexto = "";
function montaFiltro(lista, chaves){
  if (document.getElementById("catalogo-filtro")) return;
  const marcas = [...new Set(chaves.map(k => aparelhos[k].marca))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const box = document.createElement("div");
  box.id = "catalogo-filtro"; box.className = "filtro-cat";
  box.innerHTML = '<input type="search" placeholder="Buscar modelo (ex.: S25, g86, 17 Pro)" aria-label="Buscar modelo no catálogo" enterkeyhint="search">' +
    '<div class="marcas" role="group" aria-label="Filtrar por marca">' +
    [["", "Todas", chaves.length]].concat(marcas.map(m => [m, m, chaves.filter(k => aparelhos[k].marca === m).length]))
      .map(m => '<button type="button" data-marca="' + htmlEsc(m[0]) + '" aria-pressed="' + (m[0] === "" ? "true" : "false") + '">' + htmlEsc(m[1]) + ' <small>' + m[2] + '</small></button>').join("") +
    '</div><p class="conta" aria-live="polite"></p>';
  lista.parentNode.insertBefore(box, lista);
  box.querySelector("input").addEventListener("input", ev => { filtroTexto = tiraAcento(ev.target.value.trim()); aplicaFiltro(); });
  box.querySelector(".marcas").addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    filtroMarca = b.dataset.marca;
    box.querySelectorAll(".marcas button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    aplicaFiltro();
  });
  aplicaFiltro();
}
function aplicaFiltro(){
  const lista = document.getElementById("catalogo"), box = document.getElementById("catalogo-filtro");
  if (!lista || !box) return;
  const termos = filtroTexto.split(/\s+/).filter(Boolean);
  let vistos = 0;
  lista.querySelectorAll("li").forEach(li => {
    const escolhido = li.querySelector("input").checked;
    const passa = escolhido || ((!filtroMarca || li.dataset.marca === filtroMarca) && termos.every(t => li.dataset.busca.indexOf(t) >= 0));
    li.hidden = !passa;
    if (passa) vistos++;
  });
  box.querySelector(".conta").textContent = vistos + (vistos === 1 ? " aparelho na lista" : " aparelhos na lista") +
    (filtroMarca || termos.length ? " · os já escolhidos continuam visíveis" : " · em ordem alfabética");
  const novos = lista.querySelectorAll("li:not([hidden])");
  let achados = 0;
  novos.forEach(li => { if (!li.querySelector("input").checked) achados++; });
  if ((filtroMarca || termos.length) && achados === 0){
    const busca = (document.querySelector("#catalogo-filtro input") || {}).value || "";
    box.querySelector(".conta").textContent = "Nenhum celular encontrado" + (busca.trim() ? " para ‘" + busca.trim() + "’" : " nesse filtro") + " · os já escolhidos continuam visíveis";
  }
}

function marcaCatalogo(){
  const lista = document.getElementById("catalogo");
  if (!lista) return;
  lista.querySelectorAll("input").forEach(i => {
    const pos = CHAVES.indexOf(i.value);
    i.checked = pos >= 0;
    i.disabled = CHAVES.length >= 3 && pos < 0;
    i.closest(".opcao").className = "opcao" + (pos >= 0 ? " s" + pos : "");
  });
  aplicaFiltro();
  const avisoLim = document.getElementById("escolha-aviso");
  if (avisoLim && CHAVES.length >= 3){
    avisoLim.textContent = "Limite de 3 celulares: desmarque um para trocar.";
    avisoLim.hidden = false;
  } else if (avisoLim && avisoLim.textContent.indexOf("Limite de 3") === 0){
    avisoLim.hidden = true;
  }
  const resumo = document.getElementById("escolha-resumo");
  if (resumo) resumo.textContent = CHAVES.map(k => aparelhos[k].curto).join(" × ") + (CHAVES.length < 3 ? " · cabe mais 1" : "");
}

// ---------- Palco em escala: corpos gerados das medidas oficiais ----------
const FRACAO = {}, alturas = {};
const TEXTURA = {edge:1, pura:1, ultra:1};   // só esses têm o recorte "-corpo" feito rente ao aparelho

function desenhaPalco(){
  const g = document.getElementById("corpos"), tab = document.getElementById("tabela-palco");
  if (!g || !tab) return;
  g.textContent = ""; tab.textContent = "";
  const n = CHAVES.length, gap = 46;
  const larguras = CHAVES.map(k => aparelhos[k].larg * K);
  const prof = CHAVES.map(k => aparelhos[k].esp * 1.76);
  const total = larguras.reduce((s, w) => s + w, 0) + prof.reduce((s, d) => s + d, 0) + gap * (n - 1);
  let x = 512 - total / 2;
  const titulo = document.getElementById("palco-titulo");
  if (titulo) titulo.textContent = n === 2 ? "DOIS NA BALANÇA" : "TRÊS NA BALANÇA";

  CHAVES.forEach((k, i) => {
    const a = aparelhos[k], w = larguras[i], h = a.alt * K, d = prof[i], sk = d * .56, y = CHAO - h;
    const grupo = el("g", {class: "corpo s" + i});
    const cx = x + w / 2;
    const rot = (t, yy, cls, fs) => { const e = el("text", {x: cx, y: yy, "text-anchor": "middle", class: cls, "font-size": fs}); e.textContent = t; grupo.appendChild(e); };
    // Nome curto: com três aparelhos lado a lado, o nome completo invade o vizinho.
    rot(a.curto.toUpperCase(), y - 54, "rotulo-nome", 15);
    rot(fmt(a.alt) + " × " + fmt(a.larg) + " × " + fmt(a.esp) + " mm", y - 34, "rotulo-dado", 12);
    rot(pesoTxt(a) + (a.dobra ? " · dobrado" : ""), y - 16, "rotulo-dado", 12);
    grupo.appendChild(el("path", {class: "lado", d: "M" + (x + w) + " " + (y + 10) + " L" + (x + w + d) + " " + (y + 10 - sk) + " L" + (x + w + d) + " " + (CHAO - sk) + " L" + (x + w) + " " + CHAO + " Z"}));
    grupo.appendChild(el("path", {class: "lado", d: "M" + (x + 10) + " " + y + " L" + (x + 10 + d) + " " + (y - sk) + " L" + (x + w + d) + " " + (y - sk) + " L" + (x + w) + " " + y + " Z"}));
    grupo.appendChild(el("rect", {class: "face", x: x, y: y, width: w, height: h, rx: 14}));
    if (TEXTURA[k] || fotoDe(k)){
      const clip = "c-" + k + "-" + i;
      const cp = el("clipPath", {id: clip}); cp.appendChild(el("rect", {x: x, y: y, width: w, height: h, rx: 14}));
      grupo.appendChild(cp);
      const gi = el("g", {"clip-path": "url(#" + clip + ")"});
      gi.appendChild(el("image", {href: TEXTURA[k] ? "fotos/" + k + "-corpo.webp" : fotoDe(k), x: x, y: y, width: w, height: h, preserveAspectRatio: "xMidYMid slice"}));
      grupo.appendChild(gi);
    }
    grupo.appendChild(el("rect", {class: "contorno", x: x, y: y, width: w, height: h, rx: 14}));
    g.appendChild(grupo);
    alturas[k] = -h;
    FRACAO[k] = cx / 1200;
    x += w + d + gap;
  });

  // Tabela à direita do palco
  const T = (t, xx, yy, extra) => { const e = el("text", Object.assign({x: xx, y: yy}, extra || {})); e.textContent = t; tab.appendChild(e); return e; };
  T("ESPECIFICAÇÕES COMPARATIVAS", 860, 336, {class: "tabela-t", "font-size": 13.5});
  tab.appendChild(el("line", {class: "tabela-linha", x1: 852, y1: 352, x2: 1188, y2: 352}));
  [["MODELO", 856, "start"], ["ALTURA", 1000, "end"], ["LARGURA", 1064, "end"], ["ESPESSURA", 1132, "end"], ["PESO", 1186, "end"]]
    .forEach(c => T(c[0], c[1], 376, {class: "tabela-cab", "font-size": 9.5, "text-anchor": c[2]}));
  tab.appendChild(el("line", {class: "tabela-linha", x1: 852, y1: 388, x2: 1188, y2: 388}));
  CHAVES.forEach((k, i) => {
    const a = aparelhos[k], yy = 418 + i * 44;
    T(a.curto.toUpperCase(), 856, yy, {class: "tabela-v", "font-size": 12, fill: ["#8CD8FF", "#FF6B86", "#C4A8FF"][i]});
    T(fmt(a.alt) + " mm", 1000, yy, {class: "tabela-v", "font-size": 12, "text-anchor": "end"});
    T(fmt(a.larg) + " mm", 1064, yy, {class: "tabela-v", "font-size": 12, "text-anchor": "end"});
    T(fmt(a.esp) + " mm", 1132, yy, {class: "tabela-v", "font-size": 12, "text-anchor": "end"});
    T(a.peso == null ? "—" : a.peso + " g", 1186, yy, {class: "tabela-v", "font-size": 12, "text-anchor": "end"});
    tab.appendChild(el("line", {class: "tabela-linha", x1: 852, y1: yy + 16, x2: 1188, y2: yy + 16}));
  });
  const yb = 418 + CHAVES.length * 44;
  T("Medidas declaradas pelo fabricante.", 856, yb, {class: "mono", "font-size": 11, fill: "#8494A5"});
  T("Nada foi medido em bancada. Dobráveis: dobrados.", 856, yb + 18, {class: "mono", "font-size": 11, fill: "#8494A5"});

  const svg = document.getElementById("palco-svg");
  if (svg) svg.setAttribute("aria-label", "Pesagem em escala: " + CHAVES.map(k => {
    const a = aparelhos[k]; return a.nome + ", " + fmt(a.alt) + " por " + fmt(a.larg) + " por " + fmt(a.esp) + " mm, " + pesoTxt(a);
  }).join("; ") + ".");
}

// ---------- Fita métrica: a ficha lado a lado ----------
function desenhaFita(){
  const t = document.getElementById("fita-tabela");
  if (!t) return;
  t.style.setProperty("--n", CHAVES.length);
  let h = '<div class="tl cab" role="row"><div role="columnheader"><span class="sr">Critério</span></div>' +
    CHAVES.map((k, i) => '<div class="s' + i + '" role="columnheader"><span class="lutador">' + htmlEsc(aparelhos[k].curto) + '</span></div>').join("") + '</div>';

  // Linha numérica: o melhor ganha a cor; os outros mostram a distância; sem dado não entra na conta.
  const num = (rot, sub, val, mostra, menor, unid, nota, grande) => {
    const vs = CHAVES.map(val), validos = vs.filter(v => v != null);
    const melhor = validos.length > 1 ? (menor ? Math.min(...validos) : Math.max(...validos)) : null;
    const teto = validos.length ? Math.max(...validos) : 0;
    h += '<div class="tl' + (grande ? ' grande' : '') + '" role="row"><div class="rot" role="rowheader">' + rot + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    CHAVES.forEach((k, i) => {
      const v = vs[i], ganha = v != null && v === melhor;
      h += '<div class="v s' + i + (ganha ? ' ganha' : '') + (v == null ? ' sem' : '') + '" role="cell"><span class="val-linha"><span class="val">' + (v == null ? 'não consta' : mostra(k)) + '</span>' +
        (v != null && teto ? '<span class="trilho" aria-hidden="true"><i style="--p:' + (Math.abs(v) / teto * 100).toFixed(1) + '%"></i></span>' : '') + '</span>' +
        (v != null && melhor != null && v !== melhor ? '<span class="delta">' + (menor ? '+' : '−') + unid(Math.abs(v - melhor)) + '</span>' : '') +
        (nota && nota(k) ? '<span class="nota">' + htmlEsc(nota(k)) + '</span>' : '') +
        (ganha ? '<span class="sr">melhor nesta linha</span>' : '') + '</div>';
    });
    h += '</div>';
  };
  const txt = (rot, sub, f) => {
    h += '<div class="tl" role="row"><div class="rot" role="rowheader">' + rot + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      CHAVES.map((k, i) => { const r = f(k); return '<div class="v s' + i + (r[1] || '') + '" role="cell"><span class="val">' + htmlEsc(r[0]) + '</span></div>'; }).join("") + '</div>';
  };

  txt("Preço", "só preço conferido nos últimos 7 dias", k => precoVisivel(k) ? [brl(P.itens[k].preco) + " · " + carimboOferta(P.itens[k])] : ["Consulte na loja"]);
  num("Espessura", "menos é melhor · dobráveis dobrados", k => aparelhos[k].esp, k => fmt(aparelhos[k].esp) + " mm", true, d => fmt(Math.round(d * 100) / 100) + " mm");
  num("Peso", "menos é melhor", k => aparelhos[k].peso, k => aparelhos[k].peso + " g", true, d => d + " g");
  txt("Altura × largura", "dobráveis dobrados", k => [fmt(aparelhos[k].alt) + " × " + fmt(aparelhos[k].larg) + " mm"]);
  txt("Tela", null, k => aparelhos[k].tela ? [aparelhos[k].tela] : ["não consta na ficha", " sem"]);
  num("Capacidade da bateria", "declarada pelo fabricante · não é autonomia medida", k => aparelhos[k].bateria, k => fmt(aparelhos[k].bateria) + " mAh", false, d => fmt(d) + " mAh", k => aparelhos[k].batNota);
  num("Câmera principal", "resolução declarada", k => aparelhos[k].cam, k => aparelhos[k].cam + " MP", false, d => d + " MP");
  num("Zoom óptico", 'o que o fabricante chama de óptico', k => aparelhos[k].zoom, k => aparelhos[k].zoom === 0 ? "sem tele" : fmt(aparelhos[k].zoom) + "x", false, d => fmt(d) + "x", k => aparelhos[k].zoomTxt);
  txt("5G", null, k => aparelhos[k].g5 === true ? ["sim", " ganha"] : aparelhos[k].g5 === false ? ["não", " sem"] : ["não consta na ficha", " sem"]);
  txt("Loja de apps", null, k => aparelhos[k].loja === "google" ? ["Google Play", " ganha"] : aparelhos[k].loja === "apple" ? ["App Store", " ganha"] : aparelhos[k].loja === false ? ["sem Google Play", " sem"] : ["não consta na ficha", " sem"]);
  if (CHAVES.some(k => aparelhos[k].dobra)) txt("Dobrável", null, k => aparelhos[k].dobra ? [aparelhos[k].dobra] : ["não", " sem"]);
  t.innerHTML = h;
}

// ---------- O que a ficha não mostra ----------
function desenhaReplay(){
  const t = document.getElementById("replay-tabela");
  if (!t) return;
  t.style.setProperty("--n", CHAVES.length);
  let h = '<div class="tl cab" role="row"><div role="columnheader"><span class="sr">Fato</span></div>' +
    CHAVES.map((k, i) => '<div class="s' + i + '" role="columnheader"><span class="lutador">' + htmlEsc(aparelhos[k].curto) + '</span></div>').join("") + '</div>';
  const linha = (rot, sub, f) => {
    h += '<div class="tl grande" role="row"><div class="rot" role="rowheader">' + rot + '<small>' + sub + '</small></div>' +
      CHAVES.map((k, i) => { const r = f(k); return '<div class="v s' + i + (r ? '' : ' sem') + '" role="cell"><span class="val">' + (r ? htmlEsc(r[0]) : 'sem dado') + '</span>' + (r && r[1] ? '<span class="nota">' + htmlEsc(r[1]) + '</span>' : '') + '</div>'; }).join("") + '</div>';
  };
  linha("Autonomia medida", "Tom's Guide · navegação web", k => k === "edge" ? ["12h38", "o S25 Ultra fez 17h14 no mesmo teste"] : null);
  linha("Vídeo, segundo o fabricante", "horas declaradas · não é teste independente", k => {
    const m = /até (\d+) h de vídeo/.exec(aparelhos[k].batNota || ""); return m ? [m[1] + " h", "declarado pela Apple"] : null;
  });
  linha("Segurança garantida até", "ficha oficial", k => aparelhos[k].seg ? [dataBR(aparelhos[k].seg), "período de atualizações de segurança"] : null);
  t.innerHTML = h;
}

// ---------- Bilheteria ----------
function desenhaBilheteria(){
  const t = document.getElementById("bilheteria-lista");
  if (!t) return;
  t.innerHTML = CHAVES.map((k, i) => {
    const a = aparelhos[k], it = P.itens[k];
    const cap = capTxt(it) || "capacidade não conferida";
    return '<article class="ingresso s' + i + '"><h3>' + htmlEsc(a.nome) + '</h3><p class="obs">' + cap + (condicaoPublica(it) ? ' · ' + htmlEsc(condicaoPublica(it)) : '') +
      (it.suspeito && precoVisivel(k) ? '<span class="suspeito">⚠ ' + htmlEsc(avisoSuspeito(it)) + '</span>' : '') + '</p>' +
      (precoVisivel(k) ? '<div class="preco">' + brl(it.preco) + '<small>' + htmlEsc(carimboOferta(it)) + '</small></div>' : '<div class="preco preco-consultar">Consulte na loja<small>preço não conferido nos últimos 7 dias</small></div>') +
      (destino(k).semLink ? '<p class="obs">' + SEM_LINK_TXT + '</p>' : '<a class="comprar" href="' + destino(k).href + '" target="_blank" rel="noopener sponsored nofollow">Ver na ' + htmlEsc(destino(k).nome) + '</a>') +
      lojasExtras(k).map(l => '<a class="loja-extra" href="' + l.href + '" target="_blank" rel="noopener sponsored nofollow">Ver na ' + htmlEsc(l.nome) + '</a>').join("") +
      '</article>';
  }).join("");
}

// ---------- Laudo: fontes e fotos só dos que estão na arena ----------
function desenhaLaudo(){
  const fontes = document.getElementById("laudo-fontes"), fotos = document.getElementById("laudo-fotos");
  if (fontes) fontes.innerHTML = CHAVES.map(k => htmlEsc(aparelhos[k].nome) + ': <a href="' + aparelhos[k].fonte.url + '" rel="noopener" target="_blank">ficha oficial</a> (acesso ' + aparelhos[k].fonte.acesso + ')').join(" · ") +
    (CHAVES.indexOf("edge") >= 0 ? " · Tom's Guide, \"Galaxy S25 Edge battery life tested\" (acesso 11/09/2026)" : "");
  if (fotos) fotos.innerHTML = CHAVES.map(k => {
    const f = aparelhos[k].foto;
    if (!f) return htmlEsc(aparelhos[k].nome) + ": sem foto de licença livre — silhueta desenhada a partir das medidas oficiais";
    if (f.tipo === "ia") return htmlEsc(aparelhos[k].nome) + ": ilustração gerada por IA (OpenAI), não é fotografia oficial. Confira o desenho e a cor na fonte do fabricante";
    return htmlEsc(aparelhos[k].nome) + ": " + htmlEsc(f.autor) + ', <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.arquivo) + '" rel="noopener" target="_blank">arquivo</a>, ' + htmlEsc(f.lic) + (f.nota ? " (" + htmlEsc(f.nota) + ")" : "");
  }).join(" · ") + ". Fotografias de terceiros: via Wikimedia Commons, sob a licença indicada em cada original. Ilustrações por IA: identificadas separadamente.";
}

// ---------- Laudo em texto ----------
function textoPesagem(){
  const col = (t, n) => (String(t) + " ".repeat(n)).slice(0, n);
  const L = ["NOCAUTECEL · LAUDO DA DISPUTA", "Arena: " + CHAVES.map(k => aparelhos[k].nome).join(" × "),
    "Método: fichas oficiais comparadas, sem medição em bancada. Não somos laboratório acreditado.", ""];
  const lin = (rot, f) => L.push(col(rot, 22) + CHAVES.map(k => col(f(k), 26)).join(""));
  lin("", k => aparelhos[k].curto);
  lin("Preço", k => precoVisivel(k) ? brl(P.itens[k].preco) + " · " + fontePreco(P.itens[k]) : "consulte na loja");
  lin("Coleta", k => rotuloColeta(P.itens[k]));
  lin("A x L x E (mm)", k => fmt(aparelhos[k].alt) + "x" + fmt(aparelhos[k].larg) + "x" + fmt(aparelhos[k].esp));
  lin("Peso", k => pesoTxt(aparelhos[k]));
  lin("Tela", k => aparelhos[k].tela || "não consta");
  lin("Bateria", k => aparelhos[k].bateria == null ? "sem mAh declarado" : fmt(aparelhos[k].bateria) + " mAh");
  lin("Câmera principal", k => aparelhos[k].cam == null ? "não consta" : aparelhos[k].cam + " MP");
  lin("Zoom óptico", k => aparelhos[k].zoom == null ? "não consta" : aparelhos[k].zoom + "x");
  lin("5G", k => aparelhos[k].g5 === true ? "sim" : aparelhos[k].g5 === false ? "não" : "não consta");
  lin("Segurança até", k => aparelhos[k].seg ? dataBR(aparelhos[k].seg) : "não consta");
  L.push("", "Fontes:");
  CHAVES.forEach(k => L.push("- " + aparelhos[k].nome + ": " + aparelhos[k].fonte.url + " (acesso " + aparelhos[k].fonte.acesso + ")"));
  L.push("", "(!) preço acima de um modelo mais novo da mesma marca. Confira o anúncio antes de comprar.", "Preço muda. Confira na loja antes de pagar.");
  return L.join("\r\n");
}

// ---------- Laudo em PDF (gerado no navegador, sem biblioteca) ----------
// Fontes padrão Helvetica/Helvetica-Bold com WinAnsiEncoding (acentos do PT-BR e "·" saem certos).
const PDF_W = [
[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,500,556,500,222,556,333,1000,556,556,333,1000,667,333,1000,500,611,500,500,222,222,333,333,350,556,1000,333,1000,500,333,944,500,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,500,556,500,278,556,500,1000,556,556,333,1000,667,333,1000,500,611,500,500,278,278,500,500,350,556,1000,333,1000,556,333,944,500,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
// Texto -> bytes WinAnsi. O que não existe na WinAnsi vira equivalente seguro.
function pdfBytes(t){
  const troca = {"\u2013":"-","\u2014":"-","\u2212":"-","\u2010":"-","\u2011":"-","\u201c":'"',"\u201d":'"',"\u201e":'"',"\u2018":"'","\u2019":"'","\u2192":"->","\u2190":"<-","\u2026":"...","\u00a0":" ","\u2022":"·","\u26a0":"(!)","\u2715":"x","\u2716":"x","\u2248":"~"};
  const out = [];
  for (const ch of String(t).normalize("NFC").replace(/[\u2010-\u2015\u2212\u201c\u201d\u201e\u2018\u2019\u2192\u2190\u2026\u00a0\u2022\u26a0\ufe0f\u2715\u2716\u2248]/g, c => troca[c] || "")){
    const n = ch.codePointAt(0);
    if (n === 9) { out.push(32); continue; }
    if (n >= 32 && n <= 126 || n >= 160 && n <= 255) out.push(n);
    else if (n === 0x20ac) out.push(128);
    else { const s = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); for (const c2 of s){ const m = c2.codePointAt(0); out.push(m >= 32 && m <= 126 ? m : 63); } }
  }
  return out;
}
function pdfLarg(bytes, negrito, tam){ let w = 0; const T = PDF_W[negrito ? 1 : 0]; for (const b of bytes) w += T[b - 32] || 500; return w * tam / 1000; }
function pdfEsc(bytes){ let s = ""; for (const b of bytes) s += (b === 40 || b === 41 || b === 92) ? "\\" + String.fromCharCode(b) : b < 32 || b > 126 ? "\\" + b.toString(8).padStart(3, "0") : String.fromCharCode(b); return s; }
// Quebra em linhas que cabem na largura; palavras longas (URLs) quebram depois de "/" ou no caractere.
function pdfQuebra(texto, negrito, tam, larg){
  const cabe = b => pdfLarg(b, negrito, tam) <= larg;
  const linhas = []; let atual = [];
  for (const palavra of String(texto).split(/\s+/).filter(Boolean)){
    let p = pdfBytes(palavra);
    const tenta = atual.length ? atual.concat([32], p) : p;
    if (cabe(tenta)) { atual = tenta; continue; }
    if (atual.length) linhas.push(atual);
    atual = [];
    while (!cabe(p)){
      let corte = 0, barra = 0;
      for (let i = 1; i <= p.length; i++){ if (!cabe(p.slice(0, i))) break; corte = i; if (p[i - 1] === 47) barra = i; }
      corte = Math.max(1, barra > corte * 0.5 ? barra : corte);
      linhas.push(p.slice(0, corte)); p = p.slice(corte);
    }
    atual = p;
  }
  if (atual.length || !linhas.length) linhas.push(atual);
  return linhas;
}
function pdfPesagem(){
  const A4 = [595.28, 841.89], M = 46, LARG = A4[0] - 2 * M, BASE = 52;
  const paginas = []; let ops = [], y = 0;
  const nova = () => { ops = []; paginas.push(ops); y = A4[1] - M; };
  const espaco = h => { if (y - h < BASE) nova(); };
  const escreve = (bytes, x, yy, negrito, tam, cor) => ops.push((cor || "0 0 0") + " rg BT /" + (negrito ? "F2" : "F1") + " " + tam + " Tf " + x.toFixed(1) + " " + yy.toFixed(1) + " Td (" + pdfEsc(bytes) + ") Tj ET");
  const linha = (x1, yy, x2, cor, lw) => ops.push((cor || "0.75 0.77 0.8") + " RG " + (lw || 0.6) + " w " + x1.toFixed(1) + " " + yy.toFixed(1) + " m " + x2.toFixed(1) + " " + yy.toFixed(1) + " l S");
  const par = (texto, o) => {
    o = o || {}; const tam = o.tam || 9.5, alt = tam * 1.35, recuo = o.recuo || 0;
    for (const l of pdfQuebra(texto, o.b, tam, LARG - recuo)){ espaco(alt); y -= alt; escreve(l, M + recuo, y, o.b, tam, o.cor); }
    y -= o.depois || 0;
  };
  const secao = texto => { espaco(40); y -= 12; par(texto.toUpperCase(), {b:true, tam:11, depois:3}); linha(M, y, M + LARG, "0.1 0.12 0.16", 1); y -= 4; };
  nova();
  escreve(pdfBytes("NOCAUTECEL"), M, y - 10, true, 10, "0.35 0.38 0.43");
  y -= 36; escreve(pdfBytes("Nocautecel - Pesagem"), M, y, true, 22);
  y -= 18; par("Gerado em " + new Date().toLocaleDateString("pt-BR") + " · nocautecel.com", {tam:9, cor:"0.35 0.38 0.43", depois:6});
  linha(M, y, M + LARG, "0.1 0.12 0.16", 1.4); y -= 6;
  par("Arena: " + CHAVES.map(k => aparelhos[k].nome).join(" × "), {b:true, tam:11, depois:2});
  par("Método: fichas oficiais comparadas, sem medição em bancada. Não somos laboratório acreditado.", {tam:9, cor:"0.25 0.27 0.3"});

  secao("Pesagem");
  const n = CHAVES.length, ROT = 104, COL = (LARG - ROT) / n, PAD = 5, TAM = 9, ALT = 12.2;
  const linhasTab = [
    ["Preço", k => precoVisivel(k) ? brl(P.itens[k].preco) + " · " + fontePreco(P.itens[k]) : "consulte na loja"],
    ["Coleta", k => rotuloColeta(P.itens[k])],
    ["A x L x E (mm)", k => fmt(aparelhos[k].alt) + "x" + fmt(aparelhos[k].larg) + "x" + fmt(aparelhos[k].esp)],
    ["Peso", k => pesoTxt(aparelhos[k])],
    ["Tela", k => aparelhos[k].tela || "não consta"],
    ["Bateria", k => aparelhos[k].bateria == null ? "sem mAh declarado" : fmt(aparelhos[k].bateria) + " mAh"],
    ["Câmera principal", k => aparelhos[k].cam == null ? "não consta" : aparelhos[k].cam + " MP"],
    ["Zoom óptico", k => aparelhos[k].zoom == null ? "não consta" : aparelhos[k].zoom + "x"],
    ["5G", k => aparelhos[k].g5 === true ? "sim" : aparelhos[k].g5 === false ? "não" : "não consta"],
    ["Segurança até", k => aparelhos[k].seg ? dataBR(aparelhos[k].seg) : "não consta"]
  ];
  const desenhaLinha = (celulas, negrito, fundo) => {
    const quebradas = celulas.map((c, i) => pdfQuebra(c, negrito || i === 0, TAM, (i ? COL : ROT) - 2 * PAD));
    const h = Math.max(...quebradas.map(q => q.length)) * ALT + 2 * PAD - 2;
    espaco(h);
    if (fundo) ops.push(fundo + " rg " + M + " " + (y - h).toFixed(1) + " " + LARG.toFixed(1) + " " + h.toFixed(1) + " re f");
    quebradas.forEach((q, i) => {
      const x = M + (i ? ROT + (i - 1) * COL : 0) + PAD;
      q.forEach((l, j) => escreve(l, x, y - PAD - TAM + 1 - j * ALT, negrito || i === 0, TAM, i === 0 && !negrito ? "0.25 0.27 0.3" : "0 0 0"));
    });
    y -= h; linha(M, y, M + LARG);
  };
  desenhaLinha([""].concat(CHAVES.map(k => aparelhos[k].nome)), true, "0.91 0.92 0.94");
  linhasTab.forEach(l => desenhaLinha([l[0]].concat(CHAVES.map(l[1]))));

  secao("Fontes");
  CHAVES.forEach(k => par("- " + aparelhos[k].nome + ": " + aparelhos[k].fonte.url + " (acesso " + aparelhos[k].fonte.acesso + ")", {tam:9, depois:2}));

  secao("Avisos");
  par("(!) preço acima de um modelo mais novo da mesma marca. Confira o anúncio antes de comprar.", {depois:2});
  par("Preço muda. Confira na loja antes de pagar.", {depois:2});
  const afil = document.getElementById("fecho-afiliado");
  if (afil && afil.textContent.trim()) par(afil.textContent.trim().replace(/\s+/g, " "), {depois:2});

  paginas.forEach((p, i) => {
    ops = p;
    linha(M, 40, M + LARG);
    escreve(pdfBytes("nocautecel.com · Pesagem"), M, 28, false, 8, "0.35 0.38 0.43");
    const num = pdfBytes("Página " + (i + 1) + " de " + paginas.length);
    escreve(num, M + LARG - pdfLarg(num, false, 8), 28, false, 8, "0.35 0.38 0.43");
  });

  const objs = [];
  const nPag = paginas.length, idFonte1 = 3 + 2 * nPag, idFonte2 = idFonte1 + 1;
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = "<< /Type /Pages /Kids [" + paginas.map((_, i) => (3 + 2 * i) + " 0 R").join(" ") + "] /Count " + nPag + " >>";
  paginas.forEach((p, i) => {
    const fluxo = p.join("\n");
    objs[3 + 2 * i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + A4[0] + " " + A4[1] + "] /Resources << /Font << /F1 " + idFonte1 + " 0 R /F2 " + idFonte2 + " 0 R >> >> /Contents " + (4 + 2 * i) + " 0 R >>";
    objs[4 + 2 * i] = "<< /Length " + fluxo.length + " >>\nstream\n" + fluxo + "\nendstream";
  });
  objs[idFonte1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[idFonte2] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  const info = idFonte2 + 1;
  objs[info] = "<< /Title (" + pdfEsc(pdfBytes("Nocautecel - Pesagem")) + ") /Creator (nocautecel.com) >>";
  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"; const pos = [];
  for (let i = 1; i < objs.length; i++){ pos[i] = pdf.length; pdf += i + " 0 obj\n" + objs[i] + "\nendobj\n"; }
  const xref = pdf.length;
  pdf += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
  for (let i = 1; i < objs.length; i++) pdf += String(pos[i]).padStart(10, "0") + " 00000 n \n";
  pdf += "trailer\n<< /Size " + objs.length + " /Root 1 0 R /Info " + info + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 255;
  return new Blob([bytes], {type:"application/pdf"});
}
