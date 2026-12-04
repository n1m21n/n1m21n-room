# Traffic and public transit for a browser open-world city (three.js, 60 fps)

Scope: ambient vehicles, signals, mixed South Asian traffic, demand, route choice, parking, game practice, buses, metro, horn and driver behaviour. Chunks are about 74 m x 52 m; main streets are two-lane; market streets are narrow; a beach coast road exists.

Verification note: values marked **[src]** were checked against a search result or a cited source in this pass. Values marked **[typ]** are typical literature or game-practice values from memory and must be calibrated or re-checked before they are treated as fixed. Search snippets did not yield every original equation in full, and those gaps are flagged inline.

---

## Recommended stack for us

| Layer | Choice | Why |
|---|---|---|
| Car-following | **IDM** (Treiber, Hennecke, Helbing 2000) | One closed-form equation, O(1) per vehicle, smooth, no discrete jerks, stable at 0.1 s steps, easy to tune per driver with 5 parameters. |
| Fallback / cheapest tier | Krauss-style safe-speed with dawdle (SUMO default) | Guarantees no collisions by construction; useful for far-away vehicles where smoothness is not visible. |
| Lane change | **MOBIL** with politeness p about 0.2 to 0.5, safe decel b_safe about 4 m/s^2 | Same car-following model drives both incentive and safety tests; a handful of comparisons per vehicle per second. |
| Lanes in a grid | Lane-centred vehicles on a lane graph, no sublane model | Two-lane main streets map directly; market streets use a single "shared" lane with a lateral offset (see section 4). |
| Intersections | Fixed-time per junction, Webster cycle, plus a simple actuated "gap-out" rule for side streets; stop-sign junctions use a gap-acceptance rule | Fits the chunk grid; cheap; reads correctly on screen. |
| Mixed traffic (autos, two-wheelers, honking) | Cosmetic / semi-physical: 2D "occupancy" steering on market strips, not a full area-occupancy simulator | Full porous-flow or CA models are research-grade; the player only sees the result. |
| Demand | Time-of-day multiplier curve (two Gaussian peaks) times a gravity-like OD matrix per district | A few hundred lines, no per-frame cost. |
| Route choice | Dijkstra/A* on the street graph with a time-dependent edge cost (speed x congestion penalty), re-planned only at junctions | Cheap; congestion emerges from counts, not from simulating everyone. |
| Parking | Pre-baked parking slots per block; search = random walk over the graph with a radius cap, then give up | Matches how players perceive "looking for parking". |
| Ambient spawning | GTA-style: spawn on lane nodes in a ring 60 to 120 m outside the view frustum, despawn behind the camera or past a timer; full physics only inside about 2 chunks of the player | Game-proven pattern; keeps the active set at about 150 to 300 vehicles. |
| LOD | Three tiers: full (IDM + lane change + horn, within about 40 m), kinematic (lane-following on a spline at fixed speed, no lane change, 40 to 150 m), dormant (position advanced analytically on the lane graph, no mesh, out of view) | Keeps draw calls and JS work bounded. |
| Public transit | Bus: scripted route with stop list, dwell = fixed + per-boarding + per-alighting, and a headway hold at stops; Metro: fixed timetable with a headway of about 3 to 5 min and a block-based occupancy check | Timetables read as "real" while costing almost nothing; bunching is avoided by holding, not by simulation. |
| Metro layout | Two crossing lines on the grid, one elevated (cheap meshes, sky-line), one underground (stations as fast-travel points with a pre-rendered platform) | Fits chunk boundaries and keeps the player's sense of place. |
| Horn and aggression | Per-vehicle driver profile (aggression, patience, honk propensity) drawn from a distribution at spawn; horns as a Poisson process triggered by a blocked-queue or a close-gap event | Cheap, believable, tunable with one slider. |

Budget at 60 fps: step all active vehicles at a fixed 20 Hz (50 ms) with a staggered schedule (each vehicle updated every 2 to 3 frames), run MOBIL only every 0.5 to 1 s per vehicle, and run signals and spawning in a separate tick. Target at most 300 physically updated vehicles and 0 draw calls for dormant vehicles.

---

## 1. Car-following

### 1.1 Intelligent Driver Model (IDM), Treiber, Hennecke, Helbing (2000)

Acceleration of vehicle alpha with speed v, leader gap s, approach rate dv (= v - v_leader):

```
a_IDM = a * [ 1 - (v / v0)^delta - (s*(v, dv) / s)^2 ]

s*(v, dv) = s0 + max(0, v*T + v*dv / (2*sqrt(a*b)))
```

| Symbol | Meaning | Typical value |
|---|---|---|
| v0 | desired speed | city street 12 to 14 m/s (about 45 to 50 km/h); market 5 to 8 m/s; coast road 15 m/s **[typ]** |
| T | desired time headway | 1.2 to 1.8 s; use 1.2 (aggressive) to 2.0 (timid) **[typ]** |
| s0 | minimum jam gap | 2 m (cars); 1 m (two-wheelers) **[typ]** |
| a | max acceleration | 1.0 to 1.7 m/s^2 **[typ]** |
| b | comfortable decel | 1.5 to 2.0 m/s^2 **[typ]** |
| delta | acceleration exponent | 4 **[typ]** |

A commonly cited calibrated set in the review literature is a = 0.73, b = 1.67, s0 = 2 m, T = 1.6 s, v0 = 120 km/h **[src: IDM parameter summary in the Wikipedia/arXiv set, values vary by study]**. The IDM paper itself (Treiber et al. 2000) is the authority for the functional form; the 2025 "Twenty-Five Years of the IDM" review (arXiv 2506.05909) is the best recent survey **[src]**.

Free-road term: a(1 - (v/v0)^4). Jam term: -(s*/s)^2. Stable for any time step at or below about 0.5 s in practice for our parameters **[typ]**.

```js
// IDM: returns acceleration in m/s^2
// v: own speed, dv: v - vLeader (positive = closing), s: gap to leader (m)
// pass s = Infinity when no leader
function idmAccel(v, v0, dv, s, p) {
  const { a, b, T, s0, delta } = p;           // p: per-driver profile
  const sStar = s0 + Math.max(0, v * T + (v * dv) / (2 * Math.sqrt(a * b)));
  const free = 1 - Math.pow(v / v0, delta);
  const inter = Number.isFinite(s) ? (sStar / Math.max(s, 0.01)) ** 2 : 0;
  return a * (free - inter);
}

// Integrate one vehicle (semi-implicit Euler, dt = 0.05 s)
function idmStep(veh, leader, dt, p) {
  const s = leader ? leader.x - veh.x - leader.length : Infinity;
  const dv = leader ? veh.v - leader.v : 0;
  let acc = idmAccel(veh.v, p.v0 * veh.driver.speedFactor, dv, s, p);
  acc = Math.max(-9, Math.min(acc, p.a));      // clamp, hard brake limit 9 m/s^2
  veh.v = Math.max(0, veh.v + acc * dt);
  veh.x += veh.v * dt;
}
```

### 1.2 Gipps (1981)

Safe-speed formulation (Gipps 1981, Transportation Research Part B). The follower's speed is the minimum of a free-road term and a safety term:

```
v_n(t+tau) = min{ v_free, v_safe }

v_safe = b*tau + sqrt( (b*tau)^2 + b*( 2*(x_leader - x_n - s0) - tau*v_n - v_leader^2 / b_hat ) )
```

tau is the apparent reaction time (about 0.9 to 1.2 s **[typ]**). b_hat is the follower's estimate of the leader's deceleration (about 2 to 3 m/s^2 **[typ]**); b is the follower's own comfortable deceleration (about 2 to 3 m/s^2 **[typ]**). The exact safe-speed expression above is reconstructed from the standard form; the search results confirmed the structure (safe-stopping derivation, reaction time tau, leader estimate b_hat, minimum with free speed) but not the full printed equation. Check the 1981 paper before relying on the constants.

Use: the model is collision-free by design and good for queueing and shockwaves, but the discrete-time update with tau = reaction time makes it jerky at render rate. Not recommended as the main model here.

### 1.3 Krauss (SUMO default)

Krauss (1998) safe speed, used by SUMO's default car-following model **[src: SUMO car-following docs]**:

```
v_safe = v_l + (g - v_l*tau) / ( (v + v_l) / (2*b) + tau )
v_next = max(0, min( v + a*dt, v_max, v_safe ) - sigma * a * dt * rand01 )   // dawdle
```

| Symbol | Meaning | Typical |
|---|---|---|
| tau | desired time gap (SUMO default 1 s; must be at least the step length or rear-ends happen) **[src]** | 1.0 s |
| b | deceleration limit | 4.5 m/s^2 for passenger cars in SUMO's default vType **[src]** |
| sigma | driver imperfection (dawdle), 0 = none, 1 = max **[src]** | 0.5 is the value often cited; not confirmed in this pass **[typ]** |
| emergencyDecel | hard limit for emergency braking; SUMO wiki says 9 m/s^2 for cars, while a safety page says it defaults to the decel value; treat as unresolved **[src, conflicting]** | 4.5 to 9 |

```js
function kraussNext(v, vmax, leader, dt, p) {
  const g = leader ? leader.x - leaderPosOffset(leader) - veh_x : 1e9; // gap, see IDM
  const vl = leader ? leader.v : 0;
  const vSafe = vl + (g - vl * p.tau) / ((v + vl) / (2 * p.b) + p.tau);
  let vNext = Math.min(v + p.a * dt, vmax, vSafe);
  vNext -= p.sigma * p.a * dt * Math.random();   // dawdle
  return Math.max(0, vNext);
}
```

Krauss is simpler to reason about for "never collide" and is the SUMO default. It produces less natural acceleration than IDM. Use it for the far-LOD tier if you want a second model with no jerks.

### 1.4 Nagel-Schreckenberg cellular automaton (1992)

Discrete update per step on a lattice of cells (cell length 7.5 m is the common choice, equal to a jammed car; vmax = 5 cells is about 135 km/h per one step per second) **[src: arXiv cond-mat/9711296 family, Wikipedia example]**:

```
1. v <- min(v + 1, v_max)            acceleration
2. v <- min(v, gap)                  slow down to avoid collision
3. with prob p: v <- max(v - 1, 0)   random deceleration (p = 0.3 in the Wikipedia example)
4. x <- x + v                        move
```

For a game, cells are too coarse for a 74 m chunk (about 10 cells) and the output looks like stepping. Use only as a "traffic jam shockwave" intuition, not for rendering.

### 1.5 Which to use for a game

| Model | Smooth at 60 fps | Collision-free | Params to tune | Cost | Verdict |
|---|---|---|---|---|---|
| **IDM** | yes (continuous) | nearly (clamp needed) | 5 | O(1) | **Use.** |
| Gipps | no (discrete tau) | yes | 4 to 5 | O(1) | Skip for render. |
| Krauss | mostly (dawdle adds jitter) | yes | 3 to 4 | O(1) | Far-LOD option. |
| NaSch | no (lattice) | yes | 2 | O(cells) | Teaching only. |

Per-driver variation: draw T in [1.2, 2.0] s, v0 by a speed factor in [0.85, 1.15], a and b jitter +/- 15 %. Those three are the traffic "personalities" the player perceives.

---

## 2. Lane changing

### 2.1 MOBIL (Treiber and Kesting 2007, published 2009)

MOBIL (Minimizing Overall Braking Induced by Lane changes) works with any car-following model. Ego vehicle c changes lane if both tests pass **[src: Treiber/Kesting, TU Dresden record; arXiv 2312.01193 family]**:

```
Safety:    a_new_follower >= -b_safe              (b_safe about 4 m/s^2 **[src: typ]**)

Incentive: (a_new_ego - a_ego)
         + p * ( (a_new_follower - a_follower) + (a_new_old_follower - a_old_follower) )
         > a_th + bias_right/left                 (a_th about 0.1 m/s^2 **[typ]**)
```

- p is the politeness factor. The original work motivates values around 0.2 (cooperative) **[src]**. Some implementations use 0.5 for rear vehicles and 1 for side vehicles **[src, one table]**. For us: p in [0, 0.5], drawn per driver.
- a_th is the switching threshold. Lower = more lane changes.
- Keep a right-hand bias for keep-right countries if desired (India drives on the left, so flip the sign for our city).

```js
// accelerations come from idmAccel with the neighbours in each lane
function mobilWants(ego, laneFrom, laneTo, drv) {
  const aEgoNow  = idmFor(ego, laneFrom.leader(ego));
  const aEgoNew  = idmFor(ego, laneTo.leaderAt(ego.x));
  const fNew     = laneTo.follower(ego);          // vehicle behind in target lane
  const fOld     = laneFrom.follower(ego);        // vehicle behind in current lane
  const aFNew    = fNew ? idmFor(fNew, ego) : 0;  // after change
  const aFNow    = fNew ? idmFor(fNew, laneTo.leaderAt(fNew.x)) : 0;
  const aOldNew  = fOld ? idmFor(fOld, laneFrom.leaderAfterRemoval(ego)) : 0;
  const aOldNow  = fOld ? idmFor(fOld, ego) : 0;

  if (fNew && aFNew < -drv.bSafe) return false;                       // safety
  const gain = (aEgoNew - aEgoNow)
             + drv.politeness * ((aFNew - aFNow) + (aOldNew - aOldNow));
  return gain > drv.aThreshold + drv.bias;                              // incentive
}
```

Cadence: evaluate each vehicle once per 0.5 to 1 s, and only when a lane change would reduce its own IDM acceleration (a cheap pre-check: its leader is slower than desired and an adjacent lane has a clearer gap).

### 2.2 SUMO LC2013 (summary)

LC2013 is SUMO's default lane-change model (Krajzewicz, Erdmann and colleagues, 2004 to 2013) **[src: SUMO doxygen MSLCM_LC2013, SUMO sublane wiki]**. The processing order: SUMO first computes safe speeds on the current lane (through the car-following model), then the lane-change model decides left, right or stay. It has a strategic component (route and turn requirements), a cooperative component (accepting or asking for gaps from neighbours) and a tactical component (speed gain). The sublane model (SL2015) is a separate option for vehicles that occupy one or two sublanes; it is not needed for us because our streets are lane-based, except in the market street case where a sublane-like lateral offset is more useful (section 4).

---

## 3. Intersections

### 3.1 Fixed-time signals and Webster's formula

Webster (1958) minimum-delay cycle length **[src: Uidaho lab manual, worked example confirmed]**:

```
C0 = (1.5*L + 5) / (1 - Y)

L = total lost time per cycle = sum over phases of (yellow + all-red - green overlap)  (about 4 to 5 s per phase **[typ]**)
Y = sum over critical movements of y_i = q_i / s_i   (flow / saturation flow, critical lane per phase)

Green for phase i:   g_i = (C0 - L) * y_i / Y
```

Worked check from the lab manual **[src]**: three phases, L = 17 s, Y = 0.619 gives C0 = (25.5 + 5) / 0.381 = about 80 s. Round up to a multiple of 5. Webster overestimates the cycle near saturation (Y close to 1), so cap C at 90 to 120 s in-game.

```js
function webster(phases) {            // phases: [{ y, lost }]
  const L = phases.reduce((s, p) => s + p.lost, 0);
  const Y = phases.reduce((s, p) => s + p.y, 0);
  if (Y >= 0.95) return { C: 120, saturated: true };
  const C = Math.min(120, Math.ceil(((1.5 * L + 5) / (1 - Y)) / 5) * 5);
  const greens = phases.map(p => (C - L) * (p.y / Y));
  return { C, greens };
}
```

### 3.2 Actuated signals

Use the green-extension logic of the US actuated controller (NEMA-style) without a full standard:

| Parameter | Typical |
|---|---|
| min green | 5 to 7 s **[typ]** |
| unit extension (gap per detector call) | 2 to 3 s **[typ]** |
| max green | 30 to 45 s **[typ]** |
| yellow | 3 to 4 s (speed-dependent) **[typ]** |
| all-red | 1 to 2 s **[typ]** |

In a game: a "detector" is a virtual sensor on the approach lane 40 m upstream. The phase holds while a vehicle arrives within the unit extension; it gaps out when the gap exceeds it. This is the single biggest visible improvement over fixed-time.

### 3.3 Gap acceptance for unsignalised turns

Tanner-style capacity for a minor-road left turn across a major stream of flow q (veh/s):

```
q_minor = q * exp(-q * t_c)           // blocked-time form, t_c = critical gap

Accept a gap g if g >= t_c (critical gap, about 4 to 6 s for left turns, 5 to 7 s for crossing **[typ]**)
Follow-up headway t_f: about 2.5 to 3.5 s **[typ]**
```

```js
function acceptGap(gap, tCritical, jitter) {
  return gap >= tCritical + jitter;   // jitter = per-driver N(0, 0.5 s)
}
```

Right-of-way: priority to the major stream; the minor stream waits at a stop line and merges when `acceptGap` is true for the next major vehicle. Right-of-way rules for a game are one line: "yield to vehicles already in the junction box, then to the vehicle on your right (or left in this city)".

### 3.4 Roundabouts

Entering vehicles yield to circulating traffic. Use the same gap-acceptance test against the circulating vehicle nearest the entry point. Typical circulating speed 8 to 10 m/s; entry speed 4 m/s. Cheap and reads well.

### 3.5 Pedestrian crossing phases

| Parameter | Typical |
|---|---|
| walking speed | 1.2 to 1.34 m/s **[src: Weidmann free speed 1.34 m/s]** |
| max crowd density | 5.4 persons/m^2 **[src: Weidmann]** |
| WALK | 7 s minimum plus length / 1.2 m/s **[typ]** |
| flashing DON'T WALK | clearance time = crossing length / 1.0 m/s **[typ]** |

Weidmann's relation is the standard speed-density curve for pedestrians. The search gave the free speed and max density but not the exact Kladek-form constants; use a simple linear-to-exponential fit: v = v_free * (1 - rho/rho_max) with a floor of 0.3 m/s **[typ, simplified]**.

Pedestrian phases share the signal plan: add a ped phase per crossing with WALK length as its green.

---

## 4. Mixed traffic typical of South Asian cities

### 4.1 Published approaches

| Approach | Source | What it does | Use for us |
|---|---|---|---|
| Area occupancy | IIT Delhi thesis; Mallikarjuna and Rao (2006) **[src]** | Replaces density with the fraction of road area covered by vehicles (function of vehicle area and speed). Better for heterogeneous traffic. | Metric to drive "how crowded is this strip" for visuals and spawn rate. |
| Extended Aw-Rascle with area occupancy | Mohan and Ramadurai (2013) **[src]** | Macroscopic model for non-lane discipline and dissimilar vehicle types. | Background reference; too heavy for per-vehicle. |
| Porous-flow model for two-wheelers | Review in a Springer journal (summary, 2016) **[src]** | Two-wheelers filter through gaps in a continuous flow. | Model two-wheeler filtering as a probability of slipping through a gap of width >= 0.8 m. |
| Cellular automata for PCE | Guwahati IIT thesis **[src]** | PCE (passenger-car equivalent) varies with speed drop and area occupancy. | Gives a per-class weight for congestion counts. |
| Lane-less review | Heterogeneous-traffic review (Springer) **[src]** | Vehicles ignore marked lanes and use any open space. | Justifies a strip model rather than lanes for market streets. |

Summary: no published model is a drop-in game solution. The area-occupancy and porous-flow ideas are the parts worth copying.

### 4.2 Game-simplified strip model (our design)

Model a market street as K lateral strips of width 0.9 m (about 2 to 4 strips across a narrow street, 2 to 3 m total **[typ]**). Each vehicle has a lateral offset y in its current strip and an ellipse footprint.

```
Longitudinal: IDM with the nearest vehicle whose lateral footprint overlaps the vehicle's own (footprint overlap in y, not lane id)
Lateral:      if blocked ahead and a free strip exists within 1.2 m, move laterally at 0.4 m/s with probability p_filter (two-wheelers 0.6, autos 0.2, cars 0.05)
Filtering:    two-wheelers may pass between two stopped vehicles if the gap is >= 0.8 m (their width + 0.3 m)
Area occupancy A = sum(vehicle_area * speed_factor) / (street_area)   used for spawn throttling and honk rate
```

```js
function stripStep(veh, neighbours, dt, cls) {
  const ahead = nearestOverlapping(veh, neighbours);        // by lateral footprint
  let acc = idmAccel(veh.v, veh.v0, ...ahead);
  // lateral: try to escape a blockage
  if (ahead && ahead.v < 0.5 * veh.v0) {
    const free = findFreeStrip(veh, neighbours, 1.2);      // within 1.2 m lateral
    if (free && Math.random() < PFILTER[cls]) veh.y += Math.sign(free - veh.y) * 0.4 * dt;
  }
  // two-wheelers: allow filtering through a gap >= 0.8 m
  if (cls === 'bike' && ahead) {
    const gap = lateralGapBetweenStopped(veh, neighbours);
    if (gap >= 0.8) acc = Math.max(acc, 0.5);             // gentle forward push
  }
  veh.v = Math.max(0, veh.v + acc * dt);
  veh.x += veh.v * dt;
}
```

Realism lever: the player sees lateral wobble and two-wheelers threading gaps; the physics stays 1D per strip. Keep the strip model visual-first.

### 4.3 Honking

Horn rate per vehicle is a Poisson process whose rate rises with blockage and area occupancy (section 8).

---

## 5. Route choice and demand

### 5.1 Origin-destination and time-of-day demand

Trips per hour from district i to j:

```
T_ij(h) = O_i * D_j * f(i,j) * m(h)          // gravity-style: f(i,j) = exp(-beta * d_ij)
m(h) = base + A1 * exp(-(h - 8.5)^2 / (2*1.2^2)) + A2 * exp(-(h - 18)^2 / (2*1.5^2))
```

Typical curve shape: morning peak 08:00 to 09:30, evening peak 17:30 to 20:00, midday trough about 0.5 of peak **[typ]**. Use m(h) normalised so that the peak hour equals the target active-vehicle count.

### 5.2 Shortest path on the grid

Dijkstra or A* (Manhattan heuristic) over the junction graph. Edge cost:

```
cost_e(t) = length_e / v_eff(e, t)
v_eff = v_free * (1 - 0.6 * min(1, n_e / n_cap))    // congestion penalty from live count
```

Re-plan at each junction, not per frame. For a 74 x 52 m chunk grid, a graph of a few hundred nodes makes A* trivially cheap.

```js
function routeCost(edge, now) {
  const load = edge.count / edge.capacity;                 // 0..1+
  const vEff = edge.vFree * (1 - 0.6 * Math.min(1, load));
  return edge.length / vEff + (edge.signalWait || 0);
}
```

### 5.3 Parking search

- Pre-bake parking slots per block (kerbside, market-side).
- A searching car picks a random slot within radius R (150 m **[typ]**), drives there, and parks with probability 0.8 if free; otherwise it re-searches. After 3 failures it goes to a paid lot.
- Visible result: cars circling blocks, which is the behaviour players expect.

---

## 6. Game practice (GTA, Cities: Skylines, Watch Dogs)

Search results did not yield a GTA vehicle-AI GDC talk in this pass. The Watch Dogs 2 GDC 2017 talk on crowd AI (Ubisoft, "Helping It All Emerge") covers pedestrians, not traffic **[src: GDC Vault listing]**. Cities: Skylines and Cities: Skylines II developer material describes citizens and vehicles as agents that consider nearby agents, with the newer simulation claimed to be more efficient **[src: Game Developer article, Paradox feature diary]**. The points below are standard practice from public talks and postmortems **[typ, not re-verified]**.

| Technique | What it does | Our version |
|---|---|---|
| Path nodes / lane graph | Vehicles follow a pre-authored graph with lane, speed limit, and turn data. | Our chunk street graph. |
| Spawn ring | Spawn only out of the camera frustum and beyond a distance (60 to 120 m), never in view. | Same. |
| Despawn behind camera | Remove vehicles that are behind the player and far away. | Same, plus a timer. |
| Active budget | Cap active vehicles (about 150 to 300 for mobile-class, more on desktop). | Same. |
| Dormant advance | Off-screen vehicles move along their lane at constant speed, no meshes. | Dormant tier. |
| Cheap avoidance | Only avoid within a short radius; others use lane-based rules. | IDM with the leader only (no full pairwise). |
| Traffic light sync | Lights run on a global clock per junction, not per car. | Webster plan per junction; global clock. |
| Player-attention tricks | Don't spawn in the player's periphery; fade in at 30 m; prefer tail-gating cars out of view. | Same. |
| Density by district | Dense on market and main streets, sparse at the beach road. | Demand m(h) x district factor. |

### "Traffic only near the player" in practice
1. Full physics inside the active radius (2 chunks).
2. Kinematic movement out to about 4 chunks.
3. Nothing beyond that; cars are conjured by spawn rules when the player returns.
4. Consistency across returns comes from a seeded RNG per chunk and per hour, so the same street looks similar when re-entered.

---

## 7. Public transit

### 7.1 Bus routes and dwell times

Dwell model (Tirachini and colleagues; sources discuss boarding, alighting, door cycle and friction) **[src: Tirachini 2013, Sun et al. 2014 TRA-69; parameter set partly unverified]**:

```
d = t_door + max( alpha * P_board , beta * P_alight ) + friction(occupancy)   // simultaneous doors
d = t_door + alpha * P_board + beta * P_alight + friction                    // single door
friction = gamma * P_board * P_onboard_ratio
```

| Parameter | Typical |
|---|---|
| t_door (open + close) | 3 to 5 s **[typ]** |
| alpha (per boarding) | 2.7 s smart-card, 4.6 s cash/other (empirical, TCRP-type study) **[src]** |
| beta (per alighting) | 1.5 to 2.0 s **[typ]** |
| friction | 10 to 25 % of boarding time at crowded loads **[typ]** |

Bus headway: 6 to 12 min for a city route **[typ]**. The bunching problem (two buses arriving together) is solved in game by a holding rule: if the bus is more than 1.3 x scheduled headway behind, hold at a stop for the difference; if it is less than 0.7 x, skip a stop-time. Search did not yield a bus-bunching paper in this pass; treat this as a game rule, not a literature value.

```js
function busDwell(alight, board, crowdRatio, p) {
  const friction = p.gamma * board * crowdRatio;
  return p.tDoor + Math.max(p.alpha * board, p.beta * alight) + friction;
}
```

### 7.2 Train and subway timetables, headway, block signalling

| Item | Typical value |
|---|---|
| Automatic metro headway at peak | 90 to 180 s (CBTC, moving block) **[typ]** |
| Fixed-block signalling headway | 2 to 5 min **[typ]** |
| Dwell at a metro station | 20 to 40 s **[typ]** |
| Block length | 300 to 500 m **[typ]** |
| Min headway | (train length + safety margin) / speed + clearance (about 2 to 3 blocks) **[typ]** |

Block signalling: a train is allowed into a block only if the block is clear (a track circuit or a timer). In game, a block is a segment of track; a train cannot enter a segment occupied by another train. Headway of the timetable is the minimum of block-clear times.

Timetable for a game: a departure list every H minutes per line, with H = 3 to 5 min at peak and 8 to 10 min off-peak. The HUD clock and the train visuals both read from the same timetable.

### 7.3 Station boarding and alighting

Simple model: boarding time = queueing time + boarding by door. Passengers wait on platform; density on platform follows Weidmann (section 3.5). Use a queue at each door with service rate mu = 1 / 1.5 s per passenger (cash ~ 1 / 2.7 s) **[typ]**.

### 7.4 Simple metro layout for a grid city

- Two lines: one north-south, one east-west, crossing at a central interchange.
- Stations every 2 to 3 chunks (about 150 to 220 m) **[typ]**.
- Elevated section: piers at 25 to 30 m, cheap mesh, shown along main streets.
- Underground section: stations as fast-travel points with a pre-rendered platform; no traffic under the street.

### 7.5 Elevated vs underground

| Factor | Elevated | Underground |
|---|---|---|
| Rendering cost | moderate (track + piers, visible across chunks) | low (tunnel is invisible; station only) |
| Gameplay | sees the city; cheap LOD | fast travel with a platform scene |
| Traffic impact | piers in the street; cars route around | none |

Recommended: elevated on the main street trunk; underground in the market district for atmosphere.

---

## 8. Sound and behaviour flavour

### 8.1 Horn probability

Horn events per vehicle form a Poisson process with rate lambda:

```
P(horn in dt) = 1 - exp(-lambda * dt)
lambda = lambda0 * driver.aggression * (1 + k_block * blocked) * (1 + k_occ * A)
```

| Parameter | Typical |
|---|---|
| lambda0 | 0.02 to 0.05 per second when blocked; 0.002 otherwise **[typ]** |
| k_block | 2 to 4 **[typ]** |
| k_occ (area occupancy A) | 1 to 2 **[typ]** |

Triggers: a car that has been stopped for more than 3 s behind an obstacle; a two-wheeler closing on a slower vehicle within 3 m; a bus leaving a stop. Each horn is a short, pitch-randomised sample to avoid repetition.

### 8.2 Driver aggressiveness distribution

Per-spawn draw (truncated normal, clip to [0, 1]):

```
aggression ~ N(0.45, 0.2)
T  = lerp(2.0, 1.2, aggression)     // more aggressive = shorter headway
a  = lerp(1.0, 1.7, aggression)
b  = lerp(2.0, 1.5, aggression)
p_politeness = lerp(0.5, 0.1, aggression)
aThreshold   = lerp(0.2, 0.05, aggression)
```

Mix: 15 % very aggressive, 60 % typical, 25 % timid **[typ, game-tuned]**.

```js
function drawDriver(rng) {
  const g = () => { const u = 1 - rng(), v = rng(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
  const agg = Math.min(1, Math.max(0, 0.45 + 0.2 * g()));
  const lerp = (x, y) => x + (y - x) * agg;
  return {
    aggression: agg,
    T: lerp(2.0, 1.2), a: lerp(1.0, 1.7), b: lerp(2.0, 1.5),
    politeness: lerp(0.5, 0.1), aThreshold: lerp(0.2, 0.05),
    lambdaHorn: 0.02 * agg,
  };
}
```

---

## Sources

Academic and specifications (URLs as returned by search or the canonical source):

- Treiber, Hennecke, Helbing (2000), Congested traffic states in empirical observations and microscopic simulations. Physical Review E. IDM origin. https://en.wikipedia.org/wiki/Intelligent_driver_model
- Twenty-Five Years of the Intelligent Driver Model (2025 review). https://arxiv.org/pdf/2506.05909
- Limitations and Improvements of the IDM. https://arxiv.org/pdf/2104.02583
- Bayesian Calibration of the IDM. https://arxiv.org/pdf/2210.03571
- Treiber and Kesting (2009), Modeling lane-changing decisions with MOBIL. https://fis.tu-dresden.de/portal/en/publications/modeling-lanechanging-decisions-with-mobil(ba8d3782-d462-4da9-90c8-da96007748f4).html
- Krauss (1998), Microscopic Modeling of Traffic Flow: Investigation of Collision Free Vehicle Dynamics (DLR). Referenced by SUMO. https://sumo.dlr.de/docs/Car-Following-Models/index.html
- SUMO car-following models. https://sumo.dlr.de/wiki/Car-Following-Models
- SUMO safety notes (emergencyDecel). https://sumo.dlr.de/docs/Simulation/Safety.html
- SUMO LC2013 class reference. https://sumo.dlr.de/doxygen/de/ddc/class_m_s_l_c_m___l_c2013.html
- Erdmann, Presentation LC2013 (SUMO). https://eclipse.dev/sumo/documents/2014/Presentation_LC2013_JakobErdmann.pdf
- SUMO sublane model (SL2015). https://sumo.dlr.de/wiki/Simulation/SublaneModel
- Nagel and Schreckenberg (1992), A cellular automaton model for freeway traffic. J. Physique I. Background: https://en.wikipedia.com/wiki/Nagel%E2%80%93Schreckenberg_model ; analytic results: https://arxiv.org/pdf/cond-mat/9511037
- Gipps (1981), A behavioural car-following model for computer simulation. Transportation Research Part B. Background: https://en.wikipedia.org/wiki/Gipps%27_model ; analysis: https://arxiv.org/pdf/1902.04927
- Car-Following Models: A Multidisciplinary Review (2023). https://arxiv.org/pdf/2304.07143
- Webster (1958), Traffic signal settings. Lab manual with worked example: https://www.webpages.uidaho.edu/niatt_labmanual/Chapters/signaltimingdesign/theoryandconcepts/CycleLengthDetermination.htm
- Webster cycle-length alternatives and limits (Alexandria Eng. J., 2016). https://doaj.org/article/a5ed21346f894da08238db50c7d03b66
- Survey on Traffic Signal Control Methods. https://arxiv.org/pdf/1904.08117
- Tanner (1962) gap acceptance; general treatment in the Highway Capacity Manual (HCM), unsignalised intersections. Not fetched in this pass.
- Weidmann (1993), Transporttechnik der Fussgaenger; fundamental diagram review. Density 5.4/m^2, free speed 1.34 m/s as used in a PedMix report: https://transp-or.epfl.ch/documents/technicalReports/NikBieFar_PedMixFD_2015.pdf
- Heterogeneous traffic, area occupancy (IIT Delhi thesis): https://ir.iitd.ac.in/bitstreams/5286bc72-75a9-4317-a819-41bdaf5ef750/download
- Mohan and Ramadurai (2013), extended Aw-Rascle with area occupancy (cited in Springer review). https://link.springer.com/content/pdf/10.1007/s40890-016-0010-0.pdf
- Heterogeneous traffic CA and PCE (Guwahati IIT thesis). https://gyan.iitg.ac.in/bitstreams/35a8c2b7-ccd6-40fa-a1e1-06a2a88d3f1b/download
- Tirachini (2013), Bus dwell time: the effect of different fare collection systems. Transportation Research Part A. Summary via Translink study: https://tram.mcgill.ca/Research/Publications/Translink_Dwell_Analysis.pdf
- Sun, Tirachini, Axhausen et al. (2014), Transportation Research Part A 69, 447-460. https://ideas.repec.org/a/eee/transa/v69y2014icp447-460.html
- Models of bus boarding and alighting dynamics (Univ. Chile). https://repositorio.uchile.cl/bitstream/handle/2250/126576/Models%20of%20bus%20boarding%20and%20alighting%20dynamics.pdf?sequence=1
- Game practice: Watch Dogs 2 crowd AI, GDC 2017, "Helping It All Emerge". https://gdcvault.com/play/1024152/contactUs
- Game practice: Cities: Skylines traffic, Game Developer. https://gamedeveloper.com/design/how-traffic-works-in-cities-skylines
- Cities: Skylines II traffic AI feature diary. https://paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai
- Cities: Skylines citizen traffic AI developer notes (community wiki). https://github.com/CitiesSkylinesMultiplayer/CSM/wiki/Development-Notes:-Citizen-Traffic-AI

Not yet read and worth a follow-up pass (gaps in this file): the original Gipps 1981 and Krauss 1998 equations in full, SUMO's current default sigma and emergencyDecel, Tirachini's own parameter tables, bus bunching and holding literature, metro headway and block-signalling standards (for example IEEE/IRSE references), GTA vehicle-AI postmortems, and an open-source implementation of an Indian-traffic strip model.
