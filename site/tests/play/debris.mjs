// the crash-heap check alone (GitHub runs a gate by its file name, with no arguments)
process.argv.push('--only=debris', '--verbose');
await import('./systems.mjs');
