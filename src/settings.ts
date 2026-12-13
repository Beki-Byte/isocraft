/**
 * Persistent settings (stored in localStorage)
 */
export type TurnMode = 'smooth' | 'snap' | 'off'

export interface Settings {
  /** distance between the two eye image centers, in % of screen width */
  eyeDistance: number
  /** vertical field of view per eye in VR mode ("zoom") */
  vrFov: number
  /** render resolution in % of CSS pixels (pixel ratio) */
  quality: number
  /** VR: turning with the right stick */
  turnMode: TurnMode
  /** VR: look around by moving the head (gyroscope) */
  headTracking: boolean
  /** no monsters, no damage */
  peaceful: boolean
}

const KEY = 'vr-settings'

const defaults: Settings = {
  eyeDistance: 50,
  vrFov: 80,
  quality: 100,
  turnMode: 'smooth',
  headTracking: true,
  peaceful: false
}

const load = (): Partial<Settings> => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    // older versions stored "snapTurn"; smooth turning is the new default
    delete saved.snapTurn
    return saved
  } catch {
    return {}
  }
}

export const settings: Settings = { ...defaults, ...load() }

export const saveSettings = () => {
  localStorage.setItem(KEY, JSON.stringify(settings))
}
