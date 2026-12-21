# Vendored lint rules

These files are copied byte for byte. `vendor.lock.json` records where each
one came from and its SHA-256. Do not edit a copy: change it upstream, copy
the release again and rewrite the lock in the same commit.

| Directory | Source | License |
| --- | --- | --- |
| `skills-lint/` | Skills v4.1.0, `skills/effect-v4/lint` | [MIT](skills-lint.LICENSE) |
| `tarlatan-limits/` | Tarlatan v0.3.15 | [MIT](tarlatan-limits/LICENSE) |

The Skills license sits beside its directory because the bundle's own
verifier refuses files it does not list.
