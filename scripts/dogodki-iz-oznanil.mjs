#!/usr/bin/env node
// Iz PDF-ja tedenskih oznanil z jezikovnim modelom izlušči dogodke in jih kot PREDLOG zapiše v index.md.
// Urednik jih nato pregleda in popravi v urejevalniku (Oznanila → vnos → Dogodki).
//
// Uporaba:
//   npm run dogodki                     # najnovejša oznanila, ki še nimajo dogodkov
//   npm run dogodki -- 2026-12-20       # določen teden
//   npm run dogodki -- 2026-12-20 --suho      # samo izpiše, ne zapiše
//   npm run dogodki -- 2026-12-20 --prepisi   # prepiše obstoječe dogodke
//
// Potrebne spremenljivke okolja (katerikoli ponudnik z OpenAI-združljivim API-jem):
//   LLM_BASE_URL  npr. https://api.deepseek.com/v1 ali https://api.openai.com/v1
//   LLM_API_KEY   ključ (NIKOLI ga ne shranjuj v repo)
//   LLM_MODEL     npr. deepseek-chat
import fs from "node:fs";
import path from "node:path";
import { extractText, getDocumentProxy } from "unpdf";

const MAPA = "src/oznanila";
const IKONE = ["masa", "kriz", "sveca", "zvezda", "spoved", "hisa", "srce", "darilo", "knjiga", "skupina", "glasba", "zvon", "koledar"];

const args = process.argv.slice(2);
const suho = args.includes("--suho");
const prepisi = args.includes("--prepisi");
const izbran = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));

const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
if (!LLM_BASE_URL || !LLM_API_KEY || !LLM_MODEL) {
  console.error("Manjka LLM_BASE_URL, LLM_API_KEY ali LLM_MODEL (glej začetek skripte).");
  process.exit(1);
}

// --- izberi teden ---
const tedni = fs.readdirSync(MAPA).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
const imaDogodke = (md) => /^dogodki:/m.test(md.split(/^---$/m)[1] || "");
const teden = izbran || tedni.find((d) => !imaDogodke(fs.readFileSync(path.join(MAPA, d, "index.md"), "utf8")));
if (!teden) { console.log("Vsa oznanila že imajo dogodke."); process.exit(0); }

const mdPot = path.join(MAPA, teden, "index.md");
const md = fs.readFileSync(mdPot, "utf8");
if (imaDogodke(md) && !prepisi && !suho) {
  console.error(`${teden} že ima dogodke. Dodaj --prepisi, če jih želiš zamenjati.`);
  process.exit(1);
}
const pdfIme = (md.match(/^pdf:\s*(.+)$/m) || [])[1]?.trim().replace(/^["']|["']$/g, "");
if (!pdfIme) { console.error(`${teden}: ni PDF-ja.`); process.exit(1); }

// --- besedilo iz PDF ---
const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync(path.join(MAPA, teden, path.basename(pdfIme)))));
const { text } = await extractText(pdf, { mergePages: true });
console.log(`${teden}: ${text.length} znakov besedila iz PDF-ja`);

// --- vprašaj model ---
const navodila = `Si pomočnik župnije Sežana. Iz besedila tedenskih oznanil (nedelja ${teden}) izlušči KONKRETNE dogodke
in obvestila za župljane: maše ob posebnih priložnostih, spovedovanje, srečanja, predavanja, praznovanja, zbiranja, obiske bolnikov ipd.
NE vključuj: duhovnih razmišljanj, molitev, svetopisemskih odlomkov, življenjepisov svetnikov, člankov.
Vrni SAMO JSON objekt oblike {"dogodki":[...]}, vsak dogodek:
{"datum":"LLLL-MM-DD","do":"LLLL-MM-DD ali null (za večdnevne)","ura":"npr. 19.30 ali null","naslov":"kratko, največ 6 besed",
 "opis":"en stavek z ključnimi podatki (kje, kdo)","ikona":"ena od: ${IKONE.join(", ")}","pomembno":true/false}
Leto izpelji iz datuma oznanil (dogodki so v tednih po ${teden}; januar je lahko že naslednje leto).
Če dogodek nima določenega dne (npr. "pokličite za blagoslov"), uporabi datum oznanil in "do" čez dva tedna.
"pomembno": true samo za 1–2 najpomembnejša dogodka (npr. spovedovanje pred praznikom, slovesnost). Največ 6 dogodkov.`;

const odg = await fetch(`${LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_API_KEY}` },
  body: JSON.stringify({
    model: LLM_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [{ role: "system", content: navodila }, { role: "user", content: text.slice(0, 24000) }],
  }),
});
if (!odg.ok) { console.error(`API napaka ${odg.status}: ${(await odg.text()).slice(0, 300)}`); process.exit(1); }
const vsebina = (await odg.json()).choices?.[0]?.message?.content || "";
let dogodki;
try { dogodki = JSON.parse(vsebina.replace(/^```(json)?|```$/g, "").trim()).dogodki; }
catch { console.error("Model ni vrnil veljavnega JSON-a:\n" + vsebina.slice(0, 500)); process.exit(1); }

// --- preveri in počisti ---
const jeDatum = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
dogodki = (Array.isArray(dogodki) ? dogodki : [])
  .filter((d) => d && jeDatum(d.datum) && typeof d.naslov === "string" && d.naslov.trim())
  .slice(0, 6)
  .map((d) => {
    const o = { datum: d.datum };
    if (jeDatum(d.do) && d.do > d.datum) o.do = d.do;
    if (d.ura) o.ura = String(d.ura).trim();
    o.naslov = d.naslov.trim();
    if (d.opis) o.opis = String(d.opis).trim();
    o.ikona = IKONE.includes(d.ikona) ? d.ikona : "koledar";
    if (d.pomembno === true) o.pomembno = true;
    return o;
  });
if (!dogodki.length) { console.log("Model ni našel dogodkov."); process.exit(0); }

// --- zapiši v YAML (nizi kot JSON = veljaven YAML) ---
const yaml = "dogodki:\n" + dogodki.map((d) =>
  Object.entries(d).map(([k, v], i) => `${i ? "    " : "  - "}${k}: ${typeof v === "string" && k !== "datum" && k !== "do" ? JSON.stringify(v) : v}`).join("\n")
).join("\n") + "\n";

console.log("\nPredlagani dogodki:\n" + yaml);
if (suho) process.exit(0);

const [, fm, ...telo] = md.split(/^---$/m);
const brezStarih = fm.replace(/^dogodki:\n(?:[ \t]+.*\n?)*/m, "");
fs.writeFileSync(mdPot, `---${brezStarih.replace(/\n*$/, "\n")}${yaml}---${telo.join("---")}`);
console.log(`Zapisano v ${mdPot}. Preglej dogodke v urejevalniku, preden objaviš.`);
