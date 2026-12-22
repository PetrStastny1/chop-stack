import pause from 'lucide-static/icons/pause.svg?raw'
import play from 'lucide-static/icons/play.svg?raw'
import settings from 'lucide-static/icons/settings.svg?raw'
import x from 'lucide-static/icons/x.svg?raw'
import lock from 'lucide-static/icons/lock.svg?raw'
import star from 'lucide-static/icons/star.svg?raw'
import chefHat from 'lucide-static/icons/chef-hat.svg?raw'
import utensilsCrossed from 'lucide-static/icons/utensils-crossed.svg?raw'
import knife from 'lucide-static/icons/slice.svg?raw'
import pointer from 'lucide-static/icons/pointer.svg?raw'
import arrowLeft from 'lucide-static/icons/arrow-left.svg?raw'
import rotateCcw from 'lucide-static/icons/rotate-ccw.svg?raw'
import house from 'lucide-static/icons/house.svg?raw'
import map from 'lucide-static/icons/map.svg?raw'
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw'
import volume2 from 'lucide-static/icons/volume-2.svg?raw'
import music from 'lucide-static/icons/music.svg?raw'
import sparkles from 'lucide-static/icons/sparkles.svg?raw'
import cookingPot from 'lucide-static/icons/cooking-pot.svg?raw'
import hand from 'lucide-static/icons/hand.svg?raw'
import vibrate from 'lucide-static/icons/vibrate.svg?raw'
import calendarDays from 'lucide-static/icons/calendar-days.svg?raw'
import flame from 'lucide-static/icons/flame.svg?raw'
import check from 'lucide-static/icons/check.svg?raw'
import clapperboard from 'lucide-static/icons/clapperboard.svg?raw'

/** Lucide (ISC licence), bundled as inline SVG. */
export const ICONS = {
  clapperboard,
  pause,
  play,
  settings,
  x,
  lock,
  star,
  chefHat,
  utensilsCrossed,
  knife,
  pointer,
  arrowLeft,
  rotateCcw,
  house,
  map,
  chevronRight,
  volume2,
  music,
  sparkles,
  cookingPot,
  hand,
  vibrate,
  calendarDays,
  flame,
  check,
}
export type IconName = keyof typeof ICONS

export function icon(name: IconName, cls = ''): string {
  return `<span class="icon ${cls}" aria-hidden="true">${ICONS[name]}</span>`
}
