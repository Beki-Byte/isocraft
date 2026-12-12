/**
 * Persistent settings for VR mode (stored in localStorage)
 */
export interface Settings {
  /** distance between the two eye image centers, in % of screen width */
  eyeDistance: number
  /** vertical field of view per eye in VR mode ("zoom") */
  vrFov: number
  /** render resolution in % of CSS pixels (pixel ratio) */
  quality: number
  /** VR: turn with the stick in 30° steps (true) or smoothly (false) */
  snapTurn: boolean
}

const KEY = 'vr-settings'

const defaults: Settings = {
  eyeDistance: 50,
  vrFov: 80,
  quality: 100,
  snapTurn: true
}

const load = (): Partial<Settings> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

export const settings: Settings = { ...defaults, ...load() }

export const saveSettings = () => {
  localStorage.setItem(KEY, JSON.stringify(settings))
}
