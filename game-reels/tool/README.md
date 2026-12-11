# Gameplay reel recorder

Records 4:3 gameplay clips from the real game: the player camera with the HUD on, the camera swinging round, and
walks, jogs, stops and turns. He stops when he arrives or is blocked, so he never pushes into walls. Every frame is
stepped and captured, so the clips play smoothly whatever the laptop's speed.

The live copy is `site/tests/play/reel-play.mjs`; this folder holds a backup of it.

Run it from the `site/` folder:

    node tests/play/reel-play.mjs --only=grocer,council,rush

Scenes: grocer, council, dogs, rush, night (each about 11-17 s).
Output: build-cache/reel/play-<scene>.mp4, plus a -phone.mp4 copy under 30 MB.

It runs its own dev server with file watching turned off, so other sessions' edits don't reload the page mid-clip.
To add a scene, add a walkin(...) block (a walk-in site: the street, a cut, then the room) or a street(...) block, as a
list of [seconds, keys held, camera swing rad/s | a waypoint name].
