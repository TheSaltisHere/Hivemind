import { HOLE } from './pixels'
import type { Pixel } from './pixels'

const channels = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))
const known = new Map<string, string>()

// A pale color is lost on a light window: it is taken down until it shows, its hue kept.
export function deeper(color: string): string {
  const seen = known.get(color)

  if (seen !== undefined) {
    return seen
  }

  let rgb = channels(color)

  while (0.2126 * (rgb[0] ?? 0) + 0.7152 * (rgb[1] ?? 0) + 0.0722 * (rgb[2] ?? 0) > 150) {
    rgb = rgb.map(value => value * 0.94)
  }

  const deep = `#${rgb.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}`
  known.set(color, deep)

  return deep
}

// Only what lies on the window itself: a glint in the pet's eye has something dark behind it already.
export function onLight(pixels: readonly Pixel[]): Pixel[] {
  return pixels.map((pixel, i) => {
    if (pixel.color === HOLE) {
      return { ...pixel, color: '#f4ecdd' }
    }

    const x = pixel.x + pixel.w / 2
    const y = pixel.y + pixel.h / 2
    const isOver = pixels.slice(0, i).some(under => x > under.x && x < under.x + under.w && y > under.y && y < under.y + under.h)

    return isOver ? pixel : { ...pixel, color: deeper(pixel.color) }
  })
}
