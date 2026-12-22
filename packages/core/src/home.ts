import './home.css'

const SVG_NS = 'http://www.w3.org/2000/svg'

export type HomeButtonOptions = {
  /**
   * Ziel des Knopfs: die Spielauswahl. Pflicht, weil der Core den Basis-Pfad des Builds nicht
   * kennt; Spiele geben `import.meta.env.BASE_URL` weiter.
   */
  href: string
  /** Wie lange der Knopf gehalten werden muss. Ohne Angabe genügt ein Tipp. */
  holdSeconds?: number
  /**
   * Läuft vor dem Navigieren. Gibt es `true` zurück, hat das Spiel den Tipp selbst behandelt
   * (etwa zurück ins eigene Startbild) und die Seite bleibt. Sonst geht es zu `href`.
   */
  onPress?: () => boolean
}

export type HomeButton = {
  show(): void
  hide(): void
  dispose(): void
}

/**
 * Runder Haus-Knopf über dem Canvas, zurück zur Spielauswahl. Das Aussehen kommt aus home.css,
 * die Lage bestimmt das Spiel in seiner style.css über `.walker-home`.
 *
 * Der Knopf ist ein eigenes Element neben dem Canvas: Tipps darauf erreichen `createInput` nicht.
 */
export function mountHomeButton(options: HomeButtonOptions): HomeButton {
  const { href, holdSeconds, onPress } = options

  const link = document.createElement('a')
  link.className = 'walker-home'
  link.href = href
  link.setAttribute('aria-label', 'Zurück zur Spielauswahl')
  link.append(createIcon())

  const cleanups: Array<() => void> = []
  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ): void => {
    link.addEventListener(type, handler)
    cleanups.push(() => link.removeEventListener(type, handler))
  }

  // Langes Drücken öffnet sonst Kontextmenü oder Link-Vorschau.
  listen('contextmenu', (event) => event.preventDefault())

  if (holdSeconds !== undefined) {
    // CSSOM statt style-Attribut: Das erlaubt die Content-Security-Policy.
    link.style.setProperty('--walker-hold', `${holdSeconds}s`)
    let timer: ReturnType<typeof setTimeout> | undefined

    const cancel = (): void => {
      clearTimeout(timer)
      timer = undefined
      link.classList.remove('is-holding')
    }

    listen('pointerdown', (event) => {
      event.preventDefault()
      cancel()
      link.classList.add('is-holding')
      timer = setTimeout(() => {
        cancel()
        if (!onPress?.()) location.assign(href)
      }, holdSeconds * 1000)
    })
    listen('pointerup', cancel)
    listen('pointercancel', cancel)
    listen('pointerleave', cancel)
    // Ein kurzer Tipp soll nichts tun; navigiert wird nur über den Timer.
    listen('click', (event) => event.preventDefault())
    cleanups.push(cancel)
  } else if (onPress) {
    listen('click', (event) => {
      if (onPress()) event.preventDefault()
    })
  }

  document.body.append(link)

  return {
    show: () => {
      if (link.hidden) link.hidden = false
    },
    hide: () => {
      if (!link.hidden) link.hidden = true
    },
    dispose: () => {
      for (const cleanup of cleanups) cleanup()
      link.remove()
    },
  }
}

function createIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'walker-home__icon')
  svg.setAttribute('viewBox', '0 0 64 64')
  svg.setAttribute('aria-hidden', 'true')

  const ring = document.createElementNS(SVG_NS, 'circle')
  ring.setAttribute('class', 'walker-home__ring')
  ring.setAttribute('cx', '32')
  ring.setAttribute('cy', '32')
  ring.setAttribute('r', '29')
  ring.setAttribute('pathLength', '100')

  // Dach, Hauswand, Tür.
  const house = document.createElementNS(SVG_NS, 'path')
  house.setAttribute('class', 'walker-home__house')
  house.setAttribute('d', 'M18 32 L32 19 L46 32 M22 28 V45 H42 V28 M29 45 V37 H35 V45')

  svg.append(ring, house)
  return svg
}
