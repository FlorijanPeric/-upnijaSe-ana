// Skrije pretekle datume (elementi z data-do="LLLL-MM-DD") in izpiše današnji datum.
(function () {
  var DNEVI = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];
  var t = new Date();
  var danes = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);

  document.querySelectorAll("[data-do]").forEach(function (el) {
    if (el.getAttribute("data-do") < danes) el.remove();
  });
  // data-od: prikaži šele od tega dne (npr. božični razpored)
  document.querySelectorAll("[data-od]").forEach(function (el) {
    if (el.getAttribute("data-od") > danes) el.remove();
  });
  // Prva stran: iz bazena dogodkov izberi 3 za »ta teden« in 2 za »napovedujemo« (pomembni imajo prednost).
  var bazen = document.getElementById("dogodki-bazen");
  if (bazen) {
    var k = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 6);
    var konec = k.getFullYear() + "-" + ("0" + (k.getMonth() + 1)).slice(-2) + "-" + ("0" + k.getDate()).slice(-2);
    var vsi = Array.prototype.slice.call(bazen.children);
    function izberi(seznam, n) {
      return seznam.slice()
        .sort(function (a, b) { return (b.hasAttribute("data-pomembno") - a.hasAttribute("data-pomembno")) || (a.dataset.odDne < b.dataset.odDne ? -1 : 1); })
        .slice(0, n)
        .sort(function (a, b) { return a.dataset.odDne < b.dataset.odDne ? -1 : 1; });
    }
    var teden = vsi.filter(function (li) { return li.dataset.odDne <= konec && li.dataset.doDne >= danes; });
    var naprej = vsi.filter(function (li) { return li.dataset.odDne > konec; });
    var cilj1 = document.getElementById("dogodki-teden"), cilj2 = document.getElementById("dogodki-naprej");
    izberi(teden, 3).forEach(function (li) { cilj1.appendChild(li); });
    izberi(naprej, 2).forEach(function (li) { li.classList.add("velik"); cilj2.appendChild(li); });
    bazen.remove();
  }

  document.querySelectorAll("[data-prazno]").forEach(function (list) {
    if (!list.children.length) {
      var p = document.createElement(list.tagName === "UL" ? "li" : "p");
      p.textContent = list.getAttribute("data-prazno");
      list.appendChild(p);
    }
  });

  var el = document.getElementById("danes");
  if (el) el.textContent = "Danes je " + DNEVI[t.getDay()] + ", " + t.getDate() + ". " + (t.getMonth() + 1) + ". " + t.getFullYear() + ".";
})();

// Slike iz župnije: menjava na 6 sekund, pikice, ustavi se ob dotiku/miški.
(function () {
  var slider = document.querySelector(".slider");
  if (!slider) return;
  var track = slider.querySelector(".slider-track");
  var dots = slider.querySelectorAll(".slider-dots button");
  var n = track.children.length;
  if (n < 2) return;
  var mirno = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function trenutna() { return Math.round(track.scrollLeft / track.clientWidth); }
  function pojdi(i) { track.scrollTo({ left: i * track.clientWidth, behavior: mirno ? "auto" : "smooth" }); }
  function osvezi() {
    var i = trenutna();
    dots.forEach(function (d, j) { d.setAttribute("aria-current", j === i ? "true" : "false"); });
  }
  dots.forEach(function (d, j) { d.addEventListener("click", function () { pojdi(j); }); });
  track.addEventListener("scroll", function () { window.requestAnimationFrame(osvezi); }, { passive: true });
  osvezi();

  var ustavljeno = false;
  ["mouseenter", "touchstart", "focusin"].forEach(function (e) { slider.addEventListener(e, function () { ustavljeno = true; }, { passive: true }); });
  slider.addEventListener("mouseleave", function () { ustavljeno = false; });
  if (!mirno) setInterval(function () { if (!ustavljeno && !document.hidden) pojdi((trenutna() + 1) % n); }, 6000);
})();

// Urejanje: samo za prijavljene v urejevalnik (prijava je shranjena v tem brskalniku).
// Obiskovalci ne vidijo ničesar; tudi kdor bi gumb ponaredil, brez prijave ne more nič spremeniti.
(function () {
  var ADMIN = "/admin/";
  var prijavljen = false;
  try { prijavljen = !!JSON.parse(localStorage.getItem("sveltia-cms.user") || "null"); } catch (e) {}
  if (!prijavljen) return;

  function povezava(pot, napis, cls) {
    var a = document.createElement("a");
    a.href = ADMIN + "#/collections/" + pot;
    a.textContent = napis;
    a.className = cls;
    return a;
  }

  document.querySelectorAll("[data-uredi]").forEach(function (el) {
    var pot = el.getAttribute("data-uredi");
    var napis = el.getAttribute("data-uredi-napis") || "✎ Uredi";
    el.classList.add("uredljivo");
    el.appendChild(povezava(pot, napis, "uredi"));
  });

  var vrstica = document.createElement("div");
  vrstica.className = "admin-vrstica";
  vrstica.appendChild(document.createTextNode("Urejanje "));
  vrstica.appendChild(povezava("oznanila/new", "+ Oznanila", "uredi"));
  vrstica.appendChild(povezava("novice/new", "+ Novica", "uredi"));
  var a = document.createElement("a");
  a.href = ADMIN;
  a.textContent = "Odpri urejevalnik";
  a.className = "uredi";
  vrstica.appendChild(a);
  var opomba = document.createElement("span");
  opomba.className = "muted";
  opomba.textContent = "Spremembe so na strani vidne v 1–2 minutah.";
  vrstica.appendChild(opomba);
  document.body.appendChild(vrstica);
  document.body.classList.add("admin");
})();

// "+ V koledar": pri pomembnih datumih (data-kal) prenese .ics datoteko za celodnevni dogodek.
(function () {
  function ics(datum, naslov) {
    var d = datum.replace(/-/g, "");
    var n = new Date(Date.UTC(+datum.slice(0, 4), +datum.slice(5, 7) - 1, +datum.slice(8, 10) + 1));
    var konec = n.getUTCFullYear() + ("0" + (n.getUTCMonth() + 1)).slice(-2) + ("0" + n.getUTCDate()).slice(-2);
    var cist = naslov.replace(/([,;\\])/g, "\\$1");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zupnija Sezana//SL", "BEGIN:VEVENT",
      "UID:" + d + "-" + Math.abs(naslov.split("").reduce(function (h, c) { return (h * 31 + c.charCodeAt(0)) | 0; }, 7)) + "@zupnija-sezana",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART;VALUE=DATE:" + d, "DTEND;VALUE=DATE:" + konec,
      "SUMMARY:" + cist, "LOCATION:Župnija Sežana", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }
  document.querySelectorAll("[data-kal]").forEach(function (li) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "v-koledar";
    b.textContent = "+ V koledar";
    b.title = "Dodaj v koledar na telefonu ali računalniku";
    b.addEventListener("click", function () {
      var blob = new Blob([ics(li.getAttribute("data-do"), li.getAttribute("data-kal"))], { type: "text/calendar;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = li.getAttribute("data-do") + ".ics";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
    li.appendChild(b);
  });
})();

// Iskanje (/iskanje/): indeks je vgrajen v stran, zato deluje brez strežnika.
(function () {
  var vnos = document.getElementById("q");
  var podatki = document.getElementById("iskalni-indeks");
  if (!vnos || !podatki) return;
  var indeks = JSON.parse(podatki.textContent);
  var seznam = document.getElementById("zadetki");
  var stanje = document.getElementById("iskanje-stanje");
  var privzeto = stanje.textContent;

  // Offline verzija (odprta z diska): /pot/ -> ../pot/index.html
  function pot(u) {
    if (location.protocol !== "file:") return u;
    var m = u.match(/^\/([^#?]*)(.*)$/);
    if (!m) return u;
    var p = m[1];
    if (p === "" || p.slice(-1) === "/") p += "index.html";
    return "../" + p + m[2];
  }
  function norm(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  indeks.forEach(function (z) { z._n = norm(z.n); z._b = norm(z.b); });

  function odlomek(z, besede) {
    var i = z._b.indexOf(besede[0]);
    if (i < 0) return z.b.slice(0, 160) + (z.b.length > 160 ? " …" : "");
    var od = Math.max(0, i - 60);
    return (od ? "… " : "") + z.b.slice(od, od + 180) + (od + 180 < z.b.length ? " …" : "");
  }
  function oznaci(el, besedilo, besede) {
    // varno: brez innerHTML, besedilo razrežemo na kose in zadetke damo v <mark>
    var n = norm(besedilo), poz = 0, re = new RegExp(besede.map(function (b) { return b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|"), "g"), m;
    while ((m = re.exec(n)) && m[0]) {
      el.appendChild(document.createTextNode(besedilo.slice(poz, m.index)));
      var k = document.createElement("mark"); k.textContent = besedilo.slice(m.index, m.index + m[0].length); el.appendChild(k);
      poz = m.index + m[0].length;
    }
    el.appendChild(document.createTextNode(besedilo.slice(poz)));
  }

  function isci() {
    var besede = norm(vnos.value).split(/\s+/).filter(function (b) { return b.length > 1; });
    seznam.textContent = "";
    if (!besede.length) { stanje.textContent = privzeto; return; }
    var zadetki = indeks.map(function (z) {
      var t = 0;
      for (var i = 0; i < besede.length; i++) {
        var vN = z._n.indexOf(besede[i]) >= 0, vB = z._b.indexOf(besede[i]) >= 0;
        if (!vN && !vB) return null;
        t += (vN ? 10 : 0) + (vB ? 1 : 0);
      }
      if (z.v === "Arhiv") t -= 0.5;
      return { z: z, t: t };
    }).filter(Boolean).sort(function (a, b) { return b.t - a.t; }).slice(0, 30);

    stanje.textContent = zadetki.length ? "Zadetkov: " + zadetki.length + (zadetki.length === 30 ? "+" : "") : "Ni zadetkov. Poskusite z drugo besedo.";
    zadetki.forEach(function (r) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = pot(r.z.u);
      if (/\.pdf$/i.test(r.z.u)) { a.target = "_blank"; a.rel = "noopener"; }
      oznaci(a, r.z.n, besede);
      var vrsta = document.createElement("span"); vrsta.className = "badge"; vrsta.textContent = r.z.v;
      var p = document.createElement("p"); p.className = "muted"; oznaci(p, odlomek(r.z, besede), besede);
      li.appendChild(a); li.appendChild(vrsta); li.appendChild(p);
      seznam.appendChild(li);
    });
    try { history.replaceState(null, "", "?q=" + encodeURIComponent(vnos.value)); } catch (e) {}
  }
  var cakaj;
  vnos.addEventListener("input", function () { clearTimeout(cakaj); cakaj = setTimeout(isci, 120); });
  var q = new URLSearchParams(location.search).get("q");
  if (q) { vnos.value = q; isci(); }
})();

// Prva stran: »Danes« – današnje maše iz urnika in morebitni dogodek iz pomembnih datumov.
(function () {
  var el = document.getElementById("danes-vrstica");
  var vir = document.getElementById("danes-podatki");
  if (!el || !vir) return;
  var p;
  try { p = JSON.parse(vir.textContent); } catch (e) { return; }
  var DNEVI = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];
  var t = new Date();
  var dan = DNEVI[t.getDay()];
  var iso = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);

  function ure(rows) {
    var r = (rows || []).filter(function (x) { return (x.dan || "").toLowerCase().split(/\s*\/\s*/)[0] === dan; })[0];
    if (!r) return "";
    return [r.dopoldne, r.popoldne].filter(Boolean).join(" in ");
  }
  var deli = [];
  var s = ure(p.sezana), v = ure(p.povir);
  if (s) deli.push("Sežana " + s);
  if (v) deli.push("Povir " + v);
  var dogodki = (p.datumi || []).filter(function (d) { return String(d.datum).slice(0, 10) === iso; })
    .map(function (d) { return d.opis; });

  var b = document.createElement("strong");
  b.textContent = "Danes, " + dan + " " + t.getDate() + ". " + (t.getMonth() + 1) + ".";
  el.appendChild(b);
  el.appendChild(document.createTextNode(" "));
  var besedilo = deli.length ? "Sveta maša: " + deli.join(" · ") + "." : "Danes ni redne svete maše.";
  if (dogodki.length) besedilo += " " + dogodki.join(" · ") + " – razpored maš je lahko drugačen, glejte oznanila.";
  el.appendChild(document.createTextNode(besedilo));
  el.hidden = false;
})();

// Oznanila: PDF prikaži kar na strani (pdf.js), stran za stranjo – deluje tudi na telefonih.
(function () {
  var okvir = document.querySelector(".pdf-pregled[data-pdf]");
  if (!okvir) return;
  var PDFJS = "/vendor/pdfjs/"; // pdf.js 3.11.174 (Mozilla, Apache-2.0), na istem strežniku kot stran
  var s = document.createElement("script");
  s.src = PDFJS + "pdf.min.js";
  s.onerror = function () { okvir.classList.add("napaka"); };
  s.onload = function () {
    var lib = window["pdfjs-dist/build/pdf"];
    if (!lib) return okvir.classList.add("napaka");
    lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
    lib.getDocument(okvir.getAttribute("data-pdf")).promise.then(function (pdf) {
      okvir.querySelector(".pdf-nalaganje").remove();
      var risi = function (st, platno) {
        pdf.getPage(st).then(function (stran) {
          var sirina = okvir.clientWidth;
          var osnovna = stran.getViewport({ scale: 1 });
          var gostota = Math.min(window.devicePixelRatio || 1, 2);
          var vp = stran.getViewport({ scale: (sirina / osnovna.width) * gostota });
          platno.width = vp.width;
          platno.height = vp.height;
          stran.render({ canvasContext: platno.getContext("2d"), viewport: vp }).promise.then(function () {
            platno.style.aspectRatio = ""; // od zdaj velja pravo razmerje narisane strani
          });
        });
      };
      var opazovalec = "IntersectionObserver" in window ? new IntersectionObserver(function (vnosi) {
        vnosi.forEach(function (v) {
          if (v.isIntersecting) { opazovalec.unobserve(v.target); risi(+v.target.dataset.stran, v.target); }
        });
      }, { rootMargin: "400px" }) : null;
      return pdf.getPage(1).then(function (prva) {
      var v1 = prva.getViewport({ scale: 1 });
      var razmerje = v1.width + " / " + v1.height; // pokončna ali ležeča stran
      for (var i = 1; i <= pdf.numPages; i++) {
        var platno = document.createElement("canvas");
        platno.dataset.stran = i;
        platno.setAttribute("role", "img");
        platno.setAttribute("aria-label", "Oznanila, stran " + i + " od " + pdf.numPages);
        okvir.appendChild(platno);
        // rezerviraj prostor (razmerje prve strani), da stran ne skače med nalaganjem
        platno.style.aspectRatio = razmerje;
        if (opazovalec) opazovalec.observe(platno); else risi(i, platno);
      }
      });
    }, function () { okvir.classList.add("napaka"); });
  };
  document.head.appendChild(s);
})();
