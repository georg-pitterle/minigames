import { type Order, TOLERANCE } from './geysir'
import type { Breeze, Conditions, HafenBait, Moon } from './hafen'
import type { Loss } from './level'
import type { LevelId } from './levels'
import type { NewsKey } from './round'
import { type Fish, lengthOf, type Species } from './species'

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
      'Tippen, wenn der Schwimmer untergeht. Zupfen zählt nicht.',
    ],
  },
  wildbach: {
    name: 'Wildbach',
    goal: '3 Äschen',
    teaser: 'Das Wasser macht die Arbeit. Meistens die falsche.',
    rules: [
      'Oberhalb der Linie einwerfen, die Strömung trägt den Köder.',
      'Links oder rechts neben den Köder tippen schiebt ihn. Mehr als zweimal merkt die Äsche.',
      'Steine meiden. Kommt eine Äsche und der Schwimmer geht unter: sofort tippen.',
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
  eisloch: {
    name: 'Eisloch',
    goal: '2 Saiblinge',
    teaser: 'Minus 14 Grad. Die Fische haben es wärmer als du.',
    rules: [
      'Tippen bohrt ein Loch. Das Lot verrät, wie viele Meter der Saibling weg ist, aber nicht wohin.',
      'Mehrere Messungen kombinieren und direkt über ihm bohren.',
      'Nie in den rissigen Rand eines Lochs bohren. Eis ist nachtragend.',
    ],
  },
  kanal: {
    name: 'Stadtkanal',
    goal: '275 kg Schrott',
    teaser: 'Magnetangeln. Hier beißt nur der Rost.',
    rules: [
      'Magnet auswerfen, dann tippen, wohin er schleift. Er nimmt alles mit, was auf dem Weg liegt.',
      'Das Seil hält 70 kg. Vielleicht etwas mehr. Vielleicht.',
      'Rechtzeitig hochziehen. Fünf Seile, dann ist Schluss.',
    ],
  },
  kirtag: {
    name: 'Kirtag',
    goal: '3 Hauptpreise',
    teaser: 'Entenangeln. Der Budenbesitzer ist sehr freundlich.',
    rules: [
      'Eine Ente trägt den Stern. Merk sie dir.',
      'Dann wird gemischt. Nicht blinzeln.',
      'Die richtige Ente angeln. Jeder Treffer macht ihn nervöser und das Becken schneller.',
    ],
  },
  baer: {
    name: 'Bärenfluss',
    goal: '20 Lachse',
    teaser: 'Der Fluss gehört dem Bären. Du bist nur geduldet.',
    rules: [
      'Springende Lachse antippen, der Kescher holt sie aus der Luft.',
      'Rote laichen und bleiben im Fluss. Wer einen erwischt, wirft zwei Silberne hinterher.',
      'Den Bären füttern, bevor er sich selbst bedient. Er bedient sich großzügig.',
    ],
  },
  geysir: {
    name: 'Geysir',
    goal: '3 Gäste bekochen',
    teaser: 'Fangen, garen, servieren. Alles an einer Angel.',
    rules: [
      'Tippen taucht die Forelle in die heiße Quelle, noch ein Tipp holt sie heraus.',
      'Draußen gart sie innen weiter. Nach drei Sekunden an der Luft wird serviert.',
      'Grollt es, sofort raus damit. Sonst fliegt sie.',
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
  verpasst: ['Zu spät', 'Tippen, sobald der Schwimmer untergeht. Er hatte schon aufgegessen.'],
}

export const FAIL_LINES: Record<LevelId, string> = {
  bergsee: 'Die Forellen haben eine Gruppe gegründet und lachen.',
  wildbach: 'Der Bach fließt weiter. Ohne dich, aber höflich.',
  schilfsee: 'Der Hecht steht wieder im Schilf und erzählt es allen.',
  hafen: 'Die Zander schlafen. Du solltest auch.',
  sturm: 'Der Marlin ist jetzt größer. In deiner Erzählung.',
  eisloch: 'Der See hat jetzt mehr Löcher als deine Ausrede.',
  kanal: 'Die Stadt dankt für das versenkte Seil.',
  kirtag: 'Zu Hause wartet ein Plastikkamm auf dich. Ein ganzer Satz sogar.',
  baer: 'Der Bär ist satt. Wenigstens einer.',
  geysir: 'Die Gäste bestellen Pizza.',
}

export const OVER_TITLES: Record<LevelId, string> = {
  bergsee: 'Keine Würfe mehr',
  wildbach: 'Keine Würfe mehr',
  schilfsee: 'Keine Würfe mehr',
  hafen: 'Keine Würfe mehr',
  sturm: 'Keine Würfe mehr',
  eisloch: 'Bohrer stumpf',
  kanal: 'Kein Seil mehr',
  kirtag: 'Kleingeld weg',
  baer: 'Der Lachszug ist vorbei',
  geysir: 'Fische aus',
}

export const NEWS: Record<NewsKey, string> = {
  'neues eis': 'Einer noch. Neuer Fisch, frisches Eis.',
  'zu frueh': 'Zu früh. Er ist weg, das Eis auch.',
  verpasst: 'Zu spät. Neuer Fisch, neues Eis.',
  'eis bricht': 'Eingebrochen! Kostet zwei Bohrungen.',
  'seil riss': 'Seil gerissen. Ladung weg.',
  'nichts dran': 'Nichts dran. Sehr sauberes Seil.',
  geborgen: 'Geborgen',
  trostpreis: 'Trostpreis: ein Kamm.',
  hauptpreis: 'Hauptpreis!',
  laicher: 'Ein Laicher! Zwei Silberne zurück.',
  'baer nimmt': 'Der Bär bedient sich.',
  'baer satt': 'Er nickt dir zu.',
  'baer hungrig': 'Der Bär schaut auf deinen Korb.',
  'korb leer': 'Der Korb ist leer. Er merkt es.',
  roh: 'Innen roh. Der Gast hustet höflich.',
  verkocht: 'Verkocht. Es wird Suppe.',
  serviert: 'Auf den Punkt.',
  ausbruch: 'Und da fliegt sie.',
}

export const ORDER_TEXTS: Record<Order['id'], readonly [title: string, note: string]> = {
  glasig: ['Glasig, bitte', 'Gast 1 hat einen Kochkurs besucht'],
  durch: ['Durch, aber saftig', 'Gast 2 fotografiert alles'],
  schwiegermutter: ['Richtig durch', 'Die Schwiegermutter'],
}

export function degreesText({ degrees }: Order): string {
  return `${degrees - TOLERANCE} bis ${degrees + TOLERANCE} °C`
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
  saibling: {
    name: 'Seesaibling',
    note: 'Lebt bei vier Grad und findet dich trotzdem frostig.',
  },
  schrott: {
    name: 'Altmetall',
    note: 'Ein Scooter war dabei. Die Miete läuft noch.',
  },
  ente: {
    name: 'Goldene Ente',
    note: 'Marktwert 40 Cent. Emotional unbezahlbar.',
  },
  lachs: {
    name: 'Wildlachs',
    note: 'Schwamm 1200 Kilometer flussauf. Fast hätte es geklappt.',
  },
  cutthroat: {
    name: 'Cutthroat-Forelle',
    note: 'So wurde am Yellowstone Lake wirklich gekocht. Heute ist es verboten, zum Glück für sie.',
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
  const digits = species === 'marlin' || species === 'schrott' ? 0 : 2
  return `${weight.toLocaleString('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} kg`
}

export function timeText(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

const euro = (value: number) =>
  value.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })

type Fact = readonly [value: string, label: string]

/** Die drei Angaben auf der Fangkarte. */
export function factsOf(fish: Fish, seconds: number, extra: number): readonly [Fact, Fact, Fact] {
  const weight: Fact = [weightText(fish), 'GEWICHT']
  const length: Fact = [`${lengthOf(fish)} cm`, 'LÄNGE']
  switch (fish.species) {
    case 'saibling':
      return [weight, length, [String(extra), 'LÖCHER']]
    case 'schrott':
      // Magnetangeln ohne Genehmigung. Es rechnet sich knapp nicht.
      return [weight, [euro(fish.weight * 0.18), 'WERT'], [euro(50), 'STRAFE']]
    case 'ente':
      return [weight, ['9 cm', 'LÄNGE'], [euro(extra), 'EINSATZ']]
    case 'lachs':
      return [weight, length, [String(extra), 'VERFÜTTERT']]
    case 'cutthroat':
      return [weight, length, [`${extra} °C`, 'KERN']]
    default:
      return [weight, length, [seconds > 0 ? timeText(seconds) : 'keiner', 'DRILL']]
  }
}
