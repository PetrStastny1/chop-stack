# Third-party notices

## 3D models (public/models/)

| File | Source | Author | Licence |
| --- | --- | --- | --- |
| `food.glb` | Food Kit 2.0 (ingredients, dishes, pot, pans, knives, kitchen props), https://kenney.nl/assets/food-kit | Kenney (www.kenney.nl) | CC0 1.0 |
| `chef.glb` | Male_Shirt from Animated Men Characters (Feb 2019), https://quaternius.com | Quaternius | CC0 1.0 |

Where the files came from (fetched 2026-12-21 through GitHub, the only host reachable from the build sandbox):

- Food Kit `.glb` files and `Textures/colormap.png`: the copy of the official kenney_food-kit in the public repository https://github.com/AkiraNim/CLTCrossing (`CltCrossingv2/assets/kenney_food-kit/`), identical file names to the Kenney 2.0 pack.
- Male_Shirt `.fbx`: https://github.com/beep2bleep/FreeAssetsByKenneyNLandQuaternius (`FreeModels by Quaternius[Patreon]/Characters and Animals/Animated Men Characters - Feb 2019/FBX/`). Exported to glTF with three.js (FBXLoader → GLTFExporter, tools/sheet/fbx-run.ts) keeping seven clips; recoloured to chef's whites and given a chef's hat in code.

Processing (tools/models.ts): one node per model, shared colour map deduplicated, vertices quantized, no geometry compression (glTF-Transform 4; the game loads it without a WebAssembly decoder). CC0 needs no attribution; we credit the authors anyway.

## Icons

Lucide (https://lucide.dev), ISC licence.

## Code

three.js (MIT).
