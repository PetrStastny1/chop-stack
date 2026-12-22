# Chop Stack: třetí kontrola, tentokrát pro Poki

**Verdikt: NEODESÍLAT.**
Šanci, že Poki hru přijme (projde Player Fit a Web Fit Testem až do vydání), odhaduju dnes na **5–10 %**. Když opravím technické body níže, bude to zhruba **10–15 %**. Hlavní překážka není technická. Hra je mechanicky skoro totožná se Slice Master, který na Poki už je, a Poki takové hry podle svých pravidel výslovně odmítá.

Kontroloval jsem 22. 12. 2026 přímo `submission/build-poki`. Ověřil jsem, že čerstvý `vite build --mode poki` dá bajtově stejný JS (`index-gL8somf-.js`), takže build odpovídá HEAD `ac83b5c`. Build jsem servíroval staticky a pouštěl v Chrome přes swiftshader v rozlišeních 1280×720, 390×844 (dotyk), 844×390 (dotyk), 800×450 a 640×360 (nejmenší rozměr, který Poki uvádí), anglicky i česky (`locale cs-CZ`). Poki SDK jsem podvrhl přes `page.route` na `game-cdn.poki.com` a zvlášť jsem ho zablokoval (offline). Hooky `?test` jsou i v produkčním buildu, takže jsem je použil pro krokování (`cut.capture/advance`) a autoplay. Screenshoty jsou v `docs/review/shots-3/`. Na zdrojácích jsem nic neměnil.

## Pravidla Poki, podle kterých jsem kontroloval
- sdk.poki.com/requirements a /new-requirements (povinné požadavky)
- sdk.poki.com/html5 a /sdk-documentation (SDK v2)
- sdk.poki.com/poki-quality-guidelines (kvalita, klony)
- sdk.poki.com/game-thumbnail, /working-with-ai, /what-is-p4d
- poki.com/blog/what-makes-high-quality-browser-game

## BLOCKER

1. **Na 640×360 není vidět „Next order“ a na 844×390 je useknuté.** Poki build má na výsledku navíc tlačítko „Double coins (ad)“. V Basic buildu, který kontrolovaly první dvě recenze, ho nebylo, a právě kvůli němu teď řada akcí přetéká pod spodní okraj.
   - 640×360 je první z rozměrů, které Poki v požadavcích jmenuje (640×360, 836×470, 1031×580). Tam je hlavní tlačítko „Next order“, „Replay“ a „Title screen“ na y 341–389, tedy celé pod obrazovkou. Vidět je jen žlutý proužek a hráč musí scrollovat uvnitř sheetu, což ho nenapadne. Důkaz: `t-en-07-result.png`, `t-cs-07-result.png`, `t-en-08-result-other.png`.
   - Na telefonu na šířku (844×390) je stejná řada na y 341–401, takže je useknutá spodní polovina tlačítek. Česky je useknutý i dvouřádkový text „Další objednávka“. Důkaz: `l-en-07-result.png`, `l-cs-07-result.png`, `l-cs-08-result-other.png`. Na skutečném telefonu s lištou prohlížeče bude výška ještě menší.
   - Na 800×450 se to vejde těsně (`s-en-07-result.png`, `s-cs-07-result.png`).
   - Oprava: na krátké výšce dát „Double coins“ do jedné řady s „Next order“ (Poki to tak ostatně chce, viz major 4), nebo zmenšit tally a hvězdy. Pak znovu projít 640×360, 844×390 a třeba 750×340.

2. **Hra je klon Slice Master a Poki klony výslovně odmítá.** Na tomhle to podle mě padne, i kdyby technika byla čistá.
   - Poki quality guidelines odmítají hru, která kopíruje herní smyčku, cíle a ovládání beze změny („Copying the gameplay loop, goals, and inputs unchanged is rejected“), stejně jako hru se shodnou progresí a ekonomikou. Navíc tam stojí: „AI art doesn't make a copied concept original.“
   - Slice Master (PlayCalm) je přímo na poki.com/en/g/slice-master a má hodnocení 4,2 z přibližně 950 tisíc hlasů. PlayCalm je dlouholetý partner Poki.
   - Co je stejné: ovládání (jedno ťuknutí přehodí nůž), cíl (projet trať a rozřezat, co se dá), řezání stohů po vrstvách (Petrovo vlastní zadání: „koš potravin jako ty barevné cihly“), kovová překážka, díra, která ukončí běh, prkénka s násobičem na konci a obchod s noži za mince. Pořadí obrazovek i ekonomika (body → násobič → mince → nůž) odpovídají.
   - Co je jiné: kuchyňské téma s kuchařem a 12 prostředími, jídlo místo barevných cihel, pánve nůž odhodí zpátky místo okamžitého konce, combo ×2–×5, 120 pevných objednávek se třemi hvězdami místo nekonečných levelů, denní menu se sérií, nože s bonusem k mincím a širším perfektním řezem (u Slice Master jsou jen kosmetické) a násobiče jen do ×10 (Slice Master má až ×50).
   - To všechno jsou obměny obsahu a ekonomiky, ne nový mechanický nápad. Poki píše, že podobnost se dá vyřešit „more innovation or changes to visuals, mechanics“. Tady by to musel být skutečný twist v jádru hry, ne další kuchyně.
   - Ke stejnému dojmu přispívá Kenney Food Kit. Je to velmi rozšířený CC0 balík a Poki píše, že odmítá i hry „that reuse templates or assets with little change“.

## MAJOR

3. **Esc hru nepozastaví.** Podle /new-requirements musí hra ovládaná klávesnicí umět pauzu a pokračování přes ESC nebo mezerník a k tomu posílat SDK eventy. Mezerník tu přehazuje nůž a pauza je jen na P. V `src/app/main.ts:378–390` žádné `Escape` není. Ověřil jsem to tak, že po stisku Esc byl počet `pause-sheet` 0 a do SDK nic neodešlo.

4. **Kolečko myši a šipka dolů scrollují stránku Poki.** Poki chce, aby hra blokovala mezerník, šipky i kolečko. Vložil jsem hru do iframe 800×450 na scrollovatelnou stránku: na titulce i ve hře posunula šipka dolů rodičovskou stránku o 40 px a kolečko o 400 px. Mezerník neposunul nic. `preventDefault` je jen pro Space/Enter/ArrowUp, a to jen v režimu `play`, a pro `wheel` neexistuje vůbec. Důkaz: `f-iframe-scroll.png` (stránka je odscrollovaná) a log ze skriptu (`after ArrowDown 40`, `after wheel 440`).

5. **Tlačítka u odměňované reklamy nesplňují nová pravidla Poki.** Poki chce, aby vedle tlačítka s reklamou bylo ve stejnou chvíli běžné pokračovací tlačítko, zelené a aspoň stejně velké. Tlačítko s reklamou nesmí být zelené a musí mít výraznou ikonu 🎬/🎞️.
   - V buildu je „Double coins (ad)“ tyrkysové s ikonou ▶ (`play`), tedy stejnou jako u „Play“.
   - „Next order“ je hořčicově žluté, ne zelené.
   - Důkaz: `f-result-with-double.png`, `d-en-07-result.png`.
   - Co je v pořádku: popisek „(ad)/(reklama)“, odměna jen při `true`, tlačítko po použití zmizí a nic se nedá vybrat dvakrát, potvrzení je číslem a zvukem mincí a bez SDK nebo s adblockem se tlačítko vůbec neukáže.

6. **V produkčním buildu zůstaly testovací hooky.** S `?test` dostane kdokoli `window.cut` s `autoplay`, `start(n)` (otevře jakýkoli level) a `advance`. Poki chce mít odstraněný „all debug code, dev tools, and test artifacts“. Je to podmínka v `main.ts` (`import.meta.env.DEV || …has('test')`). Pro Poki build stačí podmínka jen na `DEV`. Média se dají točit z dev serveru.

7. **Obálka neodpovídá tomu, co Poki u thumbnailů chce.** Poki chce čtverec bez textu a titulků s jedním jasným objektem v popředí a jednoduchým pozadím. `cover-800x800` má velký nápis „Chop Stack“, busy kostkovanou zeď, kuchaře, tři stohy i dřez. Navíc v mřížce na poki.com bude ležet vedle Slice Master se stejným motivem (nůž a stohy), což Poki u thumbnailů „nearly identical … for search traffic“ zmiňuje. Animovaný thumbnail Poki chce až v soft release, videa by na to stačila.

## MINOR

8. Restart a „Replay“ nevolají `commercialBreak`. Pořadí přes `next` sedí (`gameplayStop → commercialBreak → … → gameplayStart` při prvním přehození). Ale „Restart“ z pauzy, „Replay“ na výsledku, otevření levelu z mapy a „Play“ z titulky jdou rovnou do hry. Dokumentace u „death and restart“ uvádí `gameplayStop, commercialBreak, gameplayStart`. Není to porušení pravidel, jen ušlé příležitosti k reklamě.
9. Česká pauza na 640×360 a 844×390: „Pokračovat“ se dotýká okraje tlačítka a ikona ▶ leží na jeho levé hraně (`t-cs-06-pause.png`, `l-cs-06-pause.png`). „Úvodní obrazovka“ se zalomí na dva řádky. Čte se to, ale vypadá to natěsno.
10. Na výšku 390×844 vyjede popup „Combo“ za pravý okraj („Com…“) a přes počítadlo mincí (`p-en-05-play-2800.png`). Na šířku popup „Kombo ×2“ prosvítá nad pauzou (`l-cs-06-pause.png`).
11. Čísla ×3 na prkénkách se na desktopu za výsledkem čtou vzhůru nohama nebo šikmo (`d-en-07-result.png`) a ve videu leží bokem (`video-landscape-stills.jpg`, poslední snímek).
12. Bez SDK (zablokované nebo offline) hra jede, ale titulka naskočí až asi za 6 s, i když se síť odmítne hned. Většinu času zabere swiftshader, takže na skutečné GPU to bude rychlejší. Nemám to ale změřené (viz neověřené).
13. Pod 10 fps hra zpomalí, místo aby přeskakovala snímky (`dt ≤ 0,1 s`). Tohle platí z předchozích kontrol a na slabých Chromeboocích to Poki uvidí jako „poor performance“.
14. Poki nedává locale přes SDK v2 a hra bere `navigator.language`. To je v pořádku. Jen poznamenávám, že jazyky jsou dva (EN, CS), a Poki chce „multiple languages“ pro globální publikum.

## Co je opravdu v pořádku (ověřil jsem sám)
- **Pořadí SDK eventů** s podvrženým SDK (1280×720): `init → gameLoadingFinished`, po kliku na Play nic, `gameplayStart` až při prvním přehození, pauza `gameplayStop`, resume `gameplayStart`, konec objednávky `gameplayStop`, „Double coins“ `rewardedBreak` (+82 mincí místo 41), „Next order“ `commercialBreak`, pak `gameplayStart` při prvním přehození. Restart z pauzy dá `gameplayStop → gameplayStart` a „Title screen“ dá `gameplayStop`. Žádný event se neopakuje dvakrát za sebou a během reklamy nechodí žádné eventy. Audio jde během breaků na nulu přes master gain (`audio.ts setAdMute`). Klávesy během reklamy nic nedělají, protože hra je ve stavu `over`.
- **Selhání SDK:** když je `game-cdn.poki.com` zablokovaný, hra naběhne, jde hrát, reklamy jsou vypnuté a tlačítko pro dvojnásobek se neukáže. V konzoli nejsou žádné chyby.
- **Externí požadavky:** v buildu je jediná URL `https://game-cdn.poki.com/scripts/v2/poki-sdk.js` (zbytek jsou SVG namespacy). Za celou session šly požadavky jen na lokální server a na Poki CDN. Nejsou tu fonty, CDN, analytika, `window.open` ani externí `href`. Nejsou tu ani reklamy mimo SDK, splash nebo logo studia.
- **Velikost:** JS má 2,94 MB (724 kB gzip) a CSS 5 kB gzip. Zip má 730 kB a 4 soubory s relativními cestami. Poki doporučuje pod 8 MB, takže je tu velká rezerva.
- **Incognito:** `localStorage` je v `try/catch` (`save.ts`) a postup se ukládá.
- **Orientace a celá obrazovka:** canvas vyplní 1280×720, 390×844, 844×390, 800×450 i 640×360 bez letterboxu.
- **Dotyk a myš:** ťuknutí nebo klik přehodí nůž a pauza nespustí přehození. Klávesnice: Space, Enter, ↑ a P (Esc chybí, viz major 3).
- **Cíl do 10 s bez textu:** nůž, stoh masa a ručička s nápovědou. První ťuknutí hned řízne, cákne šťáva a naskočí „+2“ (`d-en-05-play-1300.png`). Na konci je vidět řada barevných prkének ×1–×10.
- **Odměnová smyčka:** combo, body, násobič, mince, 12 nožů s bonusem, 3 hvězdy na 120 objednávkách a denní menu se sérií. Hloubka na Poki stačí.
- **Vzhled:** čistý, barevný a jednotný (Kenney low-poly, ocelové nože s odlesky, kuchař, šťáva, konfety). UI je čitelné a sheety mají správně stuhu i na 1280×720 a 390×844. Stuhy useknuté v recenzi 2 jsou opravené ve všech velikostech, které jsem zkoušel. Celkově je to ale „hezký Kenney“, ne vlastní art direction. Na Poki homepage, kterou Poki dává jako měřítko, je to průměr.

## Požadavky Poki: ověřené a neověřené

| Požadavek | Stav |
|---|---|
| SDK init, pokračovat i při selhání | ✅ ověřeno (podvržené i blokované SDK) |
| gameLoadingFinished po načtení | ✅ |
| gameplayStart při prvním vstupu, ne při načtení | ✅ |
| gameplayStop při pauze, výsledku a menu | ✅ |
| Stejný event ne dvakrát za sebou | ✅ |
| commercialBreak před další hrou | ✅ u „Next“, ⚠️ chybí u restartu a replay (minor 8) |
| rewardedBreak jen po jasně označeném tlačítku | ✅ text „(ad)“, ❌ chybí 🎬 ikona a zelené pokračovací tlačítko (major 5) |
| Ztlumení zvuku během reklamy | ✅ (kód a pořadí callbacků) |
| Klávesy vypnuté během reklamy | ✅ (stav `over`) |
| Žádné externí požadavky kromě SDK | ✅ |
| Žádné externí odkazy, splash ani branding | ✅ |
| Žádné reklamy mimo SDK, žádná adblock zeď | ✅ |
| Mobil i desktop, celá obrazovka na výšku i na šířku | ✅ canvas, ❌ výsledek na 640×360 a 844×390 (blocker 1) |
| Škálování na 640×360, 836×470 a 1031×580 | ❌ 640×360 (blocker 1). 836×470 a 1031×580 jsem nefotil, 800×450 a 1280×720 jsou v pořadku |
| ESC nebo mezerník pro pauzu | ❌ (major 3) |
| Zablokovat scroll stránky (mezerník, šipky, kolečko) | ❌ šipky a kolečko (major 4) |
| Incognito (`localStorage` v try/catch) | ✅ |
| Žádný debug kód | ❌ `?test` hooky (major 6) |
| Úvodní stažení pod 8 MB | ✅ 0,73 MB |
| Thumbnail čtverec ≥ 628 px bez textu | ❌ obsahuje titulek (major 7) |
| Originalita, ne klon | ❌ (blocker 2) |
| Vícejazyčnost | ⚠️ jen EN a CS |
| Žádné nákupy měny | ✅ |

**Co jsem ověřit nemohl:**
- skutečnou dobu načtení a fps na reálném mobilu a GPU (měl jsem jen swiftshader, kde titulka naskočí asi za 5–6 s)
- chování se skutečným Poki SDK a Poki Inspectorem, tedy skutečné reklamy, jejich ztlumení na reálném zařízení a jestli Inspector něco hlásí
- jak hra vypadá uvnitř skutečného Poki playeru (rozměry iframe, fullscreen tlačítko Poki)
- iOS Safari a tablet (automatické mobilní ovládání)
- jak se hraje lidskou rukou v reálném čase (swiftshader dává asi 4 fps, takže pocit ze hry hodnotím ze stepovaných snímků, videí a předchozích recenzí)
- 836×470 a 1031×580 (jen 800×450 a 1280×720 kolem nich)
- jak Poki konkrétně posoudí podobnost (záleží na kurátorovi a Player Fit Testu)

## Co bych dělal
Technické body 1 a 3–7 zaberou zhruba den: CSS výsledku na nízké výšce, Esc, `preventDefault` pro šipky a kolečko, barva a ikona tlačítek, hooky jen v DEV a čtvercový thumbnail bez textu s jedním nožem a stohem. Bez nového mechanického nápadu ale hra na Poki nejspíš padne jako klon Slice Master. Pokud má jít na Poki, potřebuje jádro, které Slice Master nemá, třeba aby se v kuchyni opravdu vařilo (krájení podle receptu ovlivní násobič), dva nože nebo nějaký prostorový prvek. Jinak bych ji poslal na CrazyGames. Tam už Slice It All vedle Slice Master existuje a laťka originality je nižší. Jen pozor: Poki chce exkluzivitu, takže až po rozhodnutí, kam hra půjde.

*Poznámka k průběhu: během testu jsem omylem zkopíroval pomocnou `parent.html` do `submission/` a `serve.pid` do kořene repa. Obojí jsem hned smazal a na buildu ani na zdrojácích jsem nic nezměnil.*
