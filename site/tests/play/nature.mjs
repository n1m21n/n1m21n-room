// the nature checks alone (GitHub runs a gate by its file name, with no arguments)
process.argv.push('--only=nature', '--verbose');
await import('./systems.mjs');
