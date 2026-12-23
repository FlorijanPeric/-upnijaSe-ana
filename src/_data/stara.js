// Besedilo starih podstrani (src/stara/**.html) za iskalnik. Stare strani so v UTF-8 ali windows-1250.
import fs from "node:fs";
import path from "node:path";

const KOREN = "src/stara";
const PRESKOCI = new Set(["aktiv.html", "opis.html", "report.html", "index2.html"]); // preusmeritve / duplikati
const ENTITETE = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', hellip: "…", ndash: "–", mdash: "—",
  scaron: "š", Scaron: "Š", ccaron: "č", Ccaron: "Č", zcaron: "ž", Zcaron: "Ž", raquo: "»", laquo: "«" };

function beri(datoteka) {
  const b = fs.readFileSync(datoteka);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); }
  catch { return new TextDecoder("windows-1250").decode(b); }
}

function besedilo(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&([a-z]+);/gi, (m, e) => ENTITETE[e] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

function poisci(mapa) {
  return fs.readdirSync(mapa, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(mapa, e.name);
    if (e.isDirectory()) return poisci(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
}

export default function () {
  return poisci(KOREN)
    .filter((p) => !PRESKOCI.has(path.relative(KOREN, p)))
    .map((p) => {
      const html = beri(p);
      const naslov = besedilo((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "") || path.basename(p);
      const rel = path.relative(KOREN, p).split(path.sep).join("/");
      return { url: "/" + rel.replace(/(^|\/)index\.html$/, "$1"), naslov, besedilo: besedilo(html).slice(0, 4000) };
    })
    .filter((s) => s.besedilo.length > 40);
}
