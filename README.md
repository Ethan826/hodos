# Hodos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/artwork/the-roadmaker-dark.png">
  <img src="docs/artwork/the-roadmaker.png" width="100%" alt="The Roadmaker: a small roadmaker in a red cap sets a stone in a winding path while a crow waits on a milestone.">
</picture>

Lawful path construction for TypeScript.

Hodos models native filesystem paths and HTTP(S) URL pathnames as immutable
words of validated segments. Relative directories form a free monoid, and
absolute directories admit its right action. Path types preserve target,
rootedness and endpoint intent across composition.

The path core for POSIX paths and URL pathnames is in `src`. Its test suite,
Windows paths, portable names, rendering and parsing are still to come. The
library will also be tried in the Skills repository's fixture path workflow.

## Design

- [Vision and release contract](vision.md)
- [Decision-core architecture](docs/architecture.md)
- [Research, algebraic laws and accepted decisions](docs/research.md)
- [Original research brief](docs/brief.md)
- [Directions after 1.0](docs/future-directions.md)
- [The Roadmaker artwork and how to export it](docs/artwork/README.md)

## Development

Use Bun to install the pinned development dependencies and run the checks.

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check` runs the agent baseline, both TypeScript compilations, the
vendor and skills lock checks, the layer gate, ESLint, the recursion audit
and their fixture tests.

The npm name is `hodos-path`. The package is private during development, and
its entry points are not defined yet.

## License

[MIT](LICENSE)
