// Ingredients, dishes and kitchens. Models come from the Kenney Food Kit (CC0), see THIRD_PARTY_NOTICES.md.

export type IngredientId =
  | 'tomato' | 'onion' | 'carrot' | 'cabbage' | 'broccoli' | 'paprika' | 'mushroom' | 'cheese' | 'bread' | 'baguette'
  | 'patty' | 'sausage' | 'steak' | 'fish' | 'eggplant' | 'lemon' | 'apple' | 'pear' | 'avocado' | 'corn' | 'leek'
  | 'radish' | 'orange' | 'strawberry' | 'banana' | 'pineapple' | 'watermelon' | 'coconut' | 'egg' | 'beet' | 'rice' | 'ribs'

export type Texture = 'crisp' | 'soft' | 'meat' | 'bread' | 'juicy'

export interface Ingredient {
  id: IngredientId
  /** Kenney model file (without .glb). */
  model: string
  /** Size on the counter in metres: width along the line and height. */
  w: number
  h: number
  /** Colour of the flesh: the cut face, juice and crumbs. */
  inside: string
  texture: Texture
}

const I = (id: IngredientId, model: string, w: number, h: number, inside: string, texture: Texture): Ingredient => ({ id, model, w, h, inside, texture })

export const INGREDIENTS: Record<IngredientId, Ingredient> = {
  tomato: I('tomato', 'tomato', 0.6, 0.5, '#ff6a4d', 'juicy'),
  onion: I('onion', 'onion', 0.56, 0.65, '#f6ead8', 'crisp'),
  carrot: I('carrot', 'carrot', 0.42, 0.87, '#ff9a3d', 'crisp'),
  cabbage: I('cabbage', 'cabbage', 0.76, 0.61, '#c9ee9a', 'crisp'),
  broccoli: I('broccoli', 'broccoli', 0.66, 0.74, '#9fdc7c', 'crisp'),
  paprika: I('paprika', 'paprika', 0.5, 0.59, '#ff8a6e', 'juicy'),
  mushroom: I('mushroom', 'mushroom', 0.52, 0.58, '#f2e1c8', 'soft'),
  cheese: I('cheese', 'cheese', 0.82, 0.27, '#ffe27a', 'soft'),
  bread: I('bread', 'loaf', 0.86, 0.66, '#fff0d2', 'bread'),
  baguette: I('baguette', 'loaf-baguette', 1.0, 0.3, '#fff0d2', 'bread'),
  patty: I('patty', 'meat-patty', 0.74, 0.15, '#b5563f', 'meat'),
  sausage: I('sausage', 'meat-sausage', 0.8, 0.15, '#e7897a', 'meat'),
  steak: I('steak', 'meat-raw', 0.84, 0.11, '#ff8f92', 'meat'),
  fish: I('fish', 'fish', 0.92, 0.48, '#ffd2c2', 'meat'),
  eggplant: I('eggplant', 'eggplant', 0.46, 0.91, '#efe6b8', 'soft'),
  lemon: I('lemon', 'lemon', 0.5, 0.64, '#ffe866', 'juicy'),
  apple: I('apple', 'apple', 0.58, 0.57, '#fff2c8', 'crisp'),
  pear: I('pear', 'pear', 0.52, 0.72, '#f6f0c4', 'juicy'),
  avocado: I('avocado', 'avocado', 0.46, 0.66, '#c8e68a', 'soft'),
  corn: I('corn', 'corn', 0.68, 0.63, '#ffe066', 'crisp'),
  leek: I('leek', 'leek', 0.34, 1.06, '#e9f6d8', 'crisp'),
  radish: I('radish', 'radish', 0.42, 0.7, '#ffffff', 'crisp'),
  orange: I('orange', 'orange', 0.58, 0.57, '#ffb347', 'juicy'),
  strawberry: I('strawberry', 'strawberry', 0.44, 0.67, '#ff5d6c', 'juicy'),
  banana: I('banana', 'banana', 0.8, 0.25, '#fff4c4', 'soft'),
  pineapple: I('pineapple', 'pineapple', 0.56, 1.09, '#ffe27a', 'juicy'),
  watermelon: I('watermelon', 'watermelon', 0.8, 0.84, '#ff5d6c', 'juicy'),
  coconut: I('coconut', 'coconut', 0.6, 0.6, '#ffffff', 'crisp'),
  egg: I('egg', 'egg', 0.4, 0.57, '#fff8e8', 'soft'),
  rice: I('rice', 'rice-ball', 0.5, 0.58, '#ffffff', 'soft'),
  ribs: I('ribs', 'meat-ribs', 0.84, 0.2, '#c86a4a', 'meat'),
  beet: I('beet', 'beet', 0.36, 0.97, '#c0306a', 'crisp'),
}

/** Stackable slabs: the bricks of the counter. Drawn by hand (render3d/slabs.ts), cut through layer by layer. */
export type SlabId = 'steak' | 'cheese' | 'bread' | 'salmon' | 'melon' | 'cake' | 'tofu' | 'ham'

export interface Slab {
  id: SlabId
  /** Thickness of one layer (m). */
  h: number
  /** Outside, the cut face, and the stripe or speckle colour. */
  outside: string
  inside: string
  detail: string
  texture: Texture
}

export const SLAB_WIDTH = 0.86

export const SLABS: Record<SlabId, Slab> = {
  steak: { id: 'steak', h: 0.15, outside: '#b8433a', inside: '#ff7f86', detail: '#fff0ea', texture: 'meat' },
  cheese: { id: 'cheese', h: 0.17, outside: '#ffc93c', inside: '#ffe38a', detail: '#e8a51c', texture: 'soft' },
  bread: { id: 'bread', h: 0.18, outside: '#c9792e', inside: '#fff0d2', detail: '#a85a1e', texture: 'bread' },
  salmon: { id: 'salmon', h: 0.13, outside: '#ff8a5c', inside: '#ffb08a', detail: '#fff3ea', texture: 'meat' },
  melon: { id: 'melon', h: 0.17, outside: '#3fa34d', inside: '#ff4f63', detail: '#2a1a1a', texture: 'juicy' },
  cake: { id: 'cake', h: 0.2, outside: '#ffd6e6', inside: '#fff2d6', detail: '#ff8fb6', texture: 'soft' },
  tofu: { id: 'tofu', h: 0.15, outside: '#f7f1df', inside: '#ffffff', detail: '#e9dfc4', texture: 'soft' },
  ham: { id: 'ham', h: 0.12, outside: '#ff9aa6', inside: '#ffc2c8', detail: '#ffffff', texture: 'meat' },
}

export type DishId = 'burger' | 'hotdog' | 'sandwich' | 'pizza' | 'salad' | 'soup' | 'skewer' | 'taco' | 'fruitsalad' | 'maki' | 'nigiri' | 'ramen' | 'grillplate' | 'dimsum'

export interface Dish {
  id: DishId
  /** Kenney model of the served dish. */
  model: string
  /** What the dish can ask for; a ticket takes 2–5 of these with counts. */
  uses: readonly IngredientId[]
  /** Never in this dish: the usual foreign items on its line. */
  foreign: readonly IngredientId[]
}

export const DISHES: Record<DishId, Dish> = {
  burger: { id: 'burger', model: 'burger', uses: ['bread', 'tomato', 'cabbage', 'patty', 'cheese', 'onion'], foreign: ['fish', 'banana', 'strawberry', 'eggplant'] },
  hotdog: { id: 'hotdog', model: 'hot-dog', uses: ['baguette', 'sausage', 'onion', 'paprika'], foreign: ['apple', 'fish', 'lemon', 'broccoli'] },
  sandwich: { id: 'sandwich', model: 'sandwich', uses: ['bread', 'cheese', 'tomato', 'cabbage', 'egg'], foreign: ['orange', 'sausage', 'corn', 'beet'] },
  pizza: { id: 'pizza', model: 'pizza', uses: ['tomato', 'cheese', 'mushroom', 'paprika', 'onion', 'sausage'], foreign: ['banana', 'strawberry', 'apple', 'leek'] },
  salad: { id: 'salad', model: 'salad', uses: ['cabbage', 'tomato', 'carrot', 'radish', 'avocado', 'egg'], foreign: ['sausage', 'banana', 'cheese', 'pineapple'] },
  soup: { id: 'soup', model: 'bowl-soup', uses: ['carrot', 'onion', 'leek', 'mushroom', 'beet', 'steak'], foreign: ['strawberry', 'lemon', 'banana', 'cheese'] },
  skewer: { id: 'skewer', model: 'skewer-vegetables', uses: ['steak', 'paprika', 'onion', 'mushroom', 'corn'], foreign: ['apple', 'fish', 'watermelon', 'bread'] },
  taco: { id: 'taco', model: 'taco', uses: ['steak', 'tomato', 'cabbage', 'cheese', 'avocado', 'onion'], foreign: ['pear', 'eggplant', 'coconut', 'strawberry'] },
  maki: { id: 'maki', model: 'maki-salmon', uses: ['rice', 'fish', 'avocado', 'leek', 'egg'], foreign: ['cheese', 'bread', 'sausage', 'banana'] },
  nigiri: { id: 'nigiri', model: 'sushi-salmon', uses: ['rice', 'fish', 'egg', 'lemon', 'avocado'], foreign: ['patty', 'corn', 'strawberry', 'bread'] },
  ramen: { id: 'ramen', model: 'bowl-broth', uses: ['egg', 'leek', 'mushroom', 'steak', 'onion', 'carrot'], foreign: ['banana', 'cheese', 'apple', 'baguette'] },
  dimsum: { id: 'dimsum', model: 'dim-sum', uses: ['steak', 'leek', 'mushroom', 'onion', 'carrot', 'egg'], foreign: ['banana', 'cheese', 'strawberry', 'bread'] },
  grillplate: { id: 'grillplate', model: 'meat-cooked', uses: ['ribs', 'steak', 'corn', 'paprika', 'onion', 'sausage'], foreign: ['strawberry', 'banana', 'fish', 'egg'] },
  fruitsalad: { id: 'fruitsalad', model: 'sundae', uses: ['apple', 'pear', 'orange', 'strawberry', 'banana', 'pineapple'], foreign: ['onion', 'broccoli', 'fish', 'leek'] },
}

export type KitchenId =
  | 'stand' | 'pizzeria' | 'sushi' | 'grill' | 'fruitbar' | 'grand'
  | 'diner' | 'trattoria' | 'taqueria' | 'noodles' | 'beach' | 'chalet'

export interface Kitchen {
  id: KitchenId
  dishes: readonly DishId[]
  /** Slabs stacked on this kitchen's counter. */
  slabs: readonly SlabId[]
}

/** Twelve kitchens; the campaign visits a different one every order (see generate.ts). */
export const KITCHENS: readonly Kitchen[] = [
  { id: 'stand', dishes: ['burger', 'hotdog', 'sandwich'], slabs: ['steak', 'cheese', 'bread'] },
  { id: 'pizzeria', dishes: ['pizza', 'salad', 'sandwich'], slabs: ['cheese', 'ham', 'bread'] },
  { id: 'sushi', dishes: ['maki', 'nigiri', 'ramen'], slabs: ['salmon', 'tofu', 'melon'] },
  { id: 'grill', dishes: ['grillplate', 'skewer', 'taco', 'hotdog'], slabs: ['steak', 'ham', 'bread'] },
  { id: 'fruitbar', dishes: ['fruitsalad', 'salad', 'pizza'], slabs: ['melon', 'cake', 'cheese'] },
  { id: 'grand', dishes: ['burger', 'pizza', 'soup', 'maki', 'grillplate', 'taco', 'fruitsalad'], slabs: ['steak', 'salmon', 'cake', 'cheese'] },
  { id: 'diner', dishes: ['burger', 'hotdog', 'sandwich'], slabs: ['bread', 'cheese', 'ham'] },
  { id: 'trattoria', dishes: ['pizza', 'salad', 'soup'], slabs: ['ham', 'cheese', 'bread'] },
  { id: 'taqueria', dishes: ['taco', 'grillplate', 'salad'], slabs: ['steak', 'cheese', 'melon'] },
  { id: 'noodles', dishes: ['ramen', 'dimsum', 'skewer'], slabs: ['tofu', 'salmon', 'steak'] },
  { id: 'beach', dishes: ['fruitsalad', 'skewer', 'hotdog'], slabs: ['melon', 'salmon', 'cake'] },
  { id: 'chalet', dishes: ['soup', 'sandwich', 'grillplate'], slabs: ['cheese', 'ham', 'cake'] },
]

/** The campaign: six chapters of twenty orders; each chapter adds one idea (generate.ts). */
export const CHAPTERS = 6
export const LEVELS_PER_KITCHEN = 20
