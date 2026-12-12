// The ambient generator of Infinite's web demo (https://infinitedevices.org/piano/, website/piano/ambient-engine.js, MIT):
// its in-memory channel synthesis (rain, vinyl, pebbles, waterfall, thunder, noise, crickets, leaves, fire, water_drops, cafe,
// soothing), taken from `ProceduralSynth` unchanged except for ONE edit: every Math.random() is a seeded `rand` argument, so one
// seed gives one buffer (the original draws a new one each call). Everything else (the loop length, the sample-by-sample
// synthesis, the channel recipes) is Infinite's. The demo's Space Bus and tone filter are in the game's own graph instead
// (beds.js filters, the room send).
// Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
  const ProceduralSynth = {
  generateNoiseBuffer: function (ctx, type, duration, rand) {
    duration = duration || 2.0;
    var sr = ctx.sampleRate;
    var len = Math.floor(sr * duration);
    var buffer = ctx.createBuffer(2, len, sr);
    var left = buffer.getChannelData(0);
    var right = buffer.getChannelData(1);

    type = (type || 'velvet').toLowerCase();

    if (type === 'white') {
      for (var i = 0; i < len; i++) {
        left[i] = (rand() * 2 - 1) * 0.5;
        right[i] = (rand() * 2 - 1) * 0.5;
      }
    } else if (type === 'pink') {
      // Voss-McCartney pink noise approximation
      var b0_l = 0, b1_l = 0, b2_l = 0, b3_l = 0, b4_l = 0, b5_l = 0, b6_l = 0;
      var b0_r = 0, b1_r = 0, b2_r = 0, b3_r = 0, b4_r = 0, b5_r = 0, b6_r = 0;
      for (var p = 0; p < len; p++) {
        var white_l = rand() * 2 - 1;
        b0_l = 0.99886 * b0_l + white_l * 0.0555179;
        b1_l = 0.99332 * b1_l + white_l * 0.0750759;
        b2_l = 0.96900 * b2_l + white_l * 0.1538520;
        b3_l = 0.86650 * b3_l + white_l * 0.3104856;
        b4_l = 0.55000 * b4_l + white_l * 0.5329522;
        b5_l = -0.7616 * b5_l - white_l * 0.0168980;
        left[p] = (b0_l + b1_l + b2_l + b3_l + b4_l + b5_l + b6_l + white_l * 0.5362) * 0.11;
        b6_l = white_l * 0.115926;

        var white_r = rand() * 2 - 1;
        b0_r = 0.99886 * b0_r + white_r * 0.0555179;
        b1_r = 0.99332 * b1_r + white_r * 0.0750759;
        b2_r = 0.96900 * b2_r + white_r * 0.1538520;
        b3_r = 0.86650 * b3_r + white_r * 0.3104856;
        b4_r = 0.55000 * b4_r + white_r * 0.5329522;
        b5_r = -0.7616 * b5_r - white_r * 0.0168980;
        right[p] = (b0_r + b1_r + b2_r + b3_r + b4_r + b5_r + b6_r + white_r * 0.5362) * 0.11;
        b6_r = white_r * 0.115926;
      }
    } else if (type === 'brown') {
      var lastOut_l = 0.0;
      var lastOut_r = 0.0;
      for (var b = 0; b < len; b++) {
        var w_l = rand() * 2 - 1;
        lastOut_l = (lastOut_l + (0.02 * w_l)) / 1.02;
        left[b] = lastOut_l * 2.8;

        var w_r = rand() * 2 - 1;
        lastOut_r = (lastOut_r + (0.02 * w_r)) / 1.02;
        right[b] = lastOut_r * 2.8;
      }
    } else {
      // 'velvet' noise: sparse random bipolar pulses smoothed by gentle decay
      for (var v = 0; v < len; v++) {
        if (rand() < 0.035) {
          var sign = rand() < 0.5 ? -1 : 1;
          var amp = (0.2 + rand() * 0.8) * sign * 0.45;
          left[v] = amp;
          right[v] = amp * (0.8 + rand() * 0.4);
        } else {
          left[v] = left[Math.max(0, v - 1)] * 0.88;
          right[v] = right[Math.max(0, v - 1)] * 0.88;
        }
      }
    }
    return buffer;
  },

  generateChannelBuffer: function (ctx, id, rand) {
    var sr = ctx.sampleRate;
    var duration = (id === 'pebbles' || id === 'soothing' || id === 'thunder') ? 3.0 : 2.0;
    var len = Math.floor(sr * duration);
    var buffer = ctx.createBuffer(2, len, sr);
    var left = buffer.getChannelData(0);
    var right = buffer.getChannelData(1);

    if (id === 'noise') {
      return this.generateNoiseBuffer(ctx, 'velvet', duration, rand);
    }

    var i, t, amp, pan, pos, decay;
    if (id === 'rain') {
      // Rain bed + micro-droplets
      for (i = 0; i < len; i++) {
        var w = (rand() * 2 - 1) * 0.25;
        left[i] = w;
        right[i] = (rand() * 2 - 1) * 0.25;
        if (rand() < 0.008) {
          amp = (rand() * 0.7 + 0.3);
          left[i] += amp;
          right[i] += amp * (rand() * 0.8 + 0.2);
        }
      }
    } else if (id === 'vinyl') {
      // Low rumble + Poisson crackles
      for (i = 0; i < len; i++) {
        t = i / sr;
        var rum = Math.sin(2 * Math.PI * 60 * t) * 0.08 + (rand() * 2 - 1) * 0.04;
        left[i] = rum;
        right[i] = rum;
        if (rand() < 0.002) {
          amp = (rand() * 0.8 + 0.2) * (rand() < 0.5 ? -1 : 1);
          left[i] += amp;
          right[i] += amp * 0.7;
        }
      }
    } else if (id === 'pebbles') {
      // Wave surge & receding pebble granulations
      for (i = 0; i < len; i++) {
        t = i / sr;
        var wave = Math.sin(2 * Math.PI * (t / duration)) * 0.5 + 0.5;
        var surf = (rand() * 2 - 1) * wave * 0.3;
        left[i] = surf;
        right[i] = surf;
        if (wave > 0.4 && rand() < 0.015) {
          amp = rand() * 0.5;
          left[i] += amp;
          right[i] += amp * rand();
        }
      }
    } else if (id === 'waterfall') {
      // Broad cascade turbulence
      for (i = 0; i < len; i++) {
        left[i] = (rand() * 2 - 1) * 0.45;
        right[i] = (rand() * 2 - 1) * 0.45;
      }
    } else if (id === 'thunder') {
      // Deep sub-bass rumbles
      var lastT = 0;
      for (i = 0; i < len; i++) {
        t = i / sr;
        var sub = Math.sin(2 * Math.PI * 45 * t) * 0.25 + Math.sin(2 * Math.PI * 68 * t) * 0.15;
        lastT = (lastT + (rand() * 2 - 1) * 0.05) / 1.01;
        var thunder = (sub + lastT) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.3 * t));
        left[i] = thunder;
        right[i] = thunder * 0.95;
      }
    } else if (id === 'crickets') {
      // Pulsed high cricket chirps
      for (i = 0; i < len; i++) {
        t = i / sr;
        var chirpPulse = Math.sin(2 * Math.PI * 35 * t);
        var gate = chirpPulse > 0.7 ? 1.0 : 0.0;
        var carrier = Math.sin(2 * Math.PI * 4700 * t) * 0.35 * gate;
        left[i] = carrier;
        right[i] = carrier * 0.8;
      }
    } else if (id === 'leaves') {
      // Forest wind & rustling bursts
      for (i = 0; i < len; i++) {
        t = i / sr;
        var wind = (rand() * 2 - 1) * (0.2 + 0.15 * Math.sin(2 * Math.PI * 0.5 * t));
        left[i] = wind;
        right[i] = wind;
        if (rand() < 0.006) {
          left[i] += rand() * 0.4;
          right[i] += rand() * 0.4;
        }
      }
    } else if (id === 'fire') {
      // Campfire low roar & wood pops
      for (i = 0; i < len; i++) {
        var flame = (rand() * 2 - 1) * 0.15;
        left[i] = flame;
        right[i] = flame;
        if (rand() < 0.004) {
          amp = rand() * 0.8 + 0.2;
          left[i] += amp;
          right[i] += amp * 0.6;
        }
      }
    } else if (id === 'water_drops') {
      // Bubble chirp drips
      for (i = 0; i < len; i++) {
        left[i] = (rand() * 2 - 1) * 0.04;
        right[i] = (rand() * 2 - 1) * 0.04;
      }
      var dropTimes = [0.2, 0.7, 1.1, 1.6];
      for (var d = 0; d < dropTimes.length; d++) {
        pos = Math.floor(dropTimes[d] * sr);
        var freq = 600 + d * 350;
        for (var k = 0; k < 1200 && pos + k < len; k++) {
          decay = Math.exp(-k / 250);
          var ping = Math.sin(2 * Math.PI * freq * (k / sr)) * decay * 0.45;
          left[pos + k] += ping;
          right[pos + k] += ping * 0.85;
        }
      }
    } else if (id === 'cafe') {
      // Distant murmur & soft cup clinks
      for (i = 0; i < len; i++) {
        t = i / sr;
        var murmur = (rand() * 2 - 1) * 0.12 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 3.0 * t));
        left[i] = murmur;
        right[i] = murmur;
      }
      // Ceramic clink
      pos = Math.floor(1.2 * sr);
      for (var c = 0; c < 1800 && pos + c < len; c++) {
        decay = Math.exp(-c / 350);
        var clink = (Math.sin(2 * Math.PI * 3200 * (c / sr)) + Math.sin(2 * Math.PI * 4600 * (c / sr)) * 0.4) * decay * 0.35;
        left[pos + c] += clink;
        right[pos + c] += clink * 0.5;
      }
    } else if (id === 'soothing') {
      // Tibetan bowl chord + ocean breathing
      for (i = 0; i < len; i++) {
        t = i / sr;
        var bowl = (
          Math.sin(2 * Math.PI * 216.0 * t) * 0.35 * (1 + 0.1 * Math.sin(2 * Math.PI * 1.1 * t)) +
          Math.sin(2 * Math.PI * 583.2 * t) * 0.15 +
          Math.sin(2 * Math.PI * 1080.0 * t) * 0.08
        );
        var sea = Math.sin(2 * Math.PI * (t / duration)) * 0.15;
        left[i] = bowl + sea;
        right[i] = bowl * 0.95 + sea;
      }
    }

    return buffer;
  }
};

export const CHANNELS = ['rain', 'vinyl', 'pebbles', 'waterfall', 'thunder', 'noise', 'crickets', 'leaves', 'fire', 'water_drops', 'cafe', 'soothing'];
// one stereo AudioBuffer (2 or 3 s) from Infinite's generator; `rate` lets a caller ask for a lighter sample rate
export function generateChannel(ctx, id, rand, rate = 0) {
  const c = rate ? { sampleRate: rate, createBuffer: (n, l, sr) => ctx.createBuffer(n, l, sr) } : ctx;
  return ProceduralSynth.generateChannelBuffer(c, id, rand);
}
export function generateNoise(ctx, type, seconds, rand) { return ProceduralSynth.generateNoiseBuffer(ctx, type, seconds, rand); }
