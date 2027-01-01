/* Nocautecel · WebMCP (SDN-13)
   1) Formulário declarativo #form-comparar (form[toolname="comparar_celulares"]): funciona para qualquer
      visitante como formulário manual; em navegador com WebMCP o agente pode preenchê-lo.
   2) Registro imperativo (document.modelContext.registerTool) de comparar_celulares e listar_celulares,
      só quando a API existe. Sem a API, nada muda para o visitante.
   Só lê dados que o site já tem (catalogo.js, pesagem.json, links.json e a ponte window.NOCAUTECEL). */
(function () {
  "use strict";
  if (typeof document === "undefined") return;

  var CRITERIOS = {
    economia: "gastar menos (preço)",
    leveza: "no bolso (peso e espessura)",
    foto: "zoom (zoom óptico declarado)",
    bateria: "capacidade da bateria (mAh declarado)",
    anos: "durar anos (prazo de segurança)"
  };
  var dados = { pesagem: null, links: null };

  function catalogo() { return window.CATALOGO || {}; }
  function chaves() { return Object.keys(catalogo()); }
  function base(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }
  /* Para casar nomes de modelo, ignora a marca quando ela vem escrita ("Samsung Galaxy..."). */
  function norm(s) {
    var t = base(s), semMarca = t.replace(/\b(samsung|apple|motorola|xiaomi|google)\b/g, " ").replace(/\s+/g, " ").trim();
    return semMarca || t;
  }
  /* Aceita código do catálogo (edge) ou nome/nome curto (Galaxy S25 Edge, S25 Edge). */
  function resolve(v) {
    if (v == null) return null;
    var bruto = String(v).trim();
    if (!bruto) return null;
    var cat = catalogo();
    if (cat[bruto]) return bruto;
    var n = norm(bruto);
    if (!n) return null;
    var ks = chaves(), i;
    for (i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === bruto.toLowerCase()) return ks[i];
    for (i = 0; i < ks.length; i++) if (norm(cat[ks[i]].nome) === n || norm(cat[ks[i]].curto) === n) return ks[i];
    var parc = ks.filter(function (k) { return norm(cat[k].nome).indexOf(n) >= 0; });
    return parc.length === 1 ? parc[0] : null;
  }
  function pegaJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function carregaDados() {
    if (dados.pesagem && dados.links) return Promise.resolve(dados);
    return Promise.all([pegaJson("pesagem.json"), pegaJson("links.json")]).then(function (r) {
      dados.pesagem = r[0]; dados.links = r[1]; return dados;
    });
  }
  function abortado(signal) { return !!(signal && signal.aborted); }

  // Preço só é informado se foi conferido nos últimos 7 dias (mesma regra da página).
  function precoRecente(it) {
    if (!it || it.preco == null) return false;
    var iso = it.coleta_iso;
    if (!iso && it.coleta) { var m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(it.coleta); if (m) iso = m[3] + "-" + m[2] + "-" + m[1] + "T12:00:00-03:00"; }
    if (!iso && dados.pesagem) iso = dados.pesagem.coletado_em;
    var t = Date.parse(iso);
    return isFinite(t) && t <= Date.now() && Date.now() - t <= 7 * 86400000;
  }

  function ficha(k) {
    var a = catalogo()[k] || {};
    var it = dados.pesagem && dados.pesagem.itens ? dados.pesagem.itens[k] : null;
    var lk = dados.links && dados.links.aparelhos ? dados.links.aparelhos[k] : null;
    var curto = lk && typeof lk.amazon_curto === "string" && /^https:\/\/link\.amazon\//.test(lk.amazon_curto) ? lk.amazon_curto : null;
    return {
      codigo: k, nome: a.nome, marca: a.marca,
      altura_mm: a.alt, largura_mm: a.larg, espessura_mm: a.esp, dobravel: a.dobra || null,
      peso_g: a.peso, tela: a.tela,
      bateria_mah: a.bateria == null ? null : a.bateria,
      bateria_nota: a.bateria == null ? (a.batNota || "mAh não consta na ficha") : (a.batNota || null),
      zoom_optico: a.zoom == null ? null : a.zoom, zoom_texto: a.zoomTxt || null,
      cinco_g: a.g5 == null ? null : a.g5,
      seguranca_ate: a.seg || null,
      preco_registrado_brl: precoRecente(it) ? it.preco : null,
      preco_coleta: precoRecente(it) ? (it.coleta || (dados.pesagem && dados.pesagem.coletado_em) || null) : null,
      preco_obs: precoRecente(it) ? null : "Preço não conferido nos últimos 7 dias: consulte na loja.",
      preco_a_conferir: !!(it && it.suspeito),
      link_amazon_afiliado: curto,
      fonte_ficha: a.fonte ? a.fonte.url : null
    };
  }

  /* Coloca os aparelhos na arena usando os mesmos checkboxes do seletor "Na arena". */
  function aplicarNaArena(sel) {
    var lista = document.getElementById("catalogo");
    if (!lista) return false;
    function marcados() {
      return [].slice.call(lista.querySelectorAll("input:checked")).map(function (i) { return i.value; });
    }
    function mudar(k, v) {
      var i = lista.querySelector('input[value="' + k + '"]');
      if (!i || i.checked === v) return;
      i.checked = v;
      i.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (!sel.every(function (k) { return !!lista.querySelector('input[value="' + k + '"]'); })) return false;
    /* Troca um por vez, sem passar de 3 marcados (o 4º deixaria o ringue 3D sem cor) e sem ficar abaixo de 2. */
    for (var volta = 0; volta < 6; volta++) {
      var m = marcados();
      var falta = sel.filter(function (k) { return m.indexOf(k) < 0; });
      var sobra = m.filter(function (k) { return sel.indexOf(k) < 0; });
      if (!falta.length && !sobra.length) break;
      if (sobra.length && (m.length >= 3 || !falta.length) && m.length > 2) { mudar(sobra[0], false); continue; }
      if (falta.length && m.length < 3) { mudar(falta[0], true); continue; }
      if (sobra.length && m.length > 2) { mudar(sobra[0], false); continue; }
      break;
    }
    var fim = marcados();
    return fim.length === sel.length && sel.every(function (k) { return fim.indexOf(k) >= 0; });
  }

  function criterioAtual() {
    var b = document.querySelector('.chips button[data-uso][aria-pressed="true"]');
    return b ? b.getAttribute("data-uso") : "economia";
  }
  function escolherCriterio(uso) {
    if (!uso || !CRITERIOS[uso] || uso === criterioAtual()) return;
    var b = document.querySelector('.chips button[data-uso="' + uso + '"]');
    if (b) b.click();
  }

  function resultado(sel, aplicado) {
    var N = window.NOCAUTECEL;
    var uso = criterioAtual();
    var out = {
      ok: true,
      aparelhos: sel.map(ficha),
      criterio_ativo: uso,
      criterio_ativo_nome: CRITERIOS[uso] || uso,
      aplicado_na_pagina: !!aplicado,
      url: location.origin + location.pathname + "?p=" + sel.join(",") + (uso !== "economia" ? "&c=" + uso : ""),
      observacao: "Preços são valores registrados com a data da coleta, não cotações em tempo real. O cinturão é um veredito por critério, não nota de qualidade. No preço, só há cinturão com duas ofertas verificadas nos últimos sete dias. Campos null = não consta na ficha ou não verificado."
    };
    if (aplicado && N && typeof N.rodada === "function") {
      var r = N.rodada();
      if (r) {
        out.cinturao = r.semPreco ? null : (N.aparelhos[r.campeao] ? N.aparelhos[r.campeao].nome : r.campeao);
        out.cinturao_estado = r.estado;
        if (r.semPreco) out.cinturao_motivo = r.empatePreco ? "As menores ofertas comparáveis têm o mesmo preço." : "O cinturão de preço exige duas ofertas recentes e comparáveis.";
      }
      if (typeof N.calcula === "function") {
        out.vencedor_por_criterio = {};
        Object.keys(CRITERIOS).forEach(function (u) {
          try {
            var c = N.calcula(u, []);
            out.vencedor_por_criterio[u] = c && !c.semPreco && c.campeao && N.aparelhos[c.campeao] ? N.aparelhos[c.campeao].nome : null;
          } catch (e) { out.vencedor_por_criterio[u] = null; }
        });
      }
    }
    return out;
  }

  function comparar(entrada, opcoes) {
    entrada = entrada || {};
    var signal = opcoes && opcoes.signal ? opcoes.signal : (opcoes && typeof opcoes.aborted === "boolean" ? opcoes : null);
    if (abortado(signal)) return Promise.resolve({ ok: false, erro: "cancelado" });
    var pedidos = [entrada.celular_1, entrada.celular_2, entrada.celular_3].filter(function (v) { return v != null && String(v).trim() !== ""; });
    var sel = [], naoAchei = [];
    pedidos.forEach(function (p) {
      var k = resolve(p);
      if (!k) naoAchei.push(String(p));
      else if (sel.indexOf(k) < 0) sel.push(k);
    });
    if (naoAchei.length || sel.length < 2 || sel.length > 3) {
      return Promise.resolve({
        ok: false,
        erro: naoAchei.length ? "Não reconheci: " + naoAchei.join(", ") : "Escolha 2 ou 3 celulares diferentes.",
        dica: "Use listar_celulares para ver os códigos e nomes do catálogo."
      });
    }
    if (entrada.criterio && !CRITERIOS[entrada.criterio]) {
      return Promise.resolve({ ok: false, erro: "Critério inválido.", criterios_validos: Object.keys(CRITERIOS) });
    }
    return carregaDados().then(function () {
      if (abortado(signal)) return { ok: false, erro: "cancelado" };
      var aplicado = aplicarNaArena(sel);
      if (aplicado) escolherCriterio(entrada.criterio);
      return resultado(sel, aplicado);
    });
  }

  function listar(entrada, opcoes) {
    entrada = entrada || {};
    var signal = opcoes && opcoes.signal ? opcoes.signal : (opcoes && typeof opcoes.aborted === "boolean" ? opcoes : null);
    if (abortado(signal)) return Promise.resolve({ ok: false, erro: "cancelado" });
    var cat = catalogo();
    var marca = entrada.marca ? base(entrada.marca) : "";
    var busca = entrada.busca ? base(entrada.busca) : "";
    var itens = chaves().filter(function (k) {
      var a = cat[k];
      if (marca && base(a.marca) !== marca) return false;
      if (busca && (base(a.nome) + " " + k.toLowerCase()).indexOf(busca) < 0) return false;
      return true;
    }).map(function (k) { return { codigo: k, nome: cat[k].nome, marca: cat[k].marca }; });
    return Promise.resolve({ ok: true, total_catalogo: chaves().length, encontrados: itens.length, celulares: itens });
  }

  /* ---------- Formulário visível (declarativo + manual) ---------- */
  function preencheSelects() {
    var cat = catalogo();
    var ks = chaves().sort(function (a, b) { return cat[a].nome.localeCompare(cat[b].nome, "pt-BR"); });
    ["fc-1", "fc-2", "fc-3"].forEach(function (id) {
      var s = document.getElementById(id);
      if (!s || s.options.length > 1) return;
      ks.forEach(function (k) {
        var o = document.createElement("option");
        o.value = k; o.textContent = cat[k].nome;
        s.appendChild(o);
      });
    });
  }
  function ligaFormulario() {
    var form = document.getElementById("form-comparar");
    if (!form) return;
    preencheSelects();
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = document.getElementById("fc-status");
      var entrada = {
        celular_1: form.elements.celular_1.value,
        celular_2: form.elements.celular_2.value,
        celular_3: form.elements.celular_3.value
      };
      var p = comparar(entrada).then(function (r) {
        if (status) {
          status.textContent = r.ok
            ? (r.aplicado_na_pagina ? "Na arena: " + r.aparelhos.map(function (a) { return a.nome; }).join(" × ") : "Não consegui trocar a arena agora.")
            : r.erro;
        }
        if (r.ok && r.aplicado_na_pagina) {
          var alvo = document.getElementById("palpite");
          if (alvo) alvo.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        }
        return r;
      });
      /* WebMCP declarativo: devolve o resultado estruturado ao agente quando o envio veio dele. */
      if (ev.agentInvoked && typeof ev.respondWith === "function") {
        try { ev.respondWith(p); } catch (e) { /* navegador sem respondWith: segue o fluxo normal */ }
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ligaFormulario);
  else ligaFormulario();

  /* ---------- Registro imperativo WebMCP ---------- */
  if (!("modelContext" in document) || !document.modelContext || typeof document.modelContext.registerTool !== "function") return;

  var esquemaCelular = function (desc) {
    return { type: "string", description: desc + " Código do catálogo (ex.: edge, pura, ultra) ou nome do modelo (ex.: Galaxy S25 Edge)." };
  };
  var controlador = typeof AbortController === "function" ? new AbortController() : null;
  var opcoesRegistro = controlador ? { signal: controlador.signal } : undefined;
  window.addEventListener("pagehide", function () { if (controlador) controlador.abort(); });

  var ferramentas = [
    {
      name: "comparar_celulares",
      description: "Compara 2 ou 3 celulares do catálogo do Nocautecel: coloca-os na arena da página e devolve fichas (medidas em mm, peso, bateria, zoom), preço registrado com data da coleta, link de afiliado da Amazon e quem leva o cinturão por critério.",
      inputSchema: {
        type: "object",
        properties: {
          celular_1: esquemaCelular("Primeiro celular."),
          celular_2: esquemaCelular("Segundo celular."),
          celular_3: esquemaCelular("Terceiro celular, opcional."),
          criterio: { type: "string", enum: Object.keys(CRITERIOS), description: "Critério do cinturão, opcional: economia (preço), leveza (no bolso), foto (zoom), bateria, anos (durar anos)." }
        },
        required: ["celular_1", "celular_2"],
        additionalProperties: false
      },
      annotations: { readOnlyHint: false },
      execute: function (entrada, opcoes) { return comparar(entrada, opcoes); }
    },
    {
      name: "listar_celulares",
      description: "Lista os celulares do catálogo do Nocautecel (107 modelos) com código, nome e marca, com filtro opcional por marca ou busca por nome.",
      inputSchema: {
        type: "object",
        properties: {
          marca: { type: "string", description: "Filtra por marca, ex.: Samsung, Apple, Motorola, Xiaomi." },
          busca: { type: "string", description: "Trecho do nome do modelo, ex.: S25, Note 15, 17 Pro." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: function (entrada, opcoes) { return listar(entrada, opcoes); }
    }
  ];
  ferramentas.forEach(function (f) {
    try {
      var r = opcoesRegistro ? document.modelContext.registerTool(f, opcoesRegistro) : document.modelContext.registerTool(f);
      if (r && typeof r.catch === "function") r.catch(function () { /* registro recusado: o formulário manual continua */ });
    } catch (e) { /* API indisponível ou diferente: não afeta a página */ }
  });
})();
