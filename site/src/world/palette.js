// Seeded colour schemes in the riso palette. A scheme is what one room (or one building) is painted with: walls,
// floor, trim, two accents, fabric, wood, metal. Kits never name a hex: they ask the scheme for a slot, so re-seeding
// a room re-paints every item in it together and the whole thing stays in one family.
import { PAL } from '../textures.js';

// wall paints: light, slightly dusty pastels that hold up under the indigo shade
export const WALLS = ['#F1E9D2', '#FBF8E8', '#D4CEF0', '#C6E6DE', '#F4C9B8', '#F1E6B2', '#BFD0F4', '#F2BFD6', '#A9E0D2',
  '#D9C9F2', '#F7D9A8', '#E3EFC9', '#F6D3E2', '#CFE3F7', '#EADBC8'];
// strong riso inks for accents (doors, upholstery, appliances, signs)
export const INKS = [PAL.red, PAL.mag, PAL.blue, PAL.teal, PAL.orange, PAL.green, PAL.violet, PAL.spiral, '#7FA6FF', '#FF8FB1', '#2E3BDB'];
// woods, light to dark
export const WOODS = ['#E2B07A', '#D49A62', '#C8553D', '#A8673F', '#8A4A2E', '#6B3A26', '#F0CFA0'];
// fabrics: muted + strong
export const FABRICS = ['#3A49C9', '#E0368F', '#3FC1B0', '#F2643A', '#5A22B8', '#2E9E5B', '#F6E27A', '#B8B5F0', '#8A1F3D', '#1B6B45', '#F7A39F', '#2A1A9E'];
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
  if (style === 'warm') { accent = r.pick([PAL.red, PAL.orange, PAL.mag, PAL.spiral]); wood = r.pick(WOODS.slice(0, 4)); }
  if (style === 'cool') { accent = r.pick([PAL.blue, PAL.teal, PAL.violet, '#7FA6FF']); fabric = r.pick(['#3A49C9', '#3FC1B0', '#5A22B8', '#2A1A9E', '#B8B5F0']); }
  if (style === 'calm') { fabric = r.pick(['#B8B5F0', '#9FC9C0', '#F7A39F', '#E2B07A', '#C9C2B0', fabric]); }
  return {
    style, wall, wall2: pick(WALLS.filter(c => c !== wall)), floor, trim: r.chance(0.7) ? PAL.white : pick(INKS),
    accent, accent2, fabric, fabric2: pick(FABRICS), wood, wood2: pick(WOODS), metal: pick(METALS),
    white: PAL.white, ink: PAL.ink, plant: r.pick([PAL.green, PAL.greenD, '#5FBF7A']), pot: r.pick([PAL.orange, PAL.white, PAL.teal, '#C8553D', PAL.mag]),
  };
}
