// Versioned save in localStorage (the CrazyGames build gets it backed up by the portal).
import { readProgress, type Progress } from '../logic/progress.ts'

const KEY = 'cut-to-order.save.v1'

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    return readProgress(raw ? JSON.parse(raw) : null)
  } catch {
    return readProgress(null)
  }
}

/** False when the browser refused to store (private mode, full quota). */
export function saveProgress(progress: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}
