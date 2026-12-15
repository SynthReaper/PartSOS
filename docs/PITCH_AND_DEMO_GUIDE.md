# PartSOS — Junction 2027 Winning Pitch, Validation & Jury Q&A Playbook

## 1. One-Sentence Pitch
> **"Line down? One SOS finds the exact or verified drop-in spare part at a nearby MIDC factory or dealer, and gets it moving in minutes — with zero AI guesswork."**

## 2. Why Our Build Wins on Every Problem 2 Constraint
| Organizer Constraint | How PartSOS Solves It (Live in App) |
|---|---|
| *Imperfect data (paper / messy spreadsheets)* | Native browser `.xlsx` + `.csv` + Excel paste parser auto-skips decorative factory title rows, normalizes stuck-together codes (`6205DDU`, `6205 2rs skf`), and lets storekeepers edit flagged rows inline. |
| *Extreme urgency (a day is too late)* | 1-click Line-Down SOS broadcast with live stopwatch, mandatory physical rack verification, 30-min hold timer, 4-digit Pickup PIN, and `wa.me` WhatsApp fallback. |
| *Start small and grow* | Starts with 2–3 Hingna MIDC dealers (guaranteed supply) + 5 SME factories (buyers with blind-stock privacy) and scales cluster-by-cluster to Butibori MIDC & MIHAN. |
| *Working solution, not a PPT* | 100% static Vercel deployment (instant load, zero cold starts), 22 automated Vitest golden tests, real `.xlsx` sample workbook, and BroadcastChannel two-tab live sync. |

## 3. Tough Jury Questions & Bulletproof Answers
1. **"Why didn't you use AI / LLMs?"**
   - *Answer:* "An LLM or naive fuzzy matcher sees `6205-2RS` and `6206-2RS` as 90% similar, or confuses `PNP` and `NPN` proximity sensors. In a factory, a hallucinated match damages a shaft or PLC card. Our engine uses deterministic ISO 15, ISO 4184, and IEC 60947-5-2 rules with per-brand suffix maps (SKF/FAG/NSK/NTN) and explicitly shows every attribute compared."
2. **"Why would a competitor factory expose their spare inventory?"**
   - *Answer:* "They never expose raw stock. Searchers only see blind aliases (`Verified MIDC Factory #2 · Hingna`) until a holder physically checks their rack and chooses to confirm. Plus, Phase 1 seeds supply with local industrial dealers who *want* urgent buyers."
3. **"Isn't 'Borrow & Replace' a GST violation under Rule 55?"**
   - *Answer:* "Great catch — returning a *different* new part later can be treated as a taxable exchange under CGST Section 7. That is why we default to **Direct Sale on the holder's own Tax Invoice** (lowest compliance risk), surface an explicit CA advisory on Borrow & Replace, alert on the ₹50,000 E-Way Bill threshold, and generate an accountant-ready data sheet rather than pretending to be tax software."
4. **"What if a storekeeper's Excel sheet is 3 months out of date?"**
   - *Answer:* "Two safeguards: records older than 30 days are automatically flagged stale with a 1-tap `Still have it? Y/N` WhatsApp/console ping, AND no holder can claim an SOS without ticking *Physically verified in rack* (plus optional box/etching photo to catch wrong clearance or counterfeits)."

## 4. Mandatory 3-Call Nagpur Field Validation Script (Do Before Submitting!)
Call 2 bearing/belt dealers (e.g., Central Ave / Loha Oli / Hingna Rd) and 1 Hingna/Butibori MIDC maintenance supervisor:
1. *"Last time a small bearing, belt, or sensor stopped a line, what exact part was it and how many hours did it take to source?"*
2. *"When an exact brand (e.g. SKF) isn't available, do you switch to FAG/NSK/NBC if clearance & seal match?"*
3. *"How do you record spare stock today — register book, Excel, or Tally? Could you share 5 anonymized lines so we can test our importer?"*
4. *"If a neighbouring factory needs an urgent spare, do you prefer billing a quick cash/GST invoice or lending on a returnable slip?"*

Capture **1 real quote** (with permission) and put it in your Polyground submission description!
