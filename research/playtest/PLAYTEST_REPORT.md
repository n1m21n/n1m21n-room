# Playtest report: final

8 shard(s), 329 bot-minutes, seed 1, hours 11, rain off/on. GL: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver).

**95 problems**: 4 blockers, 57 major, 34 minor.

## Picture review

I looked at every still from the run (82 buildings, the street-wall bumps, rides, map edges, seven hours of the day dry and wet) and held each against what a player expects from a tier A+ open world (GTA V/VI, Red Dead 2, Spider-Man 2, Yakuza), while keeping the game's own riso look: flat inks, paper grain, thick outlines. Nothing below asks for realism; it asks for the things those games never let a player see.

**1. Every public interior is the same office.** The library, cinema lobby, police station, hill shrine, community hall, telephone exchange, fire station, bus depot, goods yard, orphanage, women's hostel and wholesale market all show the same kit: desks with stacked files, a cork notice board, a colour chart, a filing cabinet, "Stairs"/"Corridor"/"EXIT" signs. The fire station has no engine bay, the cinema has no ticket window or posters, the shrine reads as a clerk's room. An A+ game makes each door a different place within one glance. (stills: room-fire-station, room-goods-yard, room-bus-depot, room-women-s-hostel, room-wholesale-market-and-cold-storage)

**2. Works and yards are empty sand.** Walking into the slaughterhouse, water works and substation lots shows a flat dirt plain to the boundary wall and nothing else: no tanks, pylons, sheds, pipes, people or trucks. (room-slaughterhouse, room-water-works, room-substation)

**3. Streets empty away from the town hall.** At the market, railway station and the street he starts on, the bot counted nobody walking or driving within 80 m at 6, 9, 13, 17:30 and 20:00. The market at Friday noon is a sunny empty yard behind a wall. Around the town hall the same hours have 14-16 walkers and up to 20 vehicles (mostly motorbikes; 3 cars). (hour-market-13-rain, hours-market-*, hours-railway-station-*)

**4. The camera goes inside things.** In the town hall approach the whole frame goes black (camera inside the building's solid); in tight corridors (post office, town hall, council) the camera sits inside his head and fills the screen with hair or face; on rides the camera goes into the car roof. A+ games pull the camera in front of walls and fade the player when it gets too close. (buildings-town-hall-hero-in-solid-1, room-town-hall, room-post-office, buildings-utility-offices-ride-in-solid-*)

**5. Cars and bikes sink into props and walls.** Driving at the fire station, primary school and utility offices, the car ends half inside white and black blocks. (buildings-fire-station-ride-in-solid-3)

**6. Windows that are boards.** Police station windows are blank beige panels; school windows are flat sky-blue fills with no frame depth. Fine for riso, but they read as missing textures because the walls around them are detailed.

**7. He can stand on furniture.** He ends up on benches, dressers and counters after a jump, 0.45-0.8 m up (library, petrol pump), and staff overlap their desks in the town hall (16 times).

**8. Same faces, same clothes.** The four bus depot staff wear the same striped shirt and stand in the same pose.

**What already reads well:** the secondary school classroom, the orphanage office colours, the town hall at dusk with lit windows, street scenes with traffic around the centre (room-pool-gym-and-indoor-hall, room-office-block), and the outline and paper grain hold up in every light.

**Also found while mashing keys: the pause screen keeps drawing the whole town.** In `frame()` (src/open/main.js), a paused game still calls `comp.render(scene, camera)` every frame, the full ink-and-paper composite, behind the pause menu. On the software GPU one paused frame took up to 43 s; on a laptop or iPad it means the fan and battery run as if he were still playing. Drawing once on pause and holding that picture would fix it. (Key mashing on foot, on a motorbike and in a car otherwise left the game in control: Escape always closed what was open, pause stopped him dead, and W moved him again after.)

**Also found on the rain run: `?rain=1` only reaches the sound.** The test switch turns on rain audio but not the rain on screen (the picture follows the town's own weather), so a rain picture review needs the weather set in the town itself.

## Problems

| # | severity | kind | where | seen | what |
|---|---|---|---|---|---|
| 1 | blocker | hero-below-floor | botanical garden | 1× | his feet are 0.30 m under a floor, inside its slab |
| 2 | blocker | hero-below-floor | town hall | 1× | his feet are 0.76 m under a floor, inside its slab |
| 3 | blocker | hero-below-floor | playing field | 1× | his feet are 0.30 m under a floor, inside its slab |
| 4 | blocker | hero-below-floor | -4,-32 box 1295 at -265,-1660 | 1× | his feet are 0.47 m under a floor, inside its slab |
| 5 | major | hero-in-solid | town hall | 12× | he is standing inside a solid |
| 6 | major | camera-in-solid | library | 5× | the camera is inside a solid (0.15 m deep): the screen shows the inside of a wall or a black frame |
| 7 | major | hero-floating | petrol pump | 4× | he stands 0.80 m above the floor (he is standing on a dresser: furniture you can climb, not a hover) |
| 8 | major | ride-in-solid | primary school | 4× | his car is inside a wall |
| 9 | major | camera-in-solid | secondary school | 4× | the camera is inside a solid (0.12 m deep): the screen shows the inside of a wall or a black frame |
| 10 | major | camera-in-solid | utility offices | 4× | the camera is inside a solid (0.13 m deep): the screen shows the inside of a wall or a black frame |
| 11 | major | rain-heard-indoors | town hall | 4× | inside (townhall) the rain outside plays at 100% (shelter 0.00) |
| 12 | major | npc-buried | jetty and boatyard | 3× | in the jetty and boatyard, someone (use, boatwright) has feet 0.36 m under the floor |
| 13 | major | camera-in-solid | hill shrine | 3× | the camera is inside a solid (0.15 m deep): the screen shows the inside of a wall or a black frame |
| 14 | major | ride-in-solid | utility offices | 3× | his car is inside a wall |
| 15 | major | hero-in-solid | petrol pump | 2× | he is standing inside a solid |
| 16 | major | door-wont-let-in | primary school | 2× | the primary school is open but walking through its door (and pressing E) did not take him inside (moved 0.06 m) |
| 17 | major | door-wont-let-in | secondary school | 2× | the secondary school is open but walking through its door (and pressing E) did not take him inside (moved 0.06 m) |
| 18 | major | hero-in-solid | -4,-32 box 1295 at -265,-1660 | 2× | he is standing inside a solid |
| 19 | major | ride-through-wall | -4,-32 box 105 at -311,-1642 | 2× | motorbike at full speed went 15.51 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been t |
| 20 | major | ride-through-wall | -4,-32 box 7 at -306,-1645 | 2× | motorbike at full speed went 10.73 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been t |
| 21 | major | door-wont-let-in | sewage pumping station | 1× | the sewage pumping station is open but walking through its door (and pressing E) did not take him inside (stuck at the door) |
| 22 | major | hero-in-solid | jetty and boatyard | 1× | he is standing inside a solid |
| 23 | major | hero-in-solid | fish landing | 1× | he is standing inside a solid |
| 24 | major | ride-in-solid | goods yard | 1× | his car is inside a wall |
| 25 | major | door-wont-let-in | police outpost | 1× | the police outpost is open but walking through its door (and pressing E) did not take him inside (moved 1.64 m) |
| 26 | major | door-wont-let-in | old age home | 1× | the old age home is open but walking through its door (and pressing E) did not take him inside (moved 0.07 m) |
| 27 | major | door-wont-let-in | community hall | 1× | the community hall is open but walking through its door (and pressing E) did not take him inside (stuck at the door) |
| 28 | major | door-wont-let-in | botanical garden | 1× | the botanical garden is open but walking through its door (and pressing E) did not take him inside (moved 0.54 m) |
| 29 | major | hero-in-solid | botanical garden | 1× | he is standing inside a solid |
| 30 | major | ride-in-solid | water works | 1× | his car is inside a wall |
| 31 | major | ride-in-solid | fire station | 1× | his car is inside a wall |
| 32 | major | hero-in-solid | sewage treatment plant | 1× | he is standing inside a solid |
| 33 | major | ride-in-solid | sewage treatment plant | 1× | his car is inside a wall |
| 34 | major | door-wont-let-in | utility offices | 1× | the utility offices is open but walking through its door (and pressing E) did not take him inside (moved 4.41 m) |
| 35 | major | hero-in-solid | secondary school | 1× | he is standing inside a solid |
| 36 | major | hero-in-solid | playing field | 1× | he is standing inside a solid |
| 37 | major | hero-in-solid | 0,-35 box 747 at -13,-1793 | 1× | he is standing inside a solid |
| 38 | major | ride-through-wall | 1,-35 box 363 at 98,-1810 | 1× | hatch at full speed went 20.28 m into or past a 1,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown |
| 39 | major | ride-through-wall | 0,-35 box 703 at -17,-1794 | 1× | scooter at full speed went 128.80 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thr |
| 40 | major | ride-through-wall | 0,-35 box 873 at -18,-1805 | 1× | scooter at full speed went 86.66 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thro |
| 41 | major | hero-through-wall | 1,-35 box 314 at 109,-1818 | 1× | walk-hitch at full speed went 5.33 m into or past a 1,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been th |
| 42 | major | hero-in-solid | 0,-35 box 1182 at -18,-1825 | 1× | he is standing inside a solid |
| 43 | major | ride-through-wall | 0,-35 box 981 at -18,-1814 | 1× | scooter at full speed went 109.07 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thr |
| 44 | major | ride-through-wall | 0,-35 box 15 at 8,-1795 | 1× | scooter at full speed went 17.21 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thro |
| 45 | major | ride-through-wall | 2,-30 box 695 at 163,-1578 | 1× | motorbike at full speed went 46.38 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been th |
| 46 | major | hero-through-wall | 2,-30 box 1596 at 113,-1536 | 1× | sprint-jump at full speed went 5.93 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been t |
| 47 | major | hero-through-wall | 2,-30 box 97 at 144,-1582 | 1× | sprint-jump at full speed went 78.13 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been  |
| 48 | major | ride-stuck-on-wall | 1,-30 box 962 at 76,-1544 | 1× | after hitting a 1,-30 solid on a hatch, reversing moved it only 0.02 m in 1 s |
| 49 | major | ride-through-wall | -4,-32 box 103 at -306,-1634 | 1× | motorbike at full speed went 29.71 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been t |
| 50 | major | ride-through-wall | -4,-31 box 1025 at -267,-1608 | 1× | hatch at full speed went 62.49 m into or past a -4,-31 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been throw |
| 51 | major | ride-through-wall | -4,-32 box 1607 at -317,-1670 | 1× | motorbike at full speed went 6.53 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been th |
| 52 | major | hero-through-wall | -4,-32 box 2287 at -273,-1688 | 1× | sprint-jump at full speed went 16.55 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been |
| 53 | major | hero-through-wall | -4,-32 box 574 at -301,-1647 | 1× | walk-hitch at full speed went 14.02 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been  |
| 54 | major | hero-through-wall | -4,-32 box 1939 at -297,-1678 | 1× | walk-hitch at full speed went 7.06 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been t |
| 55 | major | camera-in-solid | -4,-32 box 1295 at -265,-1660 | 1× | the camera is inside a solid (0.16 m deep): the screen shows the inside of a wall or a black frame |
| 56 | major | ride-through-wall | -4,-32 box 2313 at -270,-1688 | 1× | scooter at full speed went 44.70 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thr |
| 57 | major | hero-through-wall | -4,-32 box 1607 at -317,-1670 | 1× | walk-hitch at full speed went 86.78 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been  |
| 58 | major | hero-through-wall | -4,-32 box 659 at -294,-1639 | 1× | sprint at full speed went 22.29 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thro |
| 59 | major | ride-through-wall | -4,-32 box 1939 at -297,-1678 | 1× | scooter at full speed went 42.49 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thr |
| 60 | major | ride-through-wall | -4,-32 box 615 at -295,-1648 | 1× | scooter at full speed went 12.28 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thr |
| 61 | major | ride-through-wall | -4,-32 box 1295 at -265,-1660 | 1× | scooter at full speed went 6.25 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thro |
| 62 | minor | npc-in-solid | town hall | 30× | in the town hall, someone (post) stands inside furniture or a wall |
| 63 | minor | no-way-out | secondary school | 3× | steering straight for the secondary school's door from inside, he did not get out in 12 s (stuck 9.7 s); a player may get lost or blocked |
| 64 | minor | no-way-out | petrol pump | 2× | steering straight for the petrol pump's door from inside, he did not get out in 12 s (moved 0.9 m); a player may get lost or blocked |
| 65 | minor | empty-street | spawn street @9 | 2× | at the spawn street at 9:00 nobody walks or drives within 80 m |
| 66 | minor | empty-street | spawn street @13 | 2× | at the spawn street at 13:00 nobody walks or drives within 80 m |
| 67 | minor | empty-street | spawn street @17.5 | 2× | at the spawn street at 17.5:00 nobody walks or drives within 80 m |
| 68 | minor | empty-street | spawn street @20 | 2× | at the spawn street at 20:00 nobody walks or drives within 80 m |
| 69 | minor | empty-street | market @9 | 2× | at the market at 9:00 nobody walks or drives within 80 m |
| 70 | minor | empty-street | market @13 | 2× | at the market at 13:00 nobody walks or drives within 80 m |
| 71 | minor | empty-street | market @17.5 | 2× | at the market at 17.5:00 nobody walks or drives within 80 m |
| 72 | minor | empty-street | market @20 | 2× | at the market at 20:00 nobody walks or drives within 80 m |
| 73 | minor | empty-street | railway station @9 | 2× | at the railway station at 9:00 nobody walks or drives within 80 m |
| 74 | minor | empty-street | railway station @13 | 2× | at the railway station at 13:00 nobody walks or drives within 80 m |
| 75 | minor | empty-street | railway station @17.5 | 2× | at the railway station at 17.5:00 nobody walks or drives within 80 m |
| 76 | minor | empty-street | railway station @20 | 2× | at the railway station at 20:00 nobody walks or drives within 80 m |
| 77 | minor | no-way-out | community hall | 1× | steering straight for the community hall's door from inside, he did not get out in 12 s (moved 2.77 m); a player may get lost or blocked |
| 78 | minor | no-way-out | women's hostel | 1× | steering straight for the women's hostel's door from inside, he did not get out in 12 s (moved 0.68 m); a player may get lost or blocked |
| 79 | minor | no-way-out | jetty and boatyard | 1× | steering straight for the jetty and boatyard's door from inside, he did not get out in 12 s (moved 1.58 m); a player may get lost or blocked |
| 80 | minor | no-way-out | fish landing | 1× | steering straight for the fish landing's door from inside, he did not get out in 12 s (moved 0.83 m); a player may get lost or blocked |
| 81 | minor | no-way-out | goods yard | 1× | steering straight for the goods yard's door from inside, he did not get out in 12 s (moved 3.14 m); a player may get lost or blocked |
| 82 | minor | npc-floating | bus depot | 1× | in the bus depot, someone (walk) stands 0.76 m above the floor |
| 83 | minor | no-way-out | bus depot | 1× | steering straight for the bus depot's door from inside, he did not get out in 12 s (moved 1.44 m); a player may get lost or blocked |
| 84 | minor | no-way-out | cemetery | 1× | steering straight for the cemetery's door from inside, he did not get out in 12 s (moved 1.17 m); a player may get lost or blocked |
| 85 | minor | no-way-out | sewage treatment plant | 1× | steering straight for the sewage treatment plant's door from inside, he did not get out in 12 s (stuck 5.2 s); a player may get lost or blocked |
| 86 | minor | no-way-out | wholesale market and cold storage | 1× | steering straight for the wholesale market and cold storage's door from inside, he did not get out in 12 s (stuck 7.8 s); a player may get lost or blocked |
| 87 | minor | no-way-out | library | 1× | steering straight for the library's door from inside, he did not get out in 12 s (moved 2.71 m); a player may get lost or blocked |
| 88 | minor | no-way-out | town hall | 1× | steering straight for the town hall's door from inside, he did not get out in 12 s (stuck 10.8 s); a player may get lost or blocked |
| 89 | minor | no-way-out | hill shrine | 1× | steering straight for the hill shrine's door from inside, he did not get out in 12 s (stuck 11.3 s); a player may get lost or blocked |
| 90 | minor | no-way-out | utility offices | 1× | steering straight for the utility offices's door from inside, he did not get out in 12 s (stuck 10.3 s); a player may get lost or blocked |
| 91 | minor | npc-floating | playing field | 1× | in the playing field, someone (walk) stands 0.66 m above the floor |
| 92 | minor | no-way-out | playing field | 1× | steering straight for the playing field's door from inside, he did not get out in 12 s (moved 1.36 m); a player may get lost or blocked |
| 93 | minor | no-way-out | bus stand | 1× | steering straight for the bus stand's door from inside, he did not get out in 12 s (moved 4.18 m); a player may get lost or blocked |
| 94 | minor | no-way-out | cinema | 1× | steering straight for the cinema's door from inside, he did not get out in 12 s (stuck 11.7 s); a player may get lost or blocked |
| 95 | minor | no-way-out | primary school | 1× | steering straight for the primary school's door from inside, he did not get out in 12 s (moved 5.74 m); a player may get lost or blocked |

### 1. hero-below-floor at botanical garden (blocker, 1×)

his feet are 0.30 m under a floor, inside its slab

At: -774.59, 0.75, -1202.58.

![hero-below-floor](stills/buildings-botanical-garden-hero-below-floor-3.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to botanical garden (-788, -1251)
3. stand 3.5 m outside the botanical garden's right wall middle, facing it
4. sprint-jump into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="botanical garden" --seed=1`

Shards: buildings-1of3-h11

### 2. hero-below-floor at town hall (blocker, 1×)

his feet are 0.76 m under a floor, inside its slab

At: -5, 0, -881.24.

![hero-below-floor](stills/buildings-town-hall-hero-in-solid-3.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to town hall (0, -870)
3. stand 4 m in front of the door, facing it

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="town hall" --seed=1`

Shards: buildings-0of1-h11

### 3. hero-below-floor at playing field (blocker, 1×)

his feet are 0.30 m under a floor, inside its slab

At: 40.84, 0.75, -493.68.

![hero-below-floor](stills/buildings-playing-field-hero-below-floor-29.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to playing field (45, -536)
3. stand 3.5 m outside the playing field's left wall quarter, facing it
4. sprint-jump into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="playing field" --seed=1`

Shards: buildings-0of1-h11

### 4. hero-below-floor at -4,-32 box 1295 at -265,-1660 (blocker, 1×)

his feet are 0.47 m under a floor, inside its slab

At: -259.4, 1.28, -1661.97.

![hero-below-floor](stills/walls-4-32-box-1295-at-265-1660-hero-in-solid-21.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -257.1, -1663.2 facing the -4,-32 box 1295 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 5. hero-in-solid at town hall (major, 12×)

he is standing inside a solid

At: -5, 0, -881.24.

![hero-in-solid](stills/buildings-town-hall-hero-in-solid-3.jpg)
![hero-in-solid](stills/buildings-town-hall-hero-in-solid-5.jpg)
![hero-in-solid](stills/buildings-town-hall-hero-in-solid-5.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to town hall (0, -870)
3. stand 4 m in front of the door, facing it

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="town hall" --seed=1`

Shards: buildings-0of1-h11

### 6. camera-in-solid at library (major, 5×)

the camera is inside a solid (0.15 m deep): the screen shows the inside of a wall or a black frame

At: 116.95, 2.16, -936.

![camera-in-solid](stills/buildings-library-camera-in-solid-1.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to library (106, -949)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 1: heading 15°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="library" --seed=1`

Shards: buildings-0of1-h11

### 7. hero-floating at petrol pump (major, 4×)

he stands 0.80 m above the floor (he is standing on a dresser: furniture you can climb, not a hover)

At: 675.38, 0.95, 24.12.

![hero-floating](stills/buildings-petrol-pump-hero-floating-7.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to petrol pump (675, 15)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 2: heading 172°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="petrol pump" --seed=1`

Shards: buildings-2of3-h11

### 8. ride-in-solid at primary school (major, 4×)

his car is inside a wall

At: -75.34, 0.04, -788.52.

![ride-in-solid](stills/buildings-primary-school-ride-in-solid-10.jpg)
![ride-in-solid](stills/buildings-primary-school-ride-in-solid-15.jpg)
![ride-in-solid](stills/buildings-primary-school-ride-in-solid-19.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to primary school (-92, -797)
3. stand 3.5 m outside the primary school's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="primary school" --seed=1`

Shards: buildings-0of1-h11

### 9. camera-in-solid at secondary school (major, 4×)

the camera is inside a solid (0.12 m deep): the screen shows the inside of a wall or a black frame

At: 238.04, 3.61, -789.34.

![camera-in-solid](stills/buildings-secondary-school-camera-in-solid-17.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to secondary school (205, -786)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 4: heading 108°, KeyW

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="secondary school" --seed=1`

Shards: buildings-0of1-h11

### 10. camera-in-solid at utility offices (major, 4×)

the camera is inside a solid (0.13 m deep): the screen shows the inside of a wall or a black frame

At: -221.89, 1.83, -883.26.

![camera-in-solid](stills/buildings-utility-offices-camera-in-solid-20.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to utility offices (-215, -886)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 2: heading 18°, KeyW

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="utility offices" --seed=1`

Shards: buildings-0of1-h11

### 11. rain-heard-indoors at town hall (major, 4×)

inside (townhall) the rain outside plays at 100% (shelter 0.00)

At: -5, 0.45, -890.48.

![rain-heard-indoors](stills/show-town-hall-rain-heard-indoors-1.jpg)
![rain-heard-indoors](stills/show-town-hall-rain-heard-indoors-1.jpg)

Steps:
1. boot with ?rain=1 at 19:36 on day 4 (a show night), seed 1
2. stand 4 m outside the town hall door
3. walk in and through the foyer for 8 s, then wander the auditorium 10 s

Repro: `node tests/playtest/bot.mjs --journeys=show --seed=1 --rain=1`

Shards: show+hours-0of1-rain-h11

### 12. npc-buried at jetty and boatyard (major, 3×)

in the jetty and boatyard, someone (use, boatwright) has feet 0.36 m under the floor

At: 728.34, 0.15, 109.64.

![npc-buried](stills/buildings-jetty-and-boatyard-npc-buried-15.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to jetty and boatyard (719, 90)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 3: heading 14°, KeyW+ShiftLeft

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="jetty and boatyard" --seed=1`

Shards: buildings-0of3-h11

### 13. camera-in-solid at hill shrine (major, 3×)

the camera is inside a solid (0.15 m deep): the screen shows the inside of a wall or a black frame

At: -89.55, 2.11, -899.73.

![camera-in-solid](stills/buildings-hill-shrine-camera-in-solid-11.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to hill shrine (-88, -911)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 1: heading 23°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="hill shrine" --seed=1`

Shards: buildings-0of1-h11

### 14. ride-in-solid at utility offices (major, 3×)

his car is inside a wall

At: -199.7, 0, -1057.06.

![ride-in-solid](stills/buildings-utility-offices-ride-in-solid-14.jpg)
![ride-in-solid](stills/buildings-utility-offices-ride-in-solid-22.jpg)
![ride-in-solid](stills/buildings-utility-offices-ride-in-solid-24.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to utility offices (-190, -1070)
3. stand 3.5 m outside the utility offices's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="utility offices" --seed=1`

Shards: buildings-0of1-h11

### 15. hero-in-solid at petrol pump (major, 2×)

he is standing inside a solid

At: 30.32, 1.14, 59.56.

![hero-in-solid](stills/buildings-petrol-pump-hero-in-solid-8.jpg)
![hero-in-solid](stills/buildings-petrol-pump-hero-in-solid-9.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to petrol pump (36, 72)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 2: heading 172°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="petrol pump" --seed=1`

Shards: buildings-1of3-h11

### 16. door-wont-let-in at primary school (major, 2×)

the primary school is open but walking through its door (and pressing E) did not take him inside (moved 0.06 m)

At: -141.37, 0.15, -1354.59.

![door-wont-let-in](stills/buildings-primary-school-door-wont-let-in-30.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to primary school (-143, -1331)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="primary school" --seed=1`

Shards: buildings-0of1-h11

### 17. door-wont-let-in at secondary school (major, 2×)

the secondary school is open but walking through its door (and pressing E) did not take him inside (moved 0.06 m)

At: 235.49, 0, -1367.08.

![door-wont-let-in](stills/buildings-secondary-school-door-wont-let-in-31.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to secondary school (209, -1338)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="secondary school" --seed=1`

Shards: buildings-0of1-h11

### 18. hero-in-solid at -4,-32 box 1295 at -265,-1660 (major, 2×)

he is standing inside a solid

At: -259.2, 0.73, -1662.05.

![hero-in-solid](stills/walls-4-32-box-1295-at-265-1660-hero-in-solid-21.jpg)
![hero-in-solid](stills/walls-4-32-box-1295-at-265-1660-hero-in-solid-21.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -257.1, -1663.2 facing the -4,-32 box 1295 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 19. ride-through-wall at -4,-32 box 105 at -311,-1642 (major, 2×)

motorbike at full speed went 15.51 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -303.92, 0.42, -1628.38.

![ride-through-wall](stills/walls-4-32-box-105-at-311-1642-ride-through-wall-22.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -314.4, -1649.4 facing the -4,-32 box 105 8 m ahead
3. motorbike into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 20. ride-through-wall at -4,-32 box 7 at -306,-1645 (major, 2×)

motorbike at full speed went 10.73 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -304.2, 0.49, -1633.59.

![ride-through-wall](stills/walls-4-32-box-7-at-306-1645-ride-through-wall-23.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -309.5, -1651.8 facing the -4,-32 box 7 8 m ahead
3. motorbike into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 21. door-wont-let-in at sewage pumping station (major, 1×)

the sewage pumping station is open but walking through its door (and pressing E) did not take him inside (stuck at the door)

At: 335.9, 0, -819.95.

![door-wont-let-in](stills/buildings-sewage-pumping-station-door-wont-let-in-11.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to sewage pumping station (343, -817)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="sewage pumping station" --seed=1`

Shards: buildings-0of3-h11

### 22. hero-in-solid at jetty and boatyard (major, 1×)

he is standing inside a solid

At: 711.17, -0.57, 88.95.

![hero-in-solid](stills/buildings-jetty-and-boatyard-hero-in-solid-18.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to jetty and boatyard (719, 90)
3. stand 3.5 m outside the jetty and boatyard's right wall middle, facing it
4. sprint-jump into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="jetty and boatyard" --seed=1`

Shards: buildings-0of3-h11

### 23. hero-in-solid at fish landing (major, 1×)

he is standing inside a solid

At: 784.48, 0.07, 111.31.

![hero-in-solid](stills/buildings-fish-landing-hero-in-solid-20.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to fish landing (775, 99)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 2: heading 209°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="fish landing" --seed=1`

Shards: buildings-0of3-h11

### 24. ride-in-solid at goods yard (major, 1×)

his car is inside a wall

At: 996.22, 0, -52.07.

![ride-in-solid](stills/buildings-goods-yard-ride-in-solid-23.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to goods yard (978, -87)
3. stand 3.5 m outside the goods yard's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="goods yard" --seed=1`

Shards: buildings-0of3-h11

### 25. door-wont-let-in at police outpost (major, 1×)

the police outpost is open but walking through its door (and pressing E) did not take him inside (moved 1.64 m)

At: -106.03, 0.15, -1014.31.

![door-wont-let-in](stills/buildings-police-outpost-door-wont-let-in-2.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to police outpost (-90, -1008)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="police outpost" --seed=1`

Shards: buildings-1of3-h11

### 26. door-wont-let-in at old age home (major, 1×)

the old age home is open but walking through its door (and pressing E) did not take him inside (moved 0.07 m)

At: -191.69, 0.15, -715.67.

![door-wont-let-in](stills/buildings-old-age-home-door-wont-let-in-1.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to old age home (-172, -720)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="old age home" --seed=1`

Shards: buildings-1of3-h11

### 27. door-wont-let-in at community hall (major, 1×)

the community hall is open but walking through its door (and pressing E) did not take him inside (stuck at the door)

At: 183.04, 0.15, -1480.12.

![door-wont-let-in](stills/buildings-community-hall-door-wont-let-in-1.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to community hall (170, -1465)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="community hall" --seed=1`

Shards: buildings-1of3-h11

### 28. door-wont-let-in at botanical garden (major, 1×)

the botanical garden is open but walking through its door (and pressing E) did not take him inside (moved 0.54 m)

At: -796.71, 0, -1193.29.

![door-wont-let-in](stills/buildings-botanical-garden-door-wont-let-in-2.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to botanical garden (-788, -1251)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="botanical garden" --seed=1`

Shards: buildings-1of3-h11

### 29. hero-in-solid at botanical garden (major, 1×)

he is standing inside a solid

At: -774.59, 0.57, -1202.58.

![hero-in-solid](stills/buildings-botanical-garden-hero-below-floor-3.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to botanical garden (-788, -1251)
3. stand 3.5 m outside the botanical garden's right wall middle, facing it
4. sprint-jump into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="botanical garden" --seed=1`

Shards: buildings-1of3-h11

### 30. ride-in-solid at water works (major, 1×)

his car is inside a wall

At: -856.92, 0.08, -1794.37.

![ride-in-solid](stills/buildings-water-works-ride-in-solid-13.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to water works (-872, -1820)
3. stand 3.5 m outside the water works's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="water works" --seed=1`

Shards: buildings-1of3-h11

### 31. ride-in-solid at fire station (major, 1×)

his car is inside a wall

At: -121.68, 0, -1252.66.

![ride-in-solid](stills/buildings-fire-station-ride-in-solid-3.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to fire station (-95, -1241)
3. stand 3.5 m outside the fire station's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="fire station" --seed=1`

Shards: buildings-2of3-h11

### 32. hero-in-solid at sewage treatment plant (major, 1×)

he is standing inside a solid

At: 806.67, 0.07, -21.03.

![hero-in-solid](stills/buildings-sewage-treatment-plant-hero-in-solid-9.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to sewage treatment plant (814, -76)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 1: heading 270°, KeyW tap KeyC,KeyC

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="sewage treatment plant" --seed=1`

Shards: buildings-2of3-h11

### 33. ride-in-solid at sewage treatment plant (major, 1×)

his car is inside a wall

At: 827.84, 0.04, -32.1.

![ride-in-solid](stills/buildings-sewage-treatment-plant-ride-in-solid-11.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to sewage treatment plant (814, -76)
3. stand 3.5 m outside the sewage treatment plant's right wall quarter, facing it
4. hatch into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="sewage treatment plant" --seed=1`

Shards: buildings-2of3-h11

### 34. door-wont-let-in at utility offices (major, 1×)

the utility offices is open but walking through its door (and pressing E) did not take him inside (moved 4.41 m)

At: -200.7, 0.3, -1079.38.

![door-wont-let-in](stills/buildings-utility-offices-door-wont-let-in-13.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to utility offices (-190, -1070)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. press E at the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="utility offices" --seed=1`

Shards: buildings-0of1-h11

### 35. hero-in-solid at secondary school (major, 1×)

he is standing inside a solid

At: 236.46, 0.77, -786.38.

![hero-in-solid](stills/buildings-secondary-school-hero-in-solid-16.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to secondary school (205, -786)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. leg 2: heading 294°, KeyW+ShiftLeft tap Space

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="secondary school" --seed=1`

Shards: buildings-0of1-h11

### 36. hero-in-solid at playing field (major, 1×)

he is standing inside a solid

At: 40.87, 0.57, -493.69.

![hero-in-solid](stills/buildings-playing-field-hero-below-floor-29.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to playing field (45, -536)
3. stand 3.5 m outside the playing field's left wall quarter, facing it
4. sprint-jump into the wall for 3 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="playing field" --seed=1`

Shards: buildings-0of1-h11

### 37. hero-in-solid at 0,-35 box 747 at -13,-1793 (major, 1×)

he is standing inside a solid

At: -12.98, 0.07, -1790.17.

![hero-in-solid](stills/walls-0-35-box-747-at-13-1793-hero-in-solid-1.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -12.6, -1785.3 facing the 0,-35 box 747 8 m ahead
3. sprint into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 38. ride-through-wall at 1,-35 box 363 at 98,-1810 (major, 1×)

hatch at full speed went 20.28 m into or past a 1,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 119.02, 0, -1812.94.

![ride-through-wall](stills/walls-1-35-box-363-at-98-1810-ride-through-wall-2.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 90.4, -1811.2 facing the 1,-35 box 363 8 m ahead
3. hatch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 39. ride-through-wall at 0,-35 box 703 at -17,-1794 (major, 1×)

scooter at full speed went 128.80 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 112, 0, -1809.19.

![ride-through-wall](stills/walls-0-35-box-703-at-17-1794-ride-through-wall-3.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -24.8, -1794.2 facing the 0,-35 box 703 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 40. ride-through-wall at 0,-35 box 873 at -18,-1805 (major, 1×)

scooter at full speed went 86.66 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 68.17, 0, -1808.07.

![ride-through-wall](stills/walls-0-35-box-873-at-18-1805-ride-through-wall-4.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -26.5, -1805.1 facing the 0,-35 box 873 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 41. hero-through-wall at 1,-35 box 314 at 109,-1818 (major, 1×)

walk-hitch at full speed went 5.33 m into or past a 1,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 113.13, 0, -1808.21.

![hero-through-wall](stills/walls-1-35-box-314-at-109-1818-hero-through-wall-6.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 100.9, -1818.6 facing the 1,-35 box 314 8 m ahead
3. walk-hitch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 42. hero-in-solid at 0,-35 box 1182 at -18,-1825 (major, 1×)

he is standing inside a solid

At: -17.96, 0.07, -1825.25.

![hero-in-solid](stills/walls-0-35-box-1182-at-18-1825-hero-in-solid-7.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -10.4, -1825.5 facing the 0,-35 box 1182 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 43. ride-through-wall at 0,-35 box 981 at -18,-1814 (major, 1×)

scooter at full speed went 109.07 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 90.63, 0.3, -1805.35.

![ride-through-wall](stills/walls-0-35-box-981-at-18-1814-ride-through-wall-9.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -26.5, -1814.2 facing the 0,-35 box 981 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 44. ride-through-wall at 0,-35 box 15 at 8,-1795 (major, 1×)

scooter at full speed went 17.21 m into or past a 0,-35 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -75.67, 0.3, -1811.7.

![ride-through-wall](stills/walls-0-35-box-15-at-8-1795-ride-through-wall-10.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 8.4, -1786.6 facing the 0,-35 box 15 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 45. ride-through-wall at 2,-30 box 695 at 163,-1578 (major, 1×)

motorbike at full speed went 46.38 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 25.91, 0.4, -1559.68.

![ride-through-wall](stills/walls-2-30-box-695-at-163-1578-ride-through-wall-11.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 164.6, -1586.3 facing the 2,-30 box 695 8 m ahead
3. motorbike into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 46. hero-through-wall at 2,-30 box 1596 at 113,-1536 (major, 1×)

sprint-jump at full speed went 5.93 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 123.21, 0, -1550.53.

![hero-through-wall](stills/walls-2-30-box-1596-at-113-1536-hero-through-wall-12.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 118.3, -1529.6 facing the 2,-30 box 1596 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 47. hero-through-wall at 2,-30 box 97 at 144,-1582 (major, 1×)

sprint-jump at full speed went 78.13 m into or past a 2,-30 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: 87.85, 0.07, -1512.84.

![hero-through-wall](stills/walls-2-30-box-97-at-144-1582-hero-through-wall-13.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 145.5, -1589.6 facing the 2,-30 box 97 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 48. ride-stuck-on-wall at 1,-30 box 962 at 76,-1544 (major, 1×)

after hitting a 1,-30 solid on a hatch, reversing moved it only 0.02 m in 1 s

At: 74.19, 0.08, -1544.27.

![ride-stuck-on-wall](stills/walls-1-30-box-962-at-76-1544-ride-stuck-on-wall-14.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to 68.3, -1544.8 facing the 1,-30 box 962 8 m ahead
3. hatch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 49. ride-through-wall at -4,-32 box 103 at -306,-1634 (major, 1×)

motorbike at full speed went 29.71 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -245.18, 0.3, -1695.45.

![ride-through-wall](stills/walls-4-32-box-103-at-306-1634-ride-through-wall-15.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -302.4, -1626.7 facing the -4,-32 box 103 8 m ahead
3. motorbike into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 50. ride-through-wall at -4,-31 box 1025 at -267,-1608 (major, 1×)

hatch at full speed went 62.49 m into or past a -4,-31 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -245.27, 0.08, -1686.27.

![ride-through-wall](stills/walls-4-31-box-1025-at-267-1608-ride-through-wall-16.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -264.1, -1601.1 facing the -4,-31 box 1025 8 m ahead
3. hatch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 51. ride-through-wall at -4,-32 box 1607 at -317,-1670 (major, 1×)

motorbike at full speed went 6.53 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -253.28, 0.42, -1692.69.

![ride-through-wall](stills/walls-4-32-box-1607-at-317-1670-ride-through-wall-17.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -320.4, -1676.9 facing the -4,-32 box 1607 8 m ahead
3. motorbike into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 52. hero-through-wall at -4,-32 box 2287 at -273,-1688 (major, 1×)

sprint-jump at full speed went 16.55 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -248.03, 0, -1680.41.

![hero-through-wall](stills/walls-4-32-box-2287-at-273-1688-hero-through-wall-18.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -275.6, -1695.8 facing the -4,-32 box 2287 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 53. hero-through-wall at -4,-32 box 574 at -301,-1647 (major, 1×)

walk-hitch at full speed went 14.02 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -314.83, 0, -1644.02.

![hero-through-wall](stills/walls-4-32-box-574-at-301-1647-hero-through-wall-19.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -293.7, -1650.8 facing the -4,-32 box 574 8 m ahead
3. walk-hitch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 54. hero-through-wall at -4,-32 box 1939 at -297,-1678 (major, 1×)

walk-hitch at full speed went 7.06 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -295.6, 0, -1671.31.

![hero-through-wall](stills/walls-4-32-box-1939-at-297-1678-hero-through-wall-20.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -300.6, -1685.5 facing the -4,-32 box 1939 8 m ahead
3. walk-hitch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 55. camera-in-solid at -4,-32 box 1295 at -265,-1660 (major, 1×)

the camera is inside a solid (0.16 m deep): the screen shows the inside of a wall or a black frame

At: -257.53, 3.15, -1663.18.

![camera-in-solid](stills/walls-4-32-box-1295-at-265-1660-hero-in-solid-21.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -257.1, -1663.2 facing the -4,-32 box 1295 8 m ahead
3. sprint-jump into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 56. ride-through-wall at -4,-32 box 2313 at -270,-1688 (major, 1×)

scooter at full speed went 44.70 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -297.78, 0.16, -1636.86.

![ride-through-wall](stills/walls-4-32-box-2313-at-270-1688-ride-through-wall-24.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -262.9, -1691.4 facing the -4,-32 box 2313 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 57. hero-through-wall at -4,-32 box 1607 at -317,-1670 (major, 1×)

walk-hitch at full speed went 86.78 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -262.61, 0, -1599.39.

![hero-through-wall](stills/walls-4-32-box-1607-at-317-1670-hero-through-wall-25.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -320.4, -1676.9 facing the -4,-32 box 1607 8 m ahead
3. walk-hitch into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 58. hero-through-wall at -4,-32 box 659 at -294,-1639 (major, 1×)

sprint at full speed went 22.29 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -276.27, 0, -1671.58.

![hero-through-wall](stills/walls-4-32-box-659-at-294-1639-hero-through-wall-26.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -290.7, -1632.0 facing the -4,-32 box 659 8 m ahead
3. sprint into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 59. ride-through-wall at -4,-32 box 1939 at -297,-1678 (major, 1×)

scooter at full speed went 42.49 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -304.4, 0.3, -1629.01.

![ride-through-wall](stills/walls-4-32-box-1939-at-297-1678-ride-through-wall-28.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -300.6, -1685.5 facing the -4,-32 box 1939 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 60. ride-through-wall at -4,-32 box 615 at -295,-1648 (major, 1×)

scooter at full speed went 12.28 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -304.96, 0.09, -1630.27.

![ride-through-wall](stills/walls-4-32-box-615-at-295-1648-ride-through-wall-29.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -298.5, -1655.4 facing the -4,-32 box 615 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 61. ride-through-wall at -4,-32 box 1295 at -265,-1660 (major, 1×)

scooter at full speed went 6.25 m into or past a -4,-32 solid (unconfirmed: the still shows him on the far side, but he may have gone round its end or been thrown over it in a crash)

At: -265.06, 0, -1644.96.

![ride-through-wall](stills/walls-4-32-box-1295-at-265-1660-ride-through-wall-30.jpg)

Steps:
1. boot at 11:00, seed 1
2. teleport to -257.1, -1663.2 facing the -4,-32 box 1295 8 m ahead
3. scooter into it at full speed for 3 s, then back off with S for 1 s

Repro: `node tests/playtest/bot.mjs --journeys=walls --seed=1`

Shards: walls+rides+edges-0of1-h11

### 62. npc-in-solid at town hall (minor, 30×)

in the town hall, someone (post) stands inside furniture or a wall

At: 0.59, 1.23, -870.72.

![npc-in-solid](stills/buildings-town-hall-npc-in-solid-4.jpg)
![npc-in-solid](stills/buildings-town-hall-npc-in-solid-7.jpg)
![npc-in-solid](stills/show-town-hall-npc-in-solid-1.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to town hall (0, -870)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="town hall" --seed=1`

Shards: buildings-0of1-h11, show+hours-0of1-h11, show+hours-0of1-rain-h11

### 63. no-way-out at secondary school (minor, 3×)

steering straight for the secondary school's door from inside, he did not get out in 12 s (stuck 9.7 s); a player may get lost or blocked

At: 242.92, 0.15, -783.26.

![no-way-out](stills/buildings-secondary-school-no-way-out-18.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to secondary school (205, -786)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="secondary school" --seed=1`

Shards: buildings-0of1-h11

### 64. no-way-out at petrol pump (minor, 2×)

steering straight for the petrol pump's door from inside, he did not get out in 12 s (moved 0.9 m); a player may get lost or blocked

At: -588.57, 0.15, 24.26.

![no-way-out](stills/buildings-petrol-pump-no-way-out-19.jpg)
![no-way-out](stills/buildings-petrol-pump-no-way-out-8.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to petrol pump (-589, 15)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="petrol pump" --seed=1`

Shards: buildings-0of3-h11, buildings-2of3-h11

### 65. empty-street at spawn street @9 (minor, 2×)

at the spawn street at 9:00 nobody walks or drives within 80 m

At: 26, 0, -1854.09.

![empty-street](stills/hours-spawn-street-9-empty-street-3.jpg)
![empty-street](stills/hours-spawn-street-9-empty-street-3.jpg)

Steps:
1. boot, seed 1
2. teleport to the spawn street (26, -1854)
3. set the hour to 9, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 66. empty-street at spawn street @13 (minor, 2×)

at the spawn street at 13:00 nobody walks or drives within 80 m

At: 26, 0, -1854.09.

![empty-street](stills/hours-spawn-street-13-empty-street-4.jpg)
![empty-street](stills/hours-spawn-street-13-empty-street-4.jpg)

Steps:
1. boot, seed 1
2. teleport to the spawn street (26, -1854)
3. set the hour to 13, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 67. empty-street at spawn street @17.5 (minor, 2×)

at the spawn street at 17.5:00 nobody walks or drives within 80 m

At: 26, 0, -1854.09.

![empty-street](stills/hours-spawn-street-17-5-empty-street-5.jpg)
![empty-street](stills/hours-spawn-street-17-5-empty-street-5.jpg)

Steps:
1. boot, seed 1
2. teleport to the spawn street (26, -1854)
3. set the hour to 17.5, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 68. empty-street at spawn street @20 (minor, 2×)

at the spawn street at 20:00 nobody walks or drives within 80 m

At: 26, 0, -1854.09.

![empty-street](stills/hours-spawn-street-20-empty-street-6.jpg)
![empty-street](stills/hours-spawn-street-20-empty-street-6.jpg)

Steps:
1. boot, seed 1
2. teleport to the spawn street (26, -1854)
3. set the hour to 20, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 69. empty-street at market @9 (minor, 2×)

at the market at 9:00 nobody walks or drives within 80 m

At: 1150.95, 0, -210.74.

![empty-street](stills/hours-market-9-empty-street-7.jpg)
![empty-street](stills/hours-market-9-empty-street-7.jpg)

Steps:
1. boot, seed 1
2. teleport to the market (1151, -211)
3. set the hour to 9, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 70. empty-street at market @13 (minor, 2×)

at the market at 13:00 nobody walks or drives within 80 m

At: 1150.95, 0, -210.74.

![empty-street](stills/hours-market-13-empty-street-8.jpg)
![empty-street](stills/hours-market-13-empty-street-8.jpg)

Steps:
1. boot, seed 1
2. teleport to the market (1151, -211)
3. set the hour to 13, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 71. empty-street at market @17.5 (minor, 2×)

at the market at 17.5:00 nobody walks or drives within 80 m

At: 1150.95, 0, -210.74.

![empty-street](stills/hours-market-17-5-empty-street-9.jpg)
![empty-street](stills/hours-market-17-5-empty-street-9.jpg)

Steps:
1. boot, seed 1
2. teleport to the market (1151, -211)
3. set the hour to 17.5, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 72. empty-street at market @20 (minor, 2×)

at the market at 20:00 nobody walks or drives within 80 m

At: 1150.95, 0, -210.74.

![empty-street](stills/hours-market-20-empty-street-10.jpg)
![empty-street](stills/hours-market-20-empty-street-10.jpg)

Steps:
1. boot, seed 1
2. teleport to the market (1151, -211)
3. set the hour to 20, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 73. empty-street at railway station @9 (minor, 2×)

at the railway station at 9:00 nobody walks or drives within 80 m

At: 52.48, 0, -55.52.

![empty-street](stills/hours-railway-station-9-empty-street-11.jpg)
![empty-street](stills/hours-railway-station-9-empty-street-11.jpg)

Steps:
1. boot, seed 1
2. teleport to the railway station (52, -56)
3. set the hour to 9, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 74. empty-street at railway station @13 (minor, 2×)

at the railway station at 13:00 nobody walks or drives within 80 m

At: 52.48, 0, -55.52.

![empty-street](stills/hours-railway-station-13-empty-street-12.jpg)
![empty-street](stills/hours-railway-station-13-empty-street-12.jpg)

Steps:
1. boot, seed 1
2. teleport to the railway station (52, -56)
3. set the hour to 13, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 75. empty-street at railway station @17.5 (minor, 2×)

at the railway station at 17.5:00 nobody walks or drives within 80 m

At: 52.48, 0, -55.52.

![empty-street](stills/hours-railway-station-17-5-empty-street-13.jpg)
![empty-street](stills/hours-railway-station-17-5-empty-street-13.jpg)

Steps:
1. boot, seed 1
2. teleport to the railway station (52, -56)
3. set the hour to 17.5, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 76. empty-street at railway station @20 (minor, 2×)

at the railway station at 20:00 nobody walks or drives within 80 m

At: 52.48, 0, -55.52.

![empty-street](stills/hours-railway-station-20-empty-street-14.jpg)
![empty-street](stills/hours-railway-station-20-empty-street-14.jpg)

Steps:
1. boot, seed 1
2. teleport to the railway station (52, -56)
3. set the hour to 20, run 8 s

Repro: `node tests/playtest/bot.mjs --journeys=hours --seed=1`

Shards: show+hours-0of1-h11, show+hours-0of1-rain-h11

### 77. no-way-out at community hall (minor, 1×)

steering straight for the community hall's door from inside, he did not get out in 12 s (moved 2.77 m); a player may get lost or blocked

At: -78.98, 0.15, -1147.67.

![no-way-out](stills/buildings-community-hall-no-way-out-7.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to community hall (-76, -1156)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="community hall" --seed=1`

Shards: buildings-0of3-h11

### 78. no-way-out at women's hostel (minor, 1×)

steering straight for the women's hostel's door from inside, he did not get out in 12 s (moved 0.68 m); a player may get lost or blocked

At: 324.26, 0.15, -753.41.

![no-way-out](stills/buildings-women-s-hostel-no-way-out-9.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to women's hostel (318, -767)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="women's hostel" --seed=1`

Shards: buildings-0of3-h11

### 79. no-way-out at jetty and boatyard (minor, 1×)

steering straight for the jetty and boatyard's door from inside, he did not get out in 12 s (moved 1.58 m); a player may get lost or blocked

At: 724.83, 0.15, 108.27.

![no-way-out](stills/buildings-jetty-and-boatyard-no-way-out-17.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to jetty and boatyard (719, 90)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="jetty and boatyard" --seed=1`

Shards: buildings-0of3-h11

### 80. no-way-out at fish landing (minor, 1×)

steering straight for the fish landing's door from inside, he did not get out in 12 s (moved 0.83 m); a player may get lost or blocked

At: 784.13, 0.15, 111.3.

![no-way-out](stills/buildings-fish-landing-no-way-out-21.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to fish landing (775, 99)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="fish landing" --seed=1`

Shards: buildings-0of3-h11

### 81. no-way-out at goods yard (minor, 1×)

steering straight for the goods yard's door from inside, he did not get out in 12 s (moved 3.14 m); a player may get lost or blocked

At: 980.78, 0.15, -41.48.

![no-way-out](stills/buildings-goods-yard-no-way-out-22.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to goods yard (978, -87)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="goods yard" --seed=1`

Shards: buildings-0of3-h11

### 82. npc-floating at bus depot (minor, 1×)

in the bus depot, someone (walk) stands 0.76 m above the floor

At: -881.51, 0.76, -162.4.

![npc-floating](stills/buildings-bus-depot-npc-floating-6.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to bus depot (-890, -211)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="bus depot" --seed=1`

Shards: buildings-1of3-h11

### 83. no-way-out at bus depot (minor, 1×)

steering straight for the bus depot's door from inside, he did not get out in 12 s (moved 1.44 m); a player may get lost or blocked

At: -878.24, 0.15, -163.42.

![no-way-out](stills/buildings-bus-depot-no-way-out-7.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to bus depot (-890, -211)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="bus depot" --seed=1`

Shards: buildings-1of3-h11

### 84. no-way-out at cemetery (minor, 1×)

steering straight for the cemetery's door from inside, he did not get out in 12 s (moved 1.17 m); a player may get lost or blocked

At: 317.68, 0.15, -21.35.

![no-way-out](stills/buildings-cemetery-no-way-out-6.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to cemetery (322, -59)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="cemetery" --seed=1`

Shards: buildings-2of3-h11

### 85. no-way-out at sewage treatment plant (minor, 1×)

steering straight for the sewage treatment plant's door from inside, he did not get out in 12 s (stuck 5.2 s); a player may get lost or blocked

At: 806.69, 0.15, -21.12.

![no-way-out](stills/buildings-sewage-treatment-plant-no-way-out-10.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to sewage treatment plant (814, -76)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="sewage treatment plant" --seed=1`

Shards: buildings-2of3-h11

### 86. no-way-out at wholesale market and cold storage (minor, 1×)

steering straight for the wholesale market and cold storage's door from inside, he did not get out in 12 s (stuck 7.8 s); a player may get lost or blocked

At: 1046.96, 0.15, -155.94.

![no-way-out](stills/buildings-wholesale-market-and-cold-storage-no-way-out-12.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to wholesale market and cold storage (1060, -211)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="wholesale market and cold storage" --seed=1`

Shards: buildings-2of3-h11

### 87. no-way-out at library (minor, 1×)

steering straight for the library's door from inside, he did not get out in 12 s (moved 2.71 m); a player may get lost or blocked

At: 116.86, 0.15, -939.38.

![no-way-out](stills/buildings-library-no-way-out-2.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to library (106, -949)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="library" --seed=1`

Shards: buildings-0of1-h11

### 88. no-way-out at town hall (minor, 1×)

steering straight for the town hall's door from inside, he did not get out in 12 s (stuck 10.8 s); a player may get lost or blocked

At: 11.45, 0, -878.88.

![no-way-out](stills/buildings-town-hall-no-way-out-8.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to town hall (0, -870)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="town hall" --seed=1`

Shards: buildings-0of1-h11

### 89. no-way-out at hill shrine (minor, 1×)

steering straight for the hill shrine's door from inside, he did not get out in 12 s (stuck 11.3 s); a player may get lost or blocked

At: -88.12, 0.15, -902.81.

![no-way-out](stills/buildings-hill-shrine-no-way-out-12.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to hill shrine (-88, -911)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="hill shrine" --seed=1`

Shards: buildings-0of1-h11

### 90. no-way-out at utility offices (minor, 1×)

steering straight for the utility offices's door from inside, he did not get out in 12 s (stuck 10.3 s); a player may get lost or blocked

At: -215.66, 0.15, -883.58.

![no-way-out](stills/buildings-utility-offices-no-way-out-21.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to utility offices (-215, -886)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="utility offices" --seed=1`

Shards: buildings-0of1-h11

### 91. npc-floating at playing field (minor, 1×)

in the playing field, someone (walk) stands 0.66 m above the floor

At: 190.94, 0.66, -1169.97.

![npc-floating](stills/buildings-playing-field-npc-floating-26.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to playing field (217, -1208)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="playing field" --seed=1`

Shards: buildings-0of1-h11

### 92. no-way-out at playing field (minor, 1×)

steering straight for the playing field's door from inside, he did not get out in 12 s (moved 1.36 m); a player may get lost or blocked

At: 196.29, 0.15, -1167.33.

![no-way-out](stills/buildings-playing-field-no-way-out-27.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to playing field (217, -1208)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="playing field" --seed=1`

Shards: buildings-0of1-h11

### 93. no-way-out at bus stand (minor, 1×)

steering straight for the bus stand's door from inside, he did not get out in 12 s (moved 4.18 m); a player may get lost or blocked

At: 367.48, 0.15, -1062.93.

![no-way-out](stills/buildings-bus-stand-no-way-out-28.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to bus stand (337, -1041)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="bus stand" --seed=1`

Shards: buildings-0of1-h11

### 94. no-way-out at cinema (minor, 1×)

steering straight for the cinema's door from inside, he did not get out in 12 s (stuck 11.7 s); a player may get lost or blocked

At: 379.95, 0.15, -927.21.

![no-way-out](stills/buildings-cinema-no-way-out-32.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to cinema (395, -923)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="cinema" --seed=1`

Shards: buildings-0of1-h11

### 95. no-way-out at primary school (minor, 1×)

steering straight for the primary school's door from inside, he did not get out in 12 s (moved 5.74 m); a player may get lost or blocked

At: -464.06, 0.15, -886.73.

![no-way-out](stills/buildings-primary-school-no-way-out-34.jpg)

Steps:
1. boot the town at 11:00, seed 1
2. teleport to primary school (-454, -896)
3. stand 4 m in front of the door, facing it
4. hold W towards the door for up to 8 s
5. inside: wander for 10 s (turns, sprints, jumps)
6. walk back out to the door

Repro: `node tests/playtest/bot.mjs --journeys=buildings --only="primary school" --seed=1`

Shards: buildings-0of1-h11

## Coverage

### Buildings: 81 of 98 entered, 45 walked out again, 477 wall runs

| building | open | door found | in | how | people (expected) | out | wall runs | through | rooms |
|---|---|---|---|---|---|---|---|---|---|
| municipal council | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| town hall | yes | yes | yes | walked | 8 (9) | no | 4 | 0 | hall_house |
| police outpost | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| common | yes | yes | yes | E |  | yes | 4 | 0 | waiting:3 |
| court and sub-jail | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| secondary school | yes | yes | yes | walked | 24 (36) | no | 4 | 0 | core:12 |
| community hall | yes | yes | yes | walked | 3 (3) | yes | 4 | 0 | waiting:0 |
| utility offices | yes | yes | yes | walked | 20 (20) | no | 4 | 0 | waiting:0, office:5 |
| pool, gym and indoor hall | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| community hall | yes | yes | yes | walked | 5 (4) | no | 4 | 0 | small_hall:1 |
| bus stand | yes | yes | yes | walked | 19 (20) | yes | 4 | 0 | counter_hall:3 |
| women's hostel | yes | yes | yes | walked | 4 (4) | no | 4 | 0 | office:0 |
| community hall | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| secondary school | yes | yes | no |  |  |  | 4 | 0 |  |
| sewage pumping station | yes | yes | no |  |  |  | 4 | 0 |  |
| primary school | yes | yes | yes | walked | 15 (15) | no | 4 | 0 | office:4 |
| orphanage | yes | yes | yes | walked | 6 (5) | yes | 4 | 0 | office:3 |
| primary school | yes | yes | no |  |  |  | 4 | 0 |  |
| primary school | yes | yes | yes | walked | 17 (17) | no | 4 | 0 | classroom:1 |
| primary school | yes | yes | no |  |  |  | 4 | 0 |  |
| ITI | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| industrial estate | yes | no door site built near it | no |  |  |  | 0 | 0 |  |
| jetty and boatyard | yes | yes | yes | walked | 7 (7) | no | 4 | 0 | office:3 |
| petrol pump | yes | yes | yes | walked | 4 (4) | no | 4 | 0 | office:1 |
| fish landing | shut | yes | yes | walked | 0 (0) | no | 4 | 0 | office:4 |
| college | yes | no door site built near it | no |  |  |  | 0 | 0 |  |
| slaughterhouse | shut | yes | yes | walked |  | yes | 4 | 0 |  |
| goods yard | yes | yes | yes | walked | 13 (14) | no | 4 | 0 |  |
| library | yes | yes | yes | walked | 6 (6) | no | 4 | 0 | waiting:4 |
| primary school | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| police outpost | yes | yes | no |  |  |  | 4 | 0 |  |
| post office | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| primary school | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| telephone exchange | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| old age home | yes | yes | no |  |  |  | 4 | 0 |  |
| police station | yes | yes | yes | walked | 8 (7) | yes | 4 | 0 | counter_hall:3 |
| utility offices | yes | yes | yes | walked |  | yes | 4 | 0 | waiting:0 |
| playing field | yes | yes | yes | walked | 6 (5) | no | 4 | 0 | office:2 |
| secondary school | yes | yes | yes | walked | 24 (39) | no | 4 | 0 | classroom:1 |
| pool, gym and indoor hall | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| secondary school | yes | yes | no |  |  |  | 4 | 0 |  |
| secondary school | yes | yes | yes | walked | 24 (37) | no | 4 | 0 |  |
| community hall | yes | yes | no |  |  |  | 4 | 0 |  |
| botanical garden | yes | yes | no |  |  |  | 4 | 0 |  |
| cremation ground | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| bus depot | yes | yes | yes | walked | 17 (15) | no | 4 | 0 | office:4 |
| petrol pump | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| railway station | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| water works | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| dump and recycling yard | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| district office | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| hill shrine | yes | yes | yes | walked |  | no | 4 | 0 |  |
| utility offices | yes | yes | yes | E | 22 (19) | no | 4 | 0 | waiting:0 |
| primary school | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| sewage pumping station | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| secondary school | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| cinema | shut | yes | yes | walked | 1 (1) | no | 4 | 0 | waiting:3 |
| fire station | yes | yes | yes | walked | 6 (6) | yes | 4 | 0 | control_room:3 |
| playing field | yes | yes | yes | walked | 6 (7) | no | 4 | 0 | office:2 |
| tram depot | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| office block | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| cinema | shut | yes | yes | walked | 1 (1) | no | 4 | 0 | waiting:0 |
| playing field | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| laundry yard | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| cemetery | yes | yes | yes | walked | 2 (2) | no | 4 | 0 |  |
| petrol pump | yes | yes | yes | walked | 4 (4) | no | 4 | 0 | office:2 |
| interstate bus stand | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| sewage treatment plant | yes | yes | yes | walked | 2 (2) | no | 4 | 0 | control_room:0 |
| stadium | shut | no door site built near it | no |  |  |  | 0 | 0 |  |
| substation | yes | yes | yes | walked |  | yes | 4 | 0 |  |
| wholesale market and cold storage | yes | yes | yes | walked |  | no | 3 | 0 |  |
| library | yes | yes | yes | walked | 6 (6) | no | 7 | 0 | waiting:4 |
| town hall | yes | yes | yes | walked | 8 (9) | no | 8 | 0 | hall_house |
| primary school | yes | yes | yes | walked |  | yes | 8 | 0 |  |
| hill shrine | yes | yes | yes | walked | 4 (4) | no | 8 | 0 | prayer_hall:0 |
| utility offices | yes | yes | no |  |  |  | 8 | 0 |  |
| primary school | yes | yes | yes | E |  | yes | 8 | 0 |  |
| primary school | yes | yes | yes | walked |  | yes | 8 | 0 |  |
| secondary school | yes | yes | yes | walked | 24 (36) | no | 7 | 0 | core:12 |
| secondary school | yes | yes | yes | walked |  | yes | 8 | 0 |  |
| primary school | yes | yes | yes | walked |  | yes | 7 | 0 |  |
| utility offices | yes | yes | yes | walked | 23 (20) | no | 8 | 0 | waiting:0, office:5 |
| cinema | shut | yes | yes | walked | 1 (1) | yes | 7 | 0 | waiting:3, core:8 |
| utility offices | yes | yes | yes | walked |  | yes | 8 | 0 | waiting:0 |
| playing field | yes | yes | yes | walked | 7 (7) | no | 7 | 0 | office:2 |
| bus stand | yes | yes | yes | walked | 21 (20) | no | 7 | 0 | counter_hall:3 |
| playing field | yes | yes | yes | walked | 7 (5) | yes | 8 | 0 | office:2 |
| secondary school | yes | yes | yes | walked | 24 (39) | no | 8 | 0 | classroom:1 |
| primary school | yes | yes | no |  |  |  | 8 | 0 |  |
| secondary school | yes | yes | no |  |  |  | 8 | 0 |  |
| cinema | shut | yes | yes | walked | 1 (1) | no | 8 | 0 | waiting:0 |
| secondary school | yes | yes | no |  |  |  | 8 | 0 |  |
| primary school | yes | yes | yes | walked |  | yes | 7 | 0 |  |
| primary school | yes | yes | yes | walked | 15 (15) | no | 7 | 0 | hall:10 |
| secondary school | yes | yes | yes | walked | 24 (37) | no | 8 | 0 | office:0 |
| primary school | yes | yes | yes | walked |  | yes | 7 | 0 |  |
| playing field | yes | yes | yes | walked |  | yes | 7 | 0 |  |
| primary school | yes | yes | no |  |  |  | 8 | 0 |  |

### Walls: 96 runs

By how: sprint 12, sprint-jump 18, scooter 16, hatch 8, walk-hitch 12, taxi 5, motorbike 20, bicycle 5.

By surface: -4,-32 37, 0,-35 14, 1,-30 13, 2,-30 11, -4,-31 11, 1,-35 10.

### Rides

| ride | legs | moved m | got off |
|---|---|---|---|
| bicycle | 10 | 11 | yes |
| scooter | 10 | 101 | yes |
| motorbike | 10 | 217 | yes |
| hatch | 10 | 102 | yes |
| sedan | 10 | 77 | yes |
| suv | 10 | 108 | yes |
| van | 10 | 154 | yes |
| taxi | 10 | 201 | yes |

### Edges of the map

| where | ended at | chunks built |
|---|---|---|
| north-west corner | -889.9, 0, -2002 | 25 |

### Keys mashed

| riding | key events | paused/resumed | moves after |
|---|---|---|---|
| foot | 60 | true/true | 1.2 m |
| motorbike | 60 | true/true | 3.24 m |
| hatch | 60 | true/true | 33.89 m |

### Hours and streets

| spot | hour | rain | walkers | cars | kinds |
|---|---|---|---|---|---|
| spawn street | 6 | off | 0 | 0 |  |
| spawn street | 9 | off | 0 | 0 |  |
| spawn street | 13 | off | 0 | 0 |  |
| spawn street | 17.5 | off | 0 | 0 |  |
| spawn street | 20 | off | 0 | 0 |  |
| spawn street | 23 | off | 0 | 0 |  |
| spawn street | 2 | off | 0 | 0 |  |
| town hall | 6 | off | 16 | 0 |  |
| town hall | 9 | off | 14 | 4 | motorbike 4 |
| town hall | 13 | off | 15 | 8 | motorbike 7, car 1 |
| town hall | 17.5 | off | 15 | 17 | car 2, motorbike 14, bicycle 1 |
| town hall | 20 | off | 14 | 19 | car 2, motorbike 15, bicycle 2 |
| town hall | 23 | off | 15 | 18 | car 2, motorbike 14, bicycle 2 |
| town hall | 2 | off | 16 | 17 | car 2, motorbike 13, bicycle 2 |
| market | 6 | off | 0 | 0 |  |
| market | 9 | off | 0 | 0 |  |
| market | 13 | off | 0 | 0 |  |
| market | 17.5 | off | 0 | 0 |  |
| market | 20 | off | 0 | 0 |  |
| market | 23 | off | 0 | 0 |  |
| market | 2 | off | 0 | 0 |  |
| railway station | 6 | off | 0 | 0 |  |
| railway station | 9 | off | 0 | 0 |  |
| railway station | 13 | off | 0 | 0 |  |
| railway station | 17.5 | off | 0 | 0 |  |
| railway station | 20 | off | 0 | 0 |  |
| railway station | 23 | off | 0 | 0 |  |
| railway station | 2 | off | 0 | 0 |  |
| park | 6 | off | 16 | 0 |  |
| park | 9 | off | 18 | 10 | motorbike 9, car 1 |
| park | 13 | off | 19 | 9 | motorbike 8, car 1 |
| park | 17.5 | off | 18 | 12 | car 2, motorbike 9, bicycle 1 |
| park | 20 | off | 17 | 12 | motorbike 10, car 1, bicycle 1 |
| park | 23 | off | 17 | 4 | motorbike 4 |
| park | 2 | off | 17 | 0 |  |
| spawn street | 6 | on | 0 | 0 |  |
| spawn street | 9 | on | 0 | 0 |  |
| spawn street | 13 | on | 0 | 0 |  |
| spawn street | 17.5 | on | 0 | 0 |  |
| spawn street | 20 | on | 0 | 0 |  |
| spawn street | 23 | on | 0 | 0 |  |
| spawn street | 2 | on | 0 | 0 |  |
| town hall | 6 | on | 16 | 0 |  |
| town hall | 9 | on | 14 | 5 | motorbike 5 |
| town hall | 13 | on | 15 | 8 | motorbike 8 |
| town hall | 17.5 | on | 15 | 20 | motorbike 15, car 3, bicycle 2 |
| town hall | 20 | on | 14 | 20 | motorbike 14, car 3, bicycle 3 |
| town hall | 23 | on | 15 | 18 | motorbike 12, car 3, bicycle 3 |
| town hall | 2 | on | 15 | 16 | car 3, motorbike 10, bicycle 3 |
| market | 6 | on | 0 | 0 |  |
| market | 9 | on | 0 | 0 |  |
| market | 13 | on | 0 | 0 |  |
| market | 17.5 | on | 0 | 0 |  |
| market | 20 | on | 0 | 0 |  |
| market | 23 | on | 0 | 0 |  |
| market | 2 | on | 0 | 0 |  |
| railway station | 6 | on | 0 | 0 |  |
| railway station | 9 | on | 0 | 0 |  |
| railway station | 13 | on | 0 | 0 |  |
| railway station | 17.5 | on | 0 | 0 |  |
| railway station | 20 | on | 0 | 0 |  |
| railway station | 23 | on | 0 | 0 |  |
| railway station | 2 | on | 0 | 0 |  |
| park | 6 | on | 17 | 0 |  |
| park | 9 | on | 18 | 8 | motorbike 7, car 1 |
| park | 13 | on | 19 | 9 | motorbike 8, car 1 |
| park | 17.5 | on | 18 | 14 | car 1, motorbike 11, bicycle 2 |
| park | 20 | on | 17 | 13 | motorbike 10, car 1, bicycle 2 |
| park | 23 | on | 17 | 5 | motorbike 4, car 1 |
| park | 2 | on | 16 | 0 |  |

### Evening show at the town hall

People 24 (455 seated, null seats), expected {"staff":16,"visitors":1,"seated":463}; sound outside {"lvl":-40.95942826789357,"shelter":0}, inside {"lvl":-31.121164902061413,"shelter":0,"ind":{"how":"site","site":"townhall"}}.

People 24 (455 seated, null seats), expected {"staff":16,"visitors":1,"seated":463}; sound outside {"lvl":-30.016649485722347,"shelter":0}, inside {"lvl":-27.22939263193009,"shelter":0,"ind":{"how":"site","site":"townhall"}}.

Console errors seen: 0.
