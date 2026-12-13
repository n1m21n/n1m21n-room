// the tour of a few buildings only (TOUR_ONLY): for seeing a change to them without the whole tour. Edit the list.
process.env.TOUR_ONLY ||= 'post office;bus stand;municipal council;pool, gym and indoor hall';
await import('./tour.mjs');
