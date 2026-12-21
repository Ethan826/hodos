# Hodos

Lawful path construction for TypeScript.

Hodos models native filesystem paths and HTTP(S) URL pathnames as immutable
words of validated segments. Relative directories form a free monoid, and
absolute directories admit its right action. Path types preserve target,
rootedness and endpoint intent across composition.

This is the project seed. The library will be built against the accepted
design and tested in the Skills repository's fixture path workflow.

## Design

- [Vision and release contract](vision.md)
- [Decision-core architecture](docs/architecture.md)
- [Research, algebraic laws and accepted decisions](docs/research.md)
- [Original research brief](docs/brief.md)

## Development

Use Bun to install the pinned development dependencies and check the seed.

```sh
bun install --frozen-lockfile
bun run check
```

The package is private during development. Its public exports will be defined
alongside the implemented and verified API.
