type Row = { what: string; size: string; note?: string; links: [label: string, url: string][] }

const ROWS: Row[] = [
  {
    what: 'Body height and limbs',
    size: '1.756 m, plus 27 other measures',
    note: 'Averages of 4,082 men in the US Army, so fitter and less varied than people in general.',
    links: [['ANSUR II survey, 2012', 'https://www.openlab.psu.edu/ansur2/']],
  },
  {
    what: 'Bone struts',
    size: '131 µm thick, 1.06 mm apart',
    note: 'Hip bone of women over 71. The gap is worked out from thickness and an 11% share of bone.',
    links: [['Reference values in a 2014 case report, table 2', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4254865/']],
  },
  {
    what: 'Fat cells in marrow',
    size: '57 µm on average',
    links: [
      ['J. Nuclear Medicine, 2002', 'https://jnm.snmjournals.org/content/43/1/97'],
      ['Range in hip bone, J. Nuclear Medicine, 2003', 'https://jnm.snmjournals.org/content/44/5/774'],
    ],
  },
  {
    what: 'Blood sinuses in marrow',
    size: 'Over 30 µm; drawn at 40 µm',
    links: [['Steiniger et al., PLOS ONE, 2016', 'https://doi.org/10.1371/journal.pone.0168173']],
  },
  {
    what: 'Other young blood cells, red blood cells',
    size: '8 to 20 µm; 7 to 8 µm',
    links: [['Histology Guide', 'https://histologyguide.com/slideview/MH-034bhr-bone-marrow-smear/08-slide-1.html']],
  },
  {
    what: 'The cell we enter (polychromatic erythroblast)',
    size: '12 to 15 µm; drawn at 13.5 µm',
    links: [['Frontiers in Physiology, 2022', 'https://doi.org/10.3389/fphys.2021.791691']],
  },
  {
    what: 'Its nucleus',
    size: '12 µm',
    note: 'Worked out from the 4 : 1 ratio of nucleus to cytoplasm, read as areas. We found no direct measurement.',
    links: [['Red blood cell maturation, Open Education Alberta', 'https://pressbooks.openeducationalberta.ca/mlsci/chapter/red-blood-cell-maturation/']],
  },
  {
    what: 'Pores in the nucleus',
    size: '105 nm across',
    links: [['Schuller et al., Nature, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8550940/']],
  },
  {
    what: 'Chromatin thread',
    size: '5 to 24 nm; drawn at 24 nm',
    links: [['Ou et al., Science, 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5646685/']],
  },
  {
    what: 'DNA between two nucleosomes',
    size: '36 base pairs, 12 nm',
    note: 'One nucleosome every 183 base pairs, measured in a human cell line (HeLa).',
    links: [['Cai et al., Mol. Biol. Cell, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6233054/']],
  },
  {
    what: 'Nucleosome',
    size: '147 base pairs in 1.82 turns, 11 nm across',
    note: 'We fitted a coil to this crystal structure: radius 4.2 nm, 2.58 nm per turn. Textbooks give 1.65 to 1.75 turns.',
    links: [
      ['Structure 1KX5, Protein Data Bank', 'https://www.rcsb.org/structure/1KX5'],
      ['Davey et al., J. Mol. Biol., 2002', 'https://doi.org/10.1016/S0022-2836(02)00386-8'],
    ],
  },
  {
    what: 'Double helix',
    size: '2 nm wide, 0.34 nm per base pair, 10.5 base pairs per turn',
    links: [
      ['Watson and Crick, Nature, 1953', 'https://doi.org/10.1038/171737a0'],
      ['BioNumbers 100668', 'https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100668'],
    ],
  },
  {
    what: 'Positions of the atoms',
    size: '1.07 nm between the two sugars',
    note: 'Distances within each base agree with crystal structure 1BNA to within 0.008 nm.',
    links: [
      ['Olson et al., J. Mol. Biol., 2001', 'https://doi.org/10.1006/jmbi.2001.4987'],
      ['Structure 1BNA, Protein Data Bank', 'https://www.rcsb.org/structure/1BNA'],
    ],
  },
  {
    what: 'Size of the atoms',
    size: 'Radius: C 73, N 71, O 66, H 31 pm',
    links: [['Cordero et al., Dalton Transactions, 2008', 'https://doi.org/10.1039/b801115j']],
  },
]

const SIMPLIFIED: [string, string][] = [
  ['Everything is a ball, a tube or a box', 'Colours are made up. Anything smaller than the wavelength of light has no colour at all.'],
  ['The body', 'Widths, lengths and girths are measured. The shapes between them, and all of the bones, are drawn by eye.'],
  ['The marrow', 'Only a small patch is filled with cells, cut flat so you can see in. The young cells sit closer together and more neatly than in life.'],
  ['The cell', 'We leave out everything between the wall and the nucleus: mitochondria, ribosomes, haemoglobin. The cell and its nucleus are shown cut open, and both are perfectly round.'],
  ['The nucleus', 'Only a tiny part of the chromatin is drawn; the real nucleus is far more crowded. The number of pores is made up.'],
  ['The chromatin', 'We have pulled the string of nucleosomes out straight, evenly spaced. That makes it looser and wider than the 24 nm thread it replaces. In the cell it is folded and irregular.'],
  ['The nucleosome', 'Eight equal balls stand in for the histones, sized to fill the space inside the DNA. Their loose tails are missing, and so is the linker histone.'],
  ['The double helix', 'The two backbones are smooth tubes. All letters are examples, not a real sequence.'],
  ['The base pair', 'It is perfectly flat. Of each sugar only the first carbon is shown, and the rest of the backbone is left out. Atoms have no hard edge; each ball shows how close its bonded neighbours come.'],
  ['The ruler', 'It is exact for whatever is at the centre of the scene. Things nearer to you look larger, and things further away look smaller, as in any photo.'],
]

export function Sources() {
  return (
    <section className="sources" id="sources">
      <h2>Where the sizes come from</h2>
      <p className="lead">Each thing is drawn at the size listed here, in one shared space.</p>
      <table>
        <thead>
          <tr>
            <th scope="col">What</th>
            <th scope="col">Size</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.what}>
              <th scope="row">{row.what}</th>
              <td>{row.size}</td>
              <td>
                {row.links.map(([label, url]) => (
                  <div key={url}>
                    <a href={url}>{label}</a>
                  </div>
                ))}
                {row.note && <p className="note">{row.note}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>What is simplified</h2>
      <ul>
        {SIMPLIFIED.map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong>
            {text}
          </li>
        ))}
      </ul>
      <footer>
        Open source under the MIT license. <a href="https://github.com/thilo-ai/dna-test">Code on GitHub</a>
      </footer>
    </section>
  )
}
