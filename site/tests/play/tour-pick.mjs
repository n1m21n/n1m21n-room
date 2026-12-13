// the tour of a few buildings only (TOUR_ONLY): for seeing a change to them without the whole tour. Edit the list.
process.env.TOUR_ONLY ||= 'cinema;interstate bus stand;hotel;telephone exchange;water works';
await import('./tour.mjs');
