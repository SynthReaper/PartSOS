# Contributing to PartSOS

Thank you for contributing to **PartSOS**. Because PartSOS handles safety-critical industrial spare-part matching, every compatibility rule must remain **100% deterministic, explainable, and covered by unit tests**.

## Local Development

Requires **Node.js 22+ LTS** (22.x / 24.x / 26.x).

```bash
git clone https://github.com/SynthReaper/PartSOS.git
cd PartSOS
npm ci
npm run dev
```

## Verification Gate (Required Before Opening a PR)

All pull requests must pass linting, TypeScript type-checking, unit tests, and the production build:

```bash
npm run lint   # oxlint (0 warnings, 0 errors)
npm test       # vitest run (golden compatibility & parser tests)
npm run build  # tsc -b && vite build
```

## Adding New Part Families or Brand Suffixes

1. **Standards first**: Cite the governing standard (e.g., ISO 15, ISO 4184, IEC 60947-5-2) or OEM datasheet in `src/data/catalog.ts` and `src/data/brandSuffixes.ts`.
2. **Hard safety gates**: Never allow fuzzy string similarity (`trigramDice`) to promote a part across incompatible physical or electrical boundaries (e.g., bore diameter, belt section, NPN vs. PNP, AC vs. DC).
3. **Golden tests**: Add at least one exact-match test, one verify-tier test, and one hard-block test in `src/engine/engine.test.ts`.
4. **Zero external runtime dependencies**: Keep spreadsheet parsing (`DecompressionStream` + `DOMParser`), matching, and state persistence 100% client-side.
