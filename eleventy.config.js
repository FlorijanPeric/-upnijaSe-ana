import fs from "node:fs";
import path from "node:path";

const DNEVI = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];

function toDate(v) {
  if (v instanceof Date) return v;
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

// Številka tedna po ISO (ponedeljek–nedelja). Ujema se s številko »Veselega oznanila« (št. 48 = 29. 11. 2026).
function teden(v) {
  const d = toDate(v);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
const naslovOznanil = (o) => o.data.naslov || `Veselo oznanilo št. ${teden(o.data.datum)}`;

export default function (eleventyConfig) {
  eleventyConfig.addFilter("naslovOznanil", naslovOznanil);
  // JSON, varen za vstavljanje v <script type="application/json">
  eleventyConfig.addFilter("jsonVarno", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));
  eleventyConfig.addPassthroughCopy("src/img");
  eleventyConfig.addPassthroughCopy("src/files");
  eleventyConfig.addPassthroughCopy("src/oznanila/**/*.pdf");
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.addPassthroughCopy("src/styles.css");
  eleventyConfig.addPassthroughCopy("src/main.js");
  for (const f of ["favicon.ico", "favicon.svg", "apple-touch-icon.png", "icon-512.png", "og-image.png"]) {
    eleventyConfig.addPassthroughCopy(`src/${f}`);
  }
  // Stare podstrani (arhiv) ostanejo na istih naslovih kot na stari strani.
  eleventyConfig.addPassthroughCopy({ "src/stara": "/" });
  eleventyConfig.ignores.add("src/stara/**");

  // "9. 8. 2026"
  eleventyConfig.addFilter("datum", (v) => {
    const d = toDate(v);
    return `${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${d.getUTCFullYear()}`;
  });
  // "nedelja"
  eleventyConfig.addFilter("dan", (v) => DNEVI[toDate(v).getUTCDay()]);
  // "2026-08-09" (za skrivanje preteklih datumov v brskalniku)
  eleventyConfig.addFilter("iso", (v) => toDate(v).toISOString().slice(0, 10));

  const objavljeni = (glob) => (api) =>
    api.getFilteredByGlob(glob).filter((p) => p.data.objavljeno !== false).reverse();
  eleventyConfig.addCollection("novice", objavljeni("src/novice/*.md"));
  eleventyConfig.addCollection("reportaze", objavljeni("src/reportaze/*.md"));

  // Oznanila: vsak teden svoja mapa (src/oznanila/LLLL-MM-DD/index.md + PDF), najnovejša prva.
  let zadnjiPdf = null;
  eleventyConfig.addCollection("oznanila", (api) => {
    const vsa = api
      .getFilteredByGlob("src/oznanila/*/index.md")
      .sort((a, b) => toDate(b.data.datum) - toDate(a.data.datum));
    const sPdf = vsa.find((o) => o.data.pdf);
    zadnjiPdf = sPdf ? path.join(path.dirname(sPdf.inputPath), path.basename(sPdf.data.pdf)) : null;
    return vsa;
  });
  // Dogodki za prvo stran: iz vseh oznanil (polje "dogodki") in iz pomembnih datumov, po datumu.
  // Kateri so »ta teden« in kateri »napovedujemo«, odloči brskalnik glede na današnji dan (main.js).
  eleventyConfig.addCollection("dogodki", (api) => {
    const vsi = [];
    for (const o of api.getFilteredByGlob("src/oznanila/*/index.md")) {
      for (const d of o.data.dogodki || []) vsi.push({ ...d, vir: "oznanila" });
    }
    const datumi = api.getAll()[0]?.data?.datumi?.prazniki || [];
    for (const d of datumi) vsi.push({ datum: d.datum, naslov: d.opis, ikona: d.ikona, pomembno: d.pomembno, vir: "datumi" });
    return vsi
      .filter((d) => d.datum && d.naslov)
      .map((d) => ({ ...d, iso: toDate(d.datum).toISOString().slice(0, 10), isoDo: d.do ? toDate(d.do).toISOString().slice(0, 10) : null }))
      .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0));
  });
  // Spominjamo se: slike z otroki samo s soglasjem staršev
  eleventyConfig.addFilter("vidniSpomini", (slike) => {
    const v = (slike || []).filter((s) => s.slika && (!s.otroci || s.soglasje));
    return v.slice(0, v.length >= 6 ? 6 : v.length >= 3 ? 3 : v.length); // polne vrstice po 3
  });
  // "10.30 in 18.30" iz vrstice urnika
  eleventyConfig.addFilter("ure", (r) => [r?.dopoldne, r?.popoldne].filter(Boolean).join(" in "));
  const MESECI = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];
  eleventyConfig.addFilter("mesec", (v) => MESECI[toDate(v).getUTCMonth()]);
  eleventyConfig.addFilter("danVMesecu", (v) => toDate(v).getUTCDate());

  // Zadnja oznanila so vedno dosegljiva tudi na /oznanila.pdf (stari naslov).
  eleventyConfig.on("eleventy.after", ({ dir }) => {
    if (zadnjiPdf) fs.copyFileSync(zadnjiPdf, path.join(dir.output, "oznanila.pdf"));
  });
  // Javni naslov PDF-ja za vnos oznanil
  eleventyConfig.addFilter("pdfUrl", (o) => {
    const mapa = path.posix.dirname(o.page.inputPath).replace(/^(\.\/)?src/, "");
    return mapa + "/" + encodeURIComponent(path.posix.basename(o.data.pdf));
  });
  // [[2026, [...]], [2025, [...]]] za arhiv oznanil
  eleventyConfig.addFilter("poLetih", (list) => {
    const leta = new Map();
    for (const o of list) {
      const l = toDate(o.data.datum).getUTCFullYear();
      if (!leta.has(l)) leta.set(l, []);
      leta.get(l).push(o);
    }
    return [...leta];
  });
  // Kratek povzetek besedila (za kartice novic)
  eleventyConfig.addFilter("izvlecek", (html, dolzina = 140) => {
    const t = String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([.,;:!?…])/g, "$1").trim();
    return t.length > dolzina ? t.slice(0, t.lastIndexOf(" ", dolzina)) + " …" : t;
  });
  // ID vnosa v urejevalniku (ime datoteke brez končnice)
  eleventyConfig.addFilter("vnos", (p) => path.posix.basename(p.page.inputPath, ".md"));

  // Iskalni indeks (strani, novice, reportaže, oznanila, stare strani) kot JSON, varen za <script>.
  // Iz izvorne datoteke (brez predlog, HTML in markdown oznak) – upodobljena vsebina tu še ni na voljo.
  const golo = (src) => String(src || "")
    .replace(/\{#[\s\S]*?#\}|\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&rarr;/g, "→").replace(/&middot;/g, "·").replace(/&amp;/g, "&").replace(/&[a-z]+;/g, " ")
    .replace(/[*_#>`]+/g, " ")
    .replace(/\s+/g, " ").replace(/ ([.,;:!?…])/g, "$1").trim();
  eleventyConfig.addFilter("iskalniIndeks", function (all, stara, urnik, datumi) {
    const izid = [];
    // Podatki iz _data (urnik, datumi) – sicer jih iskalnik ne bi našel
    if (urnik) {
      const mase = (rows) => rows.map((r) => `${r.dan} ${[r.dopoldne, r.popoldne].filter(Boolean).join(", ")}`).join(" · ");
      izid.push({ u: "/#mase", n: "Urnik svetih maš", v: "Urnik", b: `Sežana – sv. Martin: ${mase(urnik.mase_sezana)}. Povir – sv. Peter: ${mase(urnik.mase_povir)}. Maša, maše, sveta maša, nedeljska maša.` });
      const ver = (rows) => rows.map((r) => `${r.razred}: ${r.dan} ${r.ura}`).join(" · ");
      izid.push({ u: "/aktivnosti/#verouk", n: `Urnik verouka ${urnik.verouk_leto}`, v: "Urnik", b: `Sežana: ${ver(urnik.verouk_sezana)}. Povir: ${ver(urnik.verouk_povir)}.` });
    }
    if (datumi) {
      izid.push({ u: "/#mase", n: "Pomembnejši datumi", v: "Urnik", b: datumi.prazniki.map((d) => `${eleventyConfig.getFilter("datum")(d.datum)} ${d.opis}`).join(" · ") });
    }
    for (const p of all) {
      const ip = p.page.inputPath;
      if (ip.includes("/novice/") || ip.includes("/reportaze/")) {
        const zbirka = ip.includes("/novice/") ? "novice" : "reportaze";
        if (p.data.objavljeno === false) continue;
        const id = p.data.sidro || path.posix.basename(ip, ".md");
        izid.push({ u: `/${zbirka}/#${id}`, n: p.data.title, v: zbirka === "novice" ? "Novica" : "Reportaža", b: golo(p.rawInput) });
      } else if (ip.includes("/oznanila/")) {
        const n = `${naslovOznanil(p)} (${toDate(p.data.datum).toISOString().slice(0, 10).split("-").reverse().map(Number).join(". ")})`;
        const u = p.data.pdf ? path.posix.dirname(ip).replace(/^(\.\/)?src/, "") + "/" + encodeURIComponent(path.posix.basename(p.data.pdf)) : "/oznanila/";
        izid.push({ u, n, v: "Oznanila", b: golo(p.rawInput) });
      } else if (p.url && !["/", "/oznanila/"].includes(p.url) && p.outputPath && String(p.outputPath).endsWith(".html") && !p.data.eleventyExcludeFromCollections) {
        izid.push({ u: p.url, n: p.data.title || "Prva stran", v: "Stran", b: golo(p.rawInput).slice(0, 6000) });
      }
    }
    for (const s of stara || []) izid.push({ u: s.url, n: s.naslov, v: "Arhiv", b: s.besedilo });
    return JSON.stringify(izid).replace(/</g, "\\u003c");
  });

  // Offline verzija (npm run offline): relativne povezave, da se index.html odpre z dvoklikom.
  const OFFLINE = process.env.OFFLINE === "1";
  if (OFFLINE) {
    eleventyConfig.addTransform("offline", function (html) {
      if (typeof this.page.outputPath !== "string" || !this.page.outputPath.endsWith(".html")) return html;
      const globina = this.page.url.split("/").filter(Boolean).length;
      const nazaj = "../".repeat(globina) || "./";
      return html.replace(/(href|src)="\/(?!\/)([^"#?]*)([^"]*)"/g, (_, attr, pot, rep) => {
        if (pot === "" || pot.endsWith("/")) pot += "index.html";
        return `${attr}="${nazaj}${pot}${rep}"`;
      });
    });
  }

  return {
    dir: { input: "src", output: OFFLINE ? "offline" : "public" },
    templateFormats: ["njk", "md"],
    markdownTemplateEngine: false,
  };
}
