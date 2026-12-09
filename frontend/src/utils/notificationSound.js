// Synthesized notification ring using Web Audio API (no external audio asset required)
let audioCtx = null
let unlockRegistered = false
let lastPlayedAt = 0

const getAudioContext = () => {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  return audioCtx
}

const registerAudioUnlock = () => {
  if (unlockRegistered || typeof window === 'undefined') return
  unlockRegistered = true
  const unlock = () => {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock, { passive: true })
}

registerAudioUnlock()

export const playNotificationSound = () => {
  try {
    const nowMs = Date.now()
    if (nowMs - lastPlayedAt < 1500) return
    lastPlayedAt = nowMs

    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const now = ctx.currentTime
    // Two-pulse normal ring chime (~1.1s total)
    const pulses = [
      { freq: 783.99, start: 0, duration: 0.16 },
      { freq: 1046.5, start: 0.14, duration: 0.24 },
      { freq: 783.99, start: 0.5, duration: 0.16 },
      { freq: 1046.5, start: 0.64, duration: 0.28 },
    ]

    pulses.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + start)
      gain.gain.setValueAtTime(0.0001, now + start)
      gain.gain.exponentialRampToValueAtTime(0.22, now + start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + start)
      osc.stop(now + start + duration + 0.02)
    })
  } catch {
    // Ignore audio playback errors when blocked by browser autoplay policy
  }
}
