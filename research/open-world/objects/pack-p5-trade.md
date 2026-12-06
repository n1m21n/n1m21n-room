# Room pack P5, trade                    kind: room kinds (doc 19 section 7), used by kits E and G

Seven room kinds for the town's haat, covered market, mandi, fish landing and hotel: **stall, shed, cold room, auction
floor, hotel lobby, guest room, restaurant**. (The shop already exists: shops.js.)

Each kind is an entry in `site/src/world/kits/rooms_trade.js`, written like P1–P4:
- it takes the public look; the stall, shed and auction floor open on a **rolling shutter** across the front wall (a
  kit's `shutter: true`: the door is widened to the wall less 0.2 m each end, its head under the shutter drum);
- the new pieces live in `kits/furniture_trade.js`;
- earlier pieces are reused (sacks, cartons, office desk, steel chair, steel bench, home bed, nightstand, wardrobe,
  sofa, armchair, coffee table, desk, chair, basin, plant, painting).

Names: the room types are `stall, shed, cold_room, auction_floor, hotel_lobby, guest_room, restaurant`. Room tone takes
them through roomtone.js (stall is open air: none of its own; auction_floor -> auction).

## 1 · Dimensions (metres)

| Kind | W × D | Ceiling | Must hold | May hold |
|---|---|---|---|---|
| stall | 2.4–3.4 × 2.2–3.0 | 2.8–3.2 | the shutter front; a low counter with a scale across it; a stepped goods plinth on the back wall | sacks, cartons |
| shed | 6–10 × 5–8 | 3.8–4.6 | the shutter front; 3+ stacks of sacks; a platform scale; the munim's desk | crate stacks, cartons |
| cold room | 3–5 × 3–4 | 3.0 | 2–4 steel racks of crates; the cooling unit high on a wall; no window | floor crates |
| auction floor | 8–12 × 7–10 | 4.0–4.8 | the shutter front; 3+ produce heaps on jute; the auctioneer's stand; a platform scale | traders' benches |
| hotel lobby | 6–9 × 5–7 | 3.4–3.8 | the reception desk with the key rack behind; a sofa and 2 armchairs round a table | plants, a painting, a bench |
| guest room | 3.5–4.5 × 3.5–4.5 | 3.0–3.4 | a bed, a nightstand, a wardrobe, a luggage rack | a desk and chair, a painting |
| restaurant | 7–11 × 6–9 | 3.4–3.8 | the cash counter; 4+ tables of four; a wash basin; the menu board | a fridge, a water cooler |

Sizes, with their references in section 16:
- A market stall is about 2.5–3 m wide on a raised plinth; a rolling shutter 2.4–2.7 m high, its drum about 0.35 m.
- A jute sack of grain is about 0.9 × 0.55 × 0.3 m (50 kg); stacked on pallets 6–10 high in a godown.
- A platform scale is about 0.8 × 0.6 m, the column about 1.1 m.
- A restaurant table of four is about 0.75 × 0.75 m with 0.45 m behind each chair; aisles 0.9 m.
- A hotel reception desk is 1.05–1.1 m high; a guest room's bed 1.4–1.8 m wide.

## 2 · Location
- Stalls are the haat's and the covered market's; the shed and auction floor the mandi's and fish landing's; the
  cold room the fish landing's and the mandi's; lobby, guest room and restaurant the hotel's (the restaurant also the
  market's dhaba).

## 3 · Look
- The public look; the shed, stall and auction floor in cement, the shutter grey or green, worn.
- Stall: heaps on a stepped plinth, a brass tarazu on the counter.
- Shed and auction floor: jute sacks, heaps of onions, potatoes and chillies on jute, a green platform scale.
- Cold room: steel racks, plastic crates, a grey cooling unit with a fan grille.
- Hotel: a teak counter with pigeonholes of keys, a red sofa, a pot plant.
- Restaurant: steel-topped tables, steel chairs, a menu board in two scripts' shapes, a basin by the door.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| stall | **buy** at the counter (a queue); **work** behind it (staff only, "sell") |
| shed | **work** at the scale and the desk (staff only) |
| cold room | **work** at the racks (staff only, "take a crate") |
| auction floor | **watch** round the heaps ("bid"); **work** at the stand and the scale (staff only) |
| hotel lobby | **buy** at the reception ("take a room", a queue); **work** behind it (staff only); **sit** on the sofa and chairs |
| guest room | **lie** on the bed; **sit** at the desk |
| restaurant | **sit** at the tables; **buy** at the cash counter ("pay", a queue); **work** behind it (staff only); **wash** at the basin |

## 5 · Sound
- Room tone from S6's KINDS: shed, cold_room, auction, hotel_lobby, guest_room, restaurant (stall: the street's).
- Acoustic spaces in spaces.js, with target RT60s:
  - stall 0.3–0.8 s (open front, goods); shed 0.8–1.8 s (sacks absorb, a tall bare shell); cold room 0.6–1.4 s
    (steel, plastic); auction floor 0.8–1.8 s (open front, a crowd); lobby 0.6–1.2 s; guest room 0.3–0.7 s;
    restaurant 0.6–1.2 s.

## 6 · Society
- Staff slots: the seller, the munim, the weighman, the auctioneer, the clerk, the cashier.
- The public buys at the counters, bids round the heaps, sits at the tables and in the lobby.

## 7 · Seeds
Size, door, windows, palette; heaps and their produce, stacks, racks, tables; shutter colour.

## 8 · Time and state
- The haat on its day, the mandi at dawn, the hotel day and night (S4 hours). The shutter is drawn up when open.

## 9 · Life
S5 walks sellers to their counters, porters among the sacks, traders round the heaps, guests to the lobby and rooms.

## 10 · Systems
From the one plan: collision, use points, room tone, acoustics and light, as in P1.

## 11 · Collision
- `allReachable` holds on every seed; every use point stands near a reached floor cell.

## 12 · Performance
The P1 budget: meshes before baking under 1600.

## 13 · Readability
- The shutter front reads as a shop at once; the heaps and sacks read as a market; the key rack reads as a hotel.

## 14 · Meaning
Where the town buys and sells and stays: the seller on the plinth behind his heaps, the godown's sacks to the roof,
dawn bidding round the onions, a hotel counter with a bell and keys, steel tables in a dhaba.

## 15 · Edge cases
- A room too small for its must-haves: re-plan up to 8 attempts, then throw (planRoom).
- A shutter on a short wall still leaves 0.2 m of wall each side.

## 16 · References (text)
- Market and mandi buildings: APMC market yard norms, NABARD godown norms (sack sizes, stacks); Neufert, *Architects'
  Data* (restaurants, hotels).
- Furniture sizes: Panero and Zelnik, *Human Dimension and Interior Space* (1979).
- Game reference: market and dhaba interiors in open-world games, where the goods and the counter read first.

## 17 · UI/UX
- S2 prompts, ≥ 44 px targets on touch: "buy", "sell", "bid", "take a room", "pay", "sit", "lie down", "wash".
- The staff places show "staff only".

## Score (plan), 0–3

| # | Pillar | Plan | Why |
|---|---|---|---|
| 1 | Dimensions | 3 | real sizes; spacing and reach from layout.js |
| 2 | Location | 2 | the building kits place them |
| 3 | Look | 2 | the sheet judges |
| 4 | Interaction | 3 | every kind has its uses |
| 5 | Sound | 3 | tone and space per kind |
| 6 | Society | 2 | slots from use points |
| 7 | Seeds | 3 | |
| 8 | Time/state | 2 | the building's hours |
| 9 | Life | 2 | the S5 contract |
| 10 | Systems | 3 | |
| 11 | Collision | 3 | |
| 12 | Performance | 2 | measured by the test |
| 13 | Readability | 2 | |
| 14 | Meaning | 3 | |
| 15 | Edge cases | 2 | |
| 16 | References | 2 | text references; no photos used |
| 17 | UI/UX | 3 | S2 prompts |
