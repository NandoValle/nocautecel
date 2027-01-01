/* Nocautecel — Google Analytics 4.
   Uma cópia só. Cada página HTML inclui este arquivo uma vez.
   Ele carrega o gtag.js (G-PYXZVVJSDL) e observa cliques de saída.
   Não altera o link: a navegação segue no target=_blank, com beacon. */
(function () {
  var ID = "G-PYXZVVJSDL";
  if (window.__nocautecelGa4) return;
  window.__nocautecelGa4 = true;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  gtag("js", new Date());
  gtag("config", ID);

  var src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  if (!document.querySelector('script[src="' + src + '"]')) {
    var s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  /* Lojas de compra além da Amazon. A ficha oficial também aponta para
     samsung.com e motorola.com.br; o clique_saida só vale no botão de loja. */
  var LOJAS = [
    ["kabum.com.br", "KaBuM!"],
    ["samsung.com.br", "Samsung"],
    ["samsung.com", "Samsung"],
    ["motorola.com.br", "Motorola"],
    ["fastshop.com.br", "Fast Shop"],
    ["lg.com.br", "LG"],
    ["lg.com", "LG"]
  ];

  function hostDe(href) {
    try {
      return new URL(href, location.href).hostname.replace(/^www\./i, "").toLowerCase();
    } catch (e) {
      return "";
    }
  }

  function casa(host, base) {
    return host === base || host.slice(-(base.length + 1)) === "." + base;
  }

  function ehAmazon(host) {
    return host === "amzn.to" ||
      host === "link.amazon" || casa(host, "link.amazon") ||
      casa(host, "amazon.com.br");
  }

  function lojaDe(host) {
    for (var i = 0; i < LOJAS.length; i++) {
      if (casa(host, LOJAS[i][0])) return LOJAS[i][1];
    }
    return "";
  }

  function texto(el) {
    return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100);
  }

  /* #s-quem troca o nome por um estado quando ninguém leva o critério.
     O aparelho continua em #r-quem. Estado não é nome: omite. */
  var ESTADO = { "Sem cinturão": 1, "Empate por preço": 1, "Sem comparação de preço atual": 1 };

  function nomeDe(el) {
    var t = el ? texto(el) : "";
    return t && !ESTADO[t] ? t : "";
  }

  function aparelhoDe(a) {
    var art = a.closest("article");
    var h3 = art && art.querySelector("h3");
    var doCard = nomeDe(h3);
    if (doCard) return doCard;
    if (a.closest("#resumo")) return nomeDe(document.getElementById("r-quem"));
    if (a.id === "s-comprar" || a.closest("#bilhete") || a.closest("#s-lojas")) {
      return nomeDe(document.getElementById("s-quem")) || nomeDe(document.getElementById("r-quem"));
    }
    return "";
  }

  function botaoDeLoja(a) {
    var rel = a.getAttribute("rel") || "";
    return rel.indexOf("sponsored") >= 0 ||
      a.classList.contains("loja-extra") ||
      a.classList.contains("comprar") ||
      texto(a).indexOf("Ver na ") === 0;
  }

  function noClique(ev) {
    if (ev.type === "click" && ev.button !== 0) return;
    if (ev.type === "auxclick" && ev.button !== 1) return;
    var alvo = ev.target && ev.target.closest ? ev.target : null;
    if (!alvo && ev.target && ev.target.parentElement) alvo = ev.target.parentElement;
    if (!alvo || !alvo.closest) return;
    var a = alvo.closest("a");
    if (!a || !a.href) return;
    var host = hostDe(a.href);
    if (!host) return;
    var amazon = ehAmazon(host);
    var loja = amazon ? "" : lojaDe(host);
    if (!amazon && !(loja && botaoDeLoja(a))) return;

    var params = {
      link_url: a.href,
      link_domain: host,
      link_text: texto(a),
      page_location: location.href,
      transport_type: "beacon"
    };
    var aparelho = aparelhoDe(a);
    if (aparelho) params.aparelho = aparelho;
    if (loja) params.loja = loja;
    gtag("event", amazon ? "clique_amazon" : "clique_saida", params);
  }

  document.addEventListener("click", noClique, true);
  document.addEventListener("auxclick", noClique, true);
})();
