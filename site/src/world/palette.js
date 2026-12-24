// Seeded colour schemes in the riso palette. A scheme is what one room (or one building) is painted with: walls,
// floor, trim, two accents, fabric, wood, metal. Kits never name a hex: they ask the scheme for a slot, so re-seeding
// a room re-paints every item in it together and the whole thing stays in one family.
import { PAL } from '../textures.js';

// wall paints: light, slightly dusty pastels that hold up under the indigo shade
export const WALLS = ['#ECE6D4', '#F4F1E4', '#D3CFE0', '#C9DDD4', '#E9CBBB', '#E9E0BC', '#C3CEE2', '#E5C6D0', '#B7D6CA',
  '#D4CADF', '#EBD6B2', '#DCE5C9', '#ECD5D9', '#CEDCE6', '#E3D7C6'];
// faded riso inks for accents (doors, upholstery, appliances, signs)
export const INKS = ['#C9555A', '#B85C8A', '#4A5DA8', '#5FA9A0', '#D07F52', '#55906A', '#6E5594', '#DCC877', '#8CA5D0', '#DD98A8', '#3F4E99'];
// woods, light to dark
export const WOODS = ['#E2B07A', '#D49A62', '#C8553D', '#A8673F', '#8A4A2E', '#6B3A26', '#F0CFA0'];
// fabrics: muted + strong
export const FABRICS = ['#5563A6', '#BC628F', '#66AFA4', '#D27F5C', '#6A4C93', '#57906C', '#E3D393', '#B9B6D8', '#853A50', '#3C6A52', '#E6ACA6', '#423A80'];
// metals / appliance whites
export const METALS = ['#C9CCD6', '#2A2A35', '#FBF8E8', '#9AA3B5', '#3A3550'];
export const FLOORS = ['#C8553D', '#D49A62', '#E2B07A', '#B8B5F0', '#9FC9C0', '#F1E9D2', '#C9C2B0', '#8E86B8', '#E8C6A0'];

// one scheme per seed: (rng) -> slots
export function scheme(r, style = r.weighted({ calm: 3, bold: 2, mono: 1, warm: 2, cool: 2 })) {
  const pick = a => r.pick(a);
  const wall = pick(WALLS);
  let accent = pick(INKS), accent2 = pick(INKS.filter(c => c !== accent));
  let fabric = pick(FABRICS), wood = pick(WOODS), floor = pick(FLOORS);
  if (style === 'mono') { accent2 = accent; fabric = accent; }
  if (style === 'warm') { accent = r.pick(['#C9555A', '#D07F52', '#B85C8A', '#DCC877']); wood = r.pick(WOODS.slice(0, 4)); }
  if (style === 'cool') { accent = r.pick(['#4A5DA8', '#5FA9A0', '#6E5594', '#8CA5D0']); fabric = r.pick(['#5563A6', '#66AFA4', '#6A4C93', '#423A80', '#B9B6D8']); }
  if (style === 'calm') { fabric = r.pick(['#B8B5F0', '#9FC9C0', '#F7A39F', '#E2B07A', '#C9C2B0', fabric]); }
  return {
    style, wall, wall2: pick(WALLS.filter(c => c !== wall)), floor, trim: r.chance(0.7) ? PAL.white : pick(INKS),
    accent, accent2, fabric, fabric2: pick(FABRICS), wood, wood2: pick(WOODS), metal: pick(METALS),
    white: PAL.white, ink: PAL.ink, plant: r.pick([PAL.green, PAL.greenD, '#5FBF7A']), pot: r.pick([PAL.orange, PAL.white, PAL.teal, '#C8553D', PAL.mag]),
  };
}
