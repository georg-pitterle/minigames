import { games } from 'virtual:walker-games'
import './style.css'

const list = document.querySelector<HTMLUListElement>('#games')
if (!list) throw new Error('#games fehlt im Dokument')

if (games.length === 0) {
  const empty = document.createElement('li')
  empty.className = 'empty'
  empty.textContent = 'Noch keine Spiele. Anleitung in games/AGENTS.md.'
  list.append(empty)
} else {
  for (const game of games) {
    const item = document.createElement('li')

    const link = document.createElement('a')
    link.href = `/games/${game.id}/`
    link.textContent = game.title

    const description = document.createElement('p')
    description.textContent = game.description

    item.append(link, description)
    list.append(item)
  }
}
