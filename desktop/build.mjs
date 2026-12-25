// Builds the Mac app from the built site.   node desktop/build.mjs [--zip]      (run `npm run build` in site/ first)
// Stages only what the game loads. The website's background playlist is other artists' music, so the app carries the owner's released album instead.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
const HERE = import.meta.dirname, DIST = path.join(HERE, '../site/dist'), OUT = path.join(HERE, 'dist'), APP = path.join(OUT, 'n1m21n world.app'), C = path.join(APP, 'Contents'), GAME = path.join(C, 'Resources/game');
const ALBUM = 'naraka', VERSION = '0.1.0';
const run = (c, a) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
if (!fs.existsSync(path.join(DIST, 'world.html'))) throw Error('no built site: run `npm run build` in site/ first');
fs.rmSync(APP, { recursive: true, force: true }); fs.mkdirSync(GAME, { recursive: true }); fs.mkdirSync(path.join(C, 'MacOS'), { recursive: true });
const cp = (from, to = from) => fs.cpSync(path.join(DIST, from), path.join(GAME, to), { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
for (const f of ['world.html', 'world', 'assets', 'settled-town.bin.gz', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', ...['man', 'midi', 'sfx', 'foley', 'amb', 'instruments', 'slices', 'gen'].map(d => `media/${d}`)]) cp(f);
fs.copyFileSync(path.join(HERE, 'check.html'), path.join(GAME, 'check.html'));
// the album as the player's list
const J = JSON.parse(fs.readFileSync(path.join(DIST, 'data/music.json'), 'utf8')), al = J.albums.find(a => a.id === ALBUM);
fs.mkdirSync(path.join(GAME, 'media/playlist'), { recursive: true });
fs.writeFileSync(path.join(GAME, 'media/playlist/list.json'), JSON.stringify(al.tracks.map(t => { const file = path.basename(t.src); cp(t.src, `media/playlist/${file}`); return { file, title: t.title, artist: J.artist.name }; }), null, 1));
// every fixed path the game's code names must be aboard
const miss = new Set(), js = fs.readdirSync(path.join(GAME, 'assets')).filter(f => f.endsWith('.js') && !f.startsWith('main-'));
for (const f of js) for (const m of fs.readFileSync(path.join(GAME, 'assets', f), 'utf8').matchAll(/["'`](\/(?:media|world|assets|data|sim)\/[\w./-]+\.\w+)["'`]/g)) if (!fs.existsSync(path.join(GAME, m[1]))) miss.add(`${m[1]} (${f})`);
if (miss.size) throw Error('the game asks for files the app does not carry:\n' + [...miss].join('\n'));
// icon
const set = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'icon-')), 'i.iconset'); fs.mkdirSync(set);
for (const s of [16, 32, 128, 256, 512]) for (const k of [1, 2]) run('sips', ['-s', 'format', 'png', '-z', `${s * k}`, `${s * k}`, path.join(HERE, 'icon.png'), '--out', path.join(set, `icon_${s}x${s}${k > 1 ? '@2x' : ''}.png`)]);
run('iconutil', ['-c', 'icns', set, '-o', path.join(C, 'Resources/icon.icns')]);
fs.writeFileSync(path.join(C, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
${Object.entries({ CFBundleName: 'n1m21n world', CFBundleDisplayName: 'n1m21n world', CFBundleIdentifier: 'org.infinitedevices.n1m21n-world', CFBundleExecutable: 'n1m21n-world', CFBundleIconFile: 'icon', CFBundlePackageType: 'APPL', CFBundleShortVersionString: VERSION, CFBundleVersion: VERSION, LSMinimumSystemVersion: '13.3', LSApplicationCategoryType: 'public.app-category.simulation-games' }).map(([k, v]) => `<key>${k}</key><string>${v}</string>`).join('\n')}
<key>NSHighResolutionCapable</key><true/><key>LSSupportsGameMode</key><true/><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>`);
// one binary for Apple silicon and Intel
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bin-')), bins = ['arm64', 'x86_64'].map(a => { const o = path.join(tmp, a); run('swiftc', ['-O', '-swift-version', '5', '-module-cache-path', path.join(tmp, 'mc'), '-target', `${a}-apple-macos13.3`, path.join(HERE, 'main.swift'), '-o', o]); return o; });
run('lipo', ['-create', ...bins, '-output', path.join(C, 'MacOS/n1m21n-world')]);
run('codesign', ['--force', '--sign', '-', APP]);
console.log(APP, run('du', ['-sh', APP]).split('\t')[0], run('lipo', ['-archs', path.join(C, 'MacOS/n1m21n-world')]).trim());
if (process.argv.includes('--zip')) { const z = path.join(OUT, `n1m21n-world-${VERSION}-mac.zip`); fs.rmSync(z, { force: true }); run('ditto', ['-c', '-k', '--keepParent', APP, z]); console.log(z, run('du', ['-h', z]).split('\t')[0]); }
