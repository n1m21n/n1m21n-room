// the tour of a few buildings only (TOUR_ONLY): for seeing a change to them without the whole tour. Edit the list.
process.env.TOUR_ONLY ||= 'police station;municipal library;post office;district office;fire station;primary school';
await import('./tour.mjs');
