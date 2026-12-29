import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Flight } from './flight'
import { drawRuler, formatLength } from './ruler'
import { LENGTH, placeAt, restAt, STOPS } from './stops'

/** Position of a length on the metre-to-nanometre scale at the side: 0 at the top, 1 at the bottom. */
const depth = (metres: number) => (Math.log10(3) - Math.log10(metres)) / (Math.log10(3) + 9)
/** The same layout as the narrow one in the styles. */
const NARROW = window.matchMedia('(max-aspect-ratio: 115/100)')
/** Where a finger finds each stop on the scale: the stops lie closer together than fingers are wide. */
function fingerSpots(height: number) {
  const gap = Math.min(32, height / STOPS.length)
  const spots = STOPS.map((s) => depth(s.view) * height)
  spots.forEach((_, i) => i && (spots[i] = Math.max(spots[i], spots[i - 1] + gap)))
  for (let i = spots.length - 1; i >= 0; i--) spots[i] = Math.min(spots[i], height - (spots.length - 1 - i) * gap)
  return spots
}
const MARKS: [number, string][] = [[1, '1 m'], [1e-3, '1 mm'], [1e-6, '1 µm'], [1e-9, '1 nm']]

/** One screen of scrolling. It does not change when a phone hides its address bar, unlike the window. */
const screenOf = (track: HTMLElement | null) => (track?.offsetHeight ?? 0) / (LENGTH + 1)

export function Journey() {
  const stage = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ruler = useRef<HTMLCanvasElement>(null)
  const marker = useRef<HTMLDivElement>(null)
  const reading = useRef<HTMLSpanElement>(null)
  const texts = useRef<(HTMLElement | null)[]>([])
  const [current, setCurrent] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!track.current || !canvas.current) return
    const [section, screen] = [track.current, canvas.current]
    let flight: Flight
    try {
      flight = new Flight(screen)
    } catch {
      setFailed(true)
      return
    }
    let frame = 0
    const draw = (now: number) => {
      frame = 0
      const screens = -section.getBoundingClientRect().top / screenOf(section)
      const place = placeAt(Math.min(LENGTH, Math.max(0, screens)))
      if (screens > LENGTH + 1.5) return
      // Keep drawing while something drifts.
      if (flight.alive(place) && screens < LENGTH + 1) {
        flight.tick(now)
        request()
      }
      const view = flight.draw(place)
      if (ruler.current) drawRuler(ruler.current, view.pixelsPerMetre)
      if (marker.current) marker.current.style.top = `${Math.min(1, depth(view.viewHeight)) * 100}%`
      if (reading.current) reading.current.textContent = formatLength(view.viewHeight)
      texts.current.forEach((el, i) => {
        if (!el) return
        const shown = Math.max(0, 1 - Math.abs(place - i) * 5)
        el.style.opacity = String(shown)
        el.style.visibility = shown > 0 ? 'visible' : 'hidden'
        el.style.translate = `0 ${(i - place) * (NARROW.matches ? 30 : 90)}px`
      })
      setCurrent(Math.round(place))
    }
    const request = () => {
      frame ||= requestAnimationFrame(draw)
    }
    const resize = () => {
      const height = screen.clientHeight
      let free = height
      if (NARROW.matches) {
        const tallest = Math.max(...texts.current.map((el) => el?.offsetHeight ?? 0))
        free = height - (foot.current?.offsetHeight ?? 0) - tallest - 8
      }
      stage.current?.style.setProperty('--free', `${free}px`)
      flight.resize(screen.clientWidth, height, free)
      request()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(screen)
    resize()
    document.fonts.ready.then(resize)
    window.addEventListener('scroll', request, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', request)
      flight.dispose()
    }
  }, [])

  /** A tap on the scale goes to the nearest stop. */
  const tap = (e: MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const y = e.clientY - box.top
    const far = fingerSpots(box.height).map((spot) => Math.abs(spot - y))
    goTo(far.indexOf(Math.min(...far)))
  }

  const goTo = (i: number) => {
    const top = (track.current?.offsetTop ?? 0) + restAt(i) * screenOf(track.current)
    window.scrollTo({ top, behavior: 'smooth' })
  }

  return (
    <div ref={track} className="track" style={{ height: `${(LENGTH + 1) * 100}vh` }}>
      <div ref={stage} className="stage">
        <canvas ref={canvas} className="view" aria-hidden="true" />
        <div className="shade" />
        {failed && <p className="failed">This journey needs WebGL, which your browser has turned off or does not support.</p>}

        {STOPS.map((stop, i) => (
          <section key={stop.id} className="stop" ref={(el) => void (texts.current[i] = el)}>
            {i === 0 ? <h1>{stop.title}</h1> : <h2>{stop.title}</h2>}
            <p className="size">{stop.size}</p>
            <p>{stop.text}</p>
            {i === STOPS.length - 1 && (
              <p>
                <a href="#play">Now take the DNA in your own hands</a>
              </p>
            )}
          </section>
        ))}

        <nav className="ladder" aria-label="Stops, from metres to nanometres">
          {MARKS.map(([metres, label]) => (
            <span key={label} className="mark" style={{ top: `${depth(metres) * 100}%` }}>
              {label}
            </span>
          ))}
          {STOPS.map((stop, i) => (
            <button
              key={stop.id}
              type="button"
              style={{ top: `${depth(stop.view) * 100}%` }}
              aria-current={i === current ? 'step' : undefined}
              onClick={() => goTo(i)}
            >
              <span>{stop.name}</span>
            </button>
          ))}
          <div ref={marker} className="marker" />
          <div className="strip" onClick={tap} />
        </nav>

        <div ref={foot} className="ruler">
          <p>
            The view is <span ref={reading} className="reading" /> tall
          </p>
          <canvas ref={ruler} aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}
