type Row = { what: string; size: string; note?: string; links: [label: string, url: string][] }

const ROWS: Row[] = [
  {
    what: 'Body height',
    size: '1.756 m',
    note: 'The average of 4,082 men in the US Army. The shape of the body is a ready-made model, scaled to this height.',
    links: [
      ['ANSUR II survey, 2012', 'https://www.openlab.psu.edu/ansur2/'],
      ['Body model: MakeHuman', 'https://github.com/makehumancommunity/makehuman'],
    ],
  },
  {
    what: 'Bone struts',
    size: 'About 0.16 mm thick and 0.54 mm apart',
    note: 'The thick end of 100 hip bones from people aged 31 to 78: at most 162 µm thick, with 23% of the space filled by bone. Their average was 105 µm and 17%.',
    links: [['Cvijanović et al., Periodicum Biologorum, 2015, table 1', 'https://hrcak.srce.hr/file/205806']],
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
    size: '11 µm',
    note: 'We found no direct measurement. The ratio of nucleus to cytoplasm falls from 4 : 1 at this stage to 1 : 1 at the next. We drew a cell in between, at 2 : 1, and read the ratio as areas.',
    links: [['Red blood cell maturation, Open Education Alberta', 'https://pressbooks.openeducationalberta.ca/mlsci/chapter/red-blood-cell-maturation/']],
  },
  {
    what: 'Mitochondria',
    size: '0.5 µm wide, 1 to 2 µm long; 13 in one slice',
    note: 'The number was counted in this kind of cell. The width and the length of 2 µm are rules of thumb for cells in general.',
    links: [
      ['Number: Frontiers in Physiology, 2022', 'https://doi.org/10.3389/fphys.2021.791691'],
      ['Width: BioNumbers 110892', 'https://bionumbers.hms.harvard.edu/bionumber.aspx?id=110892'],
      ['Length: BioNumbers 101798', 'https://bionumbers.hms.harvard.edu/bionumber.aspx?id=101798'],
    ],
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
    size: '37 base pairs, 12 nm',
    note: 'One nucleosome every 183 base pairs, measured in a human cell line (HeLa). Of those, 146 are wrapped in the structure below.',
    links: [['Cai et al., Mol. Biol. Cell, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6233054/']],
  },
  {
    what: 'Nucleosome',
    size: '146 base pairs in 1.8 turns, 11 nm across',
    note: 'Crystal structure 1AOI, measured with X-rays to a resolution of 0.28 nm, by K. Luger, A. W. Mäder, R. K. Richmond, D. F. Sargent and T. J. Richmond. The DNA has a human sequence; the histones are those of a frog.',
    links: [
      ['Entry 1AOI, Protein Data Bank', 'https://www.rcsb.org/structure/1AOI'],
      ['Luger et al., Nature, 1997', 'https://doi.org/10.1038/38444'],
    ],
  },
  {
    what: 'Double helix and its atoms',
    size: '0.34 nm per base pair, 10.1 base pairs per turn; 1.05 nm between the two sugars of the last pair',
    note: 'Crystal structure 1BNA, measured with X-rays to a resolution of 0.19 nm, by H. R. Drew, R. M. Wing, T. Takano, C. Broka, S. Tanaka, K. Itakura and R. E. Dickerson. It has 12 base pairs: CGCGAATTCGCG. The pair at the end is adenine 6 and thymine 19.',
    links: [
      ['Entry 1BNA, Protein Data Bank', 'https://www.rcsb.org/structure/1BNA'],
      ['Drew et al., PNAS, 1981', 'https://doi.org/10.1073/pnas.78.4.2179'],
    ],
  },
  {
    what: 'All the DNA of one cell',
    size: '2.05 m',
    note: 'The 46 chromosomes of a man, laid end to end: 6.27 billion base pairs. For a woman it is 2.08 m.',
    links: [['Piovesan et al., BMC Research Notes, 2019', 'https://doi.org/10.1186/s13104-019-4137-z']],
  },
  {
    what: 'Size of the atoms',
    size: 'Radius: C 73, N 71, O 66, P 107, H 31 pm',
    links: [['Cordero et al., Dalton Transactions, 2008', 'https://doi.org/10.1039/b801115j']],
  },
]

const SIMPLIFIED: [string, string][] = [
  ['Colours, light and glow', 'All of them are made up, and so are the fine grain on the surfaces and the slow drifting. Anything smaller than the wavelength of light has no colour at all.'],
  ['The body', 'Only the height is measured. The figure is the average of three model bodies, and its bones are drawn by eye to fit inside it. The front is open and the organs are left out, so you can see the skeleton. The skull and the lower legs are missing, because they stay hidden.'],
  ['The marrow', 'The bone is a pattern of round holes that repeats every 5 mm. Only a small patch is filled with cells, cut flat so you can see in; further out, plain red stands in for them. The young cells sit closer together and more neatly than in life. In front of the cut we left only a few loose cells, so you can see past them.'],
  ['The cell', 'We took a wedge out of the cell and its nucleus. Of everything between them only the mitochondria are drawn, and only those along the cut; haemoglobin and ribosomes are just a speckled red. The outer wall is drawn much thicker than it is, and all bumps are by eye.'],
  ['The nucleus', 'The chromatin is bundled into smooth ropes 0.3 µm thick, one shade for each chromosome. In life it is a tangle of far thinner threads, like the few that hang loose in the opening. The number of pores is made up, and the wall is drawn much thicker than it is.'],
  ['The chromatin', 'Every nucleosome is the same measured one, and we joined them into an even, open zigzag. That makes the string wider than the 24 nm thread it replaces. In the cell it is folded and irregular. From afar the DNA is a plain tube along its measured path.'],
  ['The nucleosome', 'The histones are smooth skins around their measured atoms. Most of their loose tails did not show up in the crystal, so they are missing, and so is the linker histone. The DNA is drawn as ribbons and plates that run through its atoms.'],
  ['The double helix', 'The measured helix has 12 base pairs and we need 37, so we repeat it: three copies in a row and the first pair of a fourth. We also bent it by 12° at four of the seams, or the string would fold up into a tight coil. The first link of each measured strand has no phosphate, so it borrows the shape of its neighbour’s. Where two pieces meet, the backbone has a small gap: up to 0.32 nm between two atoms that are normally 0.16 nm apart. The letters are those of the crystal, not of a human gene.'],
  ['The base pair', 'All atoms sit where they were measured, except hydrogen: X-rays hardly see it, so we added it where chemistry puts it. The strands go on in both directions, but we show only this pair. Atoms have no hard edge; each ball shows how close its bonded neighbours come.'],
  ['Pulling the strands apart', 'The piece you can pull is two copies of the measured helix, stacked with its average step. The closed part spins as you pull, as it must when a helix unwinds. How the freed strands bend and stretch is drawn by eye. In a cell, proteins do the pulling.'],
  ['Packing the DNA', 'You see one short stretch, while the length counts all the DNA of the cell as if it were packed the same way. The thread keeps its true length while it winds up. The string is the even zigzag of the journey, which makes it 11 times shorter; other spacings give other numbers. The way from there to the nucleus is made up: a cell never spreads its threads out like that, and between the two the numbers simply slide. The packed ropes are far thicker than the real thread, and we cut a window into the wall.'],
  ['On a phone', 'There are fewer cells in the marrow and fewer, thicker ropes in the nucleus you can pack, and the surfaces are plainer. All sizes stay the same.'],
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
        <br />
        The light and the matte look were inspired by <a href="https://github.com/Aaryan1524/Visualize">Visualize by Aaryan1524</a>, in particular the{' '}
        <a href="https://aaryan1524.github.io/Visualize/lessons/turbofan-studio.html">jet engine lesson</a>.
        <br />
        The body is based on a model by the <a href="https://github.com/makehumancommunity/makehuman">MakeHuman community</a>, released as CC0.
        <br />
        The nucleosome and the double helix are entries <a href="https://www.rcsb.org/structure/1AOI">1AOI</a> (Luger et al., 1997) and{' '}
        <a href="https://www.rcsb.org/structure/1BNA">1BNA</a> (Drew et al., 1981) of the <a href="https://www.wwpdb.org/">Protein Data Bank</a>, whose files are free to use under CC0.
      </footer>
    </section>
  )
}
