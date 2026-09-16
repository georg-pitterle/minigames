import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import faceList from '../assets/faces.json'
import { PHOTO_MIN_SHORT_SIDE } from '../games/breakout/src/photo'
import { parseFaces, SPRITE_SIZE } from '../packages/core/src/faces'
import { isPhotoUrlImport, PHOTO_SHORT_SIDE, shrinkPhoto } from './shrink-photos'

function photo(width: number, height: number, orientation?: number): Promise<Buffer> {
  const image = sharp({ create: { width, height, channels: 3, background: '#c83' } }).jpeg()
  return (orientation === undefined ? image : image.withMetadata({ orientation })).toBuffer()
}

describe('isPhotoUrlImport', () => {
  it('erkennt den url-Import eines Fotos', () => {
    expect(isPhotoUrlImport('D:/repo/assets/personal_images/georg_portrait.jpg?url')).toBe(true)
    expect(isPhotoUrlImport('/repo/assets/personal_images/bild.WEBP?url&no-inline')).toBe(true)
  })

  it('ignoriert Fotos ohne url-Query und andere Bilder', () => {
    expect(isPhotoUrlImport('/repo/assets/personal_images/georg_portrait.jpg')).toBe(false)
    expect(isPhotoUrlImport('/repo/assets/personal_images/georg_portrait.jpg?raw')).toBe(false)
    expect(isPhotoUrlImport('/repo/games/snake/icon.svg?url')).toBe(false)
    expect(isPhotoUrlImport('/repo/assets/other/bild.jpg?url')).toBe(false)
  })
})

describe('shrinkPhoto', () => {
  const longSide = Math.round(PHOTO_SHORT_SIDE * 1.5)

  it('verkleinert die kürzere Seite und behält das Seitenverhältnis', async () => {
    const meta = await sharp(await shrinkPhoto(await photo(3000, 2000))).metadata()
    expect([meta.width, meta.height]).toEqual([longSide, PHOTO_SHORT_SIDE])
    expect(meta.format).toBe('jpeg')
  })

  it('dreht nach EXIF und entfernt die Ausrichtung', async () => {
    const meta = await sharp(await shrinkPhoto(await photo(3000, 2000, 8))).metadata()
    expect([meta.width, meta.height]).toEqual([PHOTO_SHORT_SIDE, longSide])
    expect(meta.orientation).toBeUndefined()
  })

  it('vergrößert kleine Fotos nicht', async () => {
    const meta = await sharp(await shrinkPhoto(await photo(400, 300))).metadata()
    expect([meta.width, meta.height]).toEqual([400, 300])
  })
})

describe('PHOTO_SHORT_SIDE', () => {
  it('lässt jedem Gesicht aus faces.json mindestens ein volles Sprite', () => {
    const { faces } = parseFaces(faceList)
    expect(faces.length).toBeGreaterThan(0)
    for (const face of faces) {
      expect(Math.round(PHOTO_SHORT_SIDE * face.size)).toBeGreaterThanOrEqual(SPRITE_SIZE)
    }
  })

  it('reicht für das Steinfeld von Breakout', () => {
    expect(PHOTO_SHORT_SIDE).toBeGreaterThanOrEqual(PHOTO_MIN_SHORT_SIDE)
  })
})
