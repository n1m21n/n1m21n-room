// Every hand-set number of the society engine, in one table, each with where it comes from. society.js reads only this.
// Rates are per year unless the name says otherwise; levels are 0..1 unless noted. Settings scale noise and hazard
// rates per pillar (vol 0 = rigid, 1 = as here, 3 = chaos); they never change the equations.
export const P = {
  clock: {
    epochMs: Date.UTC(2026, 9, 17),           // day 0, the same epoch as sim/weather.js
    startYear: 1966,                          // the town's history starts here (social/town.js seeds 1966 -> 2026)
  },
  climate: {
    // a coastal city with four seasons and a wet summer (monsoon-like) season; normalised temperature 0..1
    tMean: 0.52, tAmp: 0.24, tPeakDoy: 196,   // warmest mid-July
    anomTau: 6, anomSigma: 0.07,              // weather anomaly: OU, ~a week memory (synoptic scale)
    warmingPerYear: 0.0018,                   // slow trend (IPCC AR6: ~0.2 C / decade on a ~11 C normalised span)
    wetBase: 0.12, wetPeak: 0.62, wetDoy: 215, wetWidth: 48,   // daily rain chance: dry base + a wet-season bump (Gaussian)
    droughtTau: 75,                           // days: rain deficit memory (SPI-3 is a 3-month window)
    // natural hazards: Poisson rates per year, gated by season; severity = truncated Pareto (heavy tail, alpha 1.5)
    hazards: {
      flood:     { rate: 0.35, season: 'wet',  dur: [3, 12],  econ: 0.020, food: 0.10, homes: 0.10 },
      cyclone:   { rate: 0.12, season: 'late', dur: [2, 5],   econ: 0.030, food: 0.08, homes: 0.16 },
      heatwave:  { rate: 0.40, season: 'hot',  dur: [4, 14],  econ: 0.008, food: 0.06, homes: 0 },
      quake:     { rate: 0.02, season: 'any',  dur: [1, 3],   econ: 0.050, food: 0.04, homes: 0.30 },
      epidemic:  { rate: 0.03, season: 'any',  dur: [40, 160], econ: 0.030, food: 0.03, homes: 0 },
    },
    paretoAlpha: 1.5, sevScale: 0.18,
  },
  econ: {
    // business cycle: Hamilton (1989) two-regime switching; output gap y mean-reverts to the regime's drift
    kappa: 1.6, muBoom: 0.012, muBust: -0.035, sigmaY: 0.022,
    boomToBust: 0.11, bustToBoom: 0.9,        // ~9-year expansions, ~1-year recessions (NBER post-war averages)
    // Minsky: leverage builds in a boom; crash hazard grows exponentially with it
    levUp: 0.07, levDown: 0.3, crashBase: 0.015, crashK: 7, crashAt: 0.72,
    okun: 0.5, uStar: 0.06,                   // Okun's law: 1 point of output gap ~ 0.5 point unemployment
    phillips: 0.3, piStar: 0.03, expectLearn: 0.6,   // adaptive expectations Phillips curve
    taylorPi: 0.5, taylorY: 0.5, rStar: 0.02, rateBite: 0.35,   // Taylor (1993) rule and its bite on demand
    growth: 0.015,                            // trend productivity growth in peace
    taxRate: 0.21, spendBase: 0.19, reliefCost: 0.6, warCost: 0.08, benefit: 0.25,
    consolidate: 0.25, debtTarget: 0.8,       // fiscal rule: taxes rise when debt is above target
  },
  trade: {
    openBase: 0.6, openPeace: 0.15, disruptTau: 0.35, flowToY: 0.03,
  },
  social: {
    trustTau: 3, crimeTau: 0.6, cohesionTau: 0.4,
    // Becker (1968) crime: rises with unemployment and inequality, falls with trust and legitimacy
    crime0: 0.04, crimeU: 0.6, crimeG: 0.25, crimeTrust: 0.15, crimeLegit: 0.05,
    festivals: [[1, 'new year'], [80, 'spring fair'], [172, 'longest day'], [287, 'harvest fair'], [355, 'winter lights']],
  },
  agents: {
    n: 240, hoods: 8,
    // Deffuant (2000) bounded confidence, Schelling (1971) relocation
    eps: 0.32, mu: 0.25, homophily: 0.6, tolerance: 0.42, mediaSigma: 0.03,
    // Pluchino, Biondo & Rapisarda (2018) talent vs luck: events double or halve; here a gentler 1.4x, ~1 per year each
    talentMean: 0.6, talentSd: 0.1, luckRate: 0.9, luckMul: 1.4,
    jobLoseBase: 0.12, wageShare: 1, livingCost: 0.85,
    // hedonic adaptation (Brickman 1978; Frederick & Loewenstein 1999): expectations chase experience
    adaptTau: 1.5, lossAversion: 2.0,         // Kahneman & Tversky (1979)
    helplessK: 0.35, growthK: 0.25,           // Seligman learned helplessness; Tedeschi & Calhoun post-traumatic growth
    alloTau: 2.5,                             // McEwen allostatic load: years to recover
  },
  politics: {
    // Turchin structural-demographic theory: PSI = MMP x EMP x SFD (normalised here so ~0.15 is ordinary times)
    psiNorm: 0.12, legitTau: 2.5, warMemoryTau: 25,   // a generation forgets (fathers-and-sons ~50-year cycle)
    rate: {                                   // regime switches per year at PSI = 1 (scaled by state below)
      peaceToTension: 0.5, tensionToPeace: 1.2, tensionToUnrest: 2.0, unrestToTension: 1.4,
      unrestToWar: 2.5, warToRecovery: 0.55, recoveryToPeace: 0.8, recoveryToWar: 0.12, externalWar: 0.015,
    },
    warShockY: 0.10, warDeath: 0.0006,        // weekly death risk per citizen in war
    leveler: 0.012,                            // Scheidel: war, collapse and plague level wealth (top share lost / week)
  },
  mind: {
    // how macro conditions reach a person: appraisal (Lazarus 1984) = threat x (1 - coping)
    threatW: { econ: 0.35, politics: 0.35, disaster: 0.3 },
  },
};
