import { useEffect, useRef, useState } from 'react'
import { Flight } from './flight'
import { drawRuler, formatLength } from './ruler'
import { STOPS } from './stops'

/** Width and height of each picture; the page scales them to fit. */
const SIZE = [1000, 800]

/** The journey for visitors who prefer stillness: one picture per stop, one below the other. Nothing moves. */
export function Pictures() {
  const pictures = useRef<(HTMLCanvasElement | null)[]>([])
  const rulers = useRef<(HTMLCanvasElement | null)[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let flight: Flight | undefined
    let frame = 0
    const done = () => {
      flight?.dispose()
      flight = undefined
    }
    const take = (i: number) => {
      const paper = pictures.current[i]
      if (!flight || !paper) return done()
      flight.draw(i, true)
      paper.getContext('2d')?.drawImage(flight.canvas, 0, 0, paper.width, paper.height)
      // One at a time, so the page can be read and scrolled meanwhile.
      if (i + 1 < STOPS.length) frame = requestAnimationFrame(() => take(i + 1))
      else done()
    }
    frame = requestAnimationFrame(() => {
      try {
        flight = new Flight(document.createElement('canvas'))
        flight.resize(SIZE[0], SIZE[1])
        take(0)
      } catch {
        setFailed(true)
      }
    })

    const measure = () =>
      rulers.current.forEach((ruler, i) => {
        const paper = pictures.current[i]
        if (ruler && paper) drawRuler(ruler, paper.clientHeight / STOPS[i].view)
      })
    const observer = new ResizeObserver(measure)
    if (pictures.current[0]) observer.observe(pictures.current[0])
    document.fonts.ready.then(measure)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      done()
    }
  }, [])

  return (
    <div className="pictures">
      {STOPS.map((stop, i) => (
        <section key={stop.id} className="picture">
          <div className="picture-text">
            {i === 0 ? <h1>{stop.title}</h1> : <h2>{stop.title}</h2>}
            <p className="size">{stop.size}</p>
            <p>{stop.still ?? stop.text}</p>
          </div>
          <div className="picture-view">
            <canvas ref={(el) => void (pictures.current[i] = el)} width={SIZE[0]} height={SIZE[1]} role="img" aria-label={`${stop.name}. The picture is ${formatLength(stop.view)} tall.`} />
            <canvas ref={(el) => void (rulers.current[i] = el)} className="picture-ruler" aria-hidden="true" />
          </div>
        </section>
      ))}
      {failed && <p className="picture-failed">The pictures need WebGL, which your browser has turned off or does not support.</p>}
    </div>
  )
}
