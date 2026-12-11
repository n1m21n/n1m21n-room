// A made-up BVH for the retarget tests: CMU-style joint names, a T-pose, deliberately NOT our axes (character's left is -x,
// so he faces -z, hips 16.7 units high (root OFFSET 0, absolute position channels like CMU), 1 unit != 1 metre). Motion: raise the left arm to point forward and bend the elbow,
// turn the head, squat and travel forward.
export const GEN = { left: 'LeftArm', hipH: 16.7 };
const J = [
  // name, parent, offset
  ['Hips', null, [0, 0, 0]], ['LowerBack', 'Hips', [0, 1, 0]], ['Spine', 'LowerBack', [0, 2, 0]], ['Spine1', 'Spine', [0, 2.5, 0]],
  ['Neck', 'Spine1', [0, 3, 0]], ['Head', 'Neck', [0, 1.5, 0]],
  ['LeftShoulder', 'Spine1', [-1.2, 2.5, 0]], ['LeftArm', 'LeftShoulder', [-1.8, 0, 0]], ['LeftForeArm', 'LeftArm', [-5, 0, 0]], ['LeftHand', 'LeftForeArm', [-4, 0, 0]],
  ['RightShoulder', 'Spine1', [1.2, 2.5, 0]], ['RightArm', 'RightShoulder', [1.8, 0, 0]], ['RightForeArm', 'RightArm', [5, 0, 0]], ['RightHand', 'RightForeArm', [4, 0, 0]],
  ['LeftUpLeg', 'Hips', [-1.8, -0.5, 0]], ['LeftLeg', 'LeftUpLeg', [0, -7.5, 0]], ['LeftFoot', 'LeftLeg', [0, -7.5, 0]], ['LeftToeBase', 'LeftFoot', [0, -1, 2.5]],
  ['RightUpLeg', 'Hips', [1.8, -0.5, 0]], ['RightLeg', 'RightUpLeg', [0, -7.5, 0]], ['RightFoot', 'RightLeg', [0, -7.5, 0]], ['RightToeBase', 'RightFoot', [0, -1, 2.5]],
];
// per frame channel values by joint: Hips 6 (pos xyz, rot Z X Y), others 3 (Z X Y)
export function makeBVH({ frames = 31, fps = 60, yaw0 = 0 } = {}) {
  const th = yaw0 * Math.PI / 180;
  const kids = n => J.filter(j => j[1] === n);
  const lines = ['HIERARCHY'];
  const walk = (name, ind) => {
    const j = J.find(x => x[0] === name), pad = '  '.repeat(ind);
    lines.push(`${pad}${ind === 0 ? 'ROOT' : 'JOINT'} ${name}`, `${pad}{`, `${pad}  OFFSET ${j[2].join(' ')}`);
    lines.push(`${pad}  CHANNELS ${ind === 0 ? '6 Xposition Yposition Zposition Zrotation Xrotation Yrotation' : '3 Zrotation Xrotation Yrotation'}`);
    const ks = kids(name);
    if (!ks.length) lines.push(`${pad}  End Site`, `${pad}  {`, `${pad}    OFFSET 0 -1 0`, `${pad}  }`);
    for (const k of ks) walk(k[0], ind + 1);
    lines.push(`${pad}}`);
  };
  walk('Hips', 0);
  lines.push('MOTION', `Frames: ${frames}`, `Frame Time: ${1 / fps}`);
  for (let f = 0; f < frames; f++) {
    const u = f / (frames - 1), row = [];
    for (const j of J) {
      let p = [0, 0, 0, 0, 0, 0], r = [0, 0, 0];               // Z X Y
      if (j[0] === 'Hips') p = [-6 * u * Math.sin(th), 16.7 - 3 * Math.sin(u * Math.PI), -6 * u * Math.cos(th), 0, 0, yaw0];      // squat to -3 units, travel -z (his forward) 6 units
      if (j[0] === 'LeftArm') r = [0, 0, -90 * u];             // arm along -x -> points -z (forward for this file)
      if (j[0] === 'LeftForeArm') r = [0, 0, -90 * u];         // elbow bends further the same way: forearm toward the right of the body
      if (j[0] === 'Head') r = [0, 0, 40 * u];
      row.push(...(j[0] === 'Hips' ? p : r));
    }
    lines.push(row.join(' '));
  }
  return lines.join('\n') + '\n';
}
