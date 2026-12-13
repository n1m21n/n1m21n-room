// the tour of a few buildings only (TOUR_ONLY): for seeing a change to them without the whole tour. Edit the list.
process.env.TOUR_ONLY ||= 'post office;police station;bus stand;library';
await import('./tour.mjs');
