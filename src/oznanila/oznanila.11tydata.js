// Vsak teden oznanil ima svojo podstran /oznanila/LLLL-MM-DD/ s pregledovalnikom PDF-ja in besedilom iz PDF-ja.
import fs from "node:fs";
import path from "node:path";
import { extractText, getDocumentProxy } from "unpdf";
import { naslov } from "../../lib/oznanila.js";

const predpomnilnik = new Map(); // pot+čas spremembe -> besedilo (hitrejše ponovne gradnje)

async function besediloIzPdf(pot) {
  try {
    const kljuc = pot + ":" + fs.statSync(pot).mtimeMs;
    if (!predpomnilnik.has(kljuc)) {
      const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync(pot)));
      const { text } = await extractText(pdf, { mergePages: true });
      predpomnilnik.set(kljuc, text.replace(/[ \t]+\n/g, "\n").trim());
    }
    return predpomnilnik.get(kljuc);
  } catch (e) {
    console.warn(`[oznanila] besedila iz ${pot} ni bilo mogoče prebrati: ${e.message}`);
    return "";
  }
}

const teden = (d) => path.basename(path.dirname(d.page.inputPath));

export default {
  layout: "oznanila-teden.njk",
  eleventyComputed: {
    permalink: (d) => `/oznanila/${teden(d)}/`,
    title: (d) => naslov(d),
    description: (d) => `Tedenska oznanila župnije Sežana za nedeljo ${d.datum instanceof Date ? d.datum.toISOString().slice(0, 10) : d.datum}.`,
    besediloPdf: (d) => (d.pdf ? besediloIzPdf(path.join(path.dirname(d.page.inputPath), path.basename(d.pdf))) : ""),
  },
};
