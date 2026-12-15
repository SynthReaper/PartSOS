# PartSOS — Emergency Spare-Part Finder for Vidarbha MIDC / MIHAN

> **Line down? One SOS finds the exact or verified drop-in spare part at a nearby factory or dealer, and gets it moving in minutes.**

Built for **Junction 2027 (Advantage Vidarbha 2027, AID Nagpur)** — Problem Statement 2 (*The Missing Spare Part*).
100% static client-side React + TypeScript application. **Zero AI hype, zero API keys, zero backend cold starts.**

---

## Why This Beats Generic Marketplace / AI Prototypes

1. **Zero-AI Deterministic Compatibility Engine (`src/engine/`) across 3 Industrial Families**
   - **Deep-Groove Ball Bearings (23 ISO 15 sizes: 6000–6006, 6200–6210, 6304–6308):** Per-brand seal suffix decoding (`SKF 2RSH/2RS1` = `FAG 2HRS/2RSR` = `NSK DDU` = `NTN LLU`), stuck-together code parsing (`62052RSHC3`, `6205DDU`), explicit clearance checks (`CN` vs `C3`), and strict **Exact Drop-In / Compatible: Verify / Blocked** tiers.
   - **Industrial V-Belts (ISO 4184 / IS 2494 Sections A, B, C, SPA, SPB):** Automatically cross-matches classical inch codes (`Fenner B-54`) with metric inside lengths (`Pix 17×1372 Li`), flags ±5–30 mm tensioner tolerance as *Verify*, and blocks mismatched pulley sections.
   - **Inductive Proximity Sensors (IEC 60947-5-2 M12/M18/M30):** Cross-matches OEM models (`Omron E2E-X2ME1` ↔ `Autonics PR12-2DN`, `Pepperl+Fuchs NBB4` ↔ `SICK IME12`) AND free-text parametric specs, while **hard-blocking** dangerous `NPN` vs `PNP` or `NO` vs `NC` mismatches.
   - **Explicit "Blocked Look-Alikes" Safety Panel:** Shows judges why `SKF 6206-2RS1 C3` is blocked when searching `SKF 6205-2RS1 C3` despite ~90% string similarity.

2. **Native Browser `.xlsx` + `.csv` + Excel Copy-Paste Intake (`src/upload/spreadsheet.ts`)**
   - Reads real Excel `.xlsx` workbooks directly in the browser via native Web Platform `DecompressionStream('deflate-raw')` + `DOMParser` (**zero SheetJS CVE risk, zero external bundle bloat, files never leave the browser**).
   - Auto-skips decorative factory header banner rows, flags low-confidence/unparsed rows, and provides **instant inline editing**.
   - Includes a **1-click sample Hingna MIDC `.xlsx` workbook** (`/samples/hingna_messy_register.xlsx`).

3. **Real Factory Friction Solved Honestly**
   - **Blind-Stock Privacy:** Searchers see blind aliases (`Verified MIDC Factory #2 · Hingna · 2.1 km`) until a holder physically confirms stock in rack.
   - **Stale-Stock Pings:** Records older than 30 days automatically trigger a `Still have it? Y/N` storekeeper check (+ pre-filled `wa.me` WhatsApp link).
   - **Physical Verification + Box Photo Evidence:** Holders must tick "physically verified in rack" and can attach a box/laser-etching photo before issuing a 4-digit Pickup PIN and 30-minute hold timer.
   - **Two-Screen Live Sync (Zero Backend):** Click **Open Holder Tab (Live Sync)** to sync Requester and Holder across two browser tabs in real time via `BroadcastChannel`.
   - **Accountant-Ready CGST Rule 55 Transfer Sheet:** Defaults to lowest-risk **Direct Tax Invoice Sale** (with honest CA advisory on Borrow & Replace under CGST Section 7 & E-Way Bill > ₹50,000 alert).
   - **Transparent Downtime Calculator:** Uses ONLY the live measured request-to-hold clock + user's own hourly cost and lead time.

---

## Local Setup & Verification

Requires **Node.js LTS (22.x / 24.x / 26.x)**.

```bash
npm ci
npm run lint
npm test
npm run dev
```

Production static build:

```bash
npm run build
npm run preview
```

## Deploy to Vercel (1 Minute)

1. Push this folder to a GitHub repository.
2. Open **Vercel → Add New Project → Import Repo**.
3. Framework `Vite` is auto-detected (`npm run build`, output `dist`, SPA rewrites & security headers already configured in `vercel.json`).
4. Click **Deploy** and test the live HTTPS URL on a phone in a private window.

## 2-Minute Judge Demo Script

1. **Bearing Cross-Brand + Safety Block (30s):** Default query `SKF 6205-2RS1 C3` has zero exact SKF matches. Show `FAG 6205-C-2HRS-C3` & `NSK 6205DDU C3` surfaced as **Exact Drop-In**, `Brg 6205-2RS nbc` flagged **Verify** (unstated clearance + stale >30d), and `SKF 6206-2RS1 C3` explicitly **Blocked** despite 90% string similarity.
2. **Switch Families (20s):** Click `V-Belt: Fenner B-54` (matches `Pix 17×1372 Li`) and `Sensor: Omron E2E-X2ME1` (matches `Autonics PR12-2DN`, hard-blocks PNP `PR12-2DP`).
3. **Live Line-Down SOS + Hold + Transfer Sheet (45s):** Click **Broadcast SOS**, switch to Holder Console (or open **Holder Tab Live Sync**), tick physical check, optionally attach a photo, click **Hold 30 Min & Issue Pickup PIN**. Watch the stopwatch stop, show the transparent **Cost of Waiting** calculation, and click **Print / Save as PDF** on the Rule 55 Transfer Data Sheet.
4. **Real Messy Excel `.xlsx` Intake (25s):** Open Tab 2, click **1-Click Test: Load Hingna MIDC .xlsx** — watch it skip 2 decorative factory title rows, parse 14 messy entries in-browser, and edit a yellow row live to turn it green.

## Honest Limits (State Upfront in Pitch)

- Demo holders, GSTINs, and stock sheets are synthetic placeholders modeled on Nagpur MIDC clusters.
- Compatibility output is engineering assistance, not a guarantee: always verify cage material, limiting RPM, and electrical wiring against OEM datasheets before fitting.
- The Transfer Data Sheet is prepared for the factory's accountant and is not a statutory tax invoice or tax advice.
