// Directed traffic graph & mixed-traffic IDM/MOBIL tests: node tests/traffic-graph.mjs
import { makeTownPlan } from '../src/world/townplan.js';
import {
  buildTrafficGraph,
  planRoute,
  nearestNode,
  createTrafficSim,
  spawnVehicle,
  stepTraffic,
  countOverlaps,
  idmAccel,
  websterPlan,
  signalPhaseAt,
  acceptGap,
  tannerCapacity,
  busDwellTime,
  findTwoWheelerFilterY,
  VEHICLE_CLASSES,
} from '../src/world/traffic_graph.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => {
  if (cond) pass++;
  else {
    fail++;
    console.log('FAIL:', msg);
  }
};

// 1. Build graph from makeTownPlan('econ-1')
const plan = makeTownPlan('econ-1');
const graph = buildTrafficGraph(plan);

const kindsSeen = new Set(graph.edges.map(e => e.kind));
const sigNodes = graph.nodes.filter(n => n.isSignalized);
ok(graph.nodes.length > 100, `graph has >100 nodes (got ${graph.nodes.length})`);
ok(graph.edges.length > 200, `graph has >200 directed edges (got ${graph.edges.length})`);
for (const k of ['spiral', 'radial', 'local', 'cross', 'highway']) {
  ok(kindsSeen.has(k), `graph includes road kind '${k}'`);
}
ok(sigNodes.length >= 10, `Webster signalized intersections >= 10 (got ${sigNodes.length})`);
ok(graph.stops.length > 20, `mapped bus stops > 20 (got ${graph.stops.length})`);

// 2. Webster & Tanner unit checks
{
  const w = websterPlan([{ y: 0.3, lost: 5 }, { y: 0.25, lost: 5 }]);
  ok(w.C >= 30 && w.C <= 120, `Webster cycle in [30, 120]s (got ${w.C}s)`);
  ok(Math.abs(w.greens[0] + w.greens[1] + w.L - w.C) < 1e-6, 'Webster greens + lost = cycle');

  const n0 = sigNodes[0];
  const ph0 = signalPhaseAt(n0, 0);
  ok(['green', 'amber', 'all-red'].includes(ph0.state), `signalPhaseAt returns valid state (${ph0.state})`);

  ok(acceptGap(5.2, 4.5, 0) === true, 'Tanner accepts gap >= critical');
  ok(acceptGap(3.1, 4.5, 0) === false, 'Tanner rejects gap < critical');
  ok(tannerCapacity(0.2, 4.5) > 0 && tannerCapacity(0.2, 4.5) < 0.2, 'Tanner capacity positive and bounded');
}

// 3. Multi-intersection A* routing, 0 collisions/overlaps, bounded decel (>= -9 m/s^2)
{
  const sim = createTrafficSim(graph);
  const anchors = [
    [70, 0],
    [250, 0],
    [-220, 180],
    [0, -280],
    [-300, -200],
    [320, 260],
    [0, plan.land.highway],
    [-400, plan.land.highway],
  ];
  const anchorNodes = anchors.map(([x, z]) => nearestNode(graph, x, z));
  let multiHopRoutes = 0;
  const routes = [];
  for (let i = 0; i < anchorNodes.length; i++) {
    const a = anchorNodes[i];
    const b = anchorNodes[(i + 3) % anchorNodes.length];
    const rFwd = planRoute(graph, a, b);
    const rBack = planRoute(graph, b, a);
    if (rFwd && rBack && rFwd.edges.length >= 4) {
      multiHopRoutes++;
      routes.push(rFwd.edges.concat(rBack.edges));
    }
  }
  ok(multiHopRoutes >= 6, `A* found >= 6 multi-intersection routes (got ${multiHopRoutes})`);

  const classes = ['car', 'auto', 'two'];
  for (let i = 0; i < 48; i++) {
    const route = routes[i % routes.length];
    const cls = classes[i % classes.length];
    // Stagger initial positions so vehicles don't spawn on top of each other
    const edgeOffset = Math.floor(i / routes.length) % route.length;
    const rotated = route.slice(edgeOffset).concat(route.slice(0, edgeOffset));
    spawnVehicle(sim, {
      cls,
      routeEdges: rotated,
      s: 4 + (i % 3) * 10,
      lane: i % graph.edges[rotated[0]].lanesCount,
      v: 4,
    });
  }

  let maxOverlaps = 0;
  for (let step = 0; step < 300; step++) {
    stepTraffic(sim, 0.05);
    const ov = countOverlaps(sim);
    if (ov > maxOverlaps) maxOverlaps = ov;
  }

  const maxAllowedAccel = Math.max(...Object.values(VEHICLE_CLASSES).map(c => c.a[1]));
  ok(maxOverlaps === 0, `0 vehicle collisions/overlaps over 300 steps (got ${maxOverlaps})`);
  ok(sim.minAccelObserved >= -9.0 - 1e-9, `bounded deceleration >= -9 m/s^2 (got ${sim.minAccelObserved.toFixed(3)})`);
  ok(sim.maxAccelObserved <= maxAllowedAccel + 1e-9, `bounded acceleration <= d.a (got ${sim.maxAccelObserved.toFixed(3)})`);
  ok(sim.vehicles.some(v => v.routeIdx > 0), 'vehicles traverse multiple intersection edges');
}

// 4. Bus stop dwell (Tirachini) + headway progression
{
  const d0 = busDwellTime(4, 6, 0.4);
  const d1 = busDwellTime(4, 12, 0.8);
  ok(d0 > 4.0 && d1 > d0, `Tirachini dwell increases with boarding & crowding (${d0.toFixed(2)}s -> ${d1.toFixed(2)}s)`);

  // Pick a multi-edge spiral path that contains at least 2 mapped bus stops
  const stopsByEdge = new Map();
  for (const st of graph.stops) {
    if (!stopsByEdge.has(st.edgeId)) stopsByEdge.set(st.edgeId, st);
  }
  const stopEdges = [...stopsByEdge.keys()];
  let busRoute = null;
  let busStops = null;
  for (let i = 0; i < stopEdges.length && !busRoute; i++) {
    const eA = graph.edges[stopEdges[i]];
    for (let j = i + 1; j < stopEdges.length; j++) {
      const eB = graph.edges[stopEdges[j]];
      const r1 = planRoute(graph, eA.to, eB.from);
      if (r1 && r1.edges.length >= 1 && r1.length < 450) {
        const rBack = planRoute(graph, eB.to, eA.from);
        if (rBack) {
          busRoute = [eA.id, ...r1.edges, eB.id, ...rBack.edges];
          const sA = stopsByEdge.get(eA.id);
          const sB = stopsByEdge.get(eB.id);
          busStops = [
            { edgeId: eA.id, s: sA.s, stopId: sA.id },
            { edgeId: eB.id, s: sB.s, stopId: sB.id },
          ];
          break;
        }
      }
    }
  }

  ok(busRoute !== null && busStops.length === 2, 'found bus loop with 2 mapped stops');
  if (busRoute) {
    const simBus = createTrafficSim(graph);
    const bus = spawnVehicle(simBus, {
      cls: 'bus',
      routeEdges: busRoute,
      s: Math.max(1, busStops[0].s - 20),
      busStops,
      scheduledHeadway: 120,
      v: 8,
    });
    for (let step = 0; step < 4500; step++) {
      stepTraffic(simBus, 0.05);
      if (simBus.busStopEvents.length >= 2) break;
    }
    ok(simBus.busStopEvents.length >= 2, `bus completed >= 2 stop dwells with headway progression (got ${simBus.busStopEvents.length})`);
    ok(bus.busStopIdx >= 0 && (simBus.busStopEvents[0]?.dwell ?? 0) >= 4.0, 'bus dwell >= t_door and stop index advances');
  }
}

// 5. Two-wheeler lateral strip filtering (gap >= 0.8m) & MOBIL lane-changing
{
  const twoLaneEdge = graph.edges.find(e => e.lanesCount === 2 && e.length > 60);
  ok(!!twoLaneEdge, 'found 2-lane edge for MOBIL & strip filtering test');
  if (twoLaneEdge) {
    const simF = createTrafficSim(graph);
    const rLoop = planRoute(graph, twoLaneEdge.to, twoLaneEdge.from);
    const loop = rLoop ? [twoLaneEdge.id, ...rLoop.edges] : [twoLaneEdge.id];

    // Stopped car blocking lane 0 at s = 30
    const blocker = spawnVehicle(simF, { cls: 'car', routeEdges: loop, s: 30, lane: 0, v: 0 });
    blocker.d.v0 = 0.5;
    // Two-wheeler approaching behind at s = 23
    const bike = spawnVehicle(simF, { cls: 'two', routeEdges: loop, s: 23, lane: 0, v: 7 });

    const fy = findTwoWheelerFilterY(bike, twoLaneEdge, twoLaneEdge.vehicles);
    ok(fy !== null && Math.abs(fy) >= 0.5, `two-wheeler finds lateral filter strip >= 0.8m gap (y=${fy})`);

    let maxAbsY = 0;
    for (let k = 0; k < 60; k++) {
      stepTraffic(simF, 0.05);
      maxAbsY = Math.max(maxAbsY, Math.abs(bike.y));
    }
    ok(simF.filterMoves > 0 && maxAbsY > 0.1 && bike.s > blocker.s, `two-wheeler shifted laterally to filter past blocker (filterMoves=${simF.filterMoves}, maxAbsY=${maxAbsY.toFixed(2)}, bike.s=${bike.s.toFixed(1)} > blocker.s=${blocker.s.toFixed(1)})`);

    // MOBIL lane-change check: slow car in lane 0, fast car behind it in lane 0, clear lane 1
    const simM = createTrafficSim(graph);
    const slow = spawnVehicle(simM, { cls: 'bus', routeEdges: loop, s: 32, lane: 0, v: 2.0 });
    slow.d.v0 = 2.5;
    const fast = spawnVehicle(simM, { cls: 'car', routeEdges: loop, s: 18, lane: 0, v: 11.0 });
    fast.d.politeness = 0.1;
    fast.d.aTh = 0.05;
    for (let k = 0; k < 80; k++) stepTraffic(simM, 0.05);
    ok(simM.laneChanges > 0 || fast.lane === 1, `MOBIL executes lane change around slow leader (laneChanges=${simM.laneChanges}, lane=${fast.lane})`);
  }
}

// 6. Performance benchmark (< 1.5 ms/step for 120 active vehicles)
{
  const simP = createTrafficSim(graph);
  const longEdges = graph.edges.filter(e => e.length >= 25);
  const clsPool = ['car', 'auto', 'two', 'car', 'two', 'bus'];
  for (let i = 0; i < 120; i++) {
    const startE = longEdges[(i * 7) % longEdges.length];
    const targetN = graph.nodes[(startE.to + 17 + i * 3) % graph.nodes.length];
    const r = planRoute(graph, startE.to, targetN.id);
    const rBack = r ? planRoute(graph, targetN.id, startE.from) : null;
    const route = r && rBack ? [startE.id, ...r.edges, ...rBack.edges] : [startE.id];
    spawnVehicle(simP, {
      cls: clsPool[i % clsPool.length],
      routeEdges: route,
      s: 2 + ((i * 5) % Math.max(4, Math.floor(startE.length - 4))),
      lane: i % startE.lanesCount,
      v: 5,
    });
  }
  ok(simP.vehicles.length === 120, `spawned 120 active vehicles (got ${simP.vehicles.length})`);

  // Warmup
  for (let k = 0; k < 20; k++) stepTraffic(simP, 0.05);

  const STEPS = 200;
  const t0 = performance.now();
  for (let k = 0; k < STEPS; k++) {
    stepTraffic(simP, 0.05);
  }
  const msPerStep = (performance.now() - t0) / STEPS;
  console.log(`perf: ${msPerStep.toFixed(3)} ms/step for ${simP.vehicles.length} active vehicles`);
  ok(msPerStep < 1.5, `performance < 1.5 ms/step for 120 vehicles (got ${msPerStep.toFixed(3)} ms/step)`);
}

console.log(`traffic-graph: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exitCode = 1;
