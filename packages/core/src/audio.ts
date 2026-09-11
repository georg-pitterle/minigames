export type Beep = {
  freq: number
  durationMs: number
  type?: OscillatorType
  gain?: number
}

export type Audio = {
  play(beep: Beep): void
  dispose(): void
}

/**
 * Kurze Töne ohne Asset-Dateien. Der AudioContext entsteht erst beim
 * ersten play() — das folgt einer Nutzereingabe und umgeht damit die
 * Autoplay-Sperre der Browser.
 */
export function createAudio(): Audio {
  let ctx: AudioContext | null = null

  const ensureContext = (): AudioContext => {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  }

  return {
    play({ freq, durationMs, type = 'square', gain = 0.05 }) {
      const context = ensureContext()
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const now = context.currentTime
      const end = now + durationMs / 1000

      oscillator.type = type
      oscillator.frequency.value = freq
      envelope.gain.setValueAtTime(gain, now)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)

      oscillator.connect(envelope)
      envelope.connect(context.destination)
      oscillator.start(now)
      oscillator.stop(end)
    },
    dispose() {
      void ctx?.close()
      ctx = null
    },
  }
}
