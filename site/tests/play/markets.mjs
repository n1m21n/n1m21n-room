// the grocer checks alone (GitHub runs a gate by its file name, with no arguments)
process.argv.push('--only=markets', '--verbose');
await import('./systems.mjs');
