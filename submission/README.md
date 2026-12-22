# Chop Stack — submission package (CrazyGames; NOT submitted)

Nothing here has been uploaded. Uploading needs Petr's explicit consent via skill `portal-submit`.

| Item | Path |
|---|---|
| Basic Launch build (no ads, SDK for gameplay events / mute / locale) | `build-crazygames/`, `chop-stack-crazygames-basic.zip` |
| Full Launch build (rewarded double coins on the result, midgame between orders) | `build-crazygames-full/`, `chop-stack-crazygames-full.zip` |
| Poki build (Poki SDK v2: gameLoadingFinished, gameplayStart/Stop, commercialBreak before the next order, rewardedBreak for double coins; no other external requests) | `build-poki/`, `chop-stack-poki.zip` |
| Covers 1920×1080, 800×1200, 800×800 (title only; a real render: the fruit bar, a slice through a melon stack, a cheese stack and more stacks behind, chef, sink) | `covers/*.png|jpg` |
| Videos 18 s, 1080p, 16:9 and 2:3, no audio: two whole orders (fruit bar with the sink, food stand) with the scoreboard and combo, ending on the ×-boards; no menus | `video/*.mp4` |
| Cover beside gameplay stills | `covers-vs-game.jpg` |
| Store texts | `STORE.md` |
| Independent pre-submission check | `../docs/review/CRITIC-pred-odeslanim.md` |

Rebuild: `npm run build:poki`, `npm run build:crazygames`, `npm run build:crazygames-full`. Poki asks for web exclusivity by default, so the game goes to one portal only: Petr chose CrazyGames on 22 Dec 2026 after the Poki review (docs/review/CRITIC-poki-3.md: too close to Slice Master for Poki); Poki stays for a more original game. Media: `npx vite --port 5191` then `node tools/capture/media.ts http://127.0.0.1:5191 submission`.
Orientation: both; initial download ≈ 0.73 MB gzip (one JS with the models inlined + CSS), no other files.
