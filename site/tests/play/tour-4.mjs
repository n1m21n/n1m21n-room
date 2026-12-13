// a quarter of the tour (tour.mjs --part=4/4): its stills fit in its job log, where a cloud session can read them
process.env.TOUR_PART = '4/4';
await import('./tour.mjs');
