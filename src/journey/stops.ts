export type Stop = {
  id: string
  name: string
  /** Height of the view at this stop, in metres. */
  view: number
  size: string
  title: string
  text: string
  /** The same for the series of still pictures, where it has to differ. */
  still?: string
}

export const STOPS: Stop[] = [
  {
    id: 'body',
    name: 'Body',
    view: 2.15,
    size: '1.76 m tall',
    title: 'From the body to the atoms of DNA',
    text: 'Scroll, and the camera flies into this body without a cut, down to single atoms. Keep an eye on the ruler: it is right all the way.',
    still: 'Eight pictures lead into this body, down to single atoms. Keep an eye on the ruler below each one: it is right all the way.',
  },
  {
    id: 'marrow',
    name: 'Bone marrow',
    view: 0.9e-3,
    size: 'Fat cells about 57 µm across',
    title: 'Inside the hip bone',
    text: 'Red marrow fills the holes in the spongy bone. Among the pale fat cells, islands of young cells are turning into blood. We head for the red one in the middle.',
  },
  {
    id: 'cell',
    name: 'Young red cell',
    view: 25e-6,
    size: '13.5 µm across',
    title: 'A cell that will become a red blood cell',
    text: 'It is filling up with haemoglobin, the protein that carries oxygen. In a few days it will push out its nucleus and slip into the bloodstream. Until then, the DNA is still inside. The orange beans are mitochondria, which supply its energy.',
  },
  {
    id: 'nucleus',
    name: 'Nucleus',
    view: 14.5e-6,
    size: '11 µm across',
    title: 'Through the nucleus',
    text: 'Pores dot the wall. Inside lie 46 chromosomes, each one a long thread called chromatin, packed into its own region. We follow the yellow thread.',
  },
  {
    id: 'chromatin',
    name: 'Chromatin',
    view: 190e-9,
    size: '5 to 24 nm thick',
    title: 'Along the chromatin',
    text: 'The thread is a string of beads. DNA winds around one bead, runs on for 12 nanometres, and winds around the next. The beads are called nucleosomes.',
  },
  {
    id: 'nucleosome',
    name: 'Nucleosome',
    view: 17e-9,
    size: '11 nm across',
    title: 'One nucleosome',
    text: 'Eight histone proteins form the core. Around them go 146 base pairs of DNA, not quite two turns, always winding to the left. Every shape here follows the atoms measured in a real crystal: entry 1AOI of the Protein Data Bank.',
  },
  {
    id: 'helix',
    name: 'Double helix',
    view: 6.4e-9,
    size: '2 nm wide',
    title: 'The double helix',
    text: 'Two strands wind around each other, joined by pairs of letters. A always sits opposite T, and G opposite C. Green is A, red is T, yellow is G and blue is C. Each ball is an atom, placed as measured in entry 1BNA. That helix is only 12 pairs long, so we repeat it.',
  },
  {
    id: 'pair',
    name: 'Base pair',
    view: 2.1e-9,
    size: '1.05 nm between the two sugars',
    title: 'One A–T pair, atom by atom',
    text: 'Adenine and thymine, held together by two hydrogen bonds, each with its sugar and phosphate. Grey is carbon, blue nitrogen, red oxygen, orange phosphorus and white hydrogen. Your cells hold billions of pairs like this one.',
  },
]

/** Screens of scrolling: a rest at every stop, and a flight that is longer when the zoom is deeper. */
const REST = 0.55
const flights = STOPS.slice(1).map((s, i) => 1 + 0.45 * Math.log10(STOPS[i].view / s.view))
const starts = [0]
flights.forEach((f, i) => starts.push(starts[i] + REST + f))
export const LENGTH = starts[starts.length - 1] + REST

/** Scroll position (in screens) → place on the journey, where 2.5 is halfway from stop 2 to stop 3. */
export function placeAt(screens: number) {
  for (let i = STOPS.length - 1; i >= 0; i--) {
    const past = screens - starts[i]
    if (past < 0) continue
    if (i === STOPS.length - 1) return i
    const t = Math.min(1, Math.max(0, (past - REST) / flights[i]))
    return i + t * t * (3 - 2 * t)
  }
  return 0
}
export const restAt = (i: number) => starts[i] + REST / 2
