const UNITS = ['', 'k', 'M', 'G', 'T', 'P', 'E'] as const

/** Kurz genug für ein Fass: ab 10.000 mit Kürzel, jenseits davon als Zehnerpotenz. */
export function number(value: number): string {
  const whole = Math.ceil(value)
  if (whole < 10_000) return whole.toLocaleString('de-AT', { useGrouping: false })
  const step = Math.floor(Math.log10(whole) / 3 + 1e-9)
  const unit = UNITS[step]
  if (unit === undefined) {
    const power = Math.floor(Math.log10(whole) + 1e-9)
    return `${Math.floor(whole / 10 ** power)}e${power}`
  }
  // Abgeschnitten statt gerundet, sonst stünde vor einer Million kurz „1000k“ da.
  const digits = whole / 1000 ** step
  const shown = digits < 100 ? Math.floor(digits * 10 + 1e-9) / 10 : Math.floor(digits + 1e-9)
  return `${shown.toLocaleString('de-AT')}${unit}`
}

/** Mit Vorzeichen, für Tafeln, Fässer und Verluste. */
export function signed(value: number): string {
  return value > 0 ? `+${number(value)}` : `−${number(-value)}`
}
