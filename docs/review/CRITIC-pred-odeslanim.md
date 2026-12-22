NEODESÍLAT (zatím). Šance na projití Basic Launch dnes zhruba 45 %, po opravě tří hlavních bodů níže zhruba 70 %.

# Chop Stack: kontrola před odesláním na CrazyGames (Basic Launch)

Kontroloval jsem 22. 12. 2026 buildy `submission/build-crazygames` a `-full`, obálky, videa a STORE.md. Hru jsem pustil v Chrome přes swiftshader na 1280×720, na telefonu na výšku 390×844 (dotyk), na telefonu na šířku 844×390 (dotyk) a v nejmenším iframe, které CrazyGames testuje, 800×450. Hrál jsem klikáním, ťukáním a klávesami. Hooky `?test` jsem použil jen pro krokované hodiny (swiftshader tu dává 4 fps), pro dohrání objednávky do výsledku a pro podvržené SDK.

## Co je v pořádku
- Hra se načte bez chyb v konzoli (jediná chyba je zablokované `sdk.crazygames.com` v mém sandboxu). Titulka je vidět zhruba za 1,5 s. Úvodní stažení je 0,73 MB gzip (2,9 MB rozbalené), dva soubory a relativní cesty.
- Cíl pochopíš do 10 s: na lince je nůž, stohy masa a hint „Tap to flip the knife“. Na první objednávku stačí rytmicky ťukat (s rozestupem 0,9 s jsem měl 3 hvězdy a 12/12) a i bezhlavé ťukání ji dohraje s 1 hvězdou. Sink v objednávce 12 mě při čistě rytmickém ťukání shodil, takže se tam opravdu rozhoduje.
- S podvrženým SDK chodí `init`, `loadingStart/Stop`, `gameplayStart` při prvním přehození, `gameplayStop` při pauze a výsledku a `happytime` za 3 hvězdy. Basic nemá žádnou reklamu. Full má `rewarded` za dvojnásobek mincí a midgame až po 3 minutách. Nucené ztlumení jde přes master gain. Jazyk se bere z `systemInfo.locale` (cs-CZ dá češtinu) a zbytek padá na angličtinu.
- Menu, Objednávky (mapa 6 kapitol), Nože (12 nožů), Denní menu, Nastavení (zvuk, hudba, otřesy, Auto/EN/CS), pauza (tlačítkem i klávesou P, při skrytí karty se hra sama pozastaví) a výsledek (Další, Znovu, Úvod) fungují. EN a CS texty jsou kompletní a žádný text nemá pod 11 px.
- Obálky mají přesně 1920×1080, 800×1200 a 800×800, je na nich jen název a odpovídají hře. Videa trvají 18 s, mají 1920×1080 a 1080×1620 (2:3), jsou bez zvuku a ukazují skutečnou hru.

## Nálezy

### BLOCKER
1. **Pauza je ořízlá na 800×450, tedy přesně ve velikosti, ve které QA CrazyGames kontroluje čitelnost, a na telefonu na šířku.**
   Jak to zopakovat: okno 800×450, Hrát, ikona pauzy vlevo nahoře. Karta má pevnou výšku 410 px a obsah 494 px s `overflow: visible`. Tlačítko „Title screen“ leží na y 462–514, tedy mimo obrazovku, a nedá se na něj odscrollovat. Žluté „Resume“ přetéká přes spodní hranu karty. Na 844×390 (dotyk) jsou mimo obrazovku Restart, Orders i Title screen, takže z rozehrané objednávky se hráč nedostane do menu jinak než jejím dohráním.
   Screenshoty: `shots/s-06-pause.png`, `shots/l-06-pause.png`, `shots/s-07-pause-scrolled.png`.
   Oprava: na nízké výšce dát nastavení do kompaktního řádku nebo je schovat za ozubené kolo, případně kartě dát `overflow-y: auto`. Hlavně se ale všechna tlačítka musí vejít bez scrollování.

### MAJOR
2. **Na telefonu na výšku (390×844) je nůž, tedy to, co hráč ovládá, skoro pořád napůl za levým okrajem.** Řezy se dějí na hraně obrazovky. Je vidět rukojeť nebo půlka čepele, samotný zásah často ne. Ve STORE.md přitom stojí „phone portrait“.
   Jak to zopakovat: 390×844 s dotykem, Hrát, ťukat po 0,9 s.
   Screenshoty: `shots/p-knife-framing.png`, `shots/p-order1-stepped.png`, `shots/p-05-daily.png`.
   Portrétové video má poměr 2:3 a nůž v něm vidět je, takže video ukazuje lepší záběr, než jaký dostane skutečný telefon.
   Oprava: v úzkém poměru posunout kameru nebo cíl pohledu tak, aby nůž byl zhruba ve 35 % šířky, a zkontrolovat to na 9:19,5, ne jen na 2:3.
3. **Za koncem kuchyně je prázdno.** Vpravo za linkou je šedá až tmavá plocha bez stěny a podlahy. Je vidět na titulce (což je první dojem i pro QA) a při hře na šířku, nejvíc v tmavších kuchyních (srub v objednávce 12).
   Jak to zopakovat: otevřít hru na 1280×720 nebo 800×450 a podívat se na pravou třetinu titulky.
   Screenshoty: `shots/d-load-1500.png`, `shots/d-load-8000.png`, `shots/l-grid.png`, `shots/l-order12-stepped.png`, `shots/d-order1-result.png`.
   U hry, kterou dvakrát odmítli kvůli kvalitě, je tohle přesně ten „nedodělaný“ signál. Oprava: prodloužit zeď a podlahu nebo dát pozadí, které navazuje na barvu stěny (gradient, mlha).

### MINOR
4. Tlačítko „Knives“/„Nože“ má ikonu vidličky s nožem (příbor). Petr výslovně chtěl u nožů jen nože. Viz `shots/d-01-title.png` a `shots/p-grid.png`.
5. Popisky ×1 až ×10 na koncových prkénkách jsou z pohledu kamery otočené vzhůru nohama nebo bokem a ×10 se špatně čte. Viz `shots/d-order1-result.png` a `shots/p-order1-stepped.png`.
6. Na výsledku na telefonu na šířku přetékají tlačítka přes spodní hranu karty (`shots/l-08-result.png`). Jde jen o vzhled, klikat se na ně dá.
7. Video nezačíná obálkou. CrazyGames doporučuje jako první snímek statickou obálku (`shots/video-frames.png`).
8. Obálka je ve skutečnosti screenshot z enginu s nadpisem. CrazyGames radí „nejen screenshot“ a „Chop“ navíc zakrývá kuchařovu čepici. Projde to, ale v mřížce mezi Slice Master a Slice It All to zapadne.
9. Klávesnice funguje jen během hry. Z titulky ani z výsledku nejde pokračovat mezerníkem nebo Enterem a v menu se mezerník a šipky nepotlačují. Není to povinné, ale QA zkouší i klávesnici.
10. Na slabém stroji hra zpomalí, místo aby přeskakovala snímky: `dt` je omezené na 0,1 s, takže pod 10 fps běží zpomaleně. Na skutečné GPU jsem to ověřit nemohl. Riziko se týká Chromebooků se 4 GB RAM, které CrazyGames výslovně zmiňuje.
11. Název: existuje deskovka „Chop Stacks“ (2023). Riziko záměny je malé, jen o tom vím.

## Kvalita proti žánru na CrazyGames
Slice Master (PlayCalm) tam má hodnocení 8,5 z přibližně 1,3 milionu hlasů a hned vedle něj nabízí Slice It All. Chop Stack má stejnou smyčku (přehoď nůž, krájej, vyhni se kovu, dopadni na násobič) a obchod s noži. Prostředím je bohatší: 12 kuchyní, kuchař, šťáva a rozřízlé poloviny. Objednávky jsou ale krátké (7 přehození, asi 7 s) a na lince je méně věcí, takže to „satisfying“ v kuse působí slaběji než u Slice Master. Na Basic Launch to obsahem a vzhledem stačí. Odmítnutí bych čekal kvůli vadám, které QA uvidí hned: ořízlá pauza na 800×450, nůž mimo záběr na mobilu na výšku a prázdný svět vpravo na titulce.

## Co musí být hotové před odesláním
1. Pauza (a pro jistotu každý sheet) se celá vejde na 800×450 a na 844×390.
2. Na výšku 390×844 je nůž celý v záběru po celou dobu letu.
3. Za koncem linky není prázdno, ani na titulce, ani ve hře.
4. (Rychlé) ikona Nožů bez vidličky, čitelné ×-popisky, první snímek videa = obálka.

Pak znovu zkontrolovat ve stejných čtyřech velikostech. Pokud to bude čisté, posílám s doporučením ODESLAT.
