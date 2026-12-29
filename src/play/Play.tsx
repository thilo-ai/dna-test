import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { drawRuler, formatLength } from '../journey/ruler'
import { PAIRS } from './helix'
import { BEADED, LOOSE, PACKED, Playground, PULLABLE, type Reading } from './playground'

const STAGES = [
  { at: LOOSE, name: 'Loose thread', text: 'Stretched out, the DNA of a single cell is longer than the body you started in.' },
  { at: BEADED, name: 'Beads on a string', text: 'The thread winds around histone proteins, bead after bead. That alone makes it about 11 times shorter.' },
  { at: PACKED, name: 'Full nucleus', text: 'All 46 chromosomes, folded into one nucleus. The DNA inside is still 2.05 m long.' },
]
const stageOf = (pack: number) => (pack < 0.12 ? 0 : pack < 0.57 ? 1 : 2)

/** Centimetres too, because the string of beads is about as long as a hand. */
const measure = (metres: number) =>
  metres >= 1 ? `${metres.toFixed(2)} m` : metres >= 0.01 ? `${Number((metres * 100).toPrecision(2))} cm` : formatLength(metres)

export function Play() {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ruler = useRef<HTMLCanvasElement>(null)
  const length = useRef<HTMLElement>(null)
  const across = useRef<HTMLElement>(null)
  const handles = useRef<(HTMLButtonElement | null)[]>([])
  const playground = useRef<Playground | null>(null)
  const request = useRef(() => {})
  const drag = useRef<{ id: number; x: number; y: number; time: number } | null>(null)
  const pull = useRef<{ id: number; offset: number } | null>(null)
  const [pack, setPack] = useState(LOOSE)
  const [open, setOpen] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const screen = canvas.current
    if (!section.current || !screen) return
    let frame = 0
    let near = false
    const draw = (now: number) => {
      frame = 0
      const play = playground.current
      if (!play || !near) return
      if (play.step(now)) request.current()
      show(play.draw())
    }
    const show = (reading: Reading) => {
      if (ruler.current) drawRuler(ruler.current, reading.pixelsPerMetre)
      if (length.current) length.current.textContent = measure(reading.length)
      if (across.current) across.current.textContent = measure(reading.across)
      setOpen(reading.openPairs)
      const [a, b] = reading.ends ?? []
      // Seen edge-on the two ends meet; the handles still need room for a finger each.
      const apart = a && b ? Math.max(0, 52 - Math.abs(a.x - b.x)) / 2 : 0
      handles.current.forEach((handle, i) => {
        if (!handle) return
        handle.hidden = !a || !b
        if (!a || !b) return
        const [end, other] = i === 0 ? [a, b] : [b, a]
        const x = end.x + (end.x > other.x || (end.x === other.x && i === 0) ? apart : -apart)
        const keep = (v: number, size: number) => Math.min(size - 26, Math.max(26, v))
        handle.style.transform = `translate(${keep(x, screen.clientWidth)}px, ${keep(end.y, screen.clientHeight)}px)`
      })
    }
    request.current = () => {
      if (near) frame ||= requestAnimationFrame(draw)
    }
    const fit = () => {
      playground.current?.resize(screen.clientWidth, screen.clientHeight)
      request.current()
    }
    const size = new ResizeObserver(fit)
    size.observe(screen)
    // Built only when the visitor gets close, and still when out of sight.
    const sight = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        if (!near) return
        try {
          playground.current ??= new Playground(screen)
        } catch {
          setFailed(true)
          return
        }
        fit()
      },
      { rootMargin: '60%' },
    )
    sight.observe(section.current)
    document.fonts.ready.then(() => request.current())
    return () => {
      cancelAnimationFrame(frame)
      request.current = () => {}
      size.disconnect()
      sight.disconnect()
      playground.current?.dispose()
      playground.current = null
    }
  }, [])

  const goTo = (to: number) => {
    setPack(to)
    playground.current?.pack(to)
    request.current()
  }

  const turnStart = (e: PointerEvent) => {
    if (drag.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp }
  }
  const turnMove = (e: PointerEvent) => {
    const from = drag.current
    if (from?.id !== e.pointerId) return
    playground.current?.turn(e.clientX - from.x, e.clientY - from.y, (e.timeStamp - from.time) / 1000)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp }
    request.current()
  }
  const turnEnd = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    playground.current?.letGo(e.timeStamp - drag.current.time)
    drag.current = null
    request.current()
  }
  const turnKey = (e: KeyboardEvent) => {
    const way = { ArrowLeft: [-22, 0], ArrowRight: [22, 0], ArrowUp: [0, -22], ArrowDown: [0, 22] }[e.key]
    if (!way) return
    e.preventDefault()
    playground.current?.turn(way[0], way[1])
    playground.current?.letGo(1000)
    request.current()
  }

  const fromMiddle = (x: number) => {
    const box = canvas.current!.getBoundingClientRect()
    return x - box.left - box.width / 2
  }
  const pullStart = (strand: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (pull.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.getBoundingClientRect()
    const at = box.left + box.width / 2
    pull.current = { id: e.pointerId, offset: at - e.clientX }
    playground.current?.hold(strand, fromMiddle(at))
    request.current()
  }
  const pullMove = (e: PointerEvent) => {
    if (pull.current?.id !== e.pointerId) return
    playground.current?.pull(fromMiddle(e.clientX + pull.current.offset))
    request.current()
  }
  const pullEnd = (e: PointerEvent) => {
    if (pull.current?.id !== e.pointerId) return
    pull.current = null
    playground.current?.release()
    request.current()
  }
  const setPairs = (to: number) => {
    playground.current?.openPairs(to)
    request.current()
  }
  const pullKey = (e: KeyboardEvent) => {
    const now = playground.current?.open ?? 0
    const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, PageUp: now + 5, PageDown: now - 5, Home: 0, End: PAIRS + 4 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setPairs(to)
  }

  const stage = STAGES[stageOf(pack)]
  return (
    <section ref={section} className="play" id="play" aria-labelledby="play-title">
      <div className="play-panel">
        <h2 id="play-title">Now take it in your hands</h2>
        <p>Drag to turn the DNA. Pull one of the two handles to part its strands.</p>

        <dl className="play-size">
          <div>
            <dt>Length</dt>
            <dd ref={length}>2.05 m</dd>
          </div>
          <div>
            <dt>Size across</dt>
            <dd ref={across}>2 nm</dd>
          </div>
        </dl>

        <div className="pack">
          <label htmlFor="pack">Pack all the DNA of one cell</label>
          <input
            id="pack"
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={pack}
            aria-valuetext={stage.name}
            style={{ '--at': pack } as CSSProperties}
            onChange={(e) => goTo(Number(e.target.value))}
          />
          <div className="pack-stages">
            {STAGES.map((s) => (
              <button key={s.name} type="button" aria-pressed={s === stage} onClick={() => goTo(s.at)}>
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <p className="play-note">{stage.text}</p>
      </div>

      <div className="play-scene">
        <div className="play-model">
          <canvas
            ref={canvas}
            tabIndex={0}
            role="img"
            aria-label={`${stage.name}. Use the arrow keys to turn it.`}
            onPointerDown={turnStart}
            onPointerMove={turnMove}
            onPointerUp={turnEnd}
            onPointerCancel={turnEnd}
            onKeyDown={turnKey}
          />
          {[0, 1].map((strand) => (
            <button
              key={strand}
              ref={(el) => void (handles.current[strand] = el)}
              type="button"
              className="pull"
              hidden
              role="slider"
              aria-label={`Pull strand ${strand + 1} away`}
              aria-valuemin={0}
              aria-valuemax={PAIRS}
              aria-valuenow={open}
              aria-valuetext={`${open} of ${PAIRS} pairs open`}
              onPointerDown={pullStart(strand)}
              onPointerMove={pullMove}
              onPointerUp={pullEnd}
              onPointerCancel={pullEnd}
              onKeyDown={pullKey}
            />
          ))}
          {failed && <p className="failed">This needs WebGL, which your browser has turned off or does not support.</p>}
        </div>
        <p className="play-pairs">
          {open > 0 && pack <= PULLABLE && (
            <>
              {open} of {PAIRS} pairs open
              <button type="button" onClick={() => setPairs(0)}>
                Close them
              </button>
            </>
          )}
        </p>
        <canvas ref={ruler} className="play-ruler" aria-hidden="true" />
      </div>
    </section>
  )
}
