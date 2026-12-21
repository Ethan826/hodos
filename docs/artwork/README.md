# The Roadmaker

An original storybook illustration for Hodos. A roadmaker fits one
stone into the path as a crow watches from a milestone.

The [light SVG master](the-roadmaker.svg) contains the intact,
full-resolution painted raster illustration and both presentation
palettes. The [dark SVG](the-roadmaker-dark.svg) differs only by the
root theme setting. An SVG color-matrix filter supplies the dusk
palette while preserving the underlying image and composition.

Export either self-contained SVG using librsvg:

```sh
rsvg-convert docs/artwork/the-roadmaker.svg -w 1774 -o the-roadmaker.png
rsvg-convert docs/artwork/the-roadmaker-dark.svg -w 1774 -o the-roadmaker-dark.png
```

After changing the SVG master, regenerate its dark variant.

```sh
sed 's/data-theme="light"/data-theme="dark"/' docs/artwork/the-roadmaker.svg > docs/artwork/the-roadmaker-dark.svg
```

The image is embedded as raster artwork so the paper grain, linework
and original detail are retained during SVG and PNG export.
