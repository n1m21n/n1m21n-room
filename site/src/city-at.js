// Where the city lane is, without loading it: the room needs only this until he actually goes there (city.js builds it).
export const CITY = { x: 18, z: 40, w: 36, d: 32 };
export const CITY_ENTRY = { x: CITY.x, z: CITY.z + 8.5, heading: Math.PI };
export const inCity = p => Math.abs(p.x - CITY.x) <= CITY.w / 2 && Math.abs(p.z - CITY.z) <= CITY.d / 2;
