# Župnija Sežana – spletna stran

Statična stran ([Eleventy](https://www.11ty.dev/)) z urejevalnikom vsebine ([Sveltia CMS](https://github.com/sveltia/sveltia-cms)) na `/admin/`.

## Urejanje vsebine

Odpri `https://<domena>/admin/` in se prijavi. Tam lahko:

- dodaš nova **tedenska oznanila** (*Oznanila → Nova*: nedelja + PDF in/ali besedilo). Naslov lahko ostane prazen –
  samo se izpiše »Veselo oznanilo št. NN« (številka tedna v letu). Na prvi strani so
  zadnja poudarjena kot »Ta teden«, pod njimi prejšnja dva tedna, vsa starejša so v arhivu na `/oznanila/`. Zadnja so dosegljiva tudi na stalnem naslovu `/oznanila.pdf`.
- dodajaš/urejaš/skrivaš **novice** in **reportaže** (besedilo + slike),
- urejaš **pomembne datume**, **termine priprave na krst**, **bralce beril**,
- urejaš **urnik maš in verouka**, **slike iz župnije** (galerija na vrhu prve strani),
  kontaktne podatke, uradne ure, GSM župnika in TRR,
- vklopiš **obvestilo na vrhu strani** (rumena vrstica, npr. »Danes ni večerne maše«) – samo se skrije po izbranem datumu,
- izpolniš **praznični razpored maš** (npr. Božič): okvir na prvi strani je viden od–do izbranih datumov,
- urejaš stran **Zakramenti** (*Strani → Zakramenti*).

Naložene slike se same pomanjšajo (najv. 1600 px, WebP), zato lahko nalagaš kar fotografije s telefona.
Na prvi strani je vrstica **Danes** z današnjimi mašami iz urnika (in dogodkom, če je ta dan med pomembnimi datumi).

Po kliku *Objavi* se spremembe shranijo v git repo, CI pa stran v 1–2 minutah ponovno zgradi.
Pretekli datumi (prazniki, krst, bralci) se na strani skrijejo sami. Pri pomembnih datumih je gumb
*+ V koledar*, ki dogodek doda v koledar na telefonu.

**Iskanje** (`/iskanje/`) išče po straneh, novicah, reportažah, oznanilih, urnikih in starem arhivu.
Indeks se zgradi ob vsaki objavi in je vgrajen v stran – strežnik ni potreben.

**Hitro urejanje:** ko si v tem brskalniku prijavljen v urejevalnik, se na sami strani pri vsakem delu
prikaže gumb *✎ Uredi* (in *+ Nova novica*, *+ Nova oznanila*), spodaj pa vrstica za urejanje.
Klik te odpelje naravnost na pravo mesto v urejevalniku. Obiskovalci teh gumbov ne vidijo.

Admin strani ni nikjer v povezavah in je označena z `noindex`. Urejati lahko samo tisti,
ki ima dostop do git repoja – brez prijave se ne da ničesar spremeniti.

## Prva stran: dogodki in »Spominjamo se«

- **Ta teden v župniji**: tedenska oznanila + 3 dogodki tega tedna. **Napovedujemo**: naslednja 2 dogodka.
  Dogodki pridejo iz polja *Dogodki tega tedna* pri vsakih oznanilih in iz *Pomembnih datumov*.
  Brskalnik sam izbere, kateri so ta teden (pomembni imajo prednost); pretekli se skrijejo.
- Vsak dogodek ima **ikono** (izbira v urejevalniku) in lahko je označen kot **pomemben** (poudarjen okvir).
- **Spominjamo se**: fotografije župljanov (*Datumi, urniki, kontakt → Spominjamo se*). Slike, označene
  »Na sliki so otroci«, se prikažejo **samo**, če je označeno tudi »Soglasje staršev pridobljeno«.

### Predlog dogodkov iz PDF-ja z jezikovnim modelom

    LLM_BASE_URL=https://api.deepseek.com/v1 LLM_API_KEY=... LLM_MODEL=deepseek-chat npm run dogodki
    npm run dogodki -- 2026-12-20 --suho     # samo pokaže predlog

Skripta prebere PDF najnovejših oznanil, model predlaga dogodke (datum, ura, naslov, opis, ikona, pomembno)
in jih zapiše v `index.md`. Deluje s katerimkoli OpenAI-združljivim API-jem. **Predlog vedno preglej**
v urejevalniku, preden objaviš. Ključa nikoli ne shranjuj v repo.

## Struktura

    src/
      _data/        datumi, bralci, urnik, site, galerija, obvestilo, praznicni, spomini (.json); stara.js (arhiv za iskanje)
      scripts/      dogodki-iz-oznanil.mjs (predlog dogodkov z modelom)
      oznanila/     en teden = ena mapa (LLLL-MM-DD/index.md + PDF)
      novice/       ena novica = ena .md datoteka
      reportaze/    ena reportaža = ena .md datoteka
      admin/        urejevalnik (config.yml = kaj se da urejati)
      img/, files/  slike in PDF-ji
      *.njk         predloge strani
    public/         zgrajena stran (ne urejaj, ni v gitu)

## Lokalno

    npm install
    npm start          # http://localhost:8080

Urejevalnik lokalno: odpri http://localhost:8080/admin/ v Chrome/Edge →
*Work with Local Repository* → izberi to mapo. Spremembe se zapišejo direktno v `src/`.

## Prijava v urejevalnik

Repo je na GitHubu (`FlorijanPeric/-upnijaSe-ana`), urejevalnik je nanj že povezan.

- **Z žetonom** (deluje takoj): v GitHubu *Settings → Developer settings → Fine-grained tokens*, dostop samo do
  tega repoja, pravica *Contents: Read and write*. Na `/admin/` izberi *Sign In Using Access Token*.
- **Z gumbom »Sign In with GitHub«**: potrebuje prijavni strežnik (brezplačni Cloudflare Worker
  [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth)), naslov vpiši v `config.yml` kot `base_url`.
- Urejati lahko samo člani repoja. Vsaka objava je commit v `main`.

## Podstrani

- **Novice**: vsaka ima svojo stran `/novice/<ime>/` (ime = naslov datoteke brez datuma), s slikami in listanjem.
- **Oznanila**: vsak teden ima stran `/oznanila/LLLL-MM-DD/`: dogodki, besedilo, PDF prikazan kar na strani
  (pdf.js v `src/vendor/pdfjs/`, deluje tudi na telefonih), prenos PDF-ja in besedilo iz PDF-ja (tudi za iskanje).

## Ob izbiri gostovanja

1. Repo potisni na GitLab (ali GitHub).
2. V `src/admin/config.yml` izpolni `backend` (repo, in za lasten GitLab še `base_url`, `api_root`, `app_id`).
   `app_id` dobiš tako, da v GitLabu ustvariš *Application* z redirect URL `https://<domena>/admin/` in scope `api`
   (ne-zaupna / non-confidential).
3. `.gitlab-ci.yml` je pripravljen za GitLab Pages. Za druge gostitelje: build ukaz `npm run build`, izhodna mapa `public`.
4. Urednike dodaj v repo kot člane z vlogo *Developer* ali več.

## Arhiv

Stare podstrani (zgodovina, galerije oratorijev, misijon 2012 …) so v `src/stara/` in se objavijo
na istih naslovih kot na stari strani, zato stari linki delajo. `aktiv.html`, `opis.html` in
`report.html` preusmerijo na nove strani.
