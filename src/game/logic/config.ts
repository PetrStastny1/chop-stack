// Tuning for Cut to Order. Units: world metres along the counter (x to the right, y up), seconds.

/** Fixed simulation step: the run is the same at 60, 120 and 144 Hz. */
export const STEP = 1 / 60

export const KNIFE = {
  /** Pivot (balance point) to blade tip. */
  blade: 0.78,
  /** Pivot to the end of the handle. */
  handle: 0.42,
  gravity: 24,
  /** One tap: upward speed, forward speed and forward spin (negative = clockwise, tip goes back then over). */
  jumpUp: 8.4,
  jumpForward: 2.0,
  spin: -8.9,
  /** How far the tip sinks into the counter when it sticks. */
  sink: 0.08,
  /** The blade sticks when it points at least this much downward (y of its direction, -1 = straight down). */
  stickBelow: -0.55,
  /** Handle or flat side on the counter: bounce. */
  bounceUp: 0.42,
  bounceForward: 0.55,
  bounceSpin: 0.6,
  /** A bounce weaker than this (m/s up) leaves the knife lying flat. */
  restBelow: 2.6,
  /** Pivot height of a knife lying on its side. */
  flatHeight: 0.06,
} as const

/** A cut within this share of the item's half width from its centre counts as perfect. */
export const PERFECT_ZONE = 0.34

/** Food counts as hit this far beyond its sides (metres). */
export const CUT_REACH = 0.1

/** Wrong cuts (foreign item or one the ticket no longer needs) before the dish is ruined. */
export const MISTAKES_TO_RUIN = 3

/** The order is served once the knife reaches the chopping block at the end (its pivot this far before the centre). */
export const POT_REACH = 0.9

export const COINS = {
  /** The daily special's base pay (see dailyCoins). */
  daily: 40,
  perStar: 10,
  perfect: 2,
  firstClear: 15,
} as const
