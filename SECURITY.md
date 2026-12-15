# Security Policy

## Architecture & Privacy Guarantees

- **100% Client-Side Execution**: Uploaded `.xlsx`, `.csv`, and `.tsv` stock registers are parsed locally in the browser using the Web Platform `DecompressionStream('deflate-raw')` and `DOMParser` APIs. Files never leave the user's machine.
- **No Outdated SheetJS Dependency**: PartSOS intentionally avoids the outdated `xlsx` npm registry package (`0.18.5`) and enforces a strict `2 MB` upload size cap and `12 MB` decompressed XML cap in `src/upload/spreadsheet.ts`.
- **No Secrets or API Keys**: PartSOS requires zero backend services, zero API keys, and zero external network calls at runtime.

## Reporting a Vulnerability

If you discover a security issue (for example, a ZIP-bomb edge case, XSS in spreadsheet cell rendering, or CSP/header gap), please report it privately via [GitHub Security Advisories](https://github.com/SynthReaper/PartSOS/security/advisories/new) rather than opening a public issue.
