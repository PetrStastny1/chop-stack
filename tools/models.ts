// Packs the models the game uses into src/models/ (bundled into the script as base64): food.glb (Kenney Food Kit, CC0: every ingredient, dish and
// kitchen prop as a named root node, one shared colour map) and chef.glb (Quaternius Male_Shirt, CC0, exported
// from FBX by tools/sheet/fbx-run.ts). Sources live outside the repo; see THIRD_PARTY_NOTICES.md.
// Usage: npm run models  (KENNEY=/home/claude/assets-kenney-food CHEF=/tmp/chef-raw.glb)
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, mergeDocuments, prune, quantize, resample, unpartition } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { DISHES, INGREDIENTS } from '../src/content/food.ts'

const KENNEY = process.env.KENNEY ?? '/home/claude/assets-kenney-food'
const CHEF = process.env.CHEF ?? '/tmp/chef-raw.glb'

export const PROPS = [
  'pot-stew', 'pot-stew-lid', 'cutting-board', 'cutting-board-round', 'cooking-knife-chopping', 'cooking-knife', 'frying-pan',
  'plate', 'knife-block', 'utensil-knife', 'cooking-spatula', 'cake-slicer', 'pizza-cutter', 'cooking-fork', 'cheese-slicer',
  'pizza-box', 'can', 'steamer', 'chopstick', 'cutting-board-japanese', 'bowl-broth', 'chinese', 'dim-sum', 'glass-wine', 'soda',
  'cocktail', 'frappe', 'grapes', 'cherries', 'meat-tenderizer', 'pepper', 'barrel', 'cake', 'pie', 'pot', 'cup-coffee', 'donut', 'fries', 'soda-glass', 'wine-red', 'wine-white', 'loaf-round', 'cup-tea', 'pepper-mill', 'shaker-salt', 'shaker-pepper', 'bottle-oil', 'bottle-ketchup', 'mortar-pestle',
  'rollingPin', 'whisk', 'mug', 'bowl', 'honey', 'soy', 'utensil-spoon', 'cooking-spoon', 'carton', 'plate-dinner',
]

await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

const names = [...new Set([...Object.values(INGREDIENTS).map((i) => i.model), ...Object.values(DISHES).map((d) => d.model), ...PROPS])]
const food = new Document()
food.createBuffer()
const scene = food.createScene('food')
for (const name of names) {
  const source = await io.read(`${KENNEY}/${name}.glb`)
  const map = mergeDocuments(food, source)
  const sourceScene = source.getRoot().getDefaultScene() ?? source.getRoot().listScenes()[0]
  const root = food.createNode(`m_${name}`)
  for (const child of sourceScene.listChildren()) root.addChild(map.get(child) as never)
  scene.addChild(root)
  for (const s of food.getRoot().listScenes()) if (s !== scene) s.dispose()
}
await food.transform(unpartition(), dedup(), prune(), quantize())
await io.write('src/models/food.glb', food)
console.log(`food.glb: ${names.length} models`)

const chef = await io.read(CHEF)
for (const animation of chef.getRoot().listAnimations()) animation.setName(animation.getName().replace('HumanArmature|Man_', '').toLowerCase())
await chef.transform(resample(), dedup(), prune(), quantize())
await io.write('src/models/chef.glb', chef)
console.log(`chef.glb: ${chef.getRoot().listAnimations().map((a) => a.getName()).join(', ')}`)
