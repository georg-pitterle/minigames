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
      // exponentialRampToValueAtTime verlangt einen positiven Startwert. `gain: 0` wäre ein
      // laut Typ erlaubter Parameter, würde aber werfen — deshalb hier abklemmen.
      const level = Math.max(gain, 0.0001)
      const end = now + Math.max(durationMs, 0) / 1000

      oscillator.type = type
      oscillator.frequency.value = freq
      envelope.gain.setValueAtTime(level, now)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)

      oscillator.connect(envelope)
      envelope.connect(context.destination)
      oscillator.start(now)
      oscillator.stop(end)
    },
    /** Schließt den AudioContext. Ein späteres `play()` legt einen neuen an. */
    dispose() {
      void ctx?.close()
      ctx = null
    },
  }
}
