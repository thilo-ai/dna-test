# From the body to the atoms of DNA

One continuous flight, driven by scrolling: a human body, the bone marrow, a cell that will become a red blood cell, its nucleus, the chromatin, one nucleosome, the double helix, and the atoms of one base pair. A ruler on screen is right the whole way, from metres to nanometres.

This is the rough version: balls, tubes and boxes in flat colours. The sizes are real, and the site lists a source for each one along with what is simplified.

## Run it

```sh
npm install
npm run dev
npm run build
```

## How it works

- `src/sizes.ts` holds every measured size, in metres. The scenes take their sizes from there.
- `src/scenes/` has one file per scale. Each scene has its own unit and a true position in the body, so the next scene really sits inside the previous one.
- `src/journey/flight.ts` moves the camera. Positions are kept in metres in double precision and rescaled around the point of interest before drawing, which keeps them exact at every scale.
- `src/journey/stops.ts` holds the stops, their texts and the pace of the scroll.
- `src/journey/ruler.ts` draws the ruler from the same number that sets the camera distance.
- `src/Sources.tsx` lists the sources and the simplifications.

## Deploy

Every push to `main` builds the site and copies it to https://dna-test.demo.thilo-ai.com. The workflow needs the repository secrets `DEPLOY_JUMP_KEY`, `DEPLOY_KEY` and `DEPLOY_KNOWN_HOSTS`.

## License

MIT
