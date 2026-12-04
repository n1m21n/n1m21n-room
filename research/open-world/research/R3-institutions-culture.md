# R3 · Institutions and culture without a designer

Scope: how norms, property, currencies, festivals, beliefs and marriage customs arise and spread. Feeds sections 8-12 of 08-economy-first-principles.md and metric M7.

Citation status: all citations below are from my own knowledge of the literature. I did not re-fetch the sources in this pass. Author, year and core claim are well known. Exact numbers, page details and titles marked (check) should be verified before they go into a published page.

---

## 1 · Findings

### A. Norms and conventions

- [lit: Axelrod 1986, "An Evolutionary Approach to Norms", APSR]
  - Norms game: each agent has boldness (chance of defecting) and vengefulness (chance of punishing a seen defection).
  - Pure punishment alone collapses. Adding a metanorm (punish those who do not punish) held cooperation up in his runs.
  - Take: enforcement needs a cost to the enforcer, and second-order enforcement is what stabilises it.
- [lit: Galán and Izquierdo 2005, "Appearances can be deceiving: lessons learned re-implementing Axelrod's evolutionary approach to norms", JASSS]
  - Re-implementation showed Axelrod's result depends on run length and on parameter details. Metanorms did not always hold.
  - Take: do not trust one norms-game result. Run our own Monte Carlo and check long-run, not short-run.
- [lit: Young 1993, "The Evolution of Conventions", Econometrica; Young 1998 book "Individual Strategy and Social Structure"]
  - Agents best-reply to a small random sample of past play, with rare mistakes.
  - The system settles into a convention and rarely hops to another. Which convention is "stochastically stable" depends on the mistake rate.
  - Take: a convention (which good is money, which day is festival) is a coordination game outcome. Sampling plus occasional random errors is enough.
- [lit: Lewis 1969, "Convention"; Schelling 1960, "The Strategy of Conflict"]
  - Conventions solve coordination problems where any of several equilibria would do. Salience (a focal point) picks which one.
  - Take: give agents no preference for a particular convention, but let salience arise from the world (the most durable good, the biggest crowd, the longest day).
- [lit: Bicchieri 2006, "The Grammar of Society"; Bicchieri 2016, "Norms in the Wild"]
  - A social norm is followed when a person has (a) empirical expectations (others do it) and (b) normative expectations (others think I should), plus conditional preference to conform.
  - Take: an idea's adoption should depend on both what I see others do and what I believe they will punish or praise.
- [lit: Centola, Willer and Macy 2005, "The Emperor's Dilemma", AJS]
  - Unpopular norms can be enforced by people who privately dislike them but fear being seen as lax. Enforcement spreads through zealots plus people who need to prove sincerity.
  - Take: enforcement can run without belief. Also a source of "false" norms we should expect, not suppress.
- [lit: Sugden 1986, "The Economics of Rights, Co-operation and Welfare"]
  - Property and queue-like conventions arise from "possession is respected" as a focal rule (the owner-intruder game, hawk-dove with a role asymmetry).
  - Take: first-come or current-holder is the cheapest property rule to emerge. Ownership is a convention, not a data field we hand out.

### B. Cultural evolution and diffusion

- [lit: Boyd and Richerson 1985, "Culture and the Evolutionary Process"; Richerson and Boyd 2005, "Not by Genes Alone"]
  - Transmission biases: content bias (copy what is useful), frequency or conformist bias (copy the majority), model or prestige bias (copy successful people).
  - Take: three copy rules cover most diffusion. Make each a weight in one score.
- [lit: Henrich and Boyd 1998, "The evolution of conformist transmission and the emergence of between-group differences", Evolution and Human Behavior]
  - Conformist bias keeps groups internally uniform and different from each other, even with some migration.
  - Take: conformity makes distinct local cultures (neighbourhood customs) appear without any designer.
- [lit: Henrich and Gil-White 2001, "The evolution of prestige", Evolution and Human Behavior]
  - Prestige is deference given to skilled people so learners can copy them. It is not the same as dominance.
  - Take: prestige = observed success in a domain (wealth, many children, many friends), and learners copy prestigious people even for traits unrelated to the success (a known cost of the rule).
- [lit: Boyd and Richerson 2002, "Group beneficial norms can spread rapidly in a structured population", J. Theoretical Biology; Henrich 2004, "Cultural group selection, coevolutionary processes and large-scale cooperation", J. Economic Behavior and Organization]
  - Groups with more cooperative norms grow or get copied faster than groups with weaker norms. Needs between-group variation (supplied by conformity) and group-level competition or migration toward the successful.
  - Take: rules that help a household cluster do well (more food, more children, fewer deaths) spread because people move to, marry into and copy the successful cluster. No group-level code needed.
- [lit: Granovetter 1978, "Threshold Models of Collective Behavior", AJS]
  - Each person has a threshold: adopt when the share of others already adopting passes it. A tiny change in the threshold distribution can flip a cascade or kill it.
  - Take: one number per person (threshold) and one lookup of neighbours is enough to model adoption.
- [lit: Centola and Macy 2007, "Complex Contagion and the Weakness of Long Ties", AJS; Centola 2010, "The Spread of Behavior in an Online Social Network Experiment", Science]
  - Behaviours that need several exposures (costly, risky) spread faster on clustered networks, not on random shortcut networks. Simple information spreads faster with long ties.
  - Take: use a clustered social graph (households, workplace, street). Do not run a well-mixed pool, or festivals and costly rules will spread unrealistically.
- [lit: Rogers, "Diffusion of Innovations", editions 1962-2003]
  - Adoption follows an S-curve. Adopter types: innovators, early adopters, majority, laggards.
  - Take: use as a shape check on the run's adoption curve. If the curve is a step or a straight line, something is wrong.

### C. Commons, property, money, exchange

- [lit: Ostrom 1990, "Governing the Commons"; Ostrom 2005, "Understanding Institutional Diversity" (IAD, "ADICO" grammar)]
  - Eight design principles for long-lived commons (e.g. clear boundaries, rules fit to local conditions, people affected can change the rules, monitoring, graduated sanctions, cheap conflict resolution).
  - IAD splits a rule into Attribute, Deontic (must / must not / may), aIm, Condition, Or else (sanction). That is a ready-made data shape for an "idea".
  - Take: represent a rule as ADICO-like tuple. Sanctions graduate (warn, shun, fine).
  - Caveat: the eight principles are a post-hoc pattern from case studies, not a law. Use them as checks on the results, not as code.
- [lit: Demsetz 1967, "Toward a Theory of Property Rights", AER]
  - Property rights appear when the gain from excluding others (scarcity, value) exceeds the cost of excluding. Fur trade among Montagnais is his example.
  - Take: a plot or resource becomes owned when scarcity passes a level where defending it pays. Do not seed property.
- [lit: Menger 1892, "On the Origin of Money"; Kiyotaki and Wright 1989, "On Money as a Medium of Exchange", JPE]
  - Money emerges as the good people accept because they expect others to accept it. Durable, divisible, widely wanted goods win. Covered in R1; here it counts as a convention that spreads by the same mechanism.
  - Take: "this good is money" is an idea with a spreading adopter share, same as a festival day.
- [lit: Mauss 1925, "The Gift"; Polanyi 1944, "The Great Transformation" and 1957 "The Economy as Instituted Process"; Graeber 2011, "Debt: The First 5,000 Years"]
  - Exchange happens in modes: reciprocity (gift, obligation), redistribution (to a centre and back), market. Often in the same society.
  - Graeber argues credit and debt, not barter, came first. Gift debts bind people and are not settled on purpose. (Contested by some economists. Humphrey 1985 "Barter and economic disintegration" is often cited against barter-first.)
  - Take: give people a memory of "who owes whom". A good money-like thing, a debt record, and a gift can all be the same object (an obligation). Do not make barter the default.
- [lit: Sahlins 1972, "Stone Age Economics"]
  - Reciprocity scales with kin distance: generalised among close kin, balanced among neighbours, negative (haggling) with strangers.
  - Take: use kin or social distance as the knob for how strictly a debt is tracked. This produces gift economies inside households and prices outside, from one rule.

### D. Marriage, kinship, ritual

- [lit: Lévi-Strauss 1949, "The Elementary Structures of Kinship"]
  - Marriage as an exchange between groups; rules (who may marry whom) create alliance networks.
  - Take: marriage customs are rules over who counts as an eligible partner and what changes hands. They can be ideas like any other. Contested as a theory; use as a hypothesis for what to measure (do alliance patterns appear?), not as mechanism.
- [lit: Anderson 2007, "The Economics of Dowry and Brideprice", J. Economic Perspectives]
  - Brideprice tends where women's labour is valuable and polygyny is common. Dowry tends where marriages are monogamous, status-seeking, and women's labour matters less. Dowry inflation can follow from competition for higher-status grooms ("marriage squeeze", hypergamy).
  - Take: payment direction and size can be an evolving parameter set by who is scarce and who is competing. Seed neither.
- [lit: Henrich, Boyd and Richerson 2012, "The puzzle of monogamous marriage", Phil. Trans. R. Soc. B]
  - Monogamy norms reduce competition among men and raise paternal investment, which can give a group-level advantage and spread by cultural group selection.
  - Take: marriage form is a good test case for the cultural-group-selection mechanism in section 1B. Report result as an outcome. Do not seed.
- [lit: Sosis and Bressler 2003, "Cooperation and Commune Longevity", Cross-Cultural Research; Sosis and Alcorta 2003, "Signaling, solidarity and the sacred", Evolutionary Anthropology]
  - Costly rituals work as signals of commitment. 19th-century US communes with more costly requirements lasted longer (religious ones; secular ones did not show the same effect).
  - Take: a festival or rite costs time or goods. The cost screens out free riders, and shared experience builds trust. A rite that costs nothing should be weak.
- [lit: Rappaport 1968, "Pigs for the Ancestors"; 1999, "Ritual and Religion in the Making of Humanity"]
  - A ritual cycle (the Tsembaga pig festival) regulates pig numbers, warfare and land use. Rite as a feedback loop on the ecology and as a public "I accept this" act.
  - Take: festivals can be timing devices tied to the resource cycle (harvest, drought). A festival day is likely to land where the town already has surplus or stress.
- [lit: Norenzayan et al. 2016, "The cultural evolution of prosocial religions", Behavioral and Brain Sciences; Atran and Henrich 2010, "The evolution of religion", Biological Theory]
  - Belief in watchful, moralising gods, plus costly rites, helps larger groups cooperate. Evidence is correlational and debated.
  - Take: belief as an idea that changes behaviour (more cooperation toward others who share it). Mark as hypothesis; let the runs show whether it helps.
- [lit: Smaldino and Epstein 2015, "Social conformity despite individual preferences for distinctiveness", Royal Society Open Science; Epstein 2001, "Learning to be thoughtless: social norms and individual computation", Computational Economics]
  - Agent models where people copy neighbours with mild individual bias produce stable local norms with little computation.
  - Take: precedent that this cheap approach is publishable. (check exact titles)

Count: 25 findings (A: 7, B: 7, C: 5, D: 6).

---

## 2 · What to take

### 2.1 Idea data model

One idea = one small record. Everything institutional is an idea.

| Field | Meaning | Example values |
|---|---|---|
| id | integer | 17 |
| kind | what the idea is about | convention, rule, rite, belief, price, custom |
| subject | which thing it touches (generic slot) | good id, day-of-year, person role, pair type |
| action | what the idea says to do | accept as payment, rest and feast, give goods, avoid, pair with |
| cost | up-front cost to follow | goods, hours, nothing |
| sanction | what happens to non-followers | none, shun (lower link weight), fine, expel |
| origin | tick and person that first tried it | 12.3, person 41 |
| fitness | running average payoff of followers vs non-followers | updated yearly |

Rules for ideas in plain text:
- Kinds and slots are physics words (goods, days, people, pairs). The town fills them. We never write "currency", "wedding" or "Diwali".
- Names for ideas come last, from the naming layer, once an idea has more than N followers.

Per person (compact arrays, not objects):
- `has[idea]` bit set (up to 64 ideas per person fits two 32-bit ints, or use Uint8Array of N x K).
- `threshold` (float 0..1), `conform` (weight), `prestigeBias` (weight), `contentBias` (weight). Drawn once from seed, inherited with noise by children.
- `strength[idea]` small int 0..3 (how committed). Needed for complex contagion.

### 2.2 Invention

- Source 1, mutation: each year, each person has a small chance to try a variation of something already seen, or a random combination of (kind, subject, action) from what exists in the world.
- Source 2, need-driven: a person with unmet need and repeated failed trades tries an idea that would fix it (e.g. accept good G since I always see G in trades).
- Source 3, accident: a ritual starts as a one-off behaviour (a feast after a good harvest). It becomes an idea once someone repeats it.
- Invention rate must be low (target: dozens of ideas per run, not thousands).

### 2.3 Adoption (copying)

Score for person p on idea i, from p's contacts C(p) (household, street, workplace, friends; about 10-30 people):

`score = a*share_adopted(C) + b*prestige_weighted_share(C) + c*own_payoff_signal(i) - cost(i)/wealth(p) + noise`

- Adopt if `score > threshold(p)` AND, for costly ideas, at least two contacts have it (complex contagion).
- `a` = conformist weight, `b` = prestige weight, `c` = content weight. Heterogeneous per person.
- Copying uses learning from contacts only. No global knowledge.

### 2.4 Dropping

- Drop when the score falls below threshold minus a margin (hysteresis, to avoid flicker), or when payoff signal stays negative for 2 years.
- Strength decays by 1 each year without reinforcement (seeing others do it, or doing it).

### 2.5 Enforcement

- Observed non-compliance is noticed with probability proportional to contacts watching.
- Enforcers pay a small cost to sanction (Axelrod: needs a cost). Enforcement is itself an idea ("sanction violators") that can be held or not.
- Sanction ladder, cheapest first: gossip (lowers prestige), shun (lower link weight, fewer trades), fine (goods to the group), expel (leave the household or street).
- Metanorm: not sanctioning someone who should have been sanctioned makes you the target, only if the "sanction" idea is held widely.

### 2.6 One mechanism, many institutions

| Institution | Same mechanism: which slots it fills |
|---|---|
| Currency | kind=convention, subject=a good, action=accept as payment. Payoff signal = trades completed. |
| Price norm | kind=price, subject=a good, action=ask about value v. Copy rule on v. |
| Property | kind=rule, subject=plot or stock, action=do not take what holder holds. Payoff signal = fewer thefts or fights. |
| Commons rule | kind=rule, subject=shared resource, action=take no more than q. Sanction ladder is the Ostrom piece. |
| Festival | kind=rite, subject=a day, action=rest, give, feast. Cost paid in goods or hours. |
| Belief | kind=belief, subject=an event class (drought, death), action=a behaviour tied to it (rite, avoid, give). |
| Marriage custom | kind=custom, subject=pair type (e.g. which family or class pairs), action=exchange goods, move to one household. |
| Governance | kind=rule, subject=a role (a person asked to keep the ledger or settle disputes), action=obey, pay in. Emerges as a role held by a prestigious person. |
| Gift and debt record | kind=custom, subject=a pair, action=remember and return. Strength = size of owed amount. |

---

## 3 · What to avoid

- Naming things in advance (currency, church, wedding, tax). Keep names in the display layer only.
- A global "norms table" that agents read. Ideas travel person to person, not by lookup.
- Well-mixed adoption (everyone sees everyone). It gives instant tipping and fake uniformity. Use contact lists.
- One-parameter conformity for all people. Without heterogeneity there is no cascade, only all or nothing.
- Axelrod's norms game as is. Its results are fragile (Galán and Izquierdo 2005).
- Group selection coded as a group-level fitness function. It must come from people moving, marrying and copying.
- Treating Ostrom's eight principles as targets that the sim optimises. Use them only to read results.
- Treating Lévi-Strauss, Rappaport, Sosis and Norenzayan as proven mechanisms. They are hypotheses, partly contested. Report whichever way the runs go.
- Letting ideas multiply without a cap. Cap idea count per person (about 6 active) and globally (about 200). Without a cap, run time and noise blow up.
- Seeding any starting idea "to make M7 pass". If needed, seed none and raise the invention rate instead.
- Using graph shortcuts that are too long-range. Complex contagion needs clustered ties.

---

## 4 · Cheapest version for 300 people, 60 years in under 3 s

### Design

- Time step for ideas: yearly (or quarterly if festivals need a day-of-year). Ideas do not need the daily tick.
- Contacts: a precomputed sparse list per person, 10-30 entries, rebuilt each year from household, street, job, kin and trade partners already tracked by the town.
- Arrays: `Uint8Array(N*K)` for strength; `Float32Array(N)` for threshold, weights.
- Payoff signals are read from data the sim already produces (trades done, hunger, children, debts). They are not computed again.
- Ideas limited to K=64 slots, reused when an idea dies.

### Cost estimate

| Step | Work per year | Notes |
|---|---|---|
| Contact lookups | N x 20 = 6,000 reads | N=300 |
| Score for each person, idea in their neighbours' sets | N x ~8 candidate ideas x 20 contacts = ~48,000 ops | only ideas seen in contacts, not all K |
| Invention and drop | ~N random draws | trivial |
| Enforcement (observed violations only) | ~N x 2 events | rare |
| Per-idea payoff update | K x N follower scan = 19,000 | one pass |
| Total | about 0.1 M simple ops per year | |
| Over 60 years | about 6 M ops | well under 50 ms in JS |

- Scale to N=3,000: ~10x, so roughly 0.5 s worst case. Contact lists must stay O(1) per person (cap at 30).
- Budget vs the 3 s limit: idea layer should take under 5% of the run. If it exceeds that, cut to every second year or sample 30% of people each year.
- Determinism: draw from the existing seeded RNG in a fixed person order. No Map-iteration-order dependence. (An implementation concern, not a literature finding.)

### Minimal build order

1. Idea table, per-person sets, contact lists, yearly copy/drop loop. No enforcement. Check an S-curve appears for one hand-injected test idea (test only, removed afterwards).
2. Invention from observed trade and calendar events (currency, price, festival candidates).
3. Sanction ladder and enforcement cost.
4. Marriage and household ideas (needs the family module).
5. Naming layer and a log of "idea life stories" for the sheets (M9).

---

## 5 · Mapping to M7

M7: at least one shared rule (price norm, festival, custom, belief) arises and spreads to more than 30% of people in at least 7 of 10 seeds.

| Item | Plan |
|---|---|
| Definition of "rule" | An idea with kind in {convention, price, rite, belief, custom, rule}, invented by agents (origin tick > 0), not injected. |
| Definition of "spreads" | Share of living people holding it with strength >= 1 exceeds 30% at any year-end in 60 years, and holds for at least 3 years (rules out blips). |
| Count per seed | Count qualifying ideas. A seed passes if at least 1. |
| Pass bar | At least 7 of 10 seeds pass. |
| What makes it likely | Conformist bias plus clustered contacts gives local consensus. A currency-type convention has a strong payoff signal (more trades), so it tends to pass 30%. Festivals need low cost to cross 30% fast. |
| Risk 1 | Costly ideas (rites, enforcement) may stall below 30% on complex contagion. Mitigation: allow cost to fall as followers grow (shared cost), a real effect in the ritual literature but unverified here (mark: hypothesis). |
| Risk 2 | Fragmentation: several competing variants each stay under 30%. Count a family of variants (same kind and subject) as one rule if their followers are mostly the same people. Decide the grouping rule before the first run. |
| Risk 3 | Trivial pass: a near-universal idea like "eat" that was never really a choice. Exclude ideas with no cost, no sanction and no alternative. |
| Honest report | Log, per seed: ideas invented, ideas passing 30%, time to pass, adoption curve shape (S or step), and which bias carried it (conformist, prestige, content). Flag seeds where only conformity carried it. |
| Fit with M6 | The same layer can be switched off or tuned per regime (no sanctions in a gift regime, strong commons sanctions in a commons regime) without changing code. |

---

## Uncertainty summary

- Strongest evidence: Granovetter threshold, Centola complex contagion (experiment), Young conventions (theory), Anderson on dowry (survey of data).
- Medium: cultural group selection (models strong, empirical support debated), Ostrom principles (case-study derived).
- Weakest or contested: Graeber's debt-first claim, Lévi-Strauss alliance theory, moralising gods and large groups, Sosis commune result (small sample, religious only).
- Titles marked (check) and any page-level claim should be verified against the sources before use in public.
