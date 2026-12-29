# 포켓몬 파티

A party board game for four (2-4 players, the computer in the empty seats), opened from the Game Corner's 게임기: its own screen (`party`), HD scenes with bodies, the players' Pokemon as sprites. The owner's decisions (reviewed sheet, 2026-12) are below; do not change them without asking.

## 1. What was decided

- **Turns.** One after another; the first order by dice, later rounds in the order of the last minigame's places. 15 s a choice (then the recommended one). Computer turns are quick (~5 s). Everybody sees the spaces and traps ahead of whoever rolls. Order, forks and an item can be chosen beforehand while waiting. Emotes at any time (8, each player can be muted).
- **Goal.** Coins buy a ribbon (20 coins) at the ribbon shop on the board; the shop moves after a purchase and its next two places are shown. Most ribbons wins, then coins. One open bonus ribbon whose condition is told at the start. 5 / 8 / 12 rounds; after every round a minigame. Minigames-only mode: first to 5 wins, a fixed list, random; alone = practice for records.
- **Catching up.** Low places choose from one item more; minigame coins x1.5 for all in the last three rounds. No free ribbons.
- **Spaces.** 코인 (+3), 손해 (-3), 도구 (one of three), 사건 (the board's own), 결투 (1 against 1), 모험 (coins bet on a short challenge). Colour AND picture differ. Two against two = by the colour of the space each stopped on.
- **Boards.** 타워 광장 축제 (loop, market shortcuts open and shut as the stalls move) · 불꽃산 (every 3 rounds lava floods the lower path, the ground glows a round before; caught = half the coins and up) · 뉴보라 발전소 (blue / green beams, button spaces) · 얼어붙은 호수 (ice spaces slide on, crossed often they break) · 해저 (currents carry pieces 2 spaces at the end of a round, turning every 2) · 하늘기둥 (only upward, wind spaces throw down; the top = a ribbon and back to the start).
- **Pokemon.** 770 kinds from the start (all sheets the game has); the chosen one is piece and player. In minigames everybody is equally able. On the board one speciality, twice a game: 순간이동 (±1), 줍기 (+1 from coin spaces passed), 날카로운눈 (one more shop place ahead), 옹골참 (blocks a loss space).
- **Items.** 20, three held at most, one before rolling, no stealing of ribbons. Interference is strong and varied (owner).
- **Minigames.** 26, each: understood in 5 seconds (a picture of goal and keys, practice until all are ready), at least one knack only good players know, a stage of its own, pixelfx effects, a start, a slowed decisive moment, the winner's gesture. Controls: stick + two buttons (PC: move keys, U, I; pad: stick, A, B; phone sideways: stick and two round buttons); pointing in 다른 하나 찾기, dragging in 돌탑 쌓기.
- **Online.** Real time for four; one's own movement at once, the host decides. A leaver's seat goes to the computer and back; the room survives its host; a reload returns to the game.
- **Rewards.** TP by time played, 1st at most 1.6x the 4th, half with three computers. Records per minigame / board, shown against friends. Cosmetics: footprints, dice, card frames.
- **Not made** (owner): watching (구경하기).

## 2. Files

| what | where |
|---|---|
| rules all minigames share, helpers | `client/src/game/games/party/core.ts` |
| one minigame on several devices | `client/src/game/games/party/net.ts` (`MiniHost`, `MiniGuest`) |
| the list, fetched as played | `client/src/game/games/party/minis.ts` |
| a minigame's rules + computer player | `client/src/game/games/party/mini/<id>.ts` (`export default`) |
| what draws | `client/src/ui/components/party/stage.ts` (`Stage`, `View`), HD scene `ui/scene/hd.ts` |
| a minigame's picture | `client/src/ui/components/party/mini/<id>.ts` (`export default`) |
| its stage and what moves on it | `tools/pixtown/party/<id>.mjs` → `public/scenes/hd/party_<id>_2.bin`, `party_<id>_kit_2.bin` |
| shared bodies (rings, coins, ribbon, dice) | `tools/pixtown/party/common.mjs` |
| effects | `tools/movefx/partyfx.mjs` (`FX_SET=party node tools/movefx/build.mjs [name]`) → `public/party/fx` |
| sounds | `python3 tools/partysfx.py [name]` → `public/party/sfx` |
| one minigame on the screen | `ui/components/party/Play.tsx`, `hands.ts`, `party.css` |
| tests | `client/tests/partyMinis.test.ts` |

## 3. Making a minigame

Example to read first, all three files: **`ice`** (녹는 빙판). Then `core.ts` (whole) and the comments of `stage.ts`, `tools/pixtown/party/lib.mjs`, `tools/pixtown/hd/mesh.mjs`, `tools/pixtown/hd/models.mjs` (trees, rocks...).

**Rules (`game/games/party/mini/<id>.ts`)**
- Pure: `step` reads only the state and the inputs, chance only from `rnd(s)` / `pick` / `range` / `mixed`. The state is plain JSON, no NaN / undefined / Infinity, small (under 9,000 characters as JSON: 15 a second go over the wire; pack cells into strings or number arrays). `Date`, `Math.random`, module-level mutable state: never.
- `init(b, o)`: everybody placed; `s.g.length` = players (4, a duel 2), `s.tm` = sides (1v3: side 0 = the one alone, who may be any seat: never assume it is seat 0; 2v2: any pairs). `s.n` counts from -180; `step` starts at 1. Set `s.end = s.n` when it is decided; at `lim` it ends by itself. `after` = what still falls.
- Use the shared bodies: `walk`, `move`, `hop`, `bump`, `knock`, `shove`, `inBox`, `inDisc`, `pose`, `can`, `tapA`, `tapB`. Out: `g.out = s.n`, `tell(s, 'out', k)`.
- What is seen or heard is told once with `tell(s, what, ...numbers)`: `[tick, what, a, ...]`; the same tick + what + a = one event. `hop land bump shove hit splash out go over` are shown by the stage already.
- `score`: higher = better, seat by seat (a side alike; coop 1 / 0 for all). `show` = the short number beside a name. `record` where a lone number makes sense.
- `bot(s, me, lv, mem)`: levels 0-2 play like people: late and careless / fair / good, never knowing what is hidden from a player. It must use the knack at level 2. Own chance only from `luck(mem)`. Never use `mem.r` (`luck` keeps its seed there), nor a state field named like one of `Base`'s.
- Lengths 30-75 s. Seats and sides must be fair. Comeback stays possible to near the end. No waiting as a spectator for more than ~20 s.
- `goal` one line under 46 characters, `tips` 2-4 lines (one of them the knack), `keys` = what each control does, `btn` = one short word for each used button. The one alone in a 1v3 has `one: { keys, btn }`; where a seat's part changes on the way, `btnOf(s, me)` gives the phone's words. Natural Korean, official Pokemon terms, 해요체.

**Stage (`tools/pixtown/party/<id>.mjs`)**: a real place, built of bodies, full to the edges of what the camera can show (`view`, also on a wide phone: 2.2 : 1), life round it, clear ground to play on (quiet colours where Pokemon and items stand, strong contrast for what matters). Nothing tall south of where one plays. No half trees, no floating things, no overlapping flat faces (0.3 px apart at least). Under ~8,000 quads for the place, a kit piece drawn many times under ~40. Everything that moves or changes = kit pieces. Never Pokemon, trainers, Poke Balls, logos or other games' things in the drawings: Pokemon only as the game's own sprites (`d.poke(species, ...)`, listed in the view's `mons`).

**Picture (`ui/components/party/mini/<id>.ts`)**: `light` (`hdSky(hour, {...})` made once, or `dimSky`-like dark ones), `cam` (steady; shows all that matters; follows only where the course is long), `draw` puts everything down each frame from the state (`d.thing`, `d.common`, `d.guy` / `d.guys`, `d.mark` = flat marks on the ground at height 0, `d.lamp`, `d.flame` = effects that go on), `on` = events (sounds, bursts, `d.word`, `d.shake`), `over` = text over it. Everything dangerous is shown at least 0.6 s before. What a player must know (whose, how many, how long) is on the stage, not only in numbers. Effects = pixelfx sheets only (add a recipe to `partyfx.mjs` only if none fits; keep a sheet under 300 kB).

Sides are orange (`#ff9a3c`, side 0) and teal (`#2fc4b2`, side 1) on the stage as in the plates. `d.mark` lies at height 0 only; a big piece of ground goes in with `S.put(..., { k: 1.0001 })`, or it goes when its anchor leaves the view and its light copy loses faces. A new rules or view file needs `touch` on `minis.ts` / `views.ts` when the dev server runs without HMR.

**Check**
1. `node tools/pixtown/party/<id>.mjs --look <out.png> 2` until the place looks right, then without `--look` to write it.
2. `cd client && MINI=<id> npx vitest run tests/partyMinis.test.ts` (ends, plain JSON, same seed = same game, nonsense input, a friend's copy keeps up).
3. `PARTYBAL=1 MINI=<id> N=60 npx vitest run tests/partyMinis.test.ts -t balance`: seats / sides within about 8 points of even over N=200; a good one among weak ones wins 50% or more (of four), no ties by the dozen, the length as wished.
4. In the browser: `cd client && NODE_PATH=$(npm root -g) node e2e/party.cjs <out> <id> 60,400,900,end+100` (add `TOUCH=1 W=800 H=370 DPR=2` for a phone), look at the pictures (`python3 tools/montage.py out.png a.png b.png ...`), fix what is odd, look again.
5. `npx tsc -p tsconfig.app.json --noEmit`.

## 4. The boards

| what | where |
|---|---|
| the spaces of all six (where, what, on to where, shop places) | `tools/pixtown/party/boards.mjs` → `client/src/data/partyboards.json` |
| a space, the stones between, the shop, next-place signs, traps | `tools/pixtown/party/spaces.mjs` (`lay(S, id, {...})`, `near(id, x, y)`; kit `party_board_kit`, `d.thing2`) |
| a board's place | `tools/pixtown/party/board_<id>.mjs` → `party('board_<id>', ...)` |
| its light, moving things, events | `client/src/ui/components/party/board/<id>.ts` (`export default` a `BoardLook`) |
| its rule | `client/src/game/games/party/boards.ts` |
| the match (turns, dice, items, minigame pay), all of it told in `m.ev` | `match.ts` (`tests/partyMatch.test.ts`, `PARTYSIM=1` prints how matches go) |
| the room / a game alone | `room.ts` |
| plays the events | `ui/components/party/board.ts` (`Shown`) |

**Making a board's place.** `import { BOARDS, lay, near } from './spaces.mjs'`, then `party('board_<id>', { view, build: S => { ...; lay(S, '<id>', {...}) }, kit, show })`. The spaces lie where `boards.mjs` says and must stay clear: nothing within 24 px of `near()`, nothing tall south of a space within 1.3 x its height, 20 px clear round every `s.at` (the shop stands there: 40 px wide, 50 high). The ground under spaces and ways is flat (height = the spaces' `z`), quiet, light enough. `view` = `cam` with about 160 px more on every side (wide phones: 2.2 : 1). What the rule changes = kit pieces drawn by the BoardLook from `b.b` and `b.since('<event>')`.

## 5. Rules of a room, the tool shop, badges, the look back (2026-12-29)

- **Room rules** `match.ts` `Rules` / `RULES0`: the host switches them in the lobby (`Lobby.tsx` 「방 규칙」): coins at the start, the ribbon's price, the tool shop, catch-up help, 빠른 진행 (`HURRY` 0.42 = how much of an event's show time is
  left; `evMs(e, quick)` must be asked the same way by `Match` and by `Shown`, or the screen runs behind). A new switch = `Rules`, `RULES0`, the row in the lobby, a line in the HOWTO, a case in the block 「방 규칙」 of `tests/partyMatch.test.ts`.
- **도구 가게** (`mart`): `STOCK` 4 tools at a time; besides it everybody gets one tool every three rounds (`gift`).
- **How strong the computers are**: `hardOf(m, who)`. A cooperative minigame takes the players' own strength into account (computers' level minus 1, +0.35 for each further person), a 1 against 3 is even at about 50%. `PARTYBAL=1 MINI=<id>` prints both.
- **숙련 배지** `badges.ts`: one a minigame, `BADGES[id]` = what to do (`ko`) and how much (`need`), counted by `core.ts` `stepMini` into `Base.kn` from what already happens in the game; kept in `meta.party.badge` (saveSync 'set'). A new minigame needs its
  badge (a test asks for one); `BADGEBAL=1 MINI=<id>` prints how often weak / normal / good computers earn it: aim for something a normal one seldom does and a good one now and then. 8 and 26 badges open dice, 4 and 16 footprints (`records.ts`).
- **경기 돌아보기** `review.ts` (pure: `placesOf` = everybody's place after each round out of `m.hist`, `turningPoint`) shown by `Review.tsx` from the end card.
- In the browser: `e2e/partymatch.cjs` (the lobby's tabs, a board, the shop, the end, the look back; `window.__ptHub` with `?e2e`).
