// a quarter of the tour (tour.mjs --part=3/4): its stills fit in its job log, where a cloud session can read them
process.env.TOUR_PART = '3/4';
await import('./tour.mjs');
