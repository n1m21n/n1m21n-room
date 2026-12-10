// 35 A (space -> body): how fast a body walks. Comfortable walking speed falls past sixty and steeply past eighty;
// walk times on the streets (reach.js walkHoursOf) are each person's own, so the old take longer to the clinic, to
// friends, and weigh those walks more (clinic.js).
//   gaitOf(age, sex) -> metres a second
// [lit] Bohannon & Williams Andrews 2011 (Physiotherapy 97:182, meta-analysis of 41 studies): comfortable gait speed by
// decade from the 20s, men / women, m/s. Under twenty: the twenties' speed (a child walks with a grown-up)
export const GAIT = {
  m: [1.36, 1.43, 1.43, 1.43, 1.34, 1.26, 0.97],
  f: [1.34, 1.34, 1.39, 1.40, 1.30, 1.27, 0.94],
};
export function gaitOf(age, sex) {
  const t = GAIT[sex === 'f' ? 'f' : 'm'], k = Math.max(0, Math.min(t.length - 1, Math.floor((age - 20) / 10)));
  return t[k];
}
