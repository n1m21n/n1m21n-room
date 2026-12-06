# Simulation Findings & Emergent Behavior Log (`world/economy`)

Maintained log of observed quirks, emergent behaviors, bottlenecks, and test measurements across the non-design simulation suites.

---

## 1. Character Inner Consciousness (`tools/sim/montecarlo.mjs`)
- **Result:** `verdict: ["PASS"]` (`54/54` in `tests/sim.mjs`), `0` pinned days, `2.34` art pieces/day, `103.9` music min/day, `47.3` social min/day, `repeat_3h: 0.28`.
- **Quirk / Finding — Day-Scale Intention Drop-off:**
  - `cook_dinner` (`0.537` formed/day, only `0.076` kept, `0.459` missed) and `write_letter` (`0.135` formed, `0.016` kept, `0.122` missed) fail ~85–90% of the time, whereas `play_music` (`0.292` formed, `0.285` kept) and `finish_piece` (`0.496` formed, `0.395` kept) succeed reliably.
  - **Root cause (`site/src/sim/intent.js`):** Morning intentions form once on waking with fixed hour windows (`t > h.to` → missed). Multi-step goals like `cook_dinner` (requiring `ingredients` → `cook`) time out when evening hunger or another activity intervenes.

## 2. First-Principles Economy E1 (`site/tests/econ.mjs`, 10 seeds)
- **Passing:** `M1` exact mass conservation (`10/10`), `M3` drought raises food & clay pit lowers brick (`10/10`), `M5` Gini `0.45–0.62` (`10/10`), `M8` runtime `< 3 s` (`2643 ms` slowest after caching `H.lvl`, down from `4441 ms`).
- **Quirk / Finding 1 — Mutual-Gain Trade Blocker (`econ.js`):**
  - Removing an artificial `val(B, x) / val(A, x) > 1` check in `trade()` and staging house targets to the next 2 parts (instead of all 9 at once) raised trade types from `6–14` to **`35–41`** and houses built from `23–31` to **`68–79`**.
- **Quirk / Finding 2 — Money Emergence (`M2: 0/10`):**
  - Even when expanding meetings to 5/week and lengthening the pass-on window to 8 weeks, bilateral barter in a 20-good economy clears `35–51` trade types so no single commodity tips past `25%` of all payments. Hoarding high-acceptance `brick` also masked its clay-pit price drop (`M3` dropped to `6/10` in that experiment, so those two tweaks were reverted).
- **Quirk / Finding 3 — House Build Time (`M4: 0/10`, median `3.08–3.56 y` vs. `0.5–3.0 y`):**
  - Households satisfy food/goods targets and rest (`0.43–0.49`), while hiring requires upfront spare goods.

## 3. Emergent Institutions E2 (`site/tests/econ-ideas.mjs`, 10 seeds)
- **Result:** **`M7 PASS (10/10)`**, `1884–2741 ms/seed`.
- **Quirk / Finding — Household Seed Cluster for Complex Contagion:**
  - Costly rules (`cost > 0.12`) require `>= 2` contact holders to spread (complex contagion). When an inventor didn't share at home, ideas died at 1 holder (`0/10` M7). Sharing within the inventor's household first created natural 2-holder seed clusters, allowing named emergent rules (`shako-rule`, `miva-rule`, `dada-rule`, etc.) to spread to `89–242` holders and persist `3–42` years above `30%`.

## 4. Financial & Economic Regimes E3 (`site/tests/econ-regimes.mjs`, 10 paired seeds × 9 regimes)
- **Result:** **`M1` (mass & ledger conservation) PASS**, **`M6` (regime separability) PASS** (`gini` 30 pairs, `buildY` 33 pairs, `wasteKg` 32 pairs).
- **Emergent Regime Differences (same 10 seeds):**
  - **Gift (`R4`):** Lowest inequality (`gini 0.276`), fastest house building (`2.25 y`), lowest hunger (`0.040`).
  - **Tax + Transfer (`R7`):** `gini 0.292`, `2.92 y` builds, lowest waste (`4979.2 t`), `3,439` deals.
  - **Ledger (`R3`) / Mutual Credit (`R3b`):** `gini 0.311–0.315`, fastest runtime (`1.8–1.9 s`).
  - **Commodity Money (`R2`):** `gini 0.427`, `3,322` deals, `3.46 y` builds.
  - **Ostrom Commons (`R5`):** Slowest builds (`5.18 y`), highest hunger (`0.134`), highest waste (`7202.1 t`).
  - **Co-op (`R8`):** Highest inequality (`gini 0.558`), `3,344` deals.
  - *(Runtime note: `R1, R2, R3, R3b, R4, R7` all run `< 3 s`; `R5, R6, R8` peak at `4.18–4.61 s`.)*

## 5. Spiral Town Spatial Coupling (`site/tests/econ-spatial.mjs`, 48,289 citizens, 16 wards)
- **Result:** **PASS** (`mass diff = 0`, plan `362 ms`, 60-year sim `2448 ms`, `3,030` deals, `gini = 0.50`).
- **Quirk / Finding — Emergent Core–Periphery Gradient:**
  - Without hardcoded ward rules, spatial hauling distance + era settlement naturally produced:
    - **Inner/mid wards (2–4, 9–10):** `86–100%` housed, `0.00–0.14` hunger, brick `0.59–1.24`, mood valence `0.66–0.80`, stress `0.00–0.20`.
    - **Outer frontier wards (12–14):** `0–33%` housed, `3×` brick prices (`3.08–3.09`), `0.67–1.00` hunger, valence `0.00–0.17`, stress `0.93–1.00`.
  - **Bug caught & fixed:** Missing `beach` key in `H.landScale` caused `NaN` on salt hauling until fixed.

## 6. City Services, Disease & Emergent Politics (`city-services.mjs`, `econ-politics.mjs`)
- **City Services & Epidemic (`city-services.mjs`):** `mass diff = 0`. Year-2000 epidemic shock raised disease prevalence from `0.0518` to `0.2469` and last-rites load from `489` to `864`, cutting worker capacity `P.fac`.
  - **Facility Audit Gaps:** Communications/media (beyond telephone exchange), public granary/seed reserve (separate from cold storage), and apprenticeship/guild halls.
- **Emergent Politics (`econ-politics.mjs`):** `mass diff = 0`.
  - **Baseline:** `0` protests, `1` council turnover, `legitimacy 0.824`.
  - **Drought + Epidemic (2000):** `56%` of citizens protested (`grievance 0.73`), triggering an immediate council turnover in 2000 (`legitimacy 0.71`), and emergent legitimate redistribution (`taxRate 0.12`) held 2026 hunger at `0.072`.

## 7. 3-Tier Minds, Crowds & Traffic (`mind-lod.mjs`, `crowd-flow.mjs`, `traffic-graph.mjs`, `world.mjs`)
- **3-Tier Mind LOD (`mind-lod.mjs`):** **`21/21` PASS** at **`1.017 ms/step`** (50,000 Tier-2 + 150 Tier-1 + 12 Tier-0 + zero-LLM `thought_bank.js`).
- **Crowd Flow (`crowd-flow.mjs`):** **ALL PASSED** at **`0.464 ms/step`** (200 ORCA + Social Force agents, `0` collisions, `0` deadlocks, `0.223%` reversal rate; 2,235-node spiral walk-graph).
- **Traffic Graph (`traffic-graph.mjs`):** **`30/30` PASS** at **`0.041 ms/step`** for 120 mixed vehicles (`0` collisions).
- **3D Open World (`world.mjs`):** `19 checks · 2 fail · 0 warn` (`city`, `moves`, `inside`, `nature`, `night`, `health` pass; `vehicles` failed finding `hatch/sedan/taxi/van` near test teleport).

## 8. Multi-Seed Coupled Batch Trials (`site/tests/batch-trials.mjs`, 10 seeds × 4 scenarios = 40 runs)
All 40 coupled 60-year runs (Spiral Town 48k + Economy + City Services + Politics + Ward Moods) completed in `120.0 s` with **`mass = OK` (40/40)**:

| Scenario | Gini | Hunger | Deals | Protests | Turnovers | Legit | Tax | Peak Disease | Inner vs Outer Stress | M7 |
|---|---|---|---|---|---|---|---|---|---|---|
| `baseline` | 0.531 | 0.059 | 2,676 | 0.1 | 3.4 | 0.72 | 0.120 | 0.082 | `0.27` vs `0.70` | 9/10 |
| `drought+epi(2000)` | 0.542 | 0.059 | 2,672 | 2.0 | 5.7 | 0.76 | 0.120 | 0.273 | `0.27` vs `0.71` | 10/10 |
| `gift(R4)` | 0.311 | 0.044 | 835 | 0.0 | 0.0 | 0.80 | 0.000 | 0.065 | `0.22` vs `0.31` | 7/10 |
| `mutual_credit(R3b)` | 0.344 | 0.071 | 1,747 | 0.1 | 2.8 | 0.70 | 0.026 | 0.076 | `0.31` vs `0.69` | 8/10 |

- **Key Emergent Findings:**
  1. **Crisis-Driven Institutional Resilience:** Under a simultaneous drought + epidemic in 2000, protests surge 20× (`0.1 → 2.0`), council turnovers jump (`3.4 → 5.7`), and disease triples (`0.082 → 0.273`), yet emergent norms (`10/10` M7) and redistribution bring 2026 hunger back to baseline (`0.059`).
  2. **Gift Economy (`R4`) Erases the Frontier Stress Gap:** `R4` achieves zero protests, zero turnovers, zero taxes, lowest inequality (`0.311`), lowest hunger (`0.044`), and shrinks the inner–outer ward stress gap (`0.22` vs `0.31`).
  3. **Credit (`R3b`) Solves Inequality, Not Geography:** Mutual credit drops Gini from `0.531` to `0.344` (keeping emergent taxes minimal at `0.026`), but outer-ward stress remains high (`0.69`) because zero-sum credit cannot eliminate physical hauling distance—confirming that frontier stress is a physical infrastructure/logistics problem.

### Full 11-Scenario Coupled Regime Comparison (`5 seeds × 11 scenarios = 55 runs`, `351.6 s`, `mass = OK 55/55`)
| Scenario | Gini | Hunger | Deals | Protests | Turnovers | Legit | Tax | Peak Disease | Inner vs Outer Stress | M7 |
|---|---|---|---|---|---|---|---|---|---|---|
| `R0 baseline` | 0.552 | 0.058 | 2,646 | 0.0 | 2.2 | 0.78 | 0.120 | 0.080 | `0.27` vs `0.72` | 5/5 |
| `R0 drought+epi` | 0.570 | 0.055 | 2,601 | 2.0 | 4.6 | 0.77 | 0.120 | 0.276 | `0.27` vs `0.74` | 5/5 |
| `R2 commodity` | 0.412 | 0.052 | 2,804 | 0.0 | 2.6 | 0.90 | 0.024 | 0.076 | `0.20` vs `0.68` | 5/5 |
| `R3 ledger(int)` | 0.347 | 0.069 | 1,258 | 0.0 | 9.6 | 0.74 | 0.012 | 0.074 | `0.35` vs `0.65` | 4/5 |
| `R3b mutual_cred` | 0.341 | 0.069 | 1,816 | 0.2 | 3.0 | 0.71 | 0.036 | 0.073 | `0.28` vs `0.69` | 3/5 |
| `R4 gift` | 0.309 | 0.044 | 830 | 0.0 | 0.0 | 0.90 | 0.000 | 0.065 | `0.22` vs `0.28` | 5/5 |
| `R5 commons` | 0.425 | 0.141 | 2,798 | 27.6 | 24.2 | 0.40 | 0.104 | 0.065 | `0.55` vs `0.19` | 5/5 |
| `R6 planned` | 0.423 | 0.058 | 2,910 | 0.0 | 0.0 | 0.83 | 0.034 | 0.080 | `0.25` vs `0.72` | 5/5 |
| `R7 tax+ubi` | 0.331 | 0.046 | 2,912 | 0.0 | 0.0 | 0.82 | 0.000 | 0.075 | `0.21` vs `0.66` | 4/5 |
| `R8 co-op` | 0.556 | 0.059 | 2,491 | 0.0 | 3.4 | 0.76 | 0.120 | 0.079 | `0.27` vs `0.69` | 5/5 |

- **Highlights:** `R7 (Tax+UBI)` hit the highest trade volume (`2,912` deals) with `0` protests/turnovers and `0.046` hunger; `R5 (Commons)` caused `27.6` protests, `24.2` turnovers, legitimacy collapse (`0.40`), and inverted spatial stress (`0.55` inner vs `0.19` outer); `R3 (5% interest)` caused `9.6` turnovers vs `3.0` in interest-free `R3b`.

## 9. Emergent Banking, Collateral & Endogenous Interest (`R9` vs `R3` vs `R3b`, 5 coupled seeds)
| Regime | Mass | Gini | Hunger | Deals | Protests | Turnovers | Legitimacy | Inner vs Outer Stress |
|---|---|---|---|---|---|---|---|---|
| `R3` fixed (5%) | OK | 0.347 | 0.069 | 1,258 | 0.0 | 9.6 | 0.74 | `0.35` vs `0.65` |
| `R3b` mutual credit (0%) | OK | 0.341 | 0.069 | 1,816 | 0.2 | 3.0 | 0.71 | `0.28` vs `0.69` |
| `R9` emergent bank | OK | 0.548 | 0.068 | 642 | 0.0 | 15.4 | 0.56 | `0.36` vs `0.61` |
| `R9` drought+epi (2000) | OK | 0.566 | 0.068 | 653 | 2.0 | 14.2 | 0.66 | `0.36` vs `0.64` |

- **Emergent Banking Finding:** Replacing fixed 5% interest and flat credit limits with **collateralized credit (`house` + `trust`), endogenous supply/demand interest rates, and default/seizure** caused inequality (`gini`) to jump from `0.347` to `0.548`, cut market deals in half (`1,258 → 642`), and spiked leadership turnovers to `15.4` (dropping legitimacy to `0.56`), because property-owning households could borrow freely while un-housed frontier families hit tight credit ceilings.
