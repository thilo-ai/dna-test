import { useEffect, useRef, useState } from 'react'
import { Flight } from './flight'
import { drawRuler, formatLength } from './ruler'
import { LENGTH, placeAt, restAt, STOPS } from './stops'

/** Position of a length on the metre-to-nanometre scale at the side: 0 at the top, 1 at the bottom. */
const depth = (metres: number) => (Math.log10(3) - Math.log10(metres)) / (Math.log10(3) + 9)
const MARKS: [number, string][] = [[1, '1 m'], [1e-3, '1 mm'], [1e-6, '1 µm'], [1e-9, '1 nm']]

export function Journey() {
  const track = useRef<HTMLElement>(null)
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
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const draw = (now: number) => {
      frame = 0
      const screens = -section.getBoundingClientRect().top / window.innerHeight
      const place = placeAt(Math.min(LENGTH, Math.max(0, screens)))
      // Keep drawing while something drifts, unless it is off screen or the visitor prefers stillness.
      if (flight.alive(place) && screens < LENGTH + 1 && !calm.matches) {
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
        el.style.translate = `0 ${(i - place) * 90}px`
      })
      setCurrent(Math.round(place))
    }
    const request = () => {
      frame ||= requestAnimationFrame(draw)
    }
    const resize = () => {
      flight.resize(screen.clientWidth, screen.clientHeight)
      request()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(screen)
    resize()
    document.fonts.ready.then(request)
    window.addEventListener('scroll', request, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', request)
      flight.dispose()
    }
  }, [])

  const goTo = (i: number) => {
    const top = (track.current?.offsetTop ?? 0) + restAt(i) * window.innerHeight
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top, behavior: calm ? 'instant' : 'smooth' })
  }

  return (
    <main ref={track} className="track" style={{ height: `${(LENGTH + 1) * 100}vh` }}>
      <div className="stage">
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
                <a href="#sources">See where every size comes from</a>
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
        </nav>

        <div className="ruler">
          <p>
            The view is <span ref={reading} className="reading" /> tall
          </p>
          <canvas ref={ruler} aria-hidden="true" />
        </div>
      </div>
    </main>
  )
}
