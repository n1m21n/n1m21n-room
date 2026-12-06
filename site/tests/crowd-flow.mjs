// Pure algorithmic crowd steering, ORCA+SF, spiral walk-graph flow-field, and 3-tier LOD/Weidmann test.
// Run from site/: node tests/crowd-flow.mjs
import assert from 'node:assert/strict';
import { makeTownPlan } from '../src/world/townplan.js';
import {
  SpatialHash2D,
  stepCrowdORCA,
  buildWalkGraph,
  buildFlowField,
  sampleFlowField,
  weidmannSpeed,
  classifyCrowdLOD,
  stepAggregateEdges,
  WEIDMANN,
} from '../src/world/crowd_flow.js';

const DT = 1 / 60;

// ---------------------------------------------------------------------------
// 1. Dense 200-agent crossing bottleneck: 0 collisions, 0 deadlocks, low jitter
// ---------------------------------------------------------------------------
function testCrossingBottleneck() {
  const N = 200;
  const R = 0.3;
  const agents = [];
  // Two opposing streams of 100 agents each (5 rows x 20 cols? No, 10 cols x 10 rows per side)
  // spaced cleanly at >= 1.1 m apart, heading to opposite x = +/- 20 m.
  for (let i = 0; i < N; i++) {
    const side = i < N / 2 ? -1 : 1;
    const idx = i % (N / 2);
    const col = idx % 10;
    const row = Math.floor(idx / 10);
    const x = side * (6 + col * 1.25);
    const z = (row - 4.5) * 1.15 + (side > 0 ? 0.22 : -0.22);
    const goalX = -side * (22 + (9 - col) * 1.25);
    const goalZ = z;
    agents.push({
      x,
      z,
      vx: -side * 1.3,
      vz: 0,
      r: R,
      vMax: 1.8,
      goalX,
      goalZ,
      vPrefX: -side * 1.34,
      vPrefZ: 0,
    });
  }

  const hash = new SpatialHash2D(3.0);
  const steps = 6000; // up to 100 s simulated (back row walks ~40 m + crossing)
  let hardCollisions = 0;
  let minPairDist = Infinity;
  let reversals = 0;
  let velSamples = 0;

  for (let s = 0; s < steps; s++) {
    for (const a of agents) {
      const dx = a.goalX - a.x;
      const dz = a.goalZ - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.4) {
        const spd = Math.min(1.34, d * 2);
        a.vPrefX = (dx / d) * spd;
        a.vPrefZ = (dz / d) * spd;
      } else {
        a.vPrefX = 0;
        a.vPrefZ = 0;
      }
      a.prevVx = a.vx;
      a.prevVz = a.vz;
    }

    stepCrowdORCA(agents, { dt: DT, tau: 2.0, sfLambda: 0.2, hash });

    for (let i = 0; i < N; i++) {
      const a = agents[i];
      // Check velocity reversal while still actively traveling (> 2 m from goal)
      if (Math.hypot(a.goalX - a.x, a.goalZ - a.z) > 2.0) {
        const s0 = Math.hypot(a.prevVx, a.prevVz);
        const s1 = Math.hypot(a.vx, a.vz);
        if (s0 > 0.2 && s1 > 0.2) {
          velSamples++;
          const dot = (a.prevVx * a.vx + a.prevVz * a.vz) / (s0 * s1);
          if (dot < -0.25) reversals++;
        }
      }
      for (let j = i + 1; j < N; j++) {
        const b = agents[j];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d < minPairDist) minPairDist = d;
        if (d < (a.r + b.r) * 0.9) hardCollisions++;
      }
    }
  }

  let deadlocked = 0;
  for (const a of agents) {
    const rem = Math.hypot(a.goalX - a.x, a.goalZ - a.z);
    if (rem > 2.0) deadlocked++;
  }

  const reversalRate = velSamples > 0 ? reversals / velSamples : 0;
  console.log(
    `[1] Crossing (200 agents, ${steps} steps): hardCollisions=${hardCollisions}, minPairDist=${minPairDist.toFixed(3)}m, deadlocked=${deadlocked}, reversalRate=${(reversalRate * 100).toFixed(3)}% (${reversals}/${velSamples})`
  );

  assert.equal(hardCollisions, 0, `Expected 0 hard collisions, got ${hardCollisions}`);
  assert.equal(deadlocked, 0, `Expected 0 deadlocks, got ${deadlocked}`);
  assert.ok(reversalRate < 0.01, `Expected velocity reversal rate < 1%, got ${(reversalRate * 100).toFixed(3)}%`);
}

// ---------------------------------------------------------------------------
// 2. Spiral town walk-graph + Dijkstra flow-field routing on makeTownPlan('econ-1')
// ---------------------------------------------------------------------------
function testSpiralTownFlowField() {
  const t0 = performance.now();
  const plan = makeTownPlan('econ-1');
  const graph = buildWalkGraph(plan);
  const marketField = buildFlowField(graph, graph.marketNodes);
  const stopField = buildFlowField(graph, graph.stopNodes);
  const buildMs = performance.now() - t0;

  assert.ok(graph.nodes.length > 500, `Expected > 500 walk-graph nodes, got ${graph.nodes.length}`);
  assert.ok(graph.edges.length > 500, `Expected > 500 walk-graph edges, got ${graph.edges.length}`);
  assert.ok(graph.marketNodes.length > 0, 'Expected market nodes');
  assert.ok(graph.stopNodes.length > 0, 'Expected bus stop nodes');

  // Test routing from outer-ward lots (ward >= 12) to both markets and bus stops
  const outerLots = plan.lots.filter(l => l.ward >= 12).slice(0, 20);
  assert.ok(outerLots.length >= 10, 'Expected outer-ward lots');

  let marketSuccess = 0;
  let stopSuccess = 0;
  for (const lot of outerLots) {
    for (const [field, counter] of [[marketField, 'market'], [stopField, 'stop']]) {
      let node = graph.findNearestNode(lot.x, lot.z);
      assert.ok(node >= 0 && Number.isFinite(field.dist[node]), `Outer ward lot (${lot.x.toFixed(0)}, ${lot.z.toFixed(0)}) unreachable for ${counter}`);

      let hops = 0;
      let prevDist = field.dist[node];
      while (field.dist[node] > 0 && hops < 500) {
        const s = sampleFlowField(graph, field, graph.nodes[node].x, graph.nodes[node].z);
        assert.ok(s.nextNode >= 0, 'Expected valid nextNode');
        assert.ok(field.dist[s.nextNode] < prevDist, 'Flow field distance must strictly decrease');
        node = s.nextNode;
        prevDist = field.dist[node];
        hops++;
      }
      assert.equal(field.dist[node], 0, `Expected to reach ${counter} goal`);
      if (counter === 'market') marketSuccess++;
      else stopSuccess++;
    }
  }

  console.log(
    `[2] Spiral Walk-Graph ('econ-1'): nodes=${graph.nodes.length}, edges=${graph.edges.length}, markets=${graph.marketNodes.length}, stops=${graph.stopNodes.length}, outerRoutesOK=${marketSuccess}/${outerLots.length} markets & ${stopSuccess}/${outerLots.length} stops (${buildMs.toFixed(1)} ms)`
  );

  // 3-tier LOD + Weidmann fundamental diagram checks
  assert.equal(classifyCrowdLOD(15), 0);
  assert.equal(classifyCrowdLOD(75), 1);
  assert.equal(classifyCrowdLOD(180), 2);

  const vFree = weidmannSpeed(0.01);
  const vMed = weidmannSpeed(1.5);
  const vDense = weidmannSpeed(4.0);
  const vJam = weidmannSpeed(WEIDMANN.RHO_MAX);
  assert.ok(vFree > vMed && vMed > vDense && vDense > vJam && vJam === 0, 'Weidmann speed must decrease monotonically with density');

  const edgeCounts = new Float32Array(graph.edges.length);
  const startNode = graph.findNearestNode(outerLots[0].x, outerLots[0].z);
  const startEdge = graph.adj[startNode][0].edgeId;
  edgeCounts[startEdge] = 100;
  for (let i = 0; i < 60; i++) stepAggregateEdges(graph, edgeCounts, stopField, 1.0);
  const totalAfter = edgeCounts.reduce((a, b) => a + b, 0);
  assert.ok(totalAfter > 99.9 && totalAfter <= 100.01, `Aggregate flow must conserve mass, got ${totalAfter}`);
  console.log(
    `[3] 3-Tier LOD & Weidmann: v(0.01)=${vFree.toFixed(2)} m/s, v(1.5)=${vMed.toFixed(2)} m/s, v(4.0)=${vDense.toFixed(2)} m/s, aggMass=${totalAfter.toFixed(2)}/100`
  );
}

// ---------------------------------------------------------------------------
// 3. Performance benchmark (< 1.5 ms/step for 200 ORCA+SF agents)
// ---------------------------------------------------------------------------
function testPerformance() {
  const N = 200;
  const agents = [];
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2;
    const rad = 12 + (i % 5) * 1.2;
    agents.push({
      x: Math.cos(ang) * rad,
      z: Math.sin(ang) * rad,
      vx: -Math.cos(ang) * 1.2,
      vz: -Math.sin(ang) * 1.2,
      r: 0.3,
      vMax: 1.8,
      vPrefX: -Math.cos(ang) * 1.34,
      vPrefZ: -Math.sin(ang) * 1.34,
    });
  }
  const hash = new SpatialHash2D(3.0);

  // Warmup JIT
  for (let i = 0; i < 100; i++) stepCrowdORCA(agents, { dt: DT, hash });

  const benchSteps = 500;
  const t0 = performance.now();
  for (let i = 0; i < benchSteps; i++) {
    stepCrowdORCA(agents, { dt: DT, hash });
  }
  const elapsed = performance.now() - t0;
  const msPerStep = elapsed / benchSteps;

  console.log(`[4] Benchmark (200 ORCA+SF agents, ${benchSteps} steps): ${msPerStep.toFixed(3)} ms/step (limit < 1.500 ms/step)`);
  assert.ok(msPerStep < 1.5, `Expected < 1.5 ms/step, got ${msPerStep.toFixed(3)} ms/step`);
}

testCrossingBottleneck();
testSpiralTownFlowField();
testPerformance();
console.log('ALL CROWD-FLOW TESTS PASSED');
