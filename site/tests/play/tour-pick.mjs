// the tour of a few buildings only (TOUR_ONLY): for seeing a change to them without the whole tour. Edit the list.
process.env.TOUR_ONLY ||= 'railway station;water works;library;police station;telephone exchange';
await import('./tour.mjs');
