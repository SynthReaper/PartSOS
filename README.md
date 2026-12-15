<div align="center">
  <a href="https://github.com/SynthReaper/PartSOS">
    <img src="public/favicon.svg" alt="PartSOS Logo" width="96" height="96" />
  </a>

  <h1>PartSOS</h1>

  <p>
    <strong>Deterministic Spare-Part Compatibility &amp; Line-Down Emergency Dispatch</strong>
  </p>

  <p>
    Find exact or verified drop-in industrial spares across nearby factories and dealers in minutes—built for messy shop-floor spreadsheets, blind-stock privacy, and zero backend cold starts.
  </p>

  <p>
    <a href="https://part-sos.vercel.app/">
      <img src="https://img.shields.io/badge/Live%20Demo-part--sos.vercel.app-14532D?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo" />
    </a>
    <a href="https://github.com/SynthReaper/PartSOS/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/SynthReaper/PartSOS/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-D9480F?style=flat-square" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/TypeScript-Strict-1849A9?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-19-161614?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8-161614?style=flat-square&logo=vite&logoColor=FFD62E" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Tests-22%20Golden%20Specs-14532D?style=flat-square" alt="22 Golden Tests" />
  </p>

  <p>
    <a href="https://part-sos.vercel.app/">Live Demo</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#supported-standards">Supported Standards</a> •
    <a href="#key-capabilities">Capabilities</a> •
    <a href="docs/PITCH_AND_DEMO_GUIDE.md">Demo Guide</a> •
    <a href="CONTRIBUTING.md">Contributing</a>
  </p>
</div>

---

## Why PartSOS?

When a factory production line stops over a ₹300 bearing, V-belt, or proximity sensor, an identical or drop-in equivalent part is often sitting a few kilometres away in a neighbouring plant's store or local dealer.

Generic marketplaces and LLM/fuzzy-search prototypes fail on real shop floors for three reasons:

1. **String similarity is dangerous on industrial spares:** `SKF 6205-2RS1` and `SKF 6206-2RS1` are one digit apart (90%+ text similarity) yet have incompatible bore diameters (`25 mm` vs `30 mm`). Swapping an `NPN` sensor for `PNP` or `24VDC` for `230VAC` damages PLC I/O or halts the line again.
2. **Factories track stock in messy spreadsheets:** Storekeepers write glued or shorthand entries (`62052RSHC3`, `NSK 6205DDU`, `Brg 6205-RS nbc`) under decorative multi-row title banners.
3. **Plants refuse to expose raw inventory or risk GST compliance:** Competitors will not publish raw stock lists, and informal "borrow and replace" handovers can violate CGST Section 7 / Rule 55 if handled without accounting clarity.

**PartSOS** replaces guesswork with a **100% deterministic, client-side ISO/IEC compatibility engine**, native browser `.xlsx`/`.csv` ingestion, blind-stock SOS dispatch, and an accountant-ready CGST Rule 55 Transfer Data Sheet.

---

## Architecture

Every part of the workflow executes locally in the browser with `localStorage` persistence and zero-backend multi-tab `BroadcastChannel` synchronization:

```mermaid
flowchart LR
  A["Messy .xlsx / .csv / Paste"] --> B["Native Browser Parser\n(DecompressionStream + DOMParser)"]
  B --> C["Local Store & Inventory\n(localStorage + Inline Editor)"]
  Q["Line-Down Part Query"] --> D["Deterministic 3-Family Engine\n(ISO 15 · ISO 4184 · IEC 60947-5-2)"]
  C --> D
  D --> E["Tiered Match Output\nExact Drop-In | Verify | Blocked"]
  E --> F["Live SOS Dispatch\n(BroadcastChannel + wa.me Fallback)"]
  F --> G["Physical Rack Check\n30-Min Hold + 4-Digit PIN"]
  G --> H["Cost-of-Waiting Calculator &\nCGST Rule 55 Transfer Sheet (PDF)"]
```

---

## Supported Standards

| Family | Governing Standard | Coverage & Safety Gates |
|---|---|---|
| **Deep-Groove Ball Bearings** | **ISO 15** | 23 sizes (`6000–6006`, `6200–6210`, `6304–6308`), glued-code tokenizer (`62052RSHC3`), per-brand suffix maps (`SKF`, `FAG`, `NSK`, `NTN`), and clearance checks (`CN` vs `C3`). **Hard-blocks** mismatched boundary dimensions (`6205` vs `6206`). |
| **Industrial V-Belts** | **ISO 4184 / IS 2494** | Classical inch (`A`, `B`, `C`) and metric (`SPA`, `SPB`) sections. Cross-matches `Fenner B-54` ↔ `Pix 17×1372 Li`, flags `±6–30 mm` take-up tolerance as *Verify*, and **hard-blocks** mismatched pulley sections or `>30 mm` length deltas. |
| **Inductive Proximity Sensors** | **IEC 60947-5-2** | `M12 / M18 / M30` barrel threads, OEM cross-matches (`Omron E2E-X2ME1` ↔ `Autonics PR12-2DN`, `P+F` ↔ `SICK`), and parametric specs. **Hard-blocks** `NPN` vs `PNP`, `NO` vs `NC`, barrel size, and `24VDC` vs `230VAC` mismatches. |

### Brand Seal / Shield Equivalence (`src/data/brandSuffixes.ts`)

| Closure Class | SKF | FAG | NSK | NTN |
|---|---|---|---|---|
| **Double Contact Rubber Seal** | `2RSH`, `2RS1`, `2RS` | `2HRS`, `2RSR` | `DDU` | `LLU` |
| **Double Non-Contact Seal** | `2RZ` | `2BRS` | `VV` | `LLB` |
| **Double Pressed Steel Shield** | `2Z`, `ZZ` | `2ZR` | `ZZ` | `ZZ` |

> **Trigram Dice similarity (`trigramDice`)** is strictly constrained to secondary tie-breaking inside the same compatibility tier—it never promotes an incompatible part.

---

## Key Capabilities

- **Zero-Dependency Native `.xlsx` / `.csv` Normalizer (`src/upload/spreadsheet.ts`)**: Reads `.xlsx` workbooks directly in the browser via `DecompressionStream('deflate-raw')` and `DOMParser` (avoiding outdated npm SheetJS CVEs). Auto-skips factory title banners, parses Excel serial dates, extracts price/bin/qty columns, and supports instant inline editing.
- **Blind-Stock Privacy & Rack Verification (`src/ui/HolderConsole.tsx`)**: Searchers see blind aliases until a holder physically verifies the part in their rack, optionally attaches a box/laser-etching photo, and issues a **30-minute hold** with a **4-digit Pickup PIN**.
- **Two-Tab Live Sync + WhatsApp Fallback (`src/sos/sync.ts`)**: Syncs Requester and Holder consoles across browser tabs via `BroadcastChannel` (`?view=holder`) alongside pre-filled `wa.me` click-to-chat links.
- **Transparent Cost-of-Waiting Calculator (`src/calc/downtime.ts`)**: Computes downtime hours and stoppage loss avoided strictly from the measured request-to-hold stopwatch, estimated pickup ETA, and the user's own hourly stoppage cost.
- **Accountant-Ready CGST Rule 55 Transfer Sheet (`src/ui/TransferSheet.tsx`)**: Defaults to **Direct Sale on Consignor's Tax Invoice** (lowest compliance friction), surfaces a CA review advisory for *Borrow & Replace* under CGST Section 7, alerts on the `₹50,000` E-Way Bill threshold, and prints cleanly to A4 PDF.

---

## Quick Start

Requires **Node.js 22+ LTS** (`22.x` / `24.x` / `26.x`).

```bash
git clone https://github.com/SynthReaper/PartSOS.git
cd PartSOS
npm ci
npm run dev
```

Open `http://localhost:5173` in your browser. To test with the included messy factory workbook, open **02 / Stores & Excel Intake** and click **Load Sample .xlsx File** (loads `public/samples/hingna_messy_register.xlsx`).

### Verification & Production Build

```bash
npm run lint   # oxlint static analysis
npm test       # Vitest (22 golden compatibility & parser specs)
npm run build  # TypeScript check + Vite static bundle (dist/)
npm run preview
```

### Deploy to Vercel

`vercel.json` is pre-configured with Vite SPA rewrites and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`). Import the repository in Vercel and deploy with zero extra configuration.

---

## Project Structure

```text
PartSOS/
├── .github/
│   ├── ISSUE_TEMPLATE/          # Bug report & part-standard request templates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/ci.yml         # CI: npm ci -> lint -> test -> build
├── docs/
│   ├── PartSOS_Master_Project_Junction2027.md
│   └── PITCH_AND_DEMO_GUIDE.md
├── public/
│   ├── favicon.svg              # Custom bearing-and-beacon SVG mark
│   └── samples/                 # Messy Hingna MIDC .xlsx & .csv test registers
├── src/
│   ├── calc/downtime.ts         # Measured-time downtime & E-Way Bill calculator
│   ├── data/
│   │   ├── brandSuffixes.ts     # SKF / FAG / NSK / NTN seal & shield maps
│   │   ├── catalog.ts           # ISO 15, ISO 4184, IEC 60947-5-2 tables + HSN
│   │   └── localStore.ts        # localStorage persistence (zero hardcoded data)
│   ├── engine/
│   │   ├── engine.test.ts       # 22 golden unit tests
│   │   ├── matcher.ts           # Tiered evaluator + hard safety gates
│   │   ├── parsePart.ts         # Glued-code tokenizer & 3-family parser
│   │   └── types.ts             # Strict domain types
│   ├── sos/sync.ts              # BroadcastChannel sync + wa.me link builders
│   ├── styles/app.css           # Swiss-technical grid UI + A4 print styles
│   ├── ui/                      # BrandLogo, MatchCard, HolderConsole, TransferSheet, UploadPanel, EngineeringGuide
│   ├── upload/spreadsheet.ts    # Native browser .xlsx ZIP/XML & CSV/TSV parser
│   ├── App.tsx
│   └── main.tsx
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── package.json
├── vercel.json
└── vite.config.ts
```

---

## Honest Engineering & Compliance Limits

- **Engineering Assistance Only:** Always verify cage material, limiting RPM, shaft tolerance, and electrical wiring against the OEM datasheet before fitting a replacement part.
- **Accounting & GST:** The printable Transfer Data Sheet is prepared for the factory's accountant/CA and is **not** a statutory tax invoice, legal delivery challan, or tax advice.

---

## License

Released under the [MIT License](LICENSE) by **Aditya Goyal ([SynthReaper](https://github.com/SynthReaper))**.
