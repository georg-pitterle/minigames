import { games } from 'virtual:walker-games'
import { iconUrlsById } from './icons'
import './style.css'

/** Anzahl der Kachelfarben `tile--0` bis `tile--4` in style.css. */
const TILE_COLORS = 5

// no-inline: Kleine SVGs würden sonst als data:-URI eingebettet, und die CSP des Servers blockt sie.
const iconUrls = iconUrlsById(
  import.meta.glob<string>('/games/*/icon.svg', {
    eager: true,
    query: '?url&no-inline',
    import: 'default',
  }),
)

const list = document.querySelector<HTMLUListElement>('#games')
if (!list) throw new Error('#games fehlt im Dokument')

if (games.length === 0) {
  const empty = document.createElement('li')
  empty.className = 'empty'
  empty.textContent = 'Noch keine Spiele. Anleitung in games/AGENTS.md.'
  list.append(empty)
} else {
  for (const [index, game] of games.entries()) {
    const link = document.createElement('a')
    link.className = `tile tile--${index % TILE_COLORS}`
    link.href = `${import.meta.env.BASE_URL}games/${game.id}/`

    const frame = document.createElement('span')
    frame.className = 'tile__frame'
    const url = iconUrls.get(game.id)
    if (url) {
      const icon = document.createElement('img')
      icon.className = 'tile__icon'
      icon.src = url
      icon.alt = ''
      icon.draggable = false
      frame.append(icon)
    }

    const title = document.createElement('span')
    title.className = 'tile__title'
    title.textContent = game.title

    const description = document.createElement('span')
    description.className = 'tile__description'
    description.textContent = game.description

    link.append(frame, title, description)

    const item = document.createElement('li')
    item.append(link)
    list.append(item)
  }
}
