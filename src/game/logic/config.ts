// Tuning. Units: world metres along the counter (x to the right, y up), seconds.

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
  /** Highest the pivot may climb: taps in the air at the top of a flip flip again without rising past it. */
  ceiling: 3.6,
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

/** The row of multiplier boards at the end of the counter: width of one board (m) and their numbers. A plain flip over the finish lands on ×2; a well-timed second tap reaches ×5, a perfect one ×10. */
export const BOARD_WIDTH = 0.45
export const BOARDS = [1, 2, 3, 5, 10] as const

/** The combo multiplies each slice's points up to this. */
export const COMBO_MAX = 5

/** A knife whose pivot drops this low has gone down the sink. */
export const FALL_BELOW = -1.2

/** Share of everything on the counter cut for one, two and three stars (one star only needs the boards). */
export const STARS_AT = [0, 0.6, 0.85] as const

export const COINS = {
  /** The daily special's base pay (see dailyCoins). */
  daily: 40,
  /** Coins = points × board ÷ this. */
  pointsPerCoin: 4,
  firstClear: 15,
} as const
