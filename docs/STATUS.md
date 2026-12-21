# Status – Chop Stack (formerly Cut to Order)

## v0.7 (2026-12-21): Slice Master core, Chop Stack
- Everything on the counter is cut; stacks of painted slabs (8 kinds) sliced layer by layer; combo ×2–×5 for flips that keep cutting; steel pans (from order 4) knock the knife back; the sink (from order 10) ends the run; the last flip lands on boards ×1, ×2, ×3, ×5, ×10 that multiply the points into coins. Stars: 60 % / 85 % sliced.
- Look: hand-built steel knives, studio reflections, rim light, closer camera, grade and vignette; scoreboard HUD with progress and combo; result with sliced / points / board.
- Daily special (28 proved orders, streak); knives widen the perfect cut; rewarded double coins (Full Launch).
- Levels and the daily pool rebuilt and proved by the bot (docs/LEVELS.txt).
- Not yet: store media for the new look, the pre-submission check (agent-kit portal-submit), test with people.


## v0.5 (2026-12-21): shorter flips on a rhythm
- One flip 1.37 m, items one flip apart, skips need a second tap in the air. Levels rebuilt (docs/LEVELS.txt). Checks: lint, typecheck, 20 unit, 5 e2e, build.

## v0.4 (2026-12-21): twelve kitchens, end block, polish
- A different kitchen every order (12 looks), knife ends in a chopping block, toque, cabinets and back-counter props, no wall tools or fork knife. Levels rebuilt (rough human 3 stars 65/48/43/27/17/22 % by chapter, 0 stars ≤ 3 %). Checks: lint, typecheck, 20 unit, 5 e2e, build.

## v0.3 (2026-12-21): kitchens and knives
- Faint swoosh; 12 knives with coin bonuses; six kitchens with their own look (sushi bar and grill bar new, with maki, nigiri, ramen and grill plate); chef's hat follows his head. Levels rebuilt (docs/LEVELS.txt: rough human 3 stars 65/48/37/30/17/21 %, 0 stars ≤ 4 %). Checks: lint, typecheck, 20 unit, 5 e2e, build.

## v0.2 (2026-12-21): critic 1 fixes, Petr's knife and effects
- Petr played v0.1: "není to špatné", knife upside down, wants effects. Critic 1 (`/home/claude/research/cut-to-order-kritika-1.md`): upravit; no real decision, too hard for a human hand, small on phones.
- Done: knife edge down; swoosh, juice, splats, slash flash, sparkles and hit-stop on perfect, red puff and flash on wrong food, dust, confetti and steam; kitchen 1 marks all not-to-cut food, kitchen 2 only foreign, kitchens 3–6 nothing (hints at orders 21 and 41); every flip lands tip first (auto spin); room after items to skip; levels picked for a rough human (docs/LEVELS.txt: 3 stars 65/48/39/30/17/18 %, 0 stars ≤ 2 % per kitchen); gentler stars; closer phone camera, bigger ticket pictures, compact result on a phone on its side; double tap taught by the red-X hint.
- Checks: lint, typecheck, 20 unit, 5 e2e, build.
- Next (critic 1, 4–5): a look and one new idea per kitchen, knives with an ability, daily menu, the 7-person test.

## v0.1 (2026-12-21): first playable, all 120 orders
- Petr picked the cooking arcade after shelving the shepherd: "jdi na slice master, udělej to ale v dobré hratelné grafice s normálním UI, hlavně ať to nějak vypadá".
- Done: knife flight and cuts on a fixed 60 Hz step; order ticket with counters; food the ticket no longer wants dims with a red edge and a red "don't cut" badge, foreign food has it from the start; three wrong cuts ruin the dish (not in orders 1–3); the pot serves the dish and rates 0–3 stars. 120 orders in six kitchens, each proved by the bot (three-star taps stored and replayed by the unit test). 3D kitchen from Kenney Food Kit, chef (Quaternius) walking behind the counter and reacting (claps on perfect, shrug on wrong food, jumps on a good dish), cut halves with solid cut faces, juice, screen shake. Title with a live demo, kitchens map, knife shop (6 knives), settings (sound, music, shake, EN/CS), pause, result with coins and stars. Synthesised sound and music. CrazyGames adapter (Basic/Full) from Frostloop.
- Checks: lint, typecheck, 20 unit, 5 e2e, build.
- Not done: daily menu, kitchen look per kitchen (all share one kitchen), pans as obstacles are in the logic from kitchen 3 but drawn as Kenney frying pans only, test with people (kill criteria in research section 9), covers and video, CG builds.
