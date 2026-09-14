import { describe, expect, it } from 'vitest'
import { iconUrlsById } from './icons'

describe('iconUrlsById', () => {
  it('ordnet jeden Glob-Schlüssel der Spiel-ID aus dem Ordnernamen zu', () => {
    const icons = iconUrlsById({
      '/games/snake/icon.svg': '/assets/icon-a1.svg',
      '/games/guckguck/icon.svg': '/assets/icon-b2.svg',
    })
    expect(icons.get('snake')).toBe('/assets/icon-a1.svg')
    expect(icons.get('guckguck')).toBe('/assets/icon-b2.svg')
  })

  it('ignoriert Pfade, die nicht direkt games/<id>/icon.svg sind', () => {
    const icons = iconUrlsById({
      '/games/snake/sub/icon.svg': '/x.svg',
      '/games/snake/logo.svg': '/y.svg',
      '/other/snake/icon.svg': '/z.svg',
    })
    expect(icons.size).toBe(0)
  })
})
