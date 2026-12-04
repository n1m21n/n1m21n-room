# Crowd behaviour for a three.js open-world city

Research note. Target: 60 fps on a laptop in JavaScript and three.js, 20-200 pedestrians visible near the player, many more simulated cheaply far away.

Verification key used below:
- **[read]** = read in this session from the cited page (abstract or the readable part).
- **[lit]** = standard value from the literature as commonly quoted. Not re-read this session. Check against the paper before relying on it.
- **[est]** = my own engineering estimate.

---

## Recommended stack for us

| Layer | Use | Why |
|---|---|---|
| Individual intent | Reynolds steering (seek, arrive, wander, path follow) | Cheapest possible per agent. Gives the "walking somewhere" base. |
| Local avoidance, near player (under about 40 m) | ORCA (RVO2 formulation), with a 2D linear program per agent | Collision-free without oscillation, scales to 200 agents with a spatial hash. Gives lane-like flows and bottlenecks for free. |
| Personal space and player avoidance | Social-force repulsion ring around the player plus a small exponential repulsion between agents | Gives the soft, believable "give way" feel that pure ORCA lacks. Player is a high-priority ORCA agent with a larger radius. |
| Groups (pairs and triads) | Moussaid 2010 group rules on top of ORCA: cohesion to a slot, gaze term, V or line formation | Reproduces the published V and line shapes with three numbers. |
| Global navigation | Precomputed flow fields (Dijkstra or distance field per destination) on a sidewalk graph, with hierarchical block-level routing | O(1) per agent per frame. Replaces per-agent A* at city scale. |
| Dense or far crowds | Continuum or aggregate flow on sidewalk edges (Treuille 2006 idea, Narain 2009 aggregate dynamics), with agents spawned and despawned at edge boundaries | Costs roughly constant per edge, not per person. |
| Daily life and stops | Utility scoring over smart objects (shop windows, benches, crossings, friends), with dwell timers | Sims-style utility is simple and cheap, and it produces window shopping and stopping to chat. |
| Scheduling | Simplified MATSim-style activity chains generated per person at spawn | Gives a daily rhythm (commute, lunch, return) without full travel simulation. |
| Rendering | GPU instancing with baked animation textures, impostors for far agents | Rendering, not the simulation, is the real frame budget. |
| LOD | Three tiers: full (ORCA + skinned anim), reduced (steering only, billboard or instanced low-poly), aggregate (no entity, just counts on an edge) | Matches the AC Unity and Hitman pattern of swapping pooled NPCs. |

Build order I would suggest: (1) Reynolds plus flow fields on the sidewalk graph, (2) ORCA near the player, (3) groups, (4) smart-object utility and dwell, (5) aggregate LOD and spawn/despawn, (6) events and player reactions.

---

## 1. Social Force Model (Helbing and Molnar 1995; Helbing, Farkas, Vicsek 2000 panic)

Source status: the 1995 paper is by Helbing and Molnar, Phys. Rev. E 51, 4282 (1995), arXiv cond-mat/9805244 [read: title, authors, journal, and that the model is a set of nonlinearly coupled Langevin equations]. The PDF text could not be extracted in this session, so the numbers below are [lit].

Equation of motion for pedestrian i:

    m_i * dv_i/dt = F_i^drive + sum_j F_ij^social + sum_w F_iw^wall + xi_i(t)

Driving force (relax velocity to desired velocity):

    F_i^drive = m_i * (v_i^0 * e_i^0 - v_i) / tau_i

- tau_i ~ 0.5 s [lit]
- desired speed v_i^0 ~ Normal(1.34, 0.26) m/s [lit] (the 1.34 m/s figure is used as a desired-speed mean in simulation; see section 6 for the empirical picture)
- e_i^0 is the desired direction (unit vector toward the next waypoint)

Repulsion between pedestrians (exponential, anisotropic):

    F_ij^soc = A_i * exp((r_ij - d_ij) / B_i) * n_ij * (lambda_i + (1 - lambda_i) * (1 + cos(phi_ij)) / 2)

- r_ij = r_i + r_j, sum of body radii (about 0.3 m each) [lit]
- d_ij = |x_i - x_j|, n_ij = (x_i - x_j) / d_ij
- phi_ij = angle between e_i and the direction to j. The factor makes agents react more to people in front than to people behind.
- A ~ 2000 N, B ~ 0.08 m [lit], lambda ~ 0.2 [lit]

Wall and obstacle repulsion (same form, distance to the wall segment instead of to the person):

    F_iw = A_w * exp((r_i - d_iw) / B_w) * n_iw,   A_w, B_w tuned, often around the same order

Helbing 2000 panic model: adds a body-contact term (force that only acts when bodies overlap, plus a sliding friction term) to the repulsion. The main takeaways to implement: under panic, the desired speed rises and the repulsion gets stronger, which produces clogging and "faster is slower" at exits. [read: the 2000 abstract mentions panic and jamming by incoordination; the mechanism itself is [lit].]

Integration (forward Euler, fine for this scale):

```js
// per agent i, dt ~ 1/60 s, mass m = 80 (kg), tau = 0.5
function sfmStep(agents, walls, dt) {
  for (const a of agents) {
    // driving
    let fx = (a.v0 * a.dx - a.vx) * a.m / a.tau;   // a.dx,a.dy = desired unit dir
    let fy = (a.v0 * a.dy - a.vy) * a.m / a.tau;
    // pairwise repulsion (neighbours from spatial hash, radius ~ 3 m)
    for (const b of neighbours(a, 3.0)) {
      const rx = a.x - b.x, ry = a.y - b.y;
      const d = Math.hypot(rx, ry) || 1e-6;
      const nx = rx / d, ny = ry / d;
      const r = a.r + b.r;
      const aniso = a.lambda + (1 - a.lambda) * 0.5 * (1 + ((a.dx * -nx) + (a.dy * -ny)));
      const f = 2000 * Math.exp((r - d) / 0.08) * aniso;
      fx += f * nx; fy += f * ny;
    }
    // walls: same form per nearby segment (closest point)
    for (const w of wallsNear(a, 1.5)) {
      const [px, py] = closestPointOnSegment(a.x, a.y, w);
      const nx = (a.x - px), ny = (a.y - py);
      const d = Math.hypot(nx, ny) || 1e-6;
      const f = 2000 * Math.exp((a.r - d) / 0.08);
      fx += f * nx / d; fy += f * ny / d;
    }
    a.ax = fx / a.m; a.ay = fy / a.m;
  }
  for (const a of agents) {
    a.vx += a.ax * dt; a.vy += a.ay * dt;
    const s = Math.hypot(a.vx, a.vy), max = 1.8 * a.v0;
    if (s > max) { a.vx *= max / s; a.vy *= max / s; }
    a.x += a.vx * dt; a.y += a.vy * dt;
  }
}
```

Cost per agent: about 5 neighbours on average, each one an exp and a few multiplies. [est] 0.3-0.6 microseconds per neighbour pair in JS, so roughly 2-4 microseconds per agent per step. 200 agents is well under 1 ms per step.

Strengths and limits for us: produces lane formation and bottlenecks naturally. Oscillates in tight spaces, and it is not guaranteed collision-free. Use it as the soft layer, and use ORCA where hard non-overlap matters.

---

## 2. Velocity obstacles: RVO, ORCA

Sources: ORCA paper by van den Berg, Guy, Lin, Manocha, "Reciprocal n-body collision avoidance" (ISRR 2011) [read: title and authors via the RVO2 project page]. RVO2 library by Jamie Snape, C++98, Apache 2.0 since May 2016, OpenMP parallel, third-party Python bindings exist [read: gamma.cs.unc.edu/RVO2 and github.com/snape/rvo2].

Core idea. For agent A and a neighbour B, the velocity obstacle VO_AB is the set of velocities of A that will lead to a collision with B at some time in the future. ORCA gives A a half-plane of allowed velocities for each neighbour, such that A takes half the responsibility. The chosen velocity is the one closest to the preferred velocity that satisfies all half-planes and the speed limit, found with a 2D linear program.

Formulas (ORCA per pair, [lit], from the 2011 paper):

    p = x_B - x_A               relative position
    v_rel = v_A - v_B           relative velocity
    r = r_A + r_B               combined radius
    tau = timeHorizon          [s]

    If |p| > r (not overlapping):
        centre of truncated VO:  c = p / tau,  radius = r / tau
        w = v_rel - c
        if |w| is inside the cone (not truncated): u = (r/tau - |w|) * w/|w|  (push out along the cone)
        else: u = (closest point of truncated VO) - v_rel
    n = unit vector of u
    ORCA half-plane for A:  (v' - (v_A + u/2)) . n  >=  0

Choose v' = argmin |v' - v_pref| subject to all half-planes and |v'| <= v_max. Solved with the 3-phase 2D LP in O(k) expected time for k half-planes.

RVO2 agent parameters [read, from the RVO2 params page]:

| Parameter | Meaning | Note |
|---|---|---|
| timeStep | simulation dt | must be positive |
| neighborDist | max centre-to-centre distance considered | larger costs more time; too small is unsafe |
| maxNeighbors | max neighbours considered | larger costs more time; too small is unsafe |
| timeHorizon | min time that computed velocities are safe from agents | larger reacts sooner, less freedom |
| timeHorizonObst | same for static obstacles | |
| radius | agent radius | |
| maxSpeed | max speed | |
| velocity | current velocity | |

Suggested starting values for pedestrians [est, to tune]: radius 0.3 m, maxSpeed 1.8 m/s, neighborDist 4 m, maxNeighbors 10, timeHorizon 2.0 s, timeHorizonObst 0.5 s, timeStep 1/60 s.

Cost: each pair produces one half-plane, so per agent the LP has k = maxNeighbors constraints. With k = 10 and 200 agents, the cost is about 2000 constraints per frame plus the neighbour search. [est] well under 1 ms in JS with a spatial hash.

Reference implementation sketch (JS-ready, one step):

```js
// agents: {x,y,vx,vy,r,vMax,vPref:{x,y}}, neighbours from a grid of cell 4 m
function orcaStep(agents, tau = 2.0, dt = 1/60) {
  const newV = [];
  for (const A of agents) {
    const lines = [];
    for (const B of neighbours(A, 4.0, 10)) {
      const px = B.x - A.x, py = B.y - A.y;
      const rr = A.r + B.r;
      const d2 = px*px + py*py;
      const vrx = A.vx - B.vx, vry = A.vy - B.vy;
      let ux, uy, nx, ny;
      if (d2 > rr*rr) {
        // centre of truncated VO
        const cx = px / tau, cy = py / tau, R = rr / tau;
        const wx = vrx - cx, wy = vry - cy;
        const wl = Math.hypot(wx, wy) || 1e-9;
        if (wl > R) { // outside the disc: project onto truncated disc boundary
          const k = R / wl;
          ux = wx * k - wx; uy = wy * k - wy;
        } else {      // inside: push out along the nearest cone side (simplified)
          ux = (R - wl) * wx / wl; uy = (R - wl) * wy / wl;
        }
      } else {
        // already overlapping: push apart over one time step
        const pl = Math.hypot(px, py) || 1e-9;
        ux = (rr - pl) / dt * (-px / pl) - vrx;
        uy = (rr - pl) / dt * (-py / pl) - vry;
      }
      const ul = Math.hypot(ux, uy) || 1e-9;
      nx = ux / ul; ny = uy / ul;
      // half-plane: (v - (vA + u/2)) . n >= 0
      lines.push({ px: A.vx + ux/2, py: A.vy + uy/2, nx, ny });
    }
    newV.push(solveLP2D(lines, A.vPref, A.vMax)); // 3-phase LP, see RVO2 source
  }
  agents.forEach((A, i) => { A.vx = newV[i].x; A.vy = newV[i].y; A.x += A.vx*dt; A.y += A.vy*dt; });
}
```

The cone branch above is simplified. For production, port the exact truncated-VO cases from the RVO2 C++ source (Apache 2.0, so a JS port with notice is allowed). Read it, do not copy blindly.

RVO (2008 reciprocal VO) is the predecessor. Use ORCA; it has no oscillation and is what RVO2 implements.

---

## 3. Reynolds steering behaviours and boids

Source: Craig Reynolds, "Steering Behaviors For Autonomous Characters" (GDC 1999) [read: red3d.com/cwr/steer]. Formulas below were read from that page.

Vehicle update (forward Euler), with truncate(v, m) limiting the vector length to m:

    steering = truncate(steering_dir, maxForce)
    acceleration = steering / mass
    velocity = truncate(velocity + acceleration, maxSpeed)
    position = position + velocity

| Behaviour | Formula | Parameters |
|---|---|---|
| Seek | desired = normalize(target - pos) * maxSpeed; steer = desired - v | maxSpeed |
| Flee | inverse of seek | |
| Arrive | desired speed = min(maxSpeed * d / slowRadius, maxSpeed); steer = desired - v | slowRadius (about 3 m for pedestrians [est]) |
| Pursue / evade | seek toward target + v_target * T, where T = dist * c | c (tuning constant) |
| Wander | random displacement on a circle ahead, steer toward the circle point | circle distance (about 2 m [est]), radius (about 1 m [est]), jitter (about 0.3 rad per s [est]) |
| Path following | steer toward the nearest point on the path ahead by lookahead L | L (about 1.5 m [est]) |
| Separation | sum over neighbours of (pos - other) / d^2 | weight, neighbour radius |
| Cohesion | seek the average neighbour position | weight, neighbour radius |
| Alignment | steer toward average neighbour velocity | weight, neighbour radius |

Blending: a weighted sum, or priority with a truncated sum. Reynolds recommends priority ordering: avoid (ORCA or SFM) first, then path follow, then wander. The Reynolds page gives no defaults. The values marked [est] are my starting points.

Boids (Reynolds 1987) are separation, cohesion and alignment with a neighbour radius and a field-of-view angle. Use them only for the "loose group" and "flow along a street" feel, not for pedestrians alone, since pedestrians follow sidewalks.

Cost per agent: O(k) with k neighbours, plus a few vector ops. [est] under 1 microsecond per agent without neighbours.

---

## 4. Continuum crowds, flow fields, navigation meshes, hierarchical pathing

### 4a. Continuum crowds (Treuille, Cooper, Popovic, SIGGRAPH 2006)

Source: ACM TOG 25(3), pp. 1160-1168 [read: grail.cs.washington.edu project page and the SIGGRAPH history entry]. The project page says the method uses a dynamic potential field to combine global navigation and local avoidance without explicit per-agent avoidance, runs at interactive rates, and produces emergent crowd behaviour. Erratum on the project page: equation (11) should divide by the square of the cost. Use the proceedings version.

Summary of the idea [lit]:

    density field:   rho(x, t)
    velocity field:  v(x, t) = s(rho) * (- grad phi / |grad phi|)
    speed function:  s(rho) decreasing in density, e.g. s(rho) = v_max * (1 - rho / rho_max)
    potential phi:   cost-to-goal, computed on a grid, updated as density changes
    conservation:    d rho / dt + div(rho v) = 0

Because the speed drops where density is high, the potential makes people route around crowded cells. That gives avoidance without per-agent work. Known limit [read from Narain et al. 2009 as cited in search]: it is not suited to very dense, touching crowds.

### 4b. Flow fields (practical version for us)

Per destination, run Dijkstra (or a fast-marching / eikonal approximation) on the sidewalk graph or a coarse grid, store one direction per cell or per graph node. Each agent reads direction = field[cell].

```js
// precompute once per destination class (shop, station, crossing)
function buildFlowField(graph, goalNodes) {
  const dist = dijkstraMulti(graph, goalNodes); // Float32Array
  const dir = new Int32Array(graph.n);            // next node index
  for (let n = 0; n < graph.n; n++) dir[n] = argminNeighbour(graph, n, dist);
  return { dist, dir };
}
// per frame, per agent: O(1)
const next = field.dir[a.node];
```

Cost per agent: one array read per frame. Memory: 4 bytes per node per field. A city with 50k sidewalk nodes and 20 destination classes is 4 MB. [est]

### 4c. Navigation meshes and hierarchy for a city

- Sidewalks as a graph (nodes at corners, edges with width and capacity). Crossings as special edges with a signal-phase timer.
- Block-level routing (A*) between districts, then flow fields inside a district. This is the hierarchical scheme: coarse for the whole city, fine only near the player.
- Navmesh only where agents leave sidewalks (plazas, parks). Recast/Detour style meshes are standard [lit].

---

## 5. Group behaviour, queueing, waiting at crossings

### 5a. Walking groups (Moussaid, Perozo, Garnier, Helbing, Theraulaz 2010)

Source: PLoS ONE, "The Walking Behaviour of Pedestrian Social Groups and Its Impact on Crowd Dynamics" [read: PMC2850937 via PMC, plus search summary]. Note: this is PLoS ONE, not PNAS.

Empirical facts [read]:
- Groups were 55 percent of pedestrians in the low-density population and 70 percent in the moderate-density one.
- Group sizes fit a zero-truncated Poisson in the low-density case; the high-density commercial walkway had more pairs than that model predicts.
- Speed falls linearly with group size:
  - low density: v = -0.04 n + 1.26 (n = group size)
  - moderate density: v = -0.08 n + 1.24
- Density did not significantly change that slope.
- Low density: members walk side by side in a line roughly perpendicular to the walking direction, about 0.5-0.8 m apart.
- Higher density: formations bend forward. Triads become a V (the middle member falls back, about 108 and 71 degree angles); quads become a U.
- Groups trade speed against communication: the V and U shapes help people see each other, at the cost of flow.

Model [read, extended social force]:
- Desired speed and direction term, pedestrian and wall repulsion, and group terms.
- Members rotate their gaze to keep the group centre of mass within a field of view of about 90 degrees.
- Members move to reduce head rotation (treated as uncomfortable).
- A member is pulled toward the group centre when beyond a threshold distance.
- Overlap repulsion when within d0 = 0.8 m.
- Calibrated social-interaction strength 4. Setting it to 0 produces an inverse-V (aerodynamic) shape.
- Simulation settings: desired speed 1.3 m/s (SD 0.2), relaxation time 0.5 s, wall repulsion about 30 cm. Groups' average speed drops about 17 percent versus isolated walkers.

How to implement with ORCA (our choice): each group member has an ORCA agent and a preferred velocity equal to

    v_pref = steer_to_goal + k_c * (slot_i - x_i) + k_g * (centre_of_mass - x_i) * [distance > 1.5 m]

where slot_i is a leader-relative offset. Start with: line slots at +/-0.7 m abreast of the leader; at density above about 2 persons per m^2 (in the neighbourhood), switch the offsets to a V (middle member back by 0.3 m). Leader speed is reduced to the group's mean. Cost: a few multiplies per member.

### 5b. Queueing and waiting

- Queues are emergent in ORCA when the bottleneck is narrower than the agent flow. Add an explicit queue only at crossings and shop doors.
- Waiting at a crossing [est]: agents stop at the kerb with an arrive behaviour, then "wait" with a dwell timer. Release on signal phase; add a stagger (each agent a random 0-1.5 s delay) so they do not all step off at once.
- Waiting spot selection: agents pick the nearest free kerb cell; crowd density raises the stop distance (personal-space term).

---

## 6. Empirical facts (numbers to calibrate against)

### 6a. Walking speed

| Fact | Value | Source status |
|---|---|---|
| Pooled adult normal walking speed, Bohannon and Andrews 2011 meta-analysis | strata range from 143.4 cm/s (men 40-49) to 94.3 cm/s (women 80-99) | [read via search summary] |
| Stratum values in that meta-analysis | 1.34 m/s is a stratum value (men 60-69, women 20-39), not an overall mean | [read via search summary] |
| Crosswalk average | about 1.4 m/s (about 5.0 km/h); older 1.25-1.3 m/s; younger about 1.5 m/s | [read: Wikipedia Walking page; approximate] |
| Simulation desired speed | N(1.34, 0.26) m/s, used widely in SFM work | [lit] |
| Groups | speed falls about 0.04-0.08 m/s per member | [read] |

Correction to the brief: the 1.34 m/s figure is a common simulation mean, and also a stratum value in the 2011 meta-analysis. It is not the mean of all adults. A "Bohannon 1988" attribution could not be confirmed; the meta-analysis is Bohannon and Andrews 2011.

Age and sex model for our population (use stratum means, then scale by 0.9-1.1 random factor):

| Group | Desired speed (m/s) |
|---|---|
| Children (under 12) | 1.1 |
| Young adults 20-39 | 1.4 |
| Adults 40-59 | 1.3 |
| Older adults 60-79 | 1.15 |
| Over 80 | 0.95 |

These are [est] rounded from the meta-analysis strata. Sex differences are small in the strata and can be ignored at this resolution.

### 6b. Fundamental diagram (speed versus density)

- Weidmann (1993) form, as commonly quoted [lit]:
  - v(rho) = v0 * (1 - exp(-gamma * (1/rho - 1/rho_max)))
  - v0 about 1.34 m/s, rho_max about 5.4 persons per m^2, gamma about 1.9 m^2 per person [lit, verify]
- Seyfried et al. 2005 re-examined the curve and cites a maximum density of 5.4 per m^2 [read via search summary].
- Literature agrees on the shape (flat at low density, drops steeply above about 2 per m^2) but not on exact values. Cultural and population differences change it (Helbing et al. 2007 as cited).
- Our implementation: use v(rho) for the aggregate LOD and as a sanity check for the micro layer. Measured density in our agent sim should fall on this curve.

JS helper:

```js
const V0 = 1.34, RHO_MAX = 5.4, GAMMA = 1.9; // [lit, verify]
function weidmannSpeed(rho) {
  if (rho <= 1e-3) return V0;
  return V0 * Math.max(0, 1 - Math.exp(-GAMMA * (1 / rho - 1 / RHO_MAX)));
}
```

### 6c. Personal space and proxemics

- Personal distance about 0.45-1.2 m (Hall 1966, lit); used as the anisotropic force range in SFM (B about 0.08 m plus radius) [lit].
- Anisotropy: forces in front of an agent are stronger than behind (lambda about 0.2) [lit].
- Players and NPCs should keep about 0.5 m minimum in a calm crowd; a player's bubble is larger (about 1.2 m) [est].

### 6d. Lane formation, stop-and-go, bottlenecks

These are described in the SFM literature (Helbing and Molnar 1995 simulate lane formation in opposing flows and stop-and-go waves) [lit]. In our sim they should appear without extra code if the micro layer is ORCA or SFM with a realistic density. Check them with a unit scenario: two opposing streams in a 4 m corridor should form 2 lanes within about 20 s.

---

## 7. Activity and schedule models, LOD

### 7a. Activity chains

- MATSim (Multi-Agent Transport Simulation) generates daily plans as activity chains (home, work, shop, home), scores them with utility (performing utility minus travel disutility), and replans with mutation strategies. Source: MATSim docs index [read: the index page only; the scoring and plan details are from the MATSim book, not read this session, [lit]].
- Our simplified version: each person gets 2-4 activities per day, with a time window and a utility. Replanning is only at spawn, so it is cheap.

### 7b. Utility and smart objects (The Sims style)

- Each motive (hunger, social, fun, rest) decays over time. For each candidate object, utility = sum over motives of (motive_need * object_satisfaction) - distance cost. The agent picks the top utility.
- Smart objects broadcast what they offer (a bench offers rest, a shop window offers "browse" with a dwell of 10-30 s). The agent does not need to know the object type.
- Source: GDC 2012 talk by David Graham (The Sims lead AI programmer), as summarised in Game Developer: ambient AI with simple utility design, schedules and affinities. "Ambient AI adds to the immersion of your game, and it can be done simply and cheaply." [read]. The smart-object detail is from [lit] and from the 2010 Sims GDC talk by Richard Evans (members-only page, not read).

Window shopping as a utility target:

```js
function scoreStop(agent, spot, t) {
  const interest = spot.tags.shop ? agent.prefs.shop : 0;
  const crowd = localDensity(spot.pos);            // penalty for crowding
  const dist = Math.hypot(agent.x - spot.x, agent.y - spot.y);
  return interest * spot.attract - 0.15 * dist - 0.8 * crowd - agent.fatigue * 0.2;
}
// pick best spot when a decision timer fires (every 5-10 s, not every frame)
```

Stopping to chat: two agents with a "friend" link within 3 m and both idle form a conversation pair. They face each other (rotate to the group centre) and dwell 20-60 s. Cheap, and it reads well at distance.

### 7c. Level of detail for crowds

Source: AC Unity GDC 2015 talk [read: abstract, below]. Hitman: about 1,200 characters at 30 fps on current-gen consoles [read: GDC 2012 abstract].

| Tier | Distance (m) | What runs | Per-agent cost [est] |
|---|---|---|---|
| Full | 0-40 | Skinned mesh, animation blend, ORCA, SFM groups, utility | 20-40 microseconds CPU, 1-2 draw calls per instance batch |
| Reduced | 40-120 | Steering, flow field, no per-frame skin (baked anim index), instanced | 2-5 microseconds CPU |
| Aggregate | 120+ | No entity. Counts per sidewalk edge, flow in and out, speed from Weidmann | under 0.1 microseconds per edge |

Promotion and demotion: an aggregate edge spawns real agents at its boundary when the player approaches, using the stored count and a random seed. A real agent that falls outside the radius is removed and its position is added back to the edge count. The swap must happen outside the player's view (behind or at a wall) to avoid visible popping.

---

## 8. Game practice

| Title | Talk or source | What it tells us | Status |
|---|---|---|---|
| Assassin's Creed Unity | GDC 2015, Francois Cournoyer (Ubisoft), "Massive Crowd on Assassin's Creed Unity: AI Recycling" | Pool of 40 real AIs and 120 high-res models, about 10,000 crowd NPCs on screen. Low-res NPCs swapped for high-res without the player noticing. A simplified AI "brain" for the large crowd. | [read: GDC abstract]. Full talk members-only, not viewed. |
| Assassin's Creed Unity (crowd events) | GDC 2015 postmortem, Christine Blondeau | Systemic crowd events (stop a fistfight, catch a pickpocket) with "hundreds of NPCs" and integration with mission design | [read: Game Developer / GDC article] |
| Hitman: Absolution | GDC Europe 2012, Kasper Fauerby (IO Interactive), "Crowds in Hitman" | About 1,200 characters at 30 fps on current-gen consoles. Individuals that the player can influence. | [read: GDC abstract]. Full talk members-only, not viewed. |
| The Sims | GDC 2012, David Graham | Simple utility design, schedules and affinities, cheap ambient AI | [read: Game Developer article] |
| The Sims 3 | GDC 2010, Richard Evans | Personality in autonomous behaviour | [read: GDC Vault metadata only] |
| Spider-Man pedestrians | No GDC talk found in search | Not verified. Do not cite. | not found |
| GTA pedestrians | No GDC talk found. A third-party breakdown of GTA V dialogue exists | Not verified in detail | partial |
| Lord of the Rings Massive | Weta Digital, Massive software with a library of 350 animations | Agent-based battle crowds, not city crowds | [read: Wikipedia Crowd simulation] |

Event reactions: AC Unity's crowd events are a good pattern. Each event is a short script that runs on a nearby group of NPCs and then ends. For us: a gunshot, a fall, a player running through a crowd each triggers a propagating "alarm" value that agents read: agents within radius R of the event raise a fear level, increase desired speed, and steer away from the source. Fear decays over 5-15 s [est].

Spawn and despawn around the player:
- Spawn only outside the view frustum and at least 25-40 m away, at sidewalk entry nodes, with a budget (for example, at most 5 spawns per second).
- Despawn when outside 60 m and behind the player, or when the count is above budget. Fade with dithered alpha over 0.5 s, or disappear behind a corner.
- Keep the total count in a target band (for example, 120 +/- 20 near the player).

---

## Cost summary per agent (all [est], to be measured)

| Component | Per agent per frame | Notes |
|---|---|---|
| Reynolds steering | under 1 us | no neighbours |
| SFM repulsion | 2-4 us | about 5 neighbours |
| ORCA | 5-15 us | LP with about 10 constraints |
| Flow field lookup | under 0.1 us | one array read |
| Utility decision | amortised, under 1 us | every 5-10 s per agent |
| Group rules | 0.5-1 us | per member |
| Animation and draw | GPU-bound | instancing, baked anim texture |

Budget at 60 fps: roughly 16 ms per frame. Target 3-4 ms of simulation for 200 full-tier agents, leaving the rest to rendering. This means ORCA with a spatial hash is affordable at 200 agents, and rendering (skinning, draw calls) is the real risk. Keep agents in a Web Worker if the step grows past 4 ms.

---

## Open items to verify before coding

1. Read the Helbing and Molnar 1995 and Helbing, Farkas, Vicsek 2000 numeric tables (PDF text was not extractable here). Confirm A, B, lambda, tau and the panic-model terms.
2. Read the RVO2 C++ source for the truncated-VO cases before writing the JS port (Apache 2.0, keep the notice).
3. Confirm Weidmann's gamma and rho_max from the 1993 report or a readable review.
4. Confirm the Bohannon and Andrews 2011 pooled statistics from the full text (PubMed page needed cookies).
5. The Sims 2010 and AC Unity talks are members-only. Slides may be available from the speakers.

## Sources

Read in this session (page or abstract):
- Helbing and Molnar, Social Force Model for Pedestrian Dynamics, arXiv cond-mat/9805244 (PRE 51, 4282, 1995): https://arxiv.org/abs/cond-mat/9805244
- Helbing, Farkas, Vicsek, Simulating dynamical features of escape panic, arXiv cond-mat/0009448: https://arxiv.org/abs/cond-mat/0009448
- RVO2 Library project page, van den Berg et al. (ORCA, ISRR 2011), Apache 2.0: https://gamma.cs.unc.edu/RVO2/ and https://github.com/snape/rvo2
- RVO2 parameter overview: https://gamma.cs.unc.edu/RVO2/documentation/2.0/params.html
- Reynolds, Steering Behaviors For Autonomous Characters (GDC 1999): https://www.red3d.com/cwr/steer/gdc99/
- Moussaid et al. 2010, The Walking Behaviour of Pedestrian Social Groups and Its Impact on Crowd Dynamics, PLoS ONE: https://pmc.ncbi.nlm.nih.gov/articles/PMC2850937/ (also https://www.ncbi.nlm.nih.gov/pmc/articles/PMC2850937/)
- Treuille, Cooper, Popovic, Continuum Crowds, SIGGRAPH 2006 / ACM TOG 25(3): https://grail.cs.washington.edu/projects/continuum-crowds
- Narain et al. 2009, Aggregate dynamics for dense crowd simulation (cited via search): https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Narain%20et%20al%20-%202009%20-%20Aggregate%20dynamics%20for%20dense%20crowd%20simulation.pdf
- Weidmann and the fundamental diagram: Seyfried et al. 2005 and Vanumu et al. 2017 (search summaries; PDFs not readable here): https://arxiv.org/pdf/physics/0506170 , https://arxiv.org/pdf/0802.1620
- Bohannon and Andrews 2011, Normal walking speed: a descriptive meta-analysis, Physiotherapy: https://pubmed.ncbi.nlm.nih.gov/21820535/ (cookie wall, not read in full), https://pmc.ncbi.nlm.nih.gov/articles/PMC6363908 (CAPTCHA page, not read)
- Walking (Wikipedia), crosswalk speeds: https://en.wikipedia.org/wiki/Walking
- Crowd simulation (Wikipedia), approaches and Massive: https://en.wikipedia.org/wiki/Crowd_simulation
- Social force model (Wikipedia): https://en.wikipedia.org/wiki/Social_force_model
- Fundamental diagram of traffic flow (Wikipedia): https://en.wikipedia.org/wiki/Fundamental_diagram_of_traffic_flow
- GDC Vault, Massive Crowd on Assassin's Creed Unity: AI Recycling (Cournoyer): https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s
- GDC 2015 article on AC Unity crowds: https://gdconf.com/article/learn-about-assassin-s-creed-unity-s-dynamic-crowds-at-gdc-2015/
- GDC 2015 postmortem, Systemic Crowd Events (Blondeau): https://www.gdcvault.com/play/1022211/Postmortem-Developing-Systemic-Crowd-Events
- GDC Vault, Crowds in Hitman (Fauerby, GDC Europe 2012): https://gdcvault.com/play/1015315/Crowds-in-Hitman
- Game Developer, GDC 2012: The Sims' David Graham on ambient AI: https://gamedeveloper.com/programming/gdc-2012-i-sims-i-team-s-graham-says-ambient-ai-tells-better-stories
- MATSim documentation index: https://matsim.org/docs/ (index only)
- GDC Vault, Modeling Individual Personalities in The Sims 3 (metadata only): https://gdcvault.com/play/1012294/Modeling-Individual-Personalities-in-The

Referenced but not read (cite with care):
- Helbing and Molnar 1995 PDF text and Helbing 2000 numeric tables (PDF not extractable here)
- Weidmann 1993 (Swiss transport report, not online in readable form here)
- Hall 1966, The Hidden Dimension (proxemics)
- Reynolds 1987, Flocks, herds and schools (boids)
- van den Berg et al., Reciprocal n-body collision avoidance, ISRR 2011 (paper PDF not read)
- Aubel, Boulic, Thalmann 2000 (LOD for crowds, cited via Wikipedia)
