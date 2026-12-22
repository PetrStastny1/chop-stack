# Chop Stack: čtvrtá kontrola, CrazyGames Basic Launch

**Verdikt: NEODESÍLAT (dnes).** Po jedné malé opravě CSS (asi 15 minut) a novém buildu doporučuju **ODESLAT**.

**Šance na projití do Basic Launch:** dnes zhruba **55 %**, po opravě blockeru zhruba **60–65 %**. Technicky je Basic build čistý. Hlavní riziko, které opravou nezmizí, je podobnost se Slice Master. Ten je přímo na CrazyGames a FAQ CrazyGames uvádí „Unoriginal content (e.g. clones or asset flips)“ jako důvod, proč hra neprojde úvodní QA.

Kontroloval jsem 22. 12. 2026. Testoval jsem `submission/build-crazygames` (`index-B4VsP6xz.js`) a `submission/build-crazygames-full` (`index-D8xRly9N.js`). Čerstvý `vite build --mode crazygames` i `crazygames-full` dal bajtově stejné soubory jako commit `16a7bd8`, takže buildy i zipy odpovídají tomuto commitu.

**Pozor:** během kontroly (02:59) přibyl commit `ba5bd3c`, který mění fyziku (strop výšky letu 3,6 m), kameru a zdi. Buildy v `submission/` po něm znovu sestavené nejsou. Pokud se před odesláním přebuildí, je potřeba nový build aspoň rychle projít znovu. Tento commit omylem přibalil i část mých screenshotů z `docs/review/shots-4/`. Neškodí to, jen o tom vím.

## Postup
- Basic a Full build jsem servíroval staticky a vložil do iframe 800×450 (a dalších velikostí) na rodičovskou stránku vysokou 3300 px. Chrome běžel se swiftshaderem.
- SDK jsem podvrhl přes `route` na `sdk.crazygames.com`. Stub logoval všechna volání, uměl `muteAudio`, změnu nastavení, `locale` a reklamy. Zvlášť jsem SDK zablokoval, abych nasimuloval offline.
- Do stránky jsem přidal init skript, který loguje cílové hodnoty master gainu (0 / 0,8). Tím jsem ověřil ztlumení.
- Objednávku 1 jsem v buildu dohrál skutečnými kliky i jen mezerníkem.
- Matice 1280×720, 390×844 (dotyk), 844×390 (dotyk), 800×450 a 640×360 v EN i CS běžela na už spuštěném dev serveru `localhost:5191` (`?test`). Server nebyl můj a nechal jsem ho běžet. Objednávku 7 jsem krokoval přes `cut.autoplay/capture/advance`.
- Ve zdrojácích jsem nic neměnil a dočasné soubory v `/tmp` jsem smazal.

## Pravidla CrazyGames, podle kterých jsem kontroloval
docs.crazygames.com: `/requirements/intro/`, `/requirements/technical/`, `/requirements/gameplay/`, `/requirements/quality/`, `/requirements/game-covers/`, `/sdk/game/`, `/sdk/html5-v3/intro`, `/resources/basic-launch-metrics/` a `/faq/`. Pro srovnání jsem se díval i na stránku hry crazygames.com/game/slice-master.

Klíčové body:
- Basic Launch vyžaduje jen `gameplayStart`. Reklamy jsou zakázané a vypnou se, i kdyby byly integrované.
- Text musí být čitelný na mobilu a v iframe 16:9, nejmenší písmo 11 px při 800×450.
- Povinná je angličtina a jazyk se bere z `locale` v SDK.
- Zakázané je vlastní tlačítko pro celou obrazovku, cross-promo a externí odkazy.
- Fyzika musí být stejná při 144 a 165 Hz.
- Obálky musí mít 1920×1080, 800×1200 a 800×800 a jediný povolený text je název. Video má 15–20 s, 1080p ve formátu 16:9 i 2:3, bez zvuku, do 50 MB a doporučeně začíná obálkou.

## BLOCKER

1. **Na telefonu na výšku jsou useknuté výukové nápovědy u pánve, dřezu a denního menu.** CrazyGames chce text čitelný „on mobile screens“.
   - `.hint` má `white-space: nowrap` a je vystředěná přes `translateX(-50%)` (`src/styles/main.css:68`).
   - Na 390×844 je anglická věta „Steel pan: tap again in the air to jump over it.“ useknutá na „…jump over i“. Česká „Ocelová pánev: ťukni ještě jednou…“ je useknutá z obou stran („…lová pánev: … přeskoč ji“ chybí).
   - Nápověda u dřezu („Pozor na dřez! Ťukni ještě jednou ve vzduchu a přeskoč ho.“) je ještě delší. Na výšku jsem ji neviděl, ale bude useknutá taky.
   - Právě tyhle věty učí jedinou netriviální věc ve hře, totiž dvojí ťuknutí. Na šířku je všechno v pořádku.
   - Důkaz: `z-crop-hint-portrait-and-cs-pause.png`, `p-en-05-play-2800.png`, `p-cs-05-play-1300.png`, `p-en-06-pause.png`.
   - Oprava: `white-space: normal; max-width: calc(100vw - 24px); text-align: center`, nejspíš i menší písmo na úzké obrazovce.

## MAJOR

2. **Podobnost se Slice Master na CrazyGames.** Slice Master od PlayCalm je na crazygames.com/game/slice-master, má hodnocení 8,5 z asi 1,3 mil. hlasů a podobný je i Slice It All.
   - Stejné je ovládání jedním tlačítkem, krájení na trati, kovová překážka, konec trati na násobičích a nože za mince.
   - Odlišuje se kuchyňským tématem s kuchařem a 12 prostředími, stohy jídla po vrstvách, kombem ×2–×5, pánví, která nůž odhodí zpět, 120 pevnými objednávkami se třemi hvězdami, denním menu se sérií a noži, které mají vliv na hru.
   - Na CrazyGames je laťka originality nižší než na Poki a „hypercasual s vlastním tématem“ tam běžně projde. Jde ale o úsudek kurátora a já ho ověřit nemůžu.
   - Pomohlo by, kdyby obálka a první vteřiny videa víc ukazovaly, čím se hra liší, tedy kuchaře, kuchyni a stohy jídla. Obálka už tohle z velké části dělá.

## MINOR

3. **Česká pauza na 640×360 a 844×390 je natěsno.** „Pokračovat“ přetéká přes okraj tlačítka a ikona ▶ je useknutá na levé hraně. „Úvodní obrazovka“ se zalomí do dvou řádků. Důkaz: `t-cs-06-pause.png`, `l-cs-06-pause.png`, výřez v `z-crop-…png`. Na 800×450 je to v pořádku.
4. **Nápověda a vyskakovací texty prosvítají pod pauzou.** Nápověda zůstává pod pauzou a „Kombo ×2/×3“ a „+2“ prosvítají přes sheet (`s-cs-06-pause.png`, `p-en-06-pause.png`). Kosmeticky to působí neuklizeně.
5. **`happytime()` se volá po každé objednávce se 3 hvězdami,** a to už po objednávce 1 (`src/app/main.ts:184`). Dokumentace k tomu říká: „use this feature sparingly… you don't need to call it for level completion“. Lepší by bylo volat ho jen na konci kapitoly nebo při nové sérii.
6. **Esc přepíná pauzu.** Quality guidelines doporučují Esc nepoužívat, protože opouští fullscreen. Na pauzu stačí P a tlačítko. Esc ale nic nerozbije, protože pauza při opuštění fullscreenu dává smysl. Nepovinné.
7. **Home a End scrollují rodičovskou stránku** (End posune o 2900 px a Home vrátí nahoru). Mezerník, šipky, PageUp/PageDown a kolečko jsou blokované ve všech stavech, které jsem zkoušel: titulka, mapa, hra, pauza i výsledek. Stačí přidat `Home` a `End` do seznamu v `main.ts:389`.
8. **Fallback jazyka:** když SDK nedá locale, hra vezme `navigator.language`. CrazyGames chce fallback na angličtinu. Na portálu SDK locale dává vždy, takže to v praxi nevadí.
9. **Video nezačíná obálkou** (doporučení, ne povinnost). Hned na prvním snímku je hra s HUD.
10. **Pod 10 fps hra zpomalí místo přeskakování snímků** (`dt ≤ 0,1 s`). Na slabém Chromebooku to bude působit jako zpomalený pohyb. Platí z dřívějších kontrol.

## Co je v pořádku (ověřil jsem sám)
- **SDK v3 init:** skript `https://sdk.crazygames.com/crazygames-sdk-v3.js` se načte dynamicky, následuje `await init()` s časovým limitem 6 s. Volání jsou hlídaná přes `environment` `crazygames`/`local`, takže prostředí `disabled` nehází chyby.
- **Pořadí eventů v Basic buildu:**
  - po načtení `init → loadingStart → loadingStop` (loadingStop za ~4 s na swiftshaderu)
  - Play samo nic nepošle, `gameplayStart` přijde až s prvním ťuknutím
  - P dá `gameplayStop`, Esc pak `gameplayStart`
  - konec objednávky dá `gameplayStop` a `happytime`
  - Next ani Title screen nic dalšího nepošlou
  - žádné volání se neopakuje dvakrát za sebou
- **Ztlumení:** `muteAudio=true` od startu dá po odemčení zvuku master gain 0. Změna přes listener dá 0, a když se vrátí, 0,8. Portálové ztlumení přebije zapnutý zvuk ve hře, protože se podmínky spojují přes OR (`audio.ts`).
- **Žádné reklamy v Basic:** `requestAd` se nezavolalo a po skončení objednávky není tlačítko pro dvojnásobek. V kódu je volání hlídané `fullLaunch`.
- **Full build:** „Double coins (ad)“ zavolá `requestAd rewarded`, během reklamy jde gain na 0 a pak zpět. Odměna se zvedla z 37 na 74. Výsledek se vejde na 1280×720, 800×450, 640×360, 844×390 a 390×844, EN i CS, a všechna tlačítka jsou uvnitř (`f-*.png`). Blocker z recenze Poki je opravený.
- **Síť:** za celou session šly jen požadavky na `index.html`, JS, CSS a SDK. Jiné URL v buildu nejsou (zbytek jsou SVG namespacy). Nenašel jsem `window.open`, odkazy, cross-promo ani vlastní tlačítko pro celou obrazovku. Testovací hooky v buildu pro CrazyGames nejsou (`autoplayDaily` 0×).
- **Offline:** se zablokovaným SDK naběhne titulka za ~6,5 s (swiftshader), hra jde hrát a v konzoli je jen `ERR_INTERNET_DISCONNECTED` u skriptu SDK (`b-offline-cs-play.png`).
- **Velikost:** 4 soubory, 2,97 MB nekomprimovaně, 0,73 MB zip (JS 726 kB gzip). Limity jsou 50 MB pro úvodní stažení a 20 MB pro mobil. Cesty jsou relativní.
- **Jazyk:** SDK `cs-CZ` dá češtinu, `de-DE` angličtinu a SDK `en-US` přebije prohlížeč v češtině. Angličtina je výchozí.
- **Písmo:** nejmenší font je 12 px (token `--text-xs`). Na 800×450 jsem v DOM nenašel nic pod 11 px.
- **Fyzika:** pevný krok 60 Hz s akumulátorem, takže 144/165 Hz hrají stejně.
- **Mobil:** `user-select: none` na body, safe-area proměnné, zvuk se odemyká na `touchend`/`click`, orientace bez zámku a canvas vyplní obě orientace.
- **Ovládání:** myš, dotyk a klávesnice (Space, Enter, ↑, P, Esc). Objednávku 1 jsem dohrál jen mezerníkem.
- **Obálky:** 1920×1080, 800×1200 a 800×800, bez rámečku, jediný text je název, odpovídají hře (`covers.jpg`).
- **Videa:** 18 s, 1920×1080 a 1080×1620 (2:3), H.264, bez zvuku, obě ~19 MB. Ukazují skutečnou hru bez menu (`video-*-frames.jpg`).
- **Konzole:** v buildu ani v matici žádné chyby.

## Kurátorský pohled
- **Cíl do 10 s:** ano. Na titulce je „Flip the knife. Slice the stacks. Land on ×10.“, ve hře ručička s „Tap to flip the knife“ a první ťuknutí rozsekne stoh masa se šťávou a „+1“.
- **Pocit a smyčka:** body → combo → prkénko ×N → mince → nože s bonusem → hvězdy → další objednávka. Je to srozumitelné a výsledek s hvězdami, tally a mincemi je čistý. Skutečný pocit v reálném čase jsem na swiftshaderu (~4 fps) posoudit nemohl.
- **Vzhled:** jednotný, barevný a čitelný low-poly styl (Kenney a Quaternius), s vlastními noži, kuchařem, šťávou a 12 kuchyněmi. Sheety jsou čisté a stuhy už nejsou useknuté. Na Basic Launch je to nadprůměr. Vlastní art direction to ale není.
- **Přijme to CrazyGames?** Technicky ano. Rozhodne kurátor, jestli hru vyhodnotí jako klon Slice Master, nebo jako hru s vlastním tématem a obsahem. Myslím, že spíš projde.

## Požadavky: ověřené / neověřené

| Požadavek | Stav |
|---|---|
| SDK v3 init, běh bez SDK | ✅ |
| gameplayStart (povinné pro Basic) / gameplayStop | ✅ |
| loadingStart/Stop | ✅ |
| happytime | ⚠️ příliš často (minor 5) |
| muteAudio + listener | ✅ |
| Žádné reklamy v Basic | ✅ |
| Žádné externí požadavky a odkazy kromě SDK | ✅ |
| Velikost / počet souborů / relativní cesty | ✅ |
| Desktop a mobil, obě orientace | ✅ canvas a sheety, ❌ nápovědy na výšku (blocker 1) |
| Čitelnost textu ≥ 11 px při 800×450 | ✅ |
| Bez scrollu rodičovské stránky | ✅ šipky, mezerník, PgUp/PgDn a kolečko, ⚠️ Home/End (minor 7) |
| Klávesnice a dotyk | ✅ |
| Jazyk z SDK locale, angličtina | ✅ (⚠️ fallback, minor 8) |
| Stejná fyzika při různém Hz | ✅ (kód) |
| Obálky | ✅ |
| Videa | ✅ (⚠️ nezačínají obálkou) |
| Originalita | ⚠️ (major 2) |

**Co jsem ověřit nemohl:**
- skutečné CrazyGames SDK a QA Tool (`isQaTool`), tedy reálné pořadí eventů na portálu a chování jejich iframe a fullscreen tlačítka
- skutečnou dobu načtení a fps na GPU, mobilu a 4GB Chromebooku (swiftshader: titulka za ~6,5 s, ~4 fps)
- iOS Safari, aplikaci CrazyGames a skutečné safe areas
- 144/165 Hz v praxi (jen z kódu)
- zvuk poslechem (jen hodnoty gainu)
- rozložení AZERTY (hra používá `event.code`, takže by mělo fungovat)
- nápovědu k dřezu na výšku (odvozuji z délky textu)
- build po commitu `ba5bd3c`
- rozhodnutí kurátora o podobnosti se Slice Master
