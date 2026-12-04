# Open-world phenomena checklist

Scope: systems and small living-world details that open-world and life-sim games use to feel alive. Written for a stylised, seeded, three.js browser world with one character who has needs, motives and rewards.

## How to read this

- **Known in**: games where the item is a known feature or design focus. Items marked `(gk)` come from general knowledge of these games and were not re-checked in this pass. Items marked `(unverified)` are fan or press claims that the research found but could not confirm.
- **Cost (S/M/L)**: rough build effort for us. S = under a day of focused work, M = a few days, L = a week or more, or needs a new system.
- **Feeds needs/reward**: Y = directly moves a character need, motive, mood, or reward. P = partly. N = world texture only.

Research basis: GDC Vault and GDC session listings, Game Developer and Gamasutra write-ups, Paradox dev diaries (Cities: Skylines II), press coverage of RDR2, GTA VI previews, Watch Dogs: Legion, Spider-Man, Cyberpunk 2077 and Like a Dragon. Full links are in Sources.

## Key design takeaways from the research

- Schedules are the core of "alive". RDR2 and Cyberpunk 2077 both built routines (wake, work, leisure, sleep) per NPC. Watch Dogs: Legion gave every NPC a job and home from procedural profiles.
- Crowds are a budget problem. AC Unity used low-res/high-res NPC swapping with pooling. Kingdom Come: Deliverance II simulates thousands of NPCs, with coarse simulation for far ones.
- Traffic needs a purpose. Cities: Skylines II gives agents destinations, a cost model (time, comfort, behaviour, money), and lane changes that respond to emergencies.
- Consequences should be non-violent too (fines, towing, reputation, witnesses). Several of these also drain money or needs.
- Zelda BOTW's GDC 2017 talk framed design as "multiplicative": objects react to the player and to each other. That is a cheap source of emergence.
- Sims and RimWorld show the needs-to-mood-to-behaviour loop (motives decay, thoughts raise or lower mood, low mood changes actions).

---

## 1. World structure, streaming and LOD

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| WS-01 | Distance-based chunk streaming | Load and unload world cells as the player moves | GTA V, RDR2, Spider-Man (gk) | M | N |
| WS-02 | Model LOD swaps | Lower-poly versions at distance | All open worlds (gk) | M | N |
| WS-03 | Impostors / billboards | Flat sprites stand in for far buildings and crowds | RDR2, Spider-Man (gk) | M | N |
| WS-04 | Movement-predictive prefetch | Stream toward the direction of travel, not just radius | Spider-Man (fast traversal) (gk) | M | N |
| WS-05 | Pop-in masking | Fog, dithering or fade hides load edges | All open worlds (gk) | S | N |
| WS-06 | Seeded procedural city | Streets, blocks and buildings from a seed | Spider-Man (procedural Manhattan talk, GDC) | L | N |
| WS-07 | Hand-placed anchors in procedural fill | Landmarks authored, filler generated | Spider-Man (gk) | M | P |
| WS-08 | Off-screen simulation culling | Far NPCs run on schedule-only, not full physics | Kingdom Come: Deliverance II (GDC), Watch Dogs: Legion | M | Y |
| WS-09 | Interior/exterior seams | Load zones, short fade, or streamed interior | GTA V, Yakuza (gk) | M | N |
| WS-10 | Fog of exploration | Unvisited areas shown dim or blank on the map | Zelda BOTW (Sheikah towers), Ubisoft maps (gk) | S | Y |
| WS-11 | District identity | Each district has palette, density and sound signature | Yakuza (Kamurocho vs Sotenbori) (gk) | M | N |
| WS-12 | Kit-of-parts reuse | Modular buildings reused to save memory and make districts memorable | Like a Dragon (asset reuse, GDC 2025 coverage) | M | N |

## 2. Time, calendar, schedules

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| TM-01 | Game clock with day/night | Time runs and drives light and activity | GTA V, Zelda BOTW (gk) | S | Y |
| TM-02 | Business hours | Shops, bars and offices open and close on a schedule | GTA V, Yakuza (gk) | S | Y |
| TM-03 | Per-NPC sleep and wake | Residents sleep at home and wake at set times | RDR2 (gk), Sims | M | Y |
| TM-04 | Shift work for NPCs | Workers arrive, work a shift and leave | Cyberpunk 2077 (unique daily routines, announced 2020), Watch Dogs: Legion | M | Y |
| TM-05 | Recurring weekly events | Market day, sports night, weekly rush | Cities: Skylines (gk) | S | Y |
| TM-06 | Calendar with dates and holidays | Dated events, seasonal festivals | Yakuza (gk) | M | Y |
| TM-07 | Phone appointments | Timed obligations appear on the phone | Yakuza (gk) | S | Y |
| TM-08 | Time skip with cost | Sleep or wait advances time and costs something | Sims, Yakuza (gk) | S | Y |
| TM-09 | Time-of-day density curve | Traffic and crowds peak at commute and lunch | Cities: Skylines II (citizen lifepaths) | M | N |
| TM-10 | Night-time district shift | Different people and shops after dark | Shenmue (gk) | S | N |
| TM-11 | Lit windows at night | Interior lights mark occupied buildings | General (gk) | S | N |
| TM-12 | Schedule disruption | Closures, storms or events override routines | Watch Dogs: Legion (guards pulled from schedules during missions, Ubisoft GDC) | M | P |
| TM-13 | Pausable time (player) | Time scale slider for review and accessibility | General | S | N |

## 3. NPC life

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| NP-01 | Daily routine chain | Ordered actions with places and times (wake, commute, work, lunch, home) | RDR2, Cyberpunk 2077, Shenmue | M | Y |
| NP-02 | Job per NPC | Each NPC has work and a workplace | Watch Dogs: Legion (Census system), Cyberpunk 2077 | M | Y |
| NP-03 | Home per NPC | Each NPC has a residence they return to | Watch Dogs: Legion | M | Y |
| NP-04 | Personality traits | Traits change routine and reactions | The Sims (motive decay per personality), Watch Dogs: Legion | M | Y |
| NP-05 | Need-driven NPC behaviour | Hungry or tired NPCs go to food or bed | The Sims, RimWorld | M | Y |
| NP-06 | Memory of player actions | NPCs remember crimes or kindness | GTA VI (unverified, not confirmed by Rockstar) | M | Y |
| NP-07 | Neighbourhood reputation | Local opinion of the player per district | Yakuza, Watch Dogs (gk) | M | Y |
| NP-08 | Acknowledgement | NPC nods, looks or waves at the player | RDR2 (gk) | S | Y |
| NP-09 | Gossip propagation | Information spreads through NPC pairs | Watch Dogs: Legion (unverified) | M | Y |
| NP-10 | Pair conversations | Two NPCs stop and talk, then move on | Spider-Man 2 (crowd dialogue blended from prompts, interview) | M | Y |
| NP-11 | Relationship graph | Friends, rivals and family links | The Sims, Watch Dogs: Legion (gk) | M | Y |
| NP-12 | Reaction to crime | Flee, film, call police, or help | GTA V, RDR2 (gk) | M | Y |
| NP-13 | Reaction to player appearance | Stares or comments on clothing and state | GTA VI (unverified) | S | Y |
| NP-14 | Idle animations | Smoke, phone, stretch, sit on bench | RDR2, Spider-Man (gk) | S | P |
| NP-15 | Demographic variety | Age, look, accent, job drawn from profiles | Watch Dogs: Legion (procedural profiles, GDC) | M | N |
| NP-16 | Named recurring NPCs | Specific people with arcs across days | Shenmue (gk), Yakuza (gk) | M | Y |
| NP-17 | Context barks | Short lines matched to situation | RDR2, Spider-Man (gk) | S | Y |
| NP-18 | Phone-using NPCs | NPCs text or call, shown by animation | GTA V (gk) | S | N |
| NP-19 | NPC needs visible | Yawns, hunger signs, tired walk | The Sims, RimWorld (mood shows in behaviour) | S | Y |
| NP-20 | Walk-with-purpose pathing | Paths follow sidewalks and real destinations | Cities: Skylines II, RDR2 (gk) | M | N |
| NP-21 | Errands | NPCs go shopping, pick up kids, drop off packages | Cyberpunk 2077, Cities: Skylines II (citizen lifepath) | M | Y |
| NP-22 | Sit and rest spots | NPCs use benches, steps, park seats | General (gk) | S | N |
| NP-23 | Shopkeeper behaviour | Owners open, close and serve on schedule | GTA V, Yakuza (gk) | S | Y |
| NP-24 | Socialising | NPCs meet at bars, parks, queues | RDR2, Sims (gk) | M | Y |
| NP-25 | Emotion state on NPCs | Mood shows as walk, face and speech | RimWorld (mood per colonist), Sims | M | Y |

## 4. Crowds

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| CR-01 | Density by zone | Dense downtown, sparse suburbs | AC Unity (crowd tech, GDC 2015), Cyberpunk 2077 | M | N |
| CR-02 | Low/high NPC swap | Far NPCs use cheap models, swap when near | AC Unity (AI recycling pooling, GDC 2015) | M | N |
| CR-03 | Sidewalk flow | Crowd moves along paths and does not clump | AC Unity (gk) | M | N |
| CR-04 | Scatter reaction | Crowd flees on gunfire, crash or car | Cyberpunk 2077 (crowds scared, Tom's Hardware) | S | N |
| CR-05 | Systemic crowd events | Designed events staged with hundreds of NPCs | AC Unity (Blondeau GDC 2015 postmortem) | M | Y |
| CR-06 | Density setting | Player can tune crowd amount | Cyberpunk 2077 (unverified claim) | S | N |
| CR-07 | Attraction clusters | Queues, street performers, food stalls | General (gk) | M | Y |
| CR-08 | Rain dispersal | Crowd thins in bad weather | RDR2 (gk) | S | N |
| CR-09 | Far-NPC despawn | Off-screen NPCs removed and respawned by schedule | Cyberpunk 2077 (gk) | M | N |
| CR-10 | Crowd audio layer | Walla murmur under dialogue | Spider-Man 2 (recorded walla groups) | S | N |
| CR-11 | Crowd mood by time | Evening crowds louder and looser | General (gk) | S | N |
| CR-12 | Sidestep avoidance | Pedestrians avoid each other without stopping | AC Unity (gk) | M | N |

## 5. Traffic and vehicles

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| TR-01 | Traffic lights and right of way | Signal phases and yield rules | GTA V, Cities: Skylines (gk) | M | N |
| TR-02 | Agents with destinations | Cars drive to real places, not random loops | Cities: Skylines II (agent route cost: time, comfort, behaviour, money) | L | P |
| TR-03 | Lane change and overtake | Vehicles change lanes to pass or avoid | Cities: Skylines II (dev diary) | M | N |
| TR-04 | Emergency yield | Traffic pulls aside for sirens | Cities: Skylines II (dev diary) | M | N |
| TR-05 | Parked car density | Parked cars along kerbs, parking spots | GTA V (gk) | M | N |
| TR-06 | Idle car despawn | Stuck or idle cars removed to stop jams | Cyberpunk 2077 (speculated by critic; Tom's Hardware) | S | N |
| TR-07 | Jam resolution | Vehicles reroute or wait when blocked | Cities: Skylines (Game Developer write-up on jams) | M | N |
| TR-08 | Damage states | Dents, smoke, broken lights | GTA V, Watch Dogs (gk) | M | P |
| TR-09 | Fuel or charge | Vehicles consume fuel and need stops | GTA V, Mafia (gk) | M | Y |
| TR-10 | Garage storage | Cars kept in garages, swapped at will | GTA V, Watch Dogs (gk) | M | Y |
| TR-11 | Ownership and insurance | Owned cars cost upkeep; stolen cars trigger police | GTA V (gk) | M | Y |
| TR-12 | Carjack and occupant reaction | Driver exits, passenger reacts | GTA V (gk) | S | N |
| TR-13 | Horns and honks | Impatient honks in jams | General (gk) | S | N |
| TR-14 | Vehicle upkeep cost | Maintenance and cleaning cost money | Cities: Skylines II (gk) | M | Y |
| TR-15 | Bike and scooter rental | Hire from stand, return to dock | Dockless scooter apps (gk) | M | Y |
| TR-16 | Pedestrian collision with ragdoll | Hit people fall and react | GTA V (gk) | M | N |
| TR-17 | In-car radio | Radio plays in car with station change | GTA V (gk) | S | Y |
| TR-18 | Driving licence or skill | Learning to drive changes handling | Mafia (gk) | M | Y |

## 6. Public transport

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| PT-01 | Bus routes and stops | Buses follow a loop and stop at marked points | GTA V, Cities: Skylines (gk) | M | Y |
| PT-02 | Subway or train station | Platforms, timetable, arrival sound | Watch Dogs (metro), Yakuza (gk) | L | Y |
| PT-03 | Taxi call | Hail or call a cab to a point | GTA V, Watch Dogs (gk) | M | Y |
| PT-04 | Ferry crossing | Boat across water with schedule | GTA V (gk) | M | Y |
| PT-05 | Fare payment | Pay per ride, shown on account | Watch Dogs (gk) | S | Y |
| PT-06 | Transit passengers | NPCs ride transit and sit | Cities: Skylines (gk) | M | N |
| PT-07 | Walk vs ride choice | Time and cost decide the trip | General (gk) | S | P |
| PT-08 | Level crossing barrier | Rail crossing closes for trains | Cities: Skylines (gk) | M | N |
| PT-09 | Transit map | Lines drawn on a map, planned routes | Cities: Skylines (gk) | M | Y |
| PT-10 | Stations as social spaces | Shops and benches at stops | General (gk) | S | P |

## 7. Interiors and businesses

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| IN-01 | Enter most buildings | Interiors reachable through doors | RDR2 (interiors detailed per Rockstar), Yakuza (gk) | L | Y |
| IN-02 | Floor-by-floor buildings | Stairs or lifts to each floor | General (gk) | M | Y |
| IN-03 | Interior NPC routines | Staff and residents act inside | RDR2 (gk) | M | Y |
| IN-04 | Shop inventory and purchase | Stock list, buy and sell | GTA V, Yakuza (gk) | M | Y |
| IN-05 | Restaurant loop | Order, eat, pay, tip | Yakuza, Sims (gk) | M | Y |
| IN-06 | Bar and drinks | Drink, socialise, get tipsy | RDR2 saloons (gk) | M | Y |
| IN-07 | Arcade and games | Billiards, arcade, darts | Yakuza (gk) | M | Y |
| IN-08 | Karaoke and music venue | Sing or listen | Yakuza (gk) | M | Y |
| IN-09 | Hostess or host club social venue | Paid social venue with mini-loop | Yakuza 0 (gk) | M | Y |
| IN-10 | Business management | Run a business; staff and stock | Like a Dragon (PlayStation interview) | L | Y |
| IN-11 | Gym | Exercise raises fitness and costs money | Sims, GTA (gk) | M | Y |
| IN-12 | Clinic | Heal or treat illness for money | Sims (gk) | S | Y |
| IN-13 | Hotel or rented room | Sleep for a price | Sims, GTA (gk) | S | Y |
| IN-14 | Locked doors and hours | Closed doors, opening times, keys | General (gk) | S | P |
| IN-15 | Toilets and washrooms | Public toilets for bladder need | Sims (gk) | S | Y |
| IN-16 | Storage lockers | Keep items outside inventory | Yakuza (gk) | S | N |

## 8. Economy, jobs and shops

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| EC-01 | Income: job wages | Paid shifts | GTA V, Yakuza (gk) | M | Y |
| EC-02 | Income: gig work | Delivery, taxi, tips | GTA V (gk) | M | Y |
| EC-03 | Income: sales | Sell found or made items | RDR2 (gk) | S | Y |
| EC-04 | Sink: rent | Recurring housing cost | GTA, Yakuza (gk) | M | Y |
| EC-05 | Sink: food | Eating costs money | Sims (gk) | S | Y |
| EC-06 | Sink: fuel and upkeep | Running a car costs money | GTA V (gk) | S | Y |
| EC-07 | Sink: fines | Tickets and towing cost money | GTA V (gk) | S | Y |
| EC-08 | Prices with supply and demand | Price moves with stock and events | General (gk) | M | Y |
| EC-09 | Tipping | Tip for service, shows in mood | General (gk) | S | Y |
| EC-10 | Savings and bank | Balance, interest or fee | Yakuza (gk) | S | Y |
| EC-11 | Housing purchase | Buy or rent a property | GTA, Yakuza, Cyberpunk 2077 (gk) | M | Y |
| EC-12 | Debt and consequences | Unpaid bills trigger stress or loss | General (gk) | M | Y |
| EC-13 | Resell market | Sell surplus to a dealer | RDR2 (gk) | S | Y |
| EC-14 | Black market | Illegal goods with risk | Watch Dogs, Mafia (gk) | M | Y |
| EC-15 | Price signage | Shop signs show prices and sales | General (gk) | S | N |
| EC-16 | Job performance | Rating changes pay and hours | Sims, Yakuza (gk) | M | Y |

## 9. Weather and seasons

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| WE-01 | Weather states | Clear, cloud, rain, fog, snow | RDR2, Zelda BOTW (gk) | M | P |
| WE-02 | Rain changes NPC behaviour | Umbrellas, shelter, fewer people | RDR2 (gk) | S | Y |
| WE-03 | Wet surfaces | Puddles and slippery road | General (gk) | S | N |
| WE-04 | Wind on world | Leaves, paper, cloth sway | Zelda BOTW (gk) | S | N |
| WE-05 | Seasonal palette | Foliage and sky change with season | RDR2 (gk) | M | N |
| WE-06 | Temperature and clothing | Cold or hot changes comfort | RDR2 (clothing, gk) | M | Y |
| WE-07 | Storm warning | Forecast then event | General (gk) | M | Y |
| WE-08 | Sunrise and sunset quality | Light changes for mood | General (gk) | S | N |
| WE-09 | Thunder timing | Lightning, then sound later | General (gk) | S | N |
| WE-10 | Forecast on phone | Shows next hours | General (gk) | S | Y |

## 10. Nature and animals

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| NA-01 | Bird flocks | Flocks scatter and reform | RDR2 (wildlife talk, GDC 2020 coverage) | M | N |
| NA-02 | Street dogs and cats | Wander, chase, sit | GTA V (gk) | M | Y |
| NA-03 | Pets with needs | Owned pets have motives | The Sims | M | Y |
| NA-04 | Fish and sea life | Swim near water | BOTW (gk) | S | N |
| NA-05 | Insects and fireflies | Night ambience | General (gk) | S | N |
| NA-06 | Predator and prey | Animals hunt and flee | RDR2 (gk) | M | N |
| NA-07 | Foliage sway and sound | Wind on plants | BOTW (gk) | S | N |
| NA-08 | Tide cycle | Water level and sand change | General (gk) | S | N |
| NA-09 | Jungle layered ambience | Canopy and insect layers | General (gk) | S | N |
| NA-10 | Plant growth and harvest | Plants grow and can be picked | BOTW, Sims (gk) | M | Y |
| NA-11 | Animal reaction to player | Flee, curious, ignore | RDR2 (gk) | M | Y |
| NA-12 | Animal tracking | Tracks and signs for hunting | RDR2 (gk) | M | Y |

## 11. Sound, music and radio

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| SN-01 | District ambience by time | Layers change with district and hour | Spider-Man (soundscape GDC talk, 2018/2019) | M | N |
| SN-02 | Walla crowd layer | Recorded crowd murmur | Spider-Man 2 (interview) | S | N |
| SN-03 | Radio stations with DJs and ads | Stations in cars and shops | GTA V (gk) | M | Y |
| SN-04 | Shop music | Each shop plays its own music | General (gk) | S | Y |
| SN-05 | Distance attenuation and occlusion | Sounds fade and muffle through walls | General (gk) | M | N |
| SN-06 | Dynamic music | Music follows mood or activity | RDR2 (gk) | M | Y |
| SN-07 | Phone tones | Text, call and voicemail sounds | GTA V (gk) | S | Y |
| SN-08 | Weather sound layers | Rain, wind, thunder beds | General (gk) | S | N |
| SN-09 | Footstep surfaces | Steps change on surface type | General (gk) | S | N |
| SN-10 | Overheard clues | Nearby chatter gives story hints | Spider-Man (gk) | M | Y |
| SN-11 | Deliberate silence | Quiet moments as rest | General (gk) | S | Y |
| SN-12 | Sound variation bank | Random pick with no repeats | General (gk) | S | N |

## 12. Player body

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| PB-01 | Energy bar | Drops with effort, refills on rest | The Sims (gk) | S | Y |
| PB-02 | Hunger and thirst | Needs met by eating and drinking | The Sims (gk) | M | Y |
| PB-03 | Hygiene | Washing and showers | The Sims (gk) | S | Y |
| PB-04 | Clothing wear and comfort | Dirt, wet and fit affect comfort | RDR2 (gk) | M | Y |
| PB-05 | Injury and healing | Injuries slow and heal over time | RDR2, GTA (gk) | M | Y |
| PB-06 | Illness | Caught from weather or food | The Sims (gk) | M | Y |
| PB-07 | Sleep debt | Lack of sleep lowers all stats | The Sims (gk) | M | Y |
| PB-08 | Posture and body state | Slumped, tired, bright | General (gk) | S | Y |
| PB-09 | Grooming and appearance | Hair and look change how NPCs react | RDR2, Yakuza (gk) | M | Y |
| PB-10 | Bladder | Toilet need | The Sims (gk) | S | Y |
| PB-11 | Exertion after dance, swim, sprint | Breath and sweat | General (gk) | S | Y |
| PB-12 | Regen when safe | Health returns out of combat | GTA V (gk) | S | Y |
| PB-13 | Caffeine and alcohol | Temporary stat changes | RDR2, Yakuza (gk) | M | Y |
| PB-14 | Social touch | Handshake, hug, high five | RDR2 (gk) | S | Y |

## 13. Phone, UI, map and waypoints

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| UI-01 | Phone with contacts and texts | Messages, calls, apps | GTA V, Yakuza (gk) | M | Y |
| UI-02 | Map with discovered areas | Points of interest on map | GTA, BOTW (gk) | M | N |
| UI-03 | Waypoint route line | Guided route | GTA V (gk) | S | N |
| UI-04 | Needs on minimap or HUD | Small need icons | The Sims (gk) | S | Y |
| UI-05 | Journal of events | Logs what happened and who | RDR2 (gk) | M | Y |
| UI-06 | Notifications | Needs and appointment alerts | The Sims (gk) | S | Y |
| UI-07 | Contextual prompts | Shows what can be done here | GTA V (gk) | S | N |
| UI-08 | Tooltips and help | Short help text | General (gk) | S | N |
| UI-09 | Plain-language status | "You feel tired" text | The Sims (gk) | S | Y |
| UI-10 | Photo mode | Pose and frame the world | Spider-Man (gk) | M | Y |
| UI-11 | Fast travel | Jump between known points | GTA V (gk) | S | P |
| UI-12 | Landmark navigation | Find places by sight | BOTW (gk) | M | Y |

## 14. Police, law and consequences

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| LW-01 | Wanted or heat level | Escalating response to crime | GTA V (gk) | M | N |
| LW-02 | Witness-based detection | Crime seen by NPC is reported | GTA VI preview (unverified) | M | Y |
| LW-03 | Fines and tickets | Money cost, no violence | GTA V (gk) | S | Y |
| LW-04 | Court or jail time skip | Time and money lost | GTA V (gk) | M | Y |
| LW-05 | Police patrol routines | Officers have beats and shifts | GTA V (gk) | M | N |
| LW-06 | Bribery or escape | Pay to end heat | Mafia (gk) | M | Y |
| LW-07 | Towing and impound | Car removed, fee to recover | GTA V (gk) | S | Y |
| LW-08 | Reputation loss | Shops and NPCs refuse service | Yakuza (gk) | M | Y |
| LW-09 | Delayed reporting | Witnesses report after a while | GTA VI (unverified) | M | N |
| LW-10 | Traffic rule enforcement | Speed cameras or officers | Cities: Skylines II (gk) | S | Y |
| LW-11 | Bystander intervention | Bystanders call help or intervene | Spider-Man (gk) | M | Y |
| LW-12 | Lost property office | Recover lost items | General (gk) | S | N |

## 15. Events and emergent situations

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| EV-01 | Random street events | Fight, accident, performer | GTA V (gk) | M | Y |
| EV-02 | Accident aftermath | Scene, debris, witnesses | GTA V (gk) | M | N |
| EV-03 | Festivals and parades | Scheduled big event | RDR2, Yakuza (gk) | L | Y |
| EV-04 | Protests | Crowd marches with signs | Watch Dogs (gk) | L | N |
| EV-05 | Lost pet or person requests | NPCs ask for help | Yakuza, Spider-Man (gk) | M | Y |
| EV-06 | Pop-up vendor | Stall appears for a day | General (gk) | S | Y |
| EV-07 | Blackout | Power cut changes streets and shops | General (gk) | M | N |
| EV-08 | Fire and emergency response | Fire trucks and crowd | Spider-Man (gk) | M | N |
| EV-09 | Rumour chain | Missing person or rumour travels | RDR2 (gk) | M | Y |
| EV-10 | Multiplicative cascade | One event creates another | Zelda BOTW (GDC 2017 "multiplicative" design) | L | N |
| EV-11 | Sunset beach gathering | Crowd gathers at dusk | General (gk) | S | Y |
| EV-12 | Busker near player | Music draws a small crowd | General (gk) | M | Y |

## 16. Physics and destruction

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| PH-01 | Ragdoll | Falling NPCs and cars | GTA V (gk) | M | N |
| PH-02 | Throwable objects | Pick up, stack, throw | Zelda BOTW (gk) | M | Y |
| PH-03 | Breakable glass and props | Break on impact | Spider-Man (gk) | M | N |
| PH-04 | Water physics | Swim, waves, splash | GTA V, BOTW (gk) | M | Y |
| PH-05 | Cloth simulation | Clothing and flags | RDR2 (gk) | L | N |
| PH-06 | Elemental interactions | Fire, wind and water change objects | Zelda BOTW (GDC 2017 talk) | L | N |
| PH-07 | Wind on light objects | Leaves and paper move | BOTW (gk) | S | N |
| PH-08 | Footprints in sand or snow | Deform the surface | RDR2 (gk) | M | N |

## 17. Camera

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| CM-01 | Cinematic cuts | Moment-driven cuts | GTA V, RDR2 (gk) | M | N |
| CM-02 | Smart follow camera | Frames the player, avoids walls | GTA V, Spider-Man (gk) | M | N |
| CM-03 | Free look | Orbit or hold to look | Spider-Man (gk) | S | N |
| CM-04 | Photo mode | Freeze and frame | Spider-Man (gk) | M | Y |
| CM-05 | Impact shake | Shake on hits and sounds | General (gk) | S | N |
| CM-06 | Idle breathing | Gentle motion when still | General (gk) | S | N |
| CM-07 | Emotional zoom | Slow push on reaction | RDR2 (gk) | S | Y |
| CM-08 | Collision avoidance | Camera slides past geometry | General (gk) | M | N |

## 18. Accessibility

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| AC-01 | Subtitles and text size | Readable text | All major games (gk) | S | N |
| AC-02 | Colour-blind modes | Palette options | All major games (gk) | S | N |
| AC-03 | Remappable controls | Any key or button | All major games (gk) | S | N |
| AC-04 | Reduce motion | Turns off shake and blur | All major games (gk) | S | N |
| AC-05 | Audio cues for visuals | Sounds carry information | All major games (gk) | M | N |
| AC-06 | Assist modes | Auto-drive, easier aim | Various (gk) | M | N |
| AC-07 | Time scale control | Slow the world | General | S | N |
| AC-08 | Haptics options | Vibration on or off | General (gk) | S | N |
| AC-09 | High-contrast HUD | Clear HUD option | General (gk) | S | N |
| AC-10 | Skippable tutorials | Skip and re-read | General (gk) | S | N |

## 19. Performance tricks

| ID | Phenomenon | What it does | Known in | Cost | Feeds |
|---|---|---|---|---|---|
| PF-01 | Spatial hashing | Fast neighbour lookup for NPCs | General (gk) | M | N |
| PF-02 | Animation LOD and bone culling | Fewer bones at distance | RDR2 (gk) | M | N |
| PF-03 | Time-sliced AI | Spread AI over frames | General (gk) | M | N |
| PF-04 | Object pooling | Reuse NPC and car objects | AC Unity (GDC 2015) | M | N |
| PF-05 | Baked lighting | Lighting pre-computed | General (gk) | M | N |
| PF-06 | Instancing | Repeat props in one draw | General (gk) | M | N |
| PF-07 | Multithreaded frame | Jobs in parallel | Cyberpunk 2077 (GDC 2024 frame talk) | L | N |
| PF-08 | Interior occlusion | Hide rooms not seen | General (gk) | M | N |
| PF-09 | Coarse far-NPC simulation | Abstract state for far NPCs | Kingdom Come: Deliverance II (GDC) | M | Y |
| PF-10 | Schedule teleport | Move NPC by schedule, not pathing | Watch Dogs: Legion (gk) | M | N |
| PF-11 | Seeded determinism | Same world from seed, no save of the world | General | M | N |
| PF-12 | Background asset streaming | Load on a worker | General (gk) | M | N |

---

## Gaps for a world like ours (ranked)

| # | Gap | Why it matters | Where it hits |
|---|---|---|---|
| 1 | No daily routines for NPCs | Biggest single "alive" signal | NP-01, TM-03, TM-04 |
| 2 | No memory or reputation | Player actions have no echo | NP-06, NP-07, LW-08 |
| 3 | Traffic has no purpose | Cars loop instead of commuting | TR-02, PT-01 |
| 4 | Few money sinks | Needs and money do not interact | EC-04 to EC-07 |
| 5 | No witness-based law | Crime has no social cost | LW-02, LW-03 |
| 6 | Weather does not change people | Rain and cold have no effect on behaviour | WE-02, WE-06 |
| 7 | Shops and work have no hours | World feels always open | TM-02, EC-01 |
| 8 | No cascades | Events do not trigger events | EV-10 |
| 9 | Far NPCs not abstracted | Scale will stall | WS-08, PF-09 |
| 10 | Crowd events missing | Public moments are rare | CR-05, EV-01 |

## Sources

- GDC Vault, Kingdom Come: Deliverance II, "Supporting Thousands of NPCs": https://gdcvault.com/play/1035718/Supporting-Thousands-of-NPCs-in
- GDC Schedule, same session: https://schedule.gdconf.com/session/supporting-thousands-of-npcs-in-kingdom-come-deliverance-kingdom-come-deliverance-ii/915120
- GDC Vault, AC Unity, "Postmortem: Developing Systemic Crowd Events": https://www.gdcvault.com/play/1022211/Postmortem-Developing-Systemic-Crowd-Events
- GDC Vault, AC Unity, "Massive Crowd on Assassin's Creed Unity: AI Recycling": https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s
- GDC news, AC Unity crowds at GDC 2015: https://gdconf.com/article/learn-about-assassin-s-creed-unity-s-dynamic-crowds-at-gdc-2015/
- Game Developer, Watch Dogs: Legion "Play as Anyone" simulation: https://www.gamedeveloper.com/design/how-watch-dogs-legion-s-play-as-anyone-simulation-works
- Ubisoft News, Watch Dogs: Legion tools: https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london
- GDC Vault, Watch Dogs: Legion AI Summit "Missions Played As Anyone": https://gdcvault.com/play/1027145/AI-Summit-Missions-Played-As
- Game Developer, Cities: Skylines traffic: https://gamedeveloper.com/design/how-traffic-works-in-cities-skylines
- Paradox, Cities: Skylines II traffic AI: https://paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai
- Paradox, Cities: Skylines II citizen lifepath: https://www.paradoxinteractive.com/games/cities-skylines-ii/features/citizen-simulation-lifepath
- GDC Vault, Marvel's Spider-Man "Designing the Bustling Soundscape": https://gdcvault.com/play/1026097/Designing-the-Bustling-Soundscape-of
- GDC Vault, Marvel's Spider-Man technical postmortem: https://gdcvault.com/play/1026496
- 80.lv, Marvel's Spider-Man technical postmortem: https://80.lv/articles/marvels-spider-man-a-technical-postmortem
- GamesRadar, Spider-Man 2 city sound and walla: https://gamesradar.com/marvels-spider-man-2-developer-created-the-sounds-of-new-york-city-by-getting-a-bunch-of-people-to-talk-and-walk-around-in-circles
- Tom's Hardware, Cyberpunk 2077 idling cars and crowds: https://www.tomshardware.com/news/cyberpunk-deletes-idling-cars-scared-crowds
- EIP, Cyberpunk 2077 crowd AI: https://eip.gg/cyberpunk-2077/news/where-are-all-the-people-cyberpunk-2077s-crowd-ai/
- GamingBible, Cyberpunk 2077 NPC daily routines (2020): https://www.gamingbible.com/news/games-cyberpunk-2077-to-feature-npcs-with-unique-daily-routines-20200609
- GDC 2024 slides, Cyberpunk 2077 "Anatomy of a frame": https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Tremblay_Charles_Anatomy_of_a.pdf
- PC Gamer, Cyberpunk 2077 believability: https://pcgamer.com/as-cdpr-resurrected-cyberpunk-2077-it-focused-on-one-word-believability
- Wccftech, RDR2 evolved NPCs and interiors: https://wccftech.com/rockstar-talks-about-rdr2-evolved-npcs/
- GamesRadar, GTA VI NPC system origin (from RDR2): https://www.gamesradar.com/games/grand-theft-auto/a-fundamental-red-dead-redemption-2-system-provided-the-basis-for-how-gta-6s-npcs-work-but-it-was-nearly-cut-because-of-an-ambitious-rockstar-studio-head/
- GamesRadar, GTA VI NPC interaction returns, "much further": https://www.gamesradar.com/games/grand-theft-auto/rockstar-lead-says-gta-6-takes-npc-interactions-much-further-than-red-dead-redemption-2-and-its-system-is-returning-and-evolved/
- GFinity, GTA VI NPC animation count: https://www.gfinityesports.com/article/gta-6-npcs-detailed-how-rockstar-built-over-600000-animations
- GtaBase, GTA VI preview recap: https://www.gtabase.com/articles/gta-6/gta-6-previews-recap-all-new-gameplay-features-revealed
- GDC Festival of Gaming, RDR2 wildlife talk (2020): https://gdconf.com/news/learn-how-rockstar-breathed-life-wildlife-red-dead-redemption-2-gdc
- Medium, RDR2 AI analysis part 1: https://medium.com/the-sound-of-ai/the-reality-of-red-dead-redemption-2s-ai-part-1-c276e9da2763
- PC Gamer, RDR2 NPC lives: https://pcgamer.com/red-dead-redemption-2-npcs-lead-interesting-lives
- Business Insider, RDR2 NPC full-day video: https://businessinsider.nl/red-dead-redemption-2-following-npcs-for-full-day-video-2018-11
- IEEE SSCI 2022, planning for millions of NPCs (RDR2 benchmark): https://www.lamsade.dauphine.fr/~cazenave/papers/IEEE_SSCI_2022.pdf
- PC Gamer, Shenmue NPC lives: https://pcgamer.com/the-secret-lives-of-shenmues-npcs
- Shacknews, Like a Dragon GDC 2025 panel: https://shacknews.com/article/143604/like-a-dragon-yakuza-gdc-2025-panel
- GamesRadar, Like a Dragon team on 10 games: https://gamesradar.com/like-a-dragon-lead-explains-how-10-yakuza-games-were-made-in-the-time-between-gtas-i-dont-think-many-companies-are-doing-this
- 80.lv, Like a Dragon map asset reuse: https://80.lv/articles/like-a-dragon-devs-on-the-effective-reuse-of-kamuroch-map-assets
- GamingBible, Yakuza minigames and side quests: https://www.gamingbible.com/features/yakuza-nothing-without-minigames-side-quests-047656-20250826
- Engadget, Zelda BOTW GDC 2017 talk: https://www.engadget.com/2017/03/12/breath-of-the-wild-gdc-talk/
- AOL, "Breath of the Wild creators explain how they bucked tradition": https://www.aol.com/news/2017-03-12-breath-of-the-wild-gdc-talk.html
- Sims Wiki, motives: https://sims.fandom.com/wiki/Motive
- The Sims Wiki, mood: https://www.thesimswiki.com/wiki/Mood
- RimWorld Wiki, Mood: https://www.rimworldwiki.com/wiki/Mood
- RimWorld Wiki, Thoughts List: https://rimworldwiki.com/wiki/Thoughts_List
