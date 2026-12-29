const UNITS: [number, string][] = [[1, 'm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm']]

/** A length in the unit people would use for it: 0.0002 → "200 µm". */
export function formatLength(metres: number, digits = 2) {
  const [size, unit] = UNITS.find(([u]) => metres >= u * 0.9999) ?? UNITS[UNITS.length - 1]
  return `${Number((metres / size).toPrecision(digits))} ${unit}`
}

const MARGIN = 24

/**
 * An actual ruler: tick marks at every power of ten slide apart as we zoom in and finer ones grow in
 * between, so it never jumps. One tick step on screen is exactly that length at the centre of the view.
 */
export function drawRuler(canvas: HTMLCanvasElement, pixelsPerMetre: number) {
  const ratio = Math.min(window.devicePixelRatio, 2)
  const [width, height] = [canvas.clientWidth, canvas.clientHeight]
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  const c = canvas.getContext('2d')
  if (!c) return
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, width, height)
  const base = height - 10
  const length = width - MARGIN * 2
  c.fillStyle = '#eceae4'
  c.fillRect(MARGIN, base, length, 1.5)
  c.font = '500 13px "Archivo Variable", sans-serif'

  const biggest = Math.ceil(Math.log10(length / pixelsPerMetre))
  let labelledUpTo = -Infinity
  for (let e = biggest; ; e--) {
    const step = 10 ** e
    const gap = step * pixelsPerMetre
    if (gap < 5) break
    const strength = Math.min(1, (gap - 5) / 90)
    const label = Math.min(1, Math.max(0, (gap - 60) / 50))
    for (let n = 0; n * gap <= length + 0.5; n++) {
      if (n % 10 === 0 && (n > 0 || e < biggest)) continue
      const x = MARGIN + n * gap
      c.globalAlpha = 0.3 + 0.7 * strength
      c.fillRect(x, base - (4 + 14 * strength), 1.5, 4 + 14 * strength)
      if (label > 0 && n > 0) {
        const text = formatLength(n * step, 3)
        const w = c.measureText(text).width
        if (x + w / 2 < width - 4 && (gap > w + 18 || n % 5 === 0)) {
          c.globalAlpha = label
          c.fillText(text, x - w / 2, base - 24)
          labelledUpTo = Math.max(labelledUpTo, x)
        }
      }
    }
  }
  c.globalAlpha = 1
  c.fillRect(MARGIN, base - 18, 1.5, 18)
  c.fillText('0', MARGIN - 3, base - 24)
}
