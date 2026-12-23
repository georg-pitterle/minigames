import type { Breeze, Conditions, HafenBait, Moon } from './hafen'
import type { LevelId, Loss } from './level'
import type { Fish, Species } from './species'

type LevelText = {
  name: string
  goal: string
  teaser: string
  rules: readonly [string, string, string]
}

export const LEVEL_TEXTS: Record<LevelId, LevelText> = {
  bergsee: {
    name: 'Bergsee',
    goal: 'Forelle über 1,2 kg',
    teaser: 'Stille, Nebel, sechs Würfe.',
    rules: [
      'Ringe verraten die Fische. Große Ringe, große Fische.',
      'Erster Tipp: Richtung. Zweiter Tipp: Kraft. Der Wind schiebt mit.',
      'Anschlagen, wenn der Schwimmer untergeht. Zupfen zählt nicht.',
    ],
  },
  wildbach: {
    name: 'Wildbach',
    goal: '3 Äschen',
    teaser: 'Das Wasser macht die Arbeit. Meistens die falsche.',
    rules: [
      'Oberhalb der Linie einwerfen, die Strömung trägt den Köder.',
      'Links oder rechts neben den Köder tippen schiebt ihn. Mehr als zweimal merkt die Äsche.',
      'Steine meiden. Beim Biss sofort anschlagen.',
    ],
  },
  schilfsee: {
    name: 'Schilfsee',
    goal: 'Hecht über 6 kg',
    teaser: 'Er kennt das Schilf. Du nicht.',
    rules: [
      'Blasen an der Schilfkante: Genau dort steht er. Dicke Blasen, dicker Hecht.',
      'Im Drill kurbelt jeder Tipp. In Ruhepausen einholen, in der Flucht nur die Schnur straff halten.',
      'Schlaffe Schnur, und er ist im Schilf. Rote Schnur, und sie ist weg.',
    ],
  },
  hafen: {
    name: 'Alter Hafen',
    goal: '2 Zander',
    teaser: 'Köder und Tiefe. Der Rest ist Nachtluft.',
    rules: [
      'Bei Vollmond jagt er auf Sicht. Bei Neumond zählt der Geruch.',
      'Warmes Wasser lockt ihn nach oben, auflandiger Wind auch.',
      'Köder und Tiefe wählen, dann aufs Wasser tippen.',
    ],
  },
  sturm: {
    name: 'Sturm',
    goal: 'Der Marlin. Ein Versuch.',
    teaser: 'Vernünftige Leute sind heute zu Hause.',
    rules: [
      'Ein Köder, ein Fisch, eine lange Schnur.',
      'Im Wellental kurbeln, am Kamm nachgeben.',
      'In der Flucht: Finger weg.',
    ],
  },
}

export const LOSS_TEXTS: Record<Loss, readonly [title: string, hint: string]> = {
  niemand: ['Niemand zu Hause', 'Da war kein Fisch. Das Wasser hat sich gefreut.'],
  stein: ['Hängt am Stein', 'Der Stein wiegt 40 kg, zählt aber nicht.'],
  unnatuerlich: ['Durchschaut', 'Kein Insekt schwimmt so. Seltener nachhelfen.'],
  vorbei: ['Vorbeigetrieben', 'Die helle Spur zeigt, wohin das Wasser wollte.'],
  schilfwurf: ['Im Schilf gelandet', 'Vögel danken für den Köder.'],
  'zu tief': ['Köder passt, zu tief', 'Der Zander steht weiter oben.'],
  'zu flach': ['Köder passt, zu flach', 'Der Zander steht weiter unten.'],
  koeder: ['Tiefe passt, Köder nicht', 'Er war da, hat gerochen und ist gegangen.'],
  'alles falsch': ['Weder Köder noch Tiefe', 'Aber eine schöne Wurfhaltung.'],
  riss: ['Schnur gerissen', 'Weniger kurbeln, wenn er zieht.'],
  ausgeschlitzt: ['Haken verloren', 'Schlaffe Schnur. Er sagt danke.'],
  schilf: ['Im Schilf verschwunden', 'In der Flucht mehr Zug halten.'],
  leer: ['Rolle leer', 'Er hat jetzt sehr viel Schnur. Du nicht.'],
  'zu frueh': ['Zu früh', 'Das war nur gezupft. Warte, bis der Schwimmer untergeht.'],
  verpasst: ['Zu spät', 'Er hatte schon aufgegessen.'],
}

export const FAIL_LINES: Record<LevelId, string> = {
  bergsee: 'Die Forellen haben eine Gruppe gegründet und lachen.',
  wildbach: 'Der Bach fließt weiter. Ohne dich, aber höflich.',
  schilfsee: 'Der Hecht steht wieder im Schilf und erzählt es allen.',
  hafen: 'Die Zander schlafen. Du solltest auch.',
  sturm: 'Der Marlin ist jetzt größer. In deiner Erzählung.',
}

type FishText = { name: string; note: string }

export const FISH_TEXTS: Record<Species, FishText> = {
  forelle: {
    name: 'Regenbogenforelle',
    note: 'Ernährt sich von Insekten, Kleinfischen und der Selbstachtung von Anglern.',
  },
  aesche: { name: 'Äsche', note: 'Riecht nach Thymian. Nach dir riecht zum Glück niemand.' },
  hecht: { name: 'Hecht', note: '700 Zähne und keine Geduld für Smalltalk.' },
  zander: { name: 'Zander', note: 'Sieht im Dunkeln besser als du bei Tag.' },
  marlin: {
    name: 'Blauer Marlin',
    note: 'Schwimmt schneller, als du rechtfertigen kannst, hier zu sein.',
  },
  stiefel: {
    name: 'Gummistiefel',
    note: 'Größe 43, links. Kämpfte tapfer und zählt trotzdem nicht.',
  },
}

export const BAIT_TEXTS: Record<HafenBait, string> = {
  tauwurm: 'Tauwurm',
  gummifisch: 'Gummifisch',
  leberkaese: 'Leberkäse',
}

const MOON: Record<Moon, string> = { voll: 'Vollmond', halb: 'Halbmond', neu: 'Neumond' }
const BREEZE: Record<Breeze, string> = {
  auflandig: 'Wind auflandig',
  still: 'windstill',
  ablandig: 'Wind ablandig',
}

export function conditionsText({ moon, breeze, water }: Conditions): string {
  return `${MOON[moon]}, ${BREEZE[breeze]}, Wasser ${water} °C`
}

export function weightText({ species, weight }: Pick<Fish, 'species' | 'weight'>): string {
  return `${weight.toLocaleString('de-DE', {
    minimumFractionDigits: species === 'marlin' ? 0 : 2,
    maximumFractionDigits: species === 'marlin' ? 0 : 2,
  })} kg`
}

export function timeText(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
