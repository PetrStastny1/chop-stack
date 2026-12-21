# Status – Cut to Order

## v0.1 (2026-12-21): first playable, all 120 orders
- Petr picked the cooking arcade after shelving the shepherd: "jdi na slice master, udělej to ale v dobré hratelné grafice s normálním UI, hlavně ať to nějak vypadá".
- Done: knife flight and cuts on a fixed 60 Hz step; order ticket with counters; food the ticket no longer wants dims with a red edge and a red "don't cut" badge, foreign food has it from the start; three wrong cuts ruin the dish (not in orders 1–3); the pot serves the dish and rates 0–3 stars. 120 orders in six kitchens, each proved by the bot (three-star taps stored and replayed by the unit test). 3D kitchen from Kenney Food Kit, chef (Quaternius) walking behind the counter and reacting (claps on perfect, shrug on wrong food, jumps on a good dish), cut halves with solid cut faces, juice, screen shake. Title with a live demo, kitchens map, knife shop (6 knives), settings (sound, music, shake, EN/CS), pause, result with coins and stars. Synthesised sound and music. CrazyGames adapter (Basic/Full) from Frostloop.
- Checks: lint, typecheck, 20 unit, 5 e2e, build.
- Not done: daily menu, kitchen look per kitchen (all share one kitchen), pans as obstacles are in the logic from kitchen 3 but drawn as Kenney frying pans only, test with people (kill criteria in research section 9), covers and video, CG builds.
