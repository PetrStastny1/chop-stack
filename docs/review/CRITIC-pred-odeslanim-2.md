NEODESÍLAT (zatím). Šance na projití Basic Launch dnes zhruba 60 %, po opravě jednoho blockeru (zhruba hodina práce v CSS) zhruba 75 %.

# Chop Stack: druhá kontrola před odesláním na CrazyGames (Basic Launch)

Kontroloval jsem 22. 12. 2026 stav po commitu `4298267` (QA opravy) a `c1c88cf` (média). Hru jsem pouštěl z dev serveru (`?test`) a build `submission/build-crazygames` přes statický server, v Chrome se swiftshaderem, na 1280×720, 390×844 (dotyk), 844×390 (dotyk) a 800×450, anglicky a česky (`locale cs-CZ`). Objednávku 1 jsem dohrál přes `cut.autoplay` v reálném čase a pohyb jsem procházel po krocích přes `cut.capture`/`cut.advance`. Basic build jsem pustil s podvrženým SDK. Screenshoty jsou v `docs/review/shots-2/`.

## Co je od první kontroly jasně opravené
1. **Pauza na 800×450 a 844×390 se celá vejde.** Nastavení je ve dvou sloupcích a Resume, Restart, Orders i Title screen jsou v jednom řádku na obrazovce (anglicky). Na 1280×720 je pauza ve sloupci a celá viditelná. Důkaz: `s-06-pause.png`, `l-06-pause.png`, `d-06-pause.png`.
2. **Za koncem kuchyně už není prázdno.** Linku uzavírá boční zeď s texturou kuchyně a v popředí je podlaha. Platí to na titulce i ve hře. Důkaz: `d-01-title.png`, `l-01-title.png`, `d-05-play-4000.png`. Podlaha je jednobarevná plocha. Působí trochu prázdně, ale už ne nedodělaně.
3. **Ikona Nožů je nůž** (Lucide `slice`), už ne příbor. Důkaz: `d-01-title.png`, `p-01-title.png`.
4. **Popisky ×1 až ×10 jsou na šířku čitelné.** Čtou se šikmo, ale ne vzhůru nohama. Důkaz: `d-05-play-4000.png`, `d-08-result-3000.png`.
5. **Nůž na výšku (390×844) je v záběru, když řeže.** Řez, šťáva i jiskry jsou vidět uprostřed obrazovky. Důkaz: `p-order1-sequence.jpg` (20 snímků po 250 ms) a `p-play-grid.png`. Ve vrcholu letu ale rukojeť dál přesahuje levý okraj nebo horní HUD (viz minor 5).

## Co je v pořádku (ověřeno znovu)
- Konzole je bez chyb. V dev běhu jsou jen varování swiftshaderu a jedno `CONTEXT_LOST_WEBGL: loseContext`, nejspíš od úmyslně uvolněného renderu náhledů. V basic buildu s podvrženým SDK je seznam chyb prázdný.
- Úvodní stažení: `index-Dn2HOblA.js` má 2,94 MB, tedy 715 kB gzip. CSS má 5 kB gzip. Celkem 0,72 MB ve třech souborech s relativními cestami. Zip `chop-stack-crazygames-basic.zip` odpovídá složce s buildem.
- Externí odkazy: v buildu je jediná URL `sdk.crazygames.com/crazygames-sdk-v3.js` (zbytek jsou SVG namespacy). Žádné `window.open` ani `href` ven.
- SDK se volá jen v `src/platform/crazygames.ts`. Pořadí v basic buildu: `init, loadingStart, loadingStop`, `gameplayStart` až při prvním přehození, `gameplayStop` při pauze, znovu `gameplayStart` po resume a prvním ťuknutí a `gameplayStop` na výsledku. Volání se neopakují dvakrát za sebou. V basic buildu nebyla žádná reklama (`requestAd` se nezavolalo, je hlídané `fullLaunch`). Vynucené ztlumení jde přes `setPortalMute` na master gain (`src/game/feedback/audio.ts:37–58`).
- Cíl je jasný do 10 s i bez čtení: na titulce je podtitul „Flip the knife. Slice the stacks. Land on ×10.“, ve hře nápověda s ručičkou a první ťuknutí hned rozřízne stoh masa a rozhodí šťávu a jiskry. Na konci přijdou barevná prkénka ×1–×10, konfety a výsledek s hvězdami a mincemi. Odměnová smyčka (combo ×2–×5, body, prkénko, mince, nože za mince) funguje a je vidět.
- Menu, Objednávky, Nože, Denní menu, Nastavení i Pauza jsou dosažitelné. Zpět je na všech obrazovkách vlevo nahoře.
- Obálky (1920×1080, 800×1200, 800×800) jsou skutečné rendery ze hry a jediný text na nich je název. Hře odpovídají, viz `submission/covers-vs-game.jpg`. Videa trvají 18 s, mají 1920×1080 a 1080×1620, jsou bez zvuku a ukazují skutečnou hru (fruit bar, food stand, konec na prkénkách). Snímky: `video-frames.jpg`.

## Nálezy

### BLOCKER
1. **Na výsledku na 800×450 a 844×390 jsou useknuté popisky tlačítek, včetně hlavního „Next order“.** Je to nová vada z opravy pauzy.
   Na 800×450, tedy ve velikosti, ve které QA CrazyGames kontroluje, má výsledek po každé objednávce tlačítka „lext order >“ a „Title screen“ useknutá na obou stranách. Česky je to „í objednávk“ a „Úvodní obrazo“. Na pauze v češtině je useknuté „Pokračovat“ a „Úvodní obrazov“.
   Důkaz: `s-08-result-3000.png`, `l-08-result-3000.png`, `lcs-08-result-3000.png`, `scs-06-pause.png` a `s-10-basic-build-result.png` (přímo ze `submission/build-crazygames`). Změřeno v DOM: „Úvodní obrazovka“ má scrollWidth 172 px při šířce 146 px.
   Příčina: `src/styles/main.css:235–236`. V `@media (max-height: 520px)` má `.sheet .actions` vždy 4 sloupce, ale výsledek má jen 3 tlačítka, takže čtvrtý sloupec zůstane prázdný a tlačítka jsou úzká. Navíc mají `white-space: nowrap; overflow: hidden` a obsah je vystředěný, takže se text usekne z obou stran. Ellipsis se neukáže, protože text je v jednom flex řádku s ikonou.
   Oprava: počet sloupců podle počtu tlačítek (`grid-auto-flow: column` místo pevných 4), pokud se popisek nevejde, dovolit zalomení na dva řádky a zkontrolovat to v EN i CS.

### MAJOR
2. **Stuha nahoře na každém sheetu je useknutá na všech velikostech mimo krátké obrazovky.** Další vedlejší účinek opravy.
   „Clean cut!“/„Served!“ na výsledku a „Paused“ na pauze mají na 1280×720 a 390×844 useknutou horní polovinu písmen. Důvod: `.sheet` má teď `overflow-y: auto` (`main.css:94`) a stuha stojí na `top: 0` s `translate(-50%, -40%)` (`main.css:95`), takže její horní část je mimo box a ořízne se. Na krátkých obrazovkách to maskuje `-20%` (`main.css:231`).
   Důkaz: `d-08-result-3000.png`, `p-08-result-3000.png`, `d-06-pause.png`.
   Je to první věc, kterou hráč i QA vidí po každé objednávce, a vypadá to jako rozbité UI. Oprava: dát scroll na vnitřní obal sheetu, ne na `.sheet`, nebo stuhu posunout dovnitř.

### MINOR
3. Na krátké obrazovce překrývá zavírací křížek v Nastavení tlačítko „Off“ u Hudby (`l-02-settings.png`). Kliknutí na pravou polovinu „Off“ zavře sheet.
4. Nápověda „Tap to flip the knife“ (a v Denním menu „Denní menu: každý den nové jídlo.“) zůstává na obrazovce celou první objednávku, je vidět i pod pauzou a zakrývá spodní část linky, kde se řeže (`s-05-play-1300.png`, `s-06-pause.png`, `scs-09-daily.png`). Měla by zmizet po prvních pár přehozeních.
5. Na výšku se nůž ve vrcholu letu dostává za horní okraj nebo za panel se skóre a rukojeť přesahuje levý okraj (`p-order1-sequence.jpg`, snímky 1, 2, 6, 10 a 11). Hratelné to je, ale záběr je dost těsný.
6. Na 800×450 nůž ve vrcholu přehození vyjede nad horní okraj (`s-05-play-900.png`).
7. Ve videu na výšku i na šířku jsou popisky prkének pořád položené bokem podél prkénka (`video-frames.jpg`, poslední snímek). Na šířku ve hře je to v pořádku.
8. Video nezačíná obálkou (doporučení CrazyGames, nepovinné). Obálka je render z enginu s názvem a nápis „Chop“ nebo „Stack“ zakrývá kuchařovu čepici (`covers/cover-800x1200.jpg`).
9. `index.html` (a build) obsahuje `<meta name="claude:search">` se starým popisem hry („slice only the ingredients the order ticket asks for“). Neškodí, ale je to pozůstatek, který do odevzdaného buildu nepatří.
10. Z první kontroly dál platí: klávesnice funguje jen během hry a pod 10 fps hra zpomalí (`dt` je omezené na 0,1 s), místo aby zahazovala snímky.

## Verdikt
Tři ze čtyř hlavních bodů první kontroly jsou opravené (pauza, prázdno, ikona a k tomu čitelná prkénka) a čtvrtý (nůž na výšku) je zlepšený na minor. Oprava pauzy ale rozbila výsledek: na 800×450 má hlavní tlačítko po každé objednávce useknutý text a na všech velikostech je useknutá stuha nahoře. U hry, kterou CrazyGames už odmítl kvůli kvalitě, by takové vady neposílal. Oprava je malá, jen v `src/styles/main.css`. Potom je potřeba znovu projít výsledek, pauzu a nastavení na 800×450, 844×390, 1280×720 a 390×844 v EN i CS, a pokud bude všechno čisté, doporučuji ODESLAT.
