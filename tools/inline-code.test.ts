import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findInlineCode } from './inline-code'

const root = resolve(import.meta.dirname, '..')

describe('findInlineCode', () => {
  it('lässt externe Styles und Scripts durch', () => {
    const html = `<link rel="stylesheet" href="./style.css" />
      <script type="module" src="./src/main.ts"></script>`
    expect(findInlineCode(html)).toEqual([])
  })

  it('meldet einen style-Block', () => {
    expect(findInlineCode('<style>body{margin:0}</style>')).toEqual(['<style>-Block'])
  })

  it('meldet ein style-Attribut', () => {
    expect(findInlineCode('<div style="color:red"></div>')).toEqual(['style-Attribut'])
  })

  it('meldet ein Script mit Code im Tag', () => {
    expect(findInlineCode('<script>alert(1)</script>')).toEqual(['<script> ohne src'])
  })

  it('meldet einen Event-Handler im Markup', () => {
    expect(findInlineCode('<button onclick="go()">Los</button>')).toEqual([
      'Event-Handler-Attribut',
    ])
  })

  it('verwechselt data-style oder Wörter im Text nicht mit Attributen', () => {
    expect(findInlineCode('<p data-style="x">style="nur Text" und onclick</p>')).toEqual([])
  })
})

describe('HTML-Seiten des Repos', () => {
  const pages = [
    'index.html',
    ...readdirSync(join(root, 'games'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join('games', entry.name, 'index.html')),
  ]

  it.each(pages)('%s kommt ohne Inline-CSS und Inline-JS aus', (page) => {
    expect(findInlineCode(readFileSync(join(root, page), 'utf8'))).toEqual([])
  })
})
