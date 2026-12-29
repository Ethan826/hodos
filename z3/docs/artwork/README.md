# The Roadmaker

An original storybook illustration for Hodos. A roadmaker fits one
stone into the path as a crow watches from a milestone.

The [light SVG master](the-roadmaker.svg) contains the intact,
full-resolution painted raster illustration and both presentation
palettes. The [dark SVG](the-roadmaker-dark.svg) differs only by the
root theme setting. An SVG color-matrix filter supplies the dusk
palette while preserving the underlying image and composition.

The README shows the PNG exports, [light](the-roadmaker.png) and
[dark](the-roadmaker-dark.png), and picks one from the reader's color
scheme. Export both from the SVGs using librsvg:

```sh
rsvg-convert --unlimited -w 1600 docs/artwork/the-roadmaker.svg \
  -o docs/artwork/the-roadmaker.png
rsvg-convert --unlimited -w 1600 docs/artwork/the-roadmaker-dark.svg \
  -o docs/artwork/the-roadmaker-dark.png
```

After changing the SVG master, regenerate its dark variant, then both
PNGs.

```sh
sed 's/data-theme="light"/data-theme="dark"/' docs/artwork/the-roadmaker.svg > docs/artwork/the-roadmaker-dark.svg
```

The image is embedded as raster artwork so the paper grain, linework
and original detail are retained during SVG and PNG export.
