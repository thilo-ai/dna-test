# From the body to the atoms of DNA

One continuous flight, driven by scrolling: a human body, the bone marrow, a cell that will become a red blood cell, its nucleus, the chromatin, one nucleosome, the double helix, and the atoms of one base pair. A ruler on screen is right the whole way, from metres to nanometres.

Everything has matte surfaces in soft studio light, with a dark glow behind it. The sizes are real, and the site lists a source for each one along with what is simplified.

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
- `src/journey/studio.ts` holds the lights and the mood of each stop; `src/journey/picture.ts` adds contact shading, glow and film-like colour.
- `src/scenes/kit.ts` holds the surfaces, `src/scenes/soft.ts` builds smooth, joined shapes such as the hip bone, and `src/scenes/sponge.ts` the spongy bone.
- `src/scenes/figure.bin` and `figure.json` are the human figure and its joints. `tools/figure.ts` makes them from the MakeHuman model; it is not part of the build. `src/scenes/skeleton.ts` builds the bones that fit inside.
- `src/journey/stops.ts` holds the stops, their texts and the pace of the scroll.
- `src/journey/ruler.ts` draws the ruler from the same number that sets the camera distance.
- `src/Sources.tsx` lists the sources and the simplifications.

## Deploy

Every push to `main` builds the site and copies it to https://dna-test.demo.thilo-ai.com. The workflow needs the repository secrets `DEPLOY_JUMP_KEY`, `DEPLOY_KEY` and `DEPLOY_KNOWN_HOSTS`.

## Credits

The light and the matte look were inspired by [Visualize](https://github.com/Aaryan1524/Visualize) by Aaryan1524, in particular its [jet engine lesson](https://aaryan1524.github.io/Visualize/lessons/turbofan-studio.html).

The body is based on the base model of [MakeHuman](https://github.com/makehumancommunity/makehuman), which its authors released as [CC0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md).

## License

MIT
