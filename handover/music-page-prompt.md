Build naman.infinitedevices.org/music: my own music service and the official home of my catalogue.
Project: ~/music videos/n1m21n-room (site/ is Vite; data in site/public/data/music.json; tools in tools/).

Why: I expect many artists and listeners to run their own music apps, people to collect and
download music again, and AI agents to find artists on people's behalf. Every song must be
playable, downloadable and understandable by both people and machines.

WHERE THINGS STAND (check before relying on it)
- 21 releases, 173 tracks in music.json.
- Naraka is added locally but not committed or deployed. 7 tracks are the official release
  (Antaryami, Sitaara, Mar Gya Hu, Gehraai, Yahi Hu Mai, Katal, Khatam; awaiting TuneCore
  approval). neend, aahat, saans and dhuaan are website and Bandcamp only, by choice. Mark that
  difference in the data and do not report them as missing.
- Metadata already collected, in handover/metadata/: albums_metadata.csv, tracks_metadata.csv,
  tunecore_releases.json. 136 ISRCs, 15 UPCs, label, language, genres, store and original dates,
  Apple copyright lines and track links, Bandcamp tags and licence. None of it is on the site yet.
  tools/metadata_sheet.py rebuilds the CSVs (it reads from build-cache/).
- "Too Late?" and "Oh My Love, Halley" (Naked Space) are feat. Punya; the site does not say so.
- Not found anywhere I looked: composer and lyricist credits, lyrics. 37 tracks have no ISRC.
- The site's "released" date is the original release date. Keep it; store date is a separate field.
- Masters for Naraka are in ~/Downloads/masters. Find out which other tracks have masters.
- Audio on the site is 128k AAC and files carry no tags.

LOOK
Same branding and UI/UX language as the existing site. A vinyl collection you can flip through
(crate, sleeve, record on a turntable), grown from the mini player we already have. It should
feel close to a full browser for my music.
Each album page has its own theme taken from its cover: palette, background, type accents,
motion and record/label art. Layout and controls stay the same across albums, text stays
readable, and the player takes the theme of the album that is playing.

PLAYER
Play/pause, next/previous, seek with waveform, volume, shuffle (track, album, all), repeat,
queue, search, filter and sort, keyboard and lock-screen controls, playback that continues while
browsing, remembers where I was, works on mobile.

DOWNLOADS
Every track as MP3 (320k, made from masters; list any track with no master instead of upscaling
silently), plus a whole-album zip. Embed ID3 tags and cover art, including ISRC where there is one.
Check hosting size and bandwidth limits before choosing where the files live.

DISCOVERY
A static, crawlable page for every album and track with its own URL, schema.org MusicAlbum and
MusicRecording data (with isrcCode and gtin for UPC), social preview and sitemap entry. Update
llms.txt, feeds and a documented JSON catalogue so an agent can search, understand, play,
download and credit me.

METADATA
One source of truth per track: title, artist, featured artists, album, number, original date,
store date, genre, duration, ISRC, UPC, label, copyright line, credits, lyrics, language, mood,
BPM, key, story, AI use, licence, links, official or extra. Bring in the collected data with a
repeatable script, not by hand. Never invent a value. Give me a sheet of the blanks to fill.
Measured values such as BPM and key are marked as estimates. Plain factual descriptions, no
"cult" or "renowned".

PLAN FIRST
Before writing site code, give me a plan and wait for my OK. The plan covers:
1. How the collected metadata goes into the data model, and how future releases get theirs.
2. What conflicts or looks wrong, with your recommendation. At least: Species is filed as Rock,
   Water Computer and It's Alchemy as Instrumental, language "English" on instrumental albums.
3. Download licence: Bandcamp currently says All Rights Reserved and free MP3s compete with
   Bandcamp sales. Propose options; I decide.
4. Where audio files are hosted and what it costs.
5. What a deploy would carry besides this: read NEXT_SESSION.md for undeployed work, database
   migrations and secrets.
6. A mock of the library page and two album themes.
7. Build order in a few large blocks.

RULES
Build, test and preview locally. Do not commit, push or deploy without my OK.

DONE WHEN
Every track plays and downloads with correct tags, every album and track has a page that reads
without JavaScript, structured data validates, and mobile works.
