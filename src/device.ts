/**
 * Fullscreen, landscape lock and screen wake lock (mobile)
 */
let wakeLock: any = null

const requestWakeLock = async () => {
  try {
    const nav = navigator as any
    if (nav.wakeLock && !wakeLock) {
      wakeLock = await nav.wakeLock.request('screen')
      wakeLock.addEventListener('release', () => {
        wakeLock = null
      })
    }
  } catch (e) {
    console.warn('Wake Lock nicht verfügbar', e)
  }
}

// the wake lock is released when the tab is hidden: request it again
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wakeLock === null) {
    requestWakeLock()
  }
})

/** must be called directly inside a click handler (user gesture) */
export const enterImmersive = () => {
  requestWakeLock()

  const lockLandscape = () => {
    const orientation = screen.orientation as any
    orientation?.lock?.('landscape').catch(() => {})
  }

  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement
      .requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions)
      .then(lockLandscape)
      .catch(() => {})
  } else {
    lockLandscape()
  }
}
