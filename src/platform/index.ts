import { crazyGamesPlatform } from './crazygames.ts'
import { localPlatform } from './local.ts'
import type { Platform } from './types.ts'

/** Chosen at build time: VITE_PLATFORM=crazygames, VITE_CG_LAUNCH=full enables ads. */
export function createPlatform(): Platform {
  if (import.meta.env.VITE_PLATFORM === 'crazygames') return crazyGamesPlatform(import.meta.env.VITE_CG_LAUNCH === 'full')
  return localPlatform()
}

export type { AdHooks, Platform } from './types.ts'
