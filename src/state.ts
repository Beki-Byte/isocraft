/**
 * Shared game state: which mode is selected and whether the game is running
 */
export const state = {
  mode: 'normal' as 'normal' | 'vr',
  playing: false,
  inventoryOpen: false,
  /** the player died and waits to come back */
  dead: false
}

export const setInventoryOpen = (open: boolean) => {
  state.inventoryOpen = open
  document.body.classList.toggle('inventory-open', open)
}

export const setPlaying = (playing: boolean) => {
  state.playing = playing
  document.body.classList.toggle('playing', playing)
}

export const setMode = (mode: 'normal' | 'vr') => {
  state.mode = mode
  document.body.classList.toggle('vr', mode === 'vr')
}
