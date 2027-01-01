# 포켓몬 타워 — notes for Claude Code

Korean Pokémon fan game, tower only: a roguelike tower climb (10 stages × 20 floors, co-op and the Augment Climb), seven
battle facilities, PvP and a lobby town (타워 광장) with TP side jobs. No story. Played locally / small scale.
The owner plans and reviews; Claude implements, tests, commits, pushes and checks the deploy.
**Every reply to the owner is in Korean (한국어), always — no exceptions.** Code, comments and commit bodies may stay as they are.
**Don't ask the owner about obvious things:** game mechanics follow the original games, and any known bug or loose end gets fixed
right away (then reported). Ask only real design decisions with no clear answer.

**Never do or suggest again** (owner's decisions): weekly challenges, resident friendship / requests, 배틀 묘수풀이 (battle puzzles), 메가 도장, 대량발생 (mass
outbreaks), 팀 실험실 (team simulator), 같은 길 등반 (shared-seed climbs), 사진 모드, 별 관측, 내 농장 직판장 (own farm shop),
3D models of people (players and NPCs stay sprites; only the maps and the Pokemon are 3D).

## Layout
- `client/` React + Vite + TS. Battles run on `@pkmn/sim` in the browser.
  - `src/game/` rules with no UI: `run.ts` (a climb), `trainers.ts`, `map.ts`, `events.ts`, `items.ts`,
    `mon.ts`, `storage.ts` (the box), `augments/` (299 augments: 104 ideas after the owner's 증강 검토표 review, most in 3 tiers, `tiers` = the
    others; `defs.ts` data, `battle.ts` sim hooks, `run.ts` picks, enemy trainer augments, the lingering curse), `battle/`
    (`engine.ts` BattleSession wrapping the sim, `controller.ts` turn flow + AI sides, `ai.ts`,
    `calc.ts` damage preview, `text.ts` log → Korean messages).
  - `src/ui/screens/` screens. `Town.tsx` (canvas engine) + `TownUI.tsx` (joystick/XYAB, dialogue,
    menus) + `TownLobby.tsx` (who stands where, X/Y menus) = the lobby town.
  - `src/ui/multi/` co-op (host-authoritative `coop.ts`), versus, facility rooms.
    Remote battles (every room kind) go through `battleStream.ts`: the host sends `batch(log, evs)` = { at, evs } and answers `rest(log, n)`; the
    client asks for whatever it lacks (a gap, a reconnect, every 6 s until the `end`). A battle is settled on the LAST side's batch (`emitBoth` = p1, then p2):
    closing it on p1's `end` drops the guest's last turn and end (the PvP bug of 2026-12). A battle its host left has no `battleId` in the new host's state, so
    the screens that hold it let go. A new room battle does the same and gets a case in `tests/battleEnd.test.ts`.
    Co-op: when the partner drops, 「혼자 계속」 (intent `solo`, `CoopState.away`) lets votes / events / ready go on with the
    present player (`present()`); any intent from the away player brings them back. Versus: the rival battle is kept in
    `run.pending` (`type: 'rival'`), `Run.rivalDone` = that stage's rival battle is over (no replay, no second reward).
    The versus host keeps `pt:vs:<code>` (`saveVersus`: race state + each live battle's teams and turn-start save); a reloaded
    host (`lobby.ts`) goes on from it and resends `vs-match` with `r`, so the players' battle screens restart from the save.
  - `public/town/` generated town assets (maps, characters, follower sprites).
  - `tests/` vitest. `BALANCE=1` / `AUGBAL=1` enable the slow balance sims.
    Opt-in reports: `TPBAL=1` `tests/tpEconomy.test.ts` (what every TP source pays, `docs/tp-economy.md`), `MEGABAL=1`
    `tests/megaBal.test.ts` (Megas with vs without Mega Evolution, `docs/mega-balance.md`; the owner's Megas were trimmed to about +12-17%p there).
    Battle fuzz (`tests/fuzzHarness.ts`; `fuzzBattles` / `fuzzFacilities`): every battle entry point (configs
    built by `game/climbBattle.ts`, `game/facility/battle.ts`, roulette's `rouletteBattle`) played with random choices,
    gimmicks, switches and items, once never reloaded and once saved + reloaded at every request: no `battle error`, no
    stuck turn, an end, and both plays identical. `FUZZ=1` = many more seeds. A new battle mode or install hook gets a case
    there. Hook state that must survive a reload lives in the battle (`p.m`, side fields, `battle/once.ts`), never closures.
- `server/` Cloudflare Worker + D1 (`migrations/`) + Durable Object rooms (`room.ts`).
- `tools/town/` Python scripts that render pokeemerald maps/sprites into `client/public/town`
  (`render.py` maps incl. the baked-in Battle Tower, `sprites.py` overworld people,
  `followers.py` follower Pokémon from pokeemerald-expansion). `tools/balls.py`: battle ball sprites → `client/public/balls` (+ ball-open particles, the unknown-item icon, the Tera symbol and the Pokémon Center heal machine / healing balls). `tools/fieldicons.py`: battle field-effect icons (Masters EX weather / side icons, ally blue `_L` / foe tan `_R`) and Showdown's
  weather / terrain / room textures and hazard sprites → `client/public/fieldfx` (`BattleState` `FieldChips`, `battle.css` overlays). Downloads go to `tools/town/cache`.
- Protagonists (남/여, fixed; chosen at new game → `meta.townLook` 'm'/'f', `ui/avatars.ts` `heroOf`): 심향 / 금선 = HGSS's
  Ethan / Lyra frames wearing the illustrated portraits' clothes and hair (owner's call): `tools/town/hero_pl.py` dresses the
  original frames with PixelLab's outfit transfer (proportions, poses, frames unchanged; reference sprite made from each portrait,
  `hero_src/pl/<g>_ref.png`) into `hero_src/pl/<g>_field|front|back.png`, which `hero.py` builds from (originals kept as bases:
  `<g>_hgss_field.png`, `<g>_front.png`, `<g>_back.png`). `tools/town/hero.py`: field from HGSS's own models HERO / HEROINE
  (pokeheartgold via `hgss.py`, walk + real run frames) → `public/town/chars/hero_<m|f>.png` (4 directions x stand, walk 1-2,
  run 1, run stand, run 2; 32 px cells, `Town.tsx` plays them like any HGSS person); battle front `hero_src/<g>_front.png`
  (Showdown trainers/ethan, lyra) → `public/trainers/hero_<g>` (one-frame atlas, `assets.ts` `isHero`); the throw
  `hero_src/<g>_back.png` (HGSS rip by Tsuka / Ozander, Eevee Expo, 5 frames of 160x160) → `hero_<g>_back.png` (5 cells
  136:96) played at battle start (`BattleView` `heroBack`). Portraits: the illustrated `<g>_portrait.webp` stays (owner's call)
  → `public/portraits/hero_<g>.png` + `_bust.png`; Pokemon Masters EX's 심향 / 금선 icon → `hero_<g>_ms.png`. Avatars:
  `hero_m` / `hero_f` (illustrated bust) and `hero_m_ms` / `hero_f_ms` (Masters bust), same field / battle sprites
  (`heroAvatar`, `heroAvatarBust`; the avatar picks the protagonist: `Lobby.tsx` sets `meta.townLook`, `save.ts` migrate keeps them in step, no separate switch); shown in profiles, the avatar picker, the card, the dialogue box and
  the gimmick cut-in band (1.9 s; yours, the other player's via room `avatars`, or an NPC with its own bust: `BattleView`
  `uniqueBust`). Credits for borrowed fan art: Settings 「출처 · 크레딧」 (`Settings.tsx` `CREDITS`). Fan resource packs
  (sprites, fan Megas, move animations) are kept in `tools/town/packs/` (git-ignored: most forbid redistribution; only
  converted results are committed).
- Town collision: Emerald's own, plus `tools/town/render.py` `SOLID` for furniture it lets you walk on (lobby sofa, potted
  plants, Game Corner sofas, slot-row caps); the plaza's from `plaza.py` (each metatile's usual collision). Emerald trees are two metatiles wide: `plaza.py`
  gives even padded columns the left halves and odd ones the right (build check, owner's call: a tree half without its partner, or whose partner column ends on another row (a lone trunk sticking out), fails the build in `plaza.py`, `beach.py` and `home.py`; Emerald's one-metatile 「bush」 0x025 is half a tree too and is never drawn (also a build check); so a wood starts on an even column and ends on an odd one, and a 3-wide road through a wood keeps a grass verge), and draws
  every tree / bush entirely in the lower layer (town people are 32 px wide and tall, so Emerald's covering layer cut
  off whoever stood beside or below a wood). Town warps may name a plain map key (`mauville`) or a region key (`Town.tsx` `destOf`). 빠른 이동 is off (`TownLobby` `TRAVEL_ON`, list kept). A spot whose x / y changes while the map is shown (a building moved) jumps there at once (`Town` `[world]` effect); wanderers keep walking.
- 도감 비례 이로치 (owner's call, 2026-12: proportional, never an item at the end): `game/charm.ts` `shinyCharm(meta)` = 1 + 2 x (original kinds in `meta.caught` / 1,025), x3 = the Shiny Charm; 포모나 forms never
  count. Everything that can bring a shiny multiplies by it (`sandwich.ts` `wildShiny` for the outdoors + garden, roam, scout `draw`, Fishing, `Setup` `shinyRate`). `noteOwned` / `syncDex`: box, ranch and wild catches enter `meta.caught`
  too (never `meta.starters`: climb starters stay what a climb unlocks). Shown by `CharmBox`. Test `tests/charm.test.ts`.
- 광장 큰 화면 (owner's pick 24): on a PC (`Lobby.tsx` `WIDE`) the town fills the window (`.lobby-big`, styles.css), the top bar is a slim strip over it (`.topbar.over`); `settings.townBig` (default on), `townZoom` 0 = auto (about 20
  rows) / 2 / 3 / 4.
- Held sideways on a phone (owner's call, 2026-12: 타워 디펜스 and 오토배틀): `ui/components/games/Landscape.tsx`: `GameFrame land` (and the 협동 board) = the whole screen, turned by `requestFullscreen` + `orientation.lock` right
  after the press that opened it (Android), undone as the window closes; upright = `TurnCover` over it (a button that asks again, else 「휴대폰을 돌려 주세요」: iPhones may not be turned by a page) and the game holds still (`bits.tsx` `hold()` →
  `howtoOpen()`). `useHeld()` = 'no' (not a phone: touch and a short side under 600 px) / 'land' / 'tall'. Everything of the layout hangs on `.land-win` (styles.css, defense.css, auto.css): field, bench and shop on one screen without scrolling; the
  autobattle's right side shows one of 가게 / 유대 / 이번 라운드 (`pane`). A shop card may be dragged by a finger there.
- PC-first windows (owner's call: the PC is the main platform, phones only need to work): `Modal` `className="wide"` (max 1100 px,
  styles.css `.modal.wide`) for windows with long lists, and `.pc-grid2` = two to a row on a wide screen, one under 760 px
  (forge recipes, scout candidates, the phone's apps, 노점 wares `.ware-grid`, the skill trees' branches `.skill-branches`).
- Free stakes (owner's call, 2026-12): the gambling games' stakes are free (blackjack, holdem, roulette, sic bo, toto), chips 10 / 100 / 1천 / 1만 / 10만
  (`ui/components/games/Stake.tsx`: `StakePicker` = a QtyInput + chip buttons that add, for blackjack / toto; `ChipPicker` = the chip size for the table games
  roulette / sic bo, no table limit); holdem picks a table `HE_UNITS` 1 / 10 / 100 / 1000 x (buy-in 300, blinds 5/10, bets 10/20, the dealer's
  stack). Minigame-like ones (기라티나 하강, 슬롯) keep their fixed stakes (owner's call); the race sells tickets (below). Every game keeps its house edge. Spends: `payTp(meta, n, src)` logs into the TP 수첩 too (box, scout, card, ferry, passive, bazaar, gift, fishing).
- Amounts (owner's call): `QtyGo` = the picker + its button (every shop, selling, melting; the wheel works over the whole `[data-qty]` box; `canBuy` = the most the money covers), 가방 · 창고 = the wheel over the chosen slot too (`zone`), double click = all. Every quantity picker is `ui/components/QtyInput.tsx` (type it, mouse wheel / ↑↓ = ±step, Shift = x10, 「최대」 = the most allowed): stocks (amount and order price), 노점 wares with lots, fishing bait, the 제련로. No +/- or 5/10 buttons.
- Windows remember (개선안 34, per device in localStorage, `ui/remember.ts`): `useTab(key, init, ok)` = the last tab (smithy per
  place, stocks, 고유 요소 도감); a `Modal className="wide"` with a title can be resized from its corner on a PC and keeps the size
  (`useWinSize`, `pt:win:<title>`). Team pickers (facilities, PvP, ghost) show `TeamTypeChart` (팀 상성 점검: weak / resist / immune
  counts per attacking type, holes marked); rental pickers / swaps show types, real stats and type-coloured moves (`Facility.tsx` `MoveList`).
  알림함 kind `note` = town news (`game/news.ts` `townNews`, checked each minute in town on a copy: `farm/notes.ts` = the farm's news
  (crops, stores running full, a 서리꾼 pack, letters); plus finished 제련로 batches, an open 깊은 균열, storm days); each kind
  switched per device in 설정 「알림함에 받을 소식」 (`Settings.notes`, `NEWS` defaults: the rift off, the rest on).
- UI pass (2026-12): a `Modal` header (`bits.tsx`, class `modal-head`) is sticky, so 닫기 / 설명 stay in view in long windows; PC
  `.modal.wide` = `width: min(1100px, 100%)`; the PC town is taller (styles.css `.town` clamp by window height) so the X menu fits;
  Settings (`.settings-page .settings-panel`) is two columns on a PC (battle options under their own 전투 heading; the PC key table
  reads the player's own bindings); X menu ids are unique (`shop` = 소지품 · TP 상점, `farmbag` = 가방 · 창고: a duplicate React key
  left ghost rows); Y menu rows say 온라인 전용 offline; 포켓 증권 is a wide two-column window. Code split: hand-offs between the town
  and the lazy screens (co-op host, chosen facility, setup's augment flag, the 우두머리 to fight / just beaten,
  `checkAchievementsNow`) live in `ui/handoff.ts`, never in a screen file (a static import of a screen pulled the battle UI into the
  first download); TownLobby's friend card is lazy. Dex grids use `loading="lazy"` icons. While a `.overlay` window covers the town,
  `Town` draws 4 times a second instead of every frame (`coveredDrawAt`).
- 설정 「화면 크기」 = `.app { zoom: var(--scale) }`: a window that fills the whole screen (vw / dvh) must take that zoom off again (styles.css `--unscale`; `.land-win`, `.tall-win`, `.catch-modal`, `.lg`, `.mz`...), or it ends short of the edge at 80%. A new full-screen window = its selector in both lists there; look at it at 80%.
- Windows close ONLY with their 닫기 button (or Esc / right click, which press it), never by a press outside them (owner's
  call: `bits.tsx` `Modal`, the town X/Y menu, `Starter`). A minigame in progress has 「그만두기」 where 닫기 stands (owner's call, 2026-12-31; it had none before): `Modal` / `GameFrame`
  prop `quit` = {text, on}: it asks first, the text says what is received and what is lost; every new minigame needs one (a fight against the clock
  or friends has its own way out in the pause window). `useBackdrop` (a press that also started on the
  backdrop) is left only for the town dialogue box's tap-to-advance. The touch pad hides under any `.overlay` (styles.css) and
  ordinary screens have no touch pad (`PadNav` = keyboard / gamepad only).
- Step changes in minigames (owner's call: nothing jumps straight on): `ui/beat.ts` `useBeat` = a pause between two steps
  (`BEAT` short / step / result ms; no input meanwhile, buttons disabled, a caption by `BeatBanner`), and `ui/inputGuard.ts`
  `holdInput(ms)` (imported first in main.tsx) swallows every new key / pointer press window-wide for a moment (key-ups pass), so
  the press that ended a step never takes the next one. Every result calls it (`frame.tsx` `cornerResult`, dig / vein ends, quiz
  answers, Athlon events); the forge and fishing use `useBeat` at each step. Key handlers ignore `e.repeat`.
- Town people: the town runs walk frames step / stand / other step and the run frames back and forth once per tile, keeping
  the run pose between steps. Owner-supplied town people: `tools/town/npcs.py` (sources in `npc_src/`: a 4x5
  walk sheet on black + a portrait on white) → `chars/hg/<gfx>.png` (64 px cells) + bust `portraits/npc/<gfx>.png`
  (the 회사원 / stock clerk was dropped). (Light hair: `PALE`, hand fixes `CUT`.) `PIXEL` people come as GPT pixel art the owner makes (Claude never draws):
  `npc_src/<gfx>_<down|left|right|up>.webp` (stand, step, other step on black) → 128 px cells (`PIXEL_RES`, the town draws
  any cell size into 32x32) and `<gfx>_battle.webp` (chroma green) → a local 200 px atlas (`BATTLE_H`; `assets.ts`
  `isLocalTrainer`; the battle fits any atlas into the trainer box). Prompts: one direction per request, 3 frames.
  Owner's call: EVERY new sprite follows the look written down in `docs/sprite-prompts.md` (the 기원단 people it was first made for are gone, owner's call) (character block +
  action block; walk, run, battle front 2 frames, back throw 5 frames).
  Busts are cut out with `npcs.py` `matte` (edge pixels un-mixed from the background colour; closed-in gaps between hair strands
  removed by their dark surroundings; `KEEP` boxes protect light details like a hair clip). Check them on dark and light backgrounds.
- Battle music is chosen per content, never for the whole game: `settings.battleBgms[content]` (`audio.ts` `BGM_CONTENTS`,
  `bgmContent()` from the screen / facility id); Settings and each content's ♪ button (`BgmButton`) edit one content at a time.
- Tower-only game (overhaul, owner's call): the 아스달 story region, raids, the pyramid, safari, the day-care, contests,
  the radio, the ranch... were all removed, with every old save (save version 5, key `pt5:save:*`; one save per account,
  no slots). The lobby town = 타워 광장 (key `mauville`; `towerlobby`, `mart`, `corner`, `house1`): drawn from scratch
  (owner's call, 2026-12) by `tools/town/plaza.py` (run by `render.py`): `PLAN` is the town as text on Mauville's own
  tilesets (woods with canopy / trunk edges, paved roads with soft edges, fenced flower beds, a pond, planters, signs),
  the buildings stamped block for block from MauvilleCity's layout (Game Corner, Mart, House 1 = 도감 연구소, House 2 = 대장간),
  the Battle Tower's rows 0-14 pasted from Battle Frontier; the gym and Pokemon Center are gone (warps 0-1 stay
  as inert placeholders: warp ids are list positions other maps point at; warp 2 = the bike shop again since 2026-12); the script asserts every door is reachable;
  people and signs are placed in `ui/screens/TownLobby.tsx` (unpadded PLAN coordinates; the plaza's pad is 10). No healing anywhere (facilities heal).
  Currency: TP only (`game/tp.ts`: `addTp(meta, n, source)`, `payTp`, `tpText`, `today()` = local day number for daily
  caps); prices are about ten times the old BP ones. Every TP income passes a source (`TP_SOURCES`), logged by day in
  `meta.tpLog` (14 days) and shown in the X menu's TP 수첩 (`ui/components/TpBook.tsx`, with today's remaining caps). Side jobs that pay TP: slots, quiz, 포켓 증권 (stocks), smithy orders, the mine and the Game Corner games. NO daily TP caps anywhere
  (owner's call, 2026-12): `winLeft` = Infinity, `practiceNow` = false (`GamesSave.free` only for a round an old save left open), slots
  / quiz unlimited, the smithy counter buys any number, the board has no per-day limit, shipping pays all at once; skills that raised a
  cap now raise prices (단골손님 / 진열대 counter price, 의뢰 전문가 board pay, 농장 경영 shipping price). `carryTp` stays only to pay
  old saves' held-back TP (`settleCarry`).
  Game Corner games (`game/games/`: rules, no UI; `ui/components/games/`: `Arcade.tsx`, `Cards.tsx`, `Mahjong.tsx`, shared
  `frame.tsx`): 볼토리 뒤집기 (HGSS boards / levels, `meta.games.vf`), 짝 맞추기, 포켓몬 레이스 (owner's call 2026-12:
  마권 100 TP each, `MAX_TICKETS` 1,000 a race, `BETS` = 단승 / 연승 / 복연승 / 복승 / 쌍승 / 3복승 / 3쌍승식, several kinds on one slip; varied courses and races, stats and abilities decide,
  odds as at a real track). `raceTrack.ts` = data (10 `COURSES`: surface, distances, hills, corners, weather; 9 `KINDS`: BST band, field size 6-14, pool, how often; `SURFACE_STAT` = what a surface asks for;
  `ABILITY_RACE` = what 150 abilities do, only where weather / surface / phase fits); `raceSkills.ts` = ~90 race-like moves (`RACE_SKILLS`: when, burst, stamina, what it does to rivals, where it is of use). Owner's call (2026-12): ONLY base stats, ability and
  learnable race moves decide a race (no type match-ups, no daily condition). `raceSim.ts` = the run, second by second (`raceStats` speed / stamina / power / guts / wit (특공 + 특방: `headOf` = how often its moves go off, how often it runs wild 폭주 and wastes its breath), three moves
  a runner by `skillsOf`, running style from stats + ability + moves, load, hurdles, `events` = moves used / wild spells for the show; `makeField` picks close rivals, `runRace` = the result AND what the screen shows, `estimate` = many quick runs); `race.ts` = pari-mutuel betting: the crowd (`makeRace`: `CROWD_RUNS` quick runs, abilities a bit
  underrated, noise) fills one pool per kind, 80% (단승 / 연승) or 73% goes back, your own tickets are in the pool and lower your odds, no cap, 1.0 at least; 연승 = first two with 7 runners or fewer. UI `Race.tsx`
  (three cards → 출마표 + 마권 → `RaceView.tsx` → result + 확정 배당). After changing the simulation or the crowd re-check that no simple way of betting returns over 1 and no style wins by itself (`tests/race.test.ts`), 도감 하이로우, 블랙잭 (6 decks, S17, 3:2, double, one split), 텍사스 홀덤 (heads-up limit vs the dealer AI,
  buy-in chips cashed on leaving), 마작 (one East-1 hand of 4-player riichi vs 3 AIs, closed hands only, points by han).
  No daily cap (`GAMES` `cap` = the old numbers, reports only) and no limit on plays. `startPlay` / `stakeMore` / `payOut`; state
  `meta.games`, saveSync `daily:plays,net` = both devices' plays of one day add up; a TP source per game. Closing a window mid-round settles fairly (cash out / stand): each game keeps what its open round pays in `meta.games.seat` (`frame.tsx` `useSeat`, `common.ts` `setSeat` / `settleSeat`), settled on close and, after a reload or crash, when the town or a game opens (`settleLeftover`). 친구와 카드 테이블 (room kind 'cards', `ui/multi/cards.ts` + `ui/screens/CardRoom.tsx`, screen
  'cardroom', howto 'cardtable'; opened from the card counter / dealer's 「친구와 함께」 rows when online, the Y menu's 협동 · 대전 방,
  or an invite): 블랙잭 for up to 4 against one dealer (`game/games/blackjackTable.ts`: free bets with an `rq` id, turns, one
  dealer hand, `btStandBack`) or limit hold'em for 2-4 (`game/games/holdemTable.ts`: the solo limits x `HE_UNITS` chosen by the
  host while nobody sits, side pots `sidePots` / `splitPots`, a short all-in raise doesn't reopen, the dealer AI `htAiMove` sits
  in while only one friend does). The opener hosts (shoe, deck, dealer, 30 s turn clock → stand / check-or-fold, seats of players
  gone 45 s given up), checks every 'ct-*' message against the rules and sends each member its own view (`btView` / `htView`: no
  deck, no others' hole cards). TP never crosses the wire: each save stakes / buys in and is paid by what the views show
  (`game/games/tableSync.ts` `syncBj` / `syncHe`, keyed by this page's `rq` / sit ids) and keeps the open round in its seat
  (`setSeat` per view; settled on 나가기 / a reload); a hello with a new page id drops that player's old seat; the host leaving hands
  the room over and the next one rebuilds the table from its view (`tableFromView`: hold'em chips in play go back, a blackjack round
  pays as it stood). Tests `tests/cardTable.test.ts`, `tests/volleyOnline.test.ts`.
  함께 보는 레이스 (owner's pick 20, 2026-12): `game/games/raceRoom.ts` (pure rules: the day, slips, one pool for everybody's tickets, `syncRace` = what each save buys / is paid, the wire checks) +
  `ui/multi/raceRoom.ts` (room kind 'race', up to 8; the host picks one of three races, 60 s of betting or all ready, sends ONE run to all; a new host goes on from its last view) + `ui/screens/RaceRoom.tsx`
  (screen 'raceroom', howto 'raceroom'). TP leaves each save when the run shows, the seat holds the payout while it runs. The 출마표 / slip / result pieces are shared with the solo game (`RaceParts.tsx`;
  `others` = the other players' tickets). Tests `tests/raceRoom.test.ts`.
  High-low pays a close only while the answer is shown; mahjong passes give furiten (`passRonFuriten`; a seat letting its winning tile pass: `seeDiscard`), ron goes to the nearest seat in turn order, yakuman / double riichi / tenhou are scored.
  Where (owner's call, 2026-12 remake: the room's plan itself is ours, 26x15, `tools/pixtown/rooms/corner.mjs`; people and signs in `TownLobby` corner): the door (12-13, 14) opens on a lobby rug up the middle
  aisle. West = the slot hall (two rows x1-4 at y6 and y9, played from the cell south of each) and the mahjong machines (7-8, 6). Back wall (y2) from the west: 게임기 (1), 퍼즐 게임기 (2), arcade cabinets
  (4-7, incl. 기라티나 하강), then one long counter (front y3, x9-20; the clerks inside at y2) with three windows: 배틀 토토 x10-12 (clerk 11), cards x13-16 (dealer 14), 경품 교환소 x17-19 (clerk `d5` 18), the
  capsule machine at its end (21, 2), drinks machines (23-24). East = 몬스터볼 룰렛 (x15-17, y7-8) and 메타몽 주사위 (x20-22, y7-8): three cells wide, two deep, the dealer BEHIND each (16 / 21, 6), players on
  y9. South-east = the sofas (19-22, 12). Navy walls, brass trim (the front's `fronts.mjs` HALL look). Tests `tests/cornerGames.test.ts`.
  3D tables (owner's idea, 2026-12): `ui/components/games/Casino3d.tsx` (wheel, tray + cup + Ditto, chip pictures `chipPic`) on `table3d.ts` (a small WebGL2 drawing: `Build.lathe` / `box`,
  one lamp with shadows) moved by `game/games/tableMotion.ts` (pure, seeded). The RULES draw first; the picture only ends on it: dice are really thrown and then numbered so that the faces that came up are the rolled ones, the ball's way is laid
  backwards from its pocket (`tests/tableMotion.test.ts`). Lazy; from 그래픽 「보통」 up and not in 가벼운 모드, else (or when WebGL fails) the flat pictures in Casino.tsx. `reduceMotion` = the end picture at once. Balls are the game's own pictures, never modelled; Ditto sits beside the words
  in its own sprite (`.cz-say`): a flat Pokemon picture stood on a solid table looks pasted on (owner's report, twice). A CSS class there must not be a bare `wheel` (styles.css `.wheel` is the 배틀룰렛's).
  Card tables (블랙잭 / 홀덤 alone and `CardRoom.tsx`): `game/games/cardMotion.ts` (pure): `bjState` / `heState` = what lies where (`TState`: cards by id, piles, button, whose turn), `Board.set` works out the ways from the last state (dealt from the shoe,
  turned, chips pushed); `ui/components/games/Cards3d.tsx` `CardStage` draws it with words over it (`TLabel`), `cardTable.ts` = `useCardTable` (`moving` / `busy`: buttons wait) and `useAfter(v, d3)`: ANY text that tells a result goes through it, or it is told before the card
  is turned. Solo blackjack is decided in phase 'show' (the seat holds the pay) and paid when the cards lie still. A card one may not see has no `c` in the state. No person or Pokemon on the court cards or the back. Tests `tests/cardMotion.test.ts`.
  Machines and 마작 the same way (2026-12): `game/games/machineMotion.ts` (pure: the slot machine's strip / reels / coins, the capsule heap and the one that rolls out) + `Slots3d.tsx` / `Capsule3d.tsx` (capsules are plain pale two-tone eggs, never a ball of the
  games; `Corner.tsx` / `PrizeCounter.tsx` hold back the TP / GP, the words and the achievements until the reels stand or it is open); `game/games/mjMotion.ts` (`mjLay` = where every tile of a state lies, `MjBoard` = the ways) + `Mahjong3d.tsx`: a tile one may not see has no `t`. My own hand
  stays as buttons below; every tile's face comes from `mjFaces.ts` (one sheet, drawn there). `useCardTable` decides about 3D for all of them. Corner 'capsule' = the prize window on its capsule tab. The slot machine's lever is pulled by hand the same way (`Lever`; the button still works). The knob is turned by hand (owner's call, 2026-12-29): `Knob` (teeth, never back, a whole turn = `NEED`; the GP go in at the first bit of the turn: `pay`), `Tumble` = the heap let go inside the glass while it turns, the capsule is opened by a press (`told`); glass = a `veil` thing (table3d.ts: blended, no shadow, last). Tests `tests/machineMotion.test.ts`.
  Chance games (`ui/components/games/Casino.tsx`, chips on a board, 같은 베팅): 몬스터볼 룰렛 (`games/wheel.ts`: single-zero roulette,
  pocket 0 = Master Ball, the 18 balls twice on 1-36, a ball bet covers its two numbers x18; edge 1/37), 메타몽 주사위 (`games/sicbo.ts`:
  Macau sic bo pays), 기라티나 하강 (`games/crash.ts`: `CRASH_MAX` 20 cashes out by itself; a crash gives back `refundRate`: 50% at x1.00 down
  to 0 at x1.50 (owner's call); the point is drawn at the start from `surviveTo`, which keeps the edge at 3% for every target with the refund counted in; a reload
  pays what an auto cash-out round would have, else the stake back). Sounds spin / dice / rift in `public/minifx/sfx` (ElevenLabs).
  포켓몬 배틀 토토 (`games/toto.ts`, `ui/components/games/Toto.tsx`): 8 AI trainers (the factory pool, level 50)
  in a 3v3 singles knockout, ALL matches decided by real seeded AI-vs-AI battles when the tournament is made (~30 ms each);
  bets on the champion before it starts and on each match before its round; odds = `TOTO_EDGE / winChance` where `winChance`
  is a logistic model (the nine one-on-ones by estimated hits-to-KO and speed + the pool's quality scores) fitted on 2,973
  battles (`TOTOCAL=1` checks its calibration). Watching = the same seeded battle replayed with `ControllerConfig.watch`
  (an AI side whose view is still emitted; trainer send-out / winner lines) into `BattleView` with `Feed.spectate` (no hero throw,
  no victory summary), in a portal overlay; a 응원 trainer's matches open by themselves. Not saved: the seat holds what the
  placed bets will pay, so a reload settles them as the matches end.
  볼 꾸미기 (owner's pick 16, 2026-12, `game/seals.ts`, `ui/components/SealEditor.tsx` from the box's 정보 tab, howto 'seals'): Platinum's Ball Capsule: up to 8 stickers (`Mon.seals` = [id, x, y], cleaned by `validMon.ts`)
  whose effects start when the ball opens (`battleAnim.ts` `playSendOut` → `ui/sealFx.ts`). The 80 originals = the game's own icons and particle settings (`tools/ballseals.py <pokeplatinum clone>` → `public/balls/seals.png`,
  `sealfx.png`, `data/ballseals.json`; sealFx.ts is a port of the DS particle library), 26 of our own (`t_<type>`, `x_*`) = pixelfx (`tools/movefx/sealfx.mjs`, `FX_SET=seal` → `public/sealfx/fx`). The order of `SEALS` = the
  picture order (a test checks). A kind is bought once (`meta.seals.own`); `seals.all` = my default for Pokemon without their own (climb, rentals; only I see it); boss trainers get `bossSeals` (their types). Official word: 실 (실상자).
  퀴즈: `Quiz.tsx` has modes (모두 / 실루엣 / 울음소리 / 타입); 울음소리 = `games/cryQuiz.ts` (choices nearer as the streak grows, best in `meta.quiz.cry`).
  로토무 옆에 고정 (owner's pick 19): `SmartRotom` `pin` + `bits.tsx` `PinCtx` / `usePinned`: on a PC (`TownLobby` `useDockable`: ≥1100 px) the phone's window docks right of the town (`.rotom-dock`, `pt:rotom:dock`), the town keeps the keys.
  스마트로토무 (X menu, `ui/components/SmartRotom.tsx`): the player's phone; apps 지도 (`RotomMap`), 포켓 증권 (`StockBoard`), TP 수첩, 파견 원정.
  게임기 (owner's call: once the phone's 게임 app): the two consoles at the west end of the Game Corner's back wall (corner map (1-2, 2),
  `TownLobby` `machine`, each game `lazy` there): free games paying TP by result, `common.ts` `GAMES` with `machine: true`
  (`MACHINE_GAMES`; no daily cap, like the Game Corner; seat 0 while one is in play = no 닫기, a 그만두기 button):
  퍼즐 게임기 (the second console, corner 'machine1', `QUIZ_GAMES`; owner's picks, rules from pokequiz.app / cwrush.com; each game's HOWTO
  text lives in `howto.ts` itself so the game files stay out of the town chunk): 포케피디아 (`games/pokepedia.ts`: 27 hints, fewer opened = better), 상성 스피드 퀴즈
  (`typespeed.ts`: 20 defenders, the strongest of four types in 2.5 s), 포케도쿠 (`pokedoku.ts`), 포케핍스 (`pokepips.ts`), 진화 사천성 (`shisen.ts`: evolution lines joined by paths with at most
  two turns, waypoints = trade / items, boards built backwards so every one is clearable, a daily board + free play, progress per device in
  localStorage `pt:shisen:*`), 포켓몬 사전 (`worddict.ts`: CrossWord Rush's rules on two dictionaries, 포켓몬 이름 / 기술명: 러시 (cross the last word), 크러시 (drag words off a syllable board), 초성퀴즈). Original Pokemon only.
  Chosen in one window (owner's call, 2026-12: `ui/components/games/GamePick.tsx`, corners 'cards' / 'puzzles'): `CARD_GAMES` (블랙잭 / 홀덤 / 마작; the counter, its dealer and the mahjong machines all open it) and
  `PUZZLE_GAMES` (피크로스 / 포케도쿠 / 포케핍스 = the 퍼즐 게임기's 「퍼즐」 row); `inPick` leaves them out of the machines' own lists.
  포켓몬 피크로스 (`games/picross.ts`, `Picross.tsx`; colour nonograms (owner's call: no silhouettes)
  from `tools/picross.py`: each Gen 7 menu icon pixel for pixel (cropped, never scaled, 12-30 cells a side), colours merged
  to five (outline kept; close ones pulled apart, `spread`), kept only when a colour line solver finishes it;
  `src/data/picross.json` (outside data/gen so it stays out of the gamedata chunk); boards 작은 / 중간 / 큰 판 by the longer
  side; Picross DS assist: a wrong fill costs time (an empty cell becomes an X); the board scrolls with sticky clues
  (row clues only when narrow) and a bar shows the touched cell's row / column clues; the board and its clues are sized to
  the window (`clueOf`); 되돌리기 per stroke (Z / Backspace; wrong-fill marks and lost time stay); a finished line's
  clues fade and its empty cells show a faint ✕; X picks the ✕ tool; class names are `pc-*` only (a bare `.stick` is the joystick)), 포켓몬 셔플 (`games/shuffle.ts`, `Shuffle.tsx`; 6x6, move a
  piece anywhere, it must make a line; four supports from the box auto-picked by match-up, rocks every few moves),
  피카츄 배구 (`games/volley.ts` = the 1997 game's rules at 25 fps incl. its computer player, written here; first to 10
  (`WIN_SCORE`, owner's call); `Volley.tsx` draws
  the original sprite sheet, sounds and BGM from `tools/pikavolley.py` → `public/pikavolley`, CPU-vs-CPU demo behind the
  start button; 친구와 대전 = an online 1v1: `ui/multi/volley.ts` (room kind 'volley') + `ui/screens/VolleyRoom.tsx` (screen
  'volleyroom'): the room's opener hosts and is the LEFT Pikachu, the friend the right one; host-authoritative: the host steps
  `game/games/volleyMatch.ts` (`tickVGame`, the match loop shared with the solo game; `drawVolley` / `loadSheet` / `usePikaBgm`
  exported from `Volley.tsx`) with its keys and the guest's latest `vb-in` (x / y + a hit-press count, `readNetInput`) and sends
  `snapOf` arrays (`vb-snap`, 25 a second) that the guest only draws (`applySnap`); a forfeit (기권하기) or 5 s gone mid-match =
  the other side wins; no TP, `meta.stats` 'volley:online' / 'volley:online:win'; opened from the 게임기 menu (online), the Y
  menu's 협동 · 대전 방 (`Multi.tsx` 게임 코너 box), a town visitor's 「피카츄 배구 신청」 (ask kind 'volley') or an invite; howto 'volleyonline'), 포켓슬론 (`games/athlon.ts`, `Athlon.tsx`: three box Pokemon, HGSS-style 1-5 star stats from base stats;
  허들 대시 / 블록 스매시 / 볼 캐치; props = a PixelLab fallen log (`tools/home_icons/fallen_log.png` → `public/athlon/log.png`; never Emerald's Cut tree, owner's call: it reads as half a tree) and the Rock Smash rock via `tools/athlon.py` →
  `public/athlon`, balls, follower sprites, PokeRogue arenas).
  마이 하우스 (the 2026-12-29 remake, owner's call; design and every decision: `docs/home-remake.md`): Pokemon do the farming, the player sets what is to be done. Two saves: `meta.farm` (the farm, `game/farm/`) and `meta.home` (the house: level, furniture,
  floors / wallpapers, music, pond, forged pieces, keepsakes; `game/home.ts`, which also holds what crops and goods are called and worth, items by id, seasons and rain days). `homeOf(meta)` pairs them, so `giveItem` / `heldItem` / `takeGood` / `haveGood`
  act on the farm's stores. home.ts and `game/farm/*` import each other: no file under `game/farm/` may read a constant of home.ts or forge.ts while it LOADS (lengths of time are in `farm/time.ts`).
  - Engine `farm/engine.ts` `advance(f, to, env)`: job by job, deterministic (chance out of `f.r`): one long run = many small ones, on every device; time away runs the same way (7 days at most). What the screen shows IS the calculation: each worker's task says where, when it
    arrives and when it is done. `farm.ts` `run(meta)` = advance + pay + counters; EVERY change by the player goes through farm.ts (it settles first and marks `f.act`). A copy run ahead = forecasts, 상담, a friend's farm.
  - Land `data/farmplan.json` (written by `tools/pixtown/places/homefarm.mjs`; map `asdal/home_farm`): eight fenced zones of 6x4 cells that are never entered, walked round on paths (owner's call); a LINE of six cells = the unit of settings. Zones open by level and cost TP alone. Seeds of every crop
    can be bought at any level (owner's call). Workers: six, more with the 포켓몬 숙소 (12); what one is good at = types AND ability AND known moves (`work.ts`).
  - Stores `goods.ts`: grades ordinary / 은별 / 금별 / 프리즘별 (`good:<g>+1..3`, each an item of its own); freshness: nothing keeps for ever, 식히기 slows the wear, never raises a price. 농사 창고 (own use) and 출하 창고 (for sale) apart; Pelipper comes three times a day (`ship.ts`: prices by day, selling a lot lowers
    them; shipping rules per grade, so only starred ones can be sold too). 출하 도감 gifts: `farm.ts` `shipDex`.
  - Settings `f.cfg`: lines, craft lines, shipping, 조건 규칙, 일정, 프리셋, 자동 구매 with a daily budget (0 at first). One change = an order (`orders.ts`: words, why not, cost, doing it), shared by the player's buttons, 기본 상담 (`advise.ts`, plans tried out on a copy) and the API 상담 (`talk.ts`, `ui/farm/FarmTalk.tsx`: asks
    before doing it by default; buildings and zones ALWAYS confirmed by the player).
  - Buildings `build.ts` (12, freely placed in the yard: `lots.ts`, `FarmPlacer.tsx`), level 1-30, skills `skills.ts` `TREES.farm` (level-20 skills `top`: two of four). 품종 `breed.ts`: seeds of 프리즘별 crops carry small random effects that add up over generations.
  - 서리꾼 `raid.ts`: single ones and, from a level on, a pack announced that morning (3 o'clock at night), kept off by patrols or fought by hand (`raidBattle.ts` = the tower defense's battle).
  - Friends `friend.ts` + `ui/farm/farmNet.ts`: the uploaded view (`farmView`, server `checkHomeView`), the friend's farm run on this device (look only), copying a plan, 일손 보내기 (a Pokemon for a day), guestbook. Town positions carry `home` (`sameHome`): only people in the same home see each other.
  - Cloud merge `sync.ts`: one copy of the farm is kept whole (changed last / run further); the other's TP is undone through its `book`, and what came into it from elsewhere is handed over. `homeSync.ts` = the house.
  - Reset `refund.ts` (once, `HOME_V` 5; old shapes and prices in `old.ts`): everything of the old farm paid back in itemised inbox gifts (TP and ores), a copy of the save from before kept on the device; kept: smith level, pickaxe / reel upgrades, ores, made goods, masterpieces, prize dolls, keepsakes.
  - Screens: `ui/farm/useFarm.tsx` (taxi, fields, buildings, workers in the town; a COPY is run for the eye every few seconds, the save once a minute), `Manage.tsx` = 「관리 모드」 (owner's name; E at home, the chip, gates, buildings, X menu; Tab = its stores page) with its pages, `rooms.ts` = inside 온실 / 축사 / 버섯 재배장 / 풍차
    (`안에 들어가 보기`; their way out = `Town` `warpFix` 3-6 → `roomDoors`), `ui/home/DecorEditor.tsx` = furniture from above. The house door warps to `asdal/home_in`, resolved by `alias` (`HOUSE_MAP`).
  - Not made yet (owner's words): 구경하기 screen, 일 숙련, more on breeding. Never: wild Pokemon coming to work, giant crops, pond breeding (owner said no).
  - Tests `tests/newFarm*.test.ts`, `home.test.ts`, `farmRoomsIn.test.ts`, `homeFarm.test.ts` (the map), `farmPrefabs.test.ts`; balance `FARMBAL=1` (see `newFarm.test.ts`).
  Pictures: item icons `tools/home.py` → `public/home/items`; field plants `tools/crops_pl.py` → `chars/crop_<id>_young|grown.png`, `crop_<id>.png`; berry trees `tools/town/berries.py`; soil `chars/soil.png` / `soil_wet.png` joined by `Town` (`plotSoil`); weeds of a shut zone `node tools/pixtown/farmweed.mjs`; furniture `tools/town/decor.py`
  + `farmdecor.py` + `playdecor.py`. 가공품 `RECIPES`, café dishes `CAFE_FARM_BONUS`. Music: farm = PMD Apple Woods by day, Sky Peak Forest at night.
  광물 확장 (owner's call, 2026-12): the deep rooms' veins now and then give 화산석 `magma` / 월장석 `moon` (`mine.ts` `DEEP_ORE`;
  뜨거운바위 in a wall too), used by held-item recipes (heatrock / lightclay / flameorb / brightpowder / flameplate); all 16 Platinum
  plates can be dug up. Coal: the board's `coal` kind (10-20 coal). Copper: 구리 미끼통 (`Recipe.gear`,
  fishing `GEARS.baitbox` `forged`: never sold, bait kept 25%), smithy-only furniture 구리 등불 / 구리 풍향계 (`DecorDef.forged`,
  not in the 가구 노점 or the 꾸미기 tab's buy). Pictures by PixelLab `tools/minecraft_pl.py` (3-4 drafts, chosen ones in
  `tools/minecraft/`, `build` copies them; ore pictures `public/forge/ores`, `orePic.tsx` `img:`).
  걸작 제작 (2026-12, the private smithy only, `game/masterpiece.ts`, tab 「걸작」 `ui/components/Masterpiece.tsx`): 명검 / 강철 대방패 /
  청동 수호상 (forge.home 2) and 황금 왕관 (3), one at a time, over days: 재료 바치기 (`handIn` per kind as gathered; bars, magma / moon,
  gems, coal; given back if abandoned before the forging) → 단조 (one ForgeGame run on `masterRecipe` = `Recipe.master`: narrow band,
  much work, no liquid; `beginForging` notes it at quality 0 and starts the rest BEFORE the minigame, so a reload can't re-roll; `forged`
  adds the smith's `qBonus`) → 숙성 (`hours` 12-24, `restLeft`, `settleRest`) → 마무리 (`FINISHES` plain / gild / inlay, TP + ores, +0 / 6 / 10)
  → a forged DECOR piece `decor_m_<id>` (32x32 pictures = the goods icons by `tools/masterpiece_decor.py`), smith xp, achievements
  master-1 / master-all / master-top. State `forge.master` {cur, fin, made, best}; saveSync cur 'maxBy:stage', fin 'set' (a project whose
  key is in `fin` is over: `masterOf` drops it), made count, best max. Tests `tests/masterpiece.test.ts`.
  원석 감정 (2026-12, `game/appraise.ts`, tab 「원석 감정」 at both smithies, `ui/components/Appraise.tsx`, howto 'appraise'): 원석 = ore kind
  `geode` (picture: the Underground's Hard Stone; kept out of the board's ore pool) from a finished vein (`veinGeodes`: 18%, deep 30%, rift
  55% + 25% a second, crumbled half; `isRiftVein` = gem kinds) and a dug wall (`wallGeodes`). Cracked one at a time: three crack lines
  (`cracksFor(seed, round)`, one glinting seam, depth 1-3 = thickness), pick one and strike with the forge hammer's power gauge
  (`strikeScore`), two strikes → hit quality; `rollGeode(seed, quality + appraiseLuck)` (감정사 / 원석 감별 ranks) over tiers dud (TP) /
  iron-copper-coal / silver-gold / gem-magma-moon / evolution stone (itemBag) / fossil-treasure (dig bag). `startCrack` takes the stone
  and saves the seed (`forge.crack`, saveSync 'newer'), `finishCrack` applies + miner xp, a reload = `settleCrack` at quality 0 (Forge.tsx
  on open); 「빠르게 감정」 = `quickCrack` at quality 0. Achievements appraise-10 / 100.
  바닥 · 벽지 (개선안 19): `tools/region/homeskins.py` cut real floors (Pokemon Center, Mart, Sootopolis,
  Game Corner, Fan Club, Dept Store, Devon, the six secret base materials) and walls (Pokemon Center, Sootopolis, Contest curtain,
  Game Corner sky mural, Dept Store, Fortree wood) out of Emerald's rooms → `public/region/asdal/home_skins.png` + `data/homeskins.json`
  (per room: the plain floor / wall colours and which cells are floor, shaded floor, upper / lower wall); `Town` `roomSkin` →
  `skinnedBelow` swaps only those colours on those cells (furniture untouched, shadow cells x0.8). Bought once in the 꾸미기 tab
  「바닥 · 벽지」 (`buySkin`, `HomeSave.skins` 'set', chosen `skin` 'newer'), all rooms at once; friends' visits show plain rooms.
  Placed furniture can be turned (`Placed.f`, `flipDecor`, 「좌우 반전」 in the 놓은 가구 list and when talking to it; `Spot.mirror`).
  포켓몬 카페 (`games/cafe.ts` rules, `ui/components/games/Cafe.tsx` + `cafe.css`; GAMES 'cafe', pay cut to x0.35 (owner's call)): one 3:30 shift
  (영업) serving Pokemon customers at 3 seats: put a dish's 1-3 ingredients on the tray (bins 1-0, berries Q-T; order-free) and
  serve (tap the customer = that one, a wrong dish sends it away; Space / 내주기 = whoever the tray fits); speed tip, a berry of
  the flavour its nature likes (the main games' table, `natureTaste`) +50% of the price, a disliked one cuts the tips, combos
  +4% each; arrivals / patience / recipe size ramp up. The seat holds what the shift has earned (a reload pays it), no 닫기
  while open, 「영업 마치기」 ends and pays. Icons: real bag icons via `tools/cafe.py` → `public/cafe`. Home-grown crops:
  `CafeGame({ pantry, onPantryUsed })` → `CAFE_FARM_BONUS` premium dishes (x1.8, at most 2 crops a shift, used up when served).
  Opened from 마이 하우스's kitchen (단층집 and up; the pantry = the basket's crops / honey / milk). Tests `tests/cafe.test.ts`
  (`CAFEBAL=1` = pay by skill, `docs/tp-economy.md`).
  낚시 (2026-12 overhaul, owner's call): 물빛 해변 `asdal/beach` west of the plaza (walk off the plaza's west road: `plaza.py`
  warps 11-12 ↔ the beach's east edge, warps 1-2), drawn FROM SCRATCH by `tools/region/maps/beach.py` (owner's call: never
  pasted together from other maps' pieces): `PLAN` text, every cell laid by fixed rules (`piece`) with Emerald's own pieces
  (pond edges on water cells, the beach's sand-edge / inner-corner pieces on sand cells, the sand-patch edges against grass);
  a lake (north-west), a river into the sea (Route 118's small rocks `b` / `k` where its bank meets the beach), the sea with rocks; 낚시의 집 = General's red-roof house → `asdal/fishhouse`
  (Mr. Briney's cottage, NPC `fish_shop` → `ui/components/FishShop.tsx`). Facing water there calls `Town` `fish(mapKey, x, y)`
  → `TownLobby` `beachPool` (lake / river / sea); the farm pond is pool 'pond'; the plaza pond is scenery now. Fishing needs a
  rod. Gear `meta.tackle` (`tackleOf`; saveSync rod max, bait spend, gear set, boss max): rods `RODS` (낡은 / 좋은 / 대단한, by
  level; old anglers start with the old rod), bait `BAITS` (used per cast, `takeBait`; rare / boss odds, bite delay), tackle
  `GEARS` (good rod 1 slot, super rod 2), the smithy's reel (`forge.ts` TOOLS 'reel') → `gearTune`. ~60 Pokemon in `FISH`
  with `pools` and `rod`; bosses (`BOSSES`, `boss_<x>` dex keys, each once a day: `meta.tackle.boss`) fight by `Trait`
  (`reelStep(..., trait)`: school / quake / intimidate / flash / grace / frenzy / heavy / lunge / kyogre; the line fills
  slower, the bar is `BOSS_BAR` of its size); 가이오가 = storm day (`home.ts` `stormOfDay`, a subset of rain days) + super rod +
  심해 미끼 + angler level 15, three phases. Caught Pokemon never go to the box. Icons: PokeAPI item sprites in `public/fish`
  (`assets.ts` `fishIcon`). The rest below (the bar) is unchanged:
  `Fishing.tsx`, rules `games/fishing.ts`, Stardew Valley's fishing (owner's call): hold and let go to cast
  (`castPower`; farther = rarer kinds up to x2 and bigger), the bite window, then the bar (hold = up, let go = sink,
  bounces off the bottom; the Pokemon swims by its `Motion`: mixed / dart / smooth / sinker / floater, Stardew's kinds;
  the catch meter beside it), treasures now and then (`TREASURES`: pearls / nuggets as item icons, caught inside the bar,
  the meter never falls meanwhile, paid with the catch), a perfect catch (never slipped out) = x1.25 and bigger; a pond
  pool with night-only Chinchou / Lanturn, sizes from the Pokedex height, records `meta.fishDex` (saveSync count / max /
  or); GAMES 'fishing'; the bar's look is CSS `sv-*`, the bobber a Poke Ball sprite. Eased in 2026-12 (owner: too hard with
  Space): softer bar physics, `ZONE` 28 + `GRACE`, slower darters, bite window 1.3 s. Effects `mini` fish_cast / bite / bubble /
  catch / perfect / snap / treasure (pixelfx water/*), sounds splash / snap / reelin / reel (loop) from ElevenLabs.
  낚시 레벨 · 기술: `fishing.ts` `fishXp` (difficulty + perfect + treasure; a lost fish 1) → profession 'angler' of
  `game/skills.ts` (below); `fishTune(ranksOf(meta, 'angler'))` = what the skills change (zone, drain, start line, bite
  window, delay, cast reach, treasure chance / pay, shiny, size, pay, first-catch / record bonus); `meta.angler.xp` saveSync count.
  낚시 도감 = its own window (`ui/components/games/FishDex.tsx` `FishDexWindow`, also X menu 「낚시 도감」). 보스 도전 기록: `FishEntry.fast` =
  quickest landing in seconds (`reelSecs`, saveSync 'min'); a first catch / bigger / faster posts feed kind `boss` (`feed.ts` `bossPost`,
  `bossRec`; server `FEED_KINDS`), and the 주인 tab ranks me + friends' posts (last 14 days) by size.
  직업 기술 (owner's call, 2026-12 remake): `game/skills.ts` = the professions 대장장이 `smith` / 채광 `miner` / 낚시
  `angler` / 농사 `farm` (1-30, `farm/levels.ts`; +탐험가 `explorer`, 요리사 `chef` below), levels 1-20 (`LEVEL_XP`; the first ten steps = the old tables), one point a level, trees
  `TREES` of four branches (`req` prerequisites, `lv` = level a skill opens at; ~1.7-1.9x as many ranks as the 19 points; `excl` = two Lv.15 skills
  of which only one may be learnt: 장인의 혼 / 대상인, 광맥의 주인 / 고고학자, 폭풍의 낚시꾼 / 그물질 장인), reset `RESET_TP`;
  `pruneSkills` (every load) drops ranks of removed skills (낚시's 수집가 → 미끼 아끼기), above a max or of the second exclusive one.
  Experience stays where it was (`works.forge.xp`, `works.mine.xp` (new: veins `mine.ts` `veinXp`, walls `dig.ts` `digXp`),
  `angler.xp`, `farm.xp`); ranks in `meta.skills` (saveSync `v` max, each tree atomic). `migrateSkills` (ui/save.ts
  `migrate`, before the defaults) cleared the old smithy / angler trees once, seeded mining experience from the records and
  left an inbox gift (`inbox.ts` `giveSkillGift`, 5,000 TP). Window `ui/components/SkillWindow.tsx` (X menu 「직업 기술」,
  the smithy's 기술 tab, the pond's 낚시 기술 button; `SkillTree`, `ProfBar`); level-ups `levelUpText`.
  Skills read by: `forge.ts` `tuning(smithSkills(meta))` (→ `forgeGame.ts` `knobs`), prices; `mine.ts` `veinSkills` /
  `dig.ts` `digSkills` / `treasureWorth` / `melt`; `fishTune`; the farm's own files read `TREES.farm` (`engine.ts`, `build.ts`, `ship.ts`). Tests `tests/skills.test.ts`.
  노점 거리 (owner's call 2026-12, data-driven so it can grow): the paved square east of the tower (`plaza.py` PLAN x31-43,
  rows 4-14), `game/bazaar.ts` `STALLS` = stall picture (PixelLab, owner's call: `tools/stalls_pl.py` drafts → the chosen
  `tools/stalls/<id>.png` (64x48) → `tools/town/stalls.py` makes it 4 tiles tall (back-wall rows repeated, per-picture `CUT`)
  → `chars/stall_<id>.png` + `stall_<id>_top.png` = the awning alone), 4x4 footprint, vendor, greeting and `wares(meta)`
  (`Ware`: price, icon, have / owned / block, lots, `buy`); the town draws the stall flat + blockers, the vendor BEHIND the
  counter (`vendorAt` = the row above it, never on the path) and the awning over the vendor (`Spot.z`: sorts as further
  south, no shadow); customers talk across the counter. `ui/components/Bazaar.tsx` lists any stall's
  wares (confirm with the price). Stalls: 도구 (곡괭이, bought once: flag `tool:pickaxe` in `meta.works.flags` (`hasTool`), balls; the hoe, can and sickle went with the old farm), the smithy's
  upgrades need the tool (`toolBlock`); `migrateTools` (marker `tools3`, before the defaults) took back the old free bare flags
  and refunds stall spending up to their price as an inbox gift `toolsback`; new names so a union merge can't bring them back), 원예 (seeds / fertilizers),
  광석 (`buyOre`), 가구 (`decorOfDay`: 8 pieces a day, same on every device). TP source 'bazaar'. Rods and fishing gear stay
  at 낚시의 집 (owner's call). A new stall = one more `STALLS` entry (and a free spot on the square); tests `tests/bazaar.test.ts`.
  Puzzle / score pay (owner's call, 2026-12: strictly by time or by score, no flat stretches or jumps): `games/pay.ts`. Timed boards (`timePay`: 포케도쿠, 포케핍스, 피크로스, 사천성) pay
  `PUZZLE_RATE` 140 TP per minute of the board's usual time `par` and ±56 TP a minute around it (x1.4 at most, never under half); score games go along straight lines (`scorePay`:
  상성 스피드 by accuracy, 포케피디아 by points) or a fixed TP a point (사전 `POINT_TP`; 초성 `choAnswerPay` by the time left). A new puzzle only needs its par. Stadium rivals pay `pay` the
  first time, `again` after. `tests/gamePay.test.ts` also checks that the HOWTO texts say the same numbers.
  게임 설명 (owner's call: every minigame can be explained): `game/games/howto.ts` `HOWTO` (sections of lines per game,
  incl. slots / quiz / dig / vein / forge / forgegame / market); `bits.tsx` `Modal` prop `help` = a 「❓ 설명」 button and
  the `HowTo` window over it (opens by itself the first time, `pt:howto:<id>` in localStorage, not with `?e2e`; while open
  the game gets no keys, Space / Enter / U close it). GameFrame passes its id. Update the text when a game's rules change. Real-time games hold still while it is open (`bits.tsx`
  `howtoOpen()`: Volley, Cafe, Picross, Crash, Fishing, Athlon, ForgeGame loops skip time); keyups pass through.
  The corner's stock terminals and the stock clerk are gone: stocks are only in the phone.
  `tools/region/` now builds only two maps (`python3 tools/region/build.py` → `client/public/region/asdal/`; keys keep the
  `asdal/` prefix): 타워 대장간 (`asdal/smithy`, `maps/smithy.py`, Mauville house2's door; a room from the fan-made
  smithy sheet `tools/region/sheetroom.py`; 투발 장인 `smith` gives a little ore on the first visit (flag `smithhi`) and opens
  `ui/components/Forge.tsx`, rules `game/forge.ts`: smith levels and skills from `game/skills.ts` (`levelOf` 0-based in `forgeLevel.ts`; tree 불 다루기 / 망치와 숫돌 = minigame `tuning`, 장사), held-item recipes (type items, Iron Ball, Rocky Helmet, lenses, King's Rock, Choice Specs, Life Orb) named via `itemName`, the counter buys any number of goods; goods / held items (incl. 두꺼운장화, 방진고글, 방호패드, 조임밴드, 금속파우더) / 마이 하우스 furniture (`Recipe.decor`: forged secret base chairs, desk, board → `home.decor`); tool upgrades (`TOOLS`: 곡괭이 tiers in `forge.tools` read by `mine.ts` `veinSkills` / `dig.ts` `digSkills`, 릴; `startTool` takes the TP fee, the ores go on finishing; virtual recipes `t_<tool>_<tier>`, `findRecipe`); two places (2026-12, owner's call): the town smithy (`Forge place="town"`, tabs 대장일 / 의뢰 / 판매 / 광석 / 구슬 녹이기) makes basic recipes only (`TOWN_MAX_LEVEL` 2, `placeBlock`); 사설 대장간 at 마이 하우스 (`SMITHIES` 사설 대장간 / 증축 / 명장의 대장간 = `forge.home` 1-3, max recipe level each; bought in the house tab or at the farm site `home.py` PLAN 'B' (x5-8, y28-31), building `chars/home_smithy` (PixelLab, `tools/home_icons/bld_smithy.png`), corner 'homeforge') (the first costs copper / iron / coal 50 each, no TP: `SMITHIES[0].ores`, `smithyCost`; the enlargements, facilities (`FACILITIES[..].ores`), tool upgrades and the good / super rods (`RODS[..].ores`, taken from `forge.ore`) cost some TP AND ore since 2026-12 (owner's call: cheaper); `hasOres` / `takeOres` / `costText`; the commission board is a tab there too) makes everything up to its level, tool upgrades and smithy upgrades (`FACILITIES`, `forge.fac`, gated by `forge.home`; `smithTuning(meta, place)` = skills + facilities at home only; `migrateForge` gave old facility owners a smithy); skills only in the X menu 「직업 기술」; 구슬 녹이기 has 「전부 녹이기」. 공용 의뢰 게시판 (`game/forgeBoard.ts`, `ForgeBoard.tsx`): orders are a pure function of the clock (`BOARD` kinds repair / rush / order / ore / held / bulk / decor / fine / big, each with slots and a period 1-30 min; id `kind:slot:epoch`, `orderById`), shared first-come: server `/forge` (migration 0012 `forge_board`; claim 4 min, take = gone for everyone, 409 if taken), your own takes in `forge.taken`; no daily limit (`forge.board` = today's count / TP for the display); held items come from the bag, decor from free home decor, ore from `forge.ore`; repairs run the minigame (`pending.job`, `finishJob` / `settleJob`); counter prices and order pay scale with the piece's grade (`MULT`; the lowest grade is handed over first); goods icons: more real bag icons and PixelLab sword / shield / kettle in `tools/forgegoods/`; tests `tests/forge.test.ts`; the minigame (2026-12 remakes, Kingdom Come 2 style, owner's call: read the metal's colour and aim yourself, no sweeping marker) is `game/forgeGame.ts` (rules: 가열 = hold the bellows, pull at the framed colour, white heat burns; 단조 (2026-12 remake, owner's call: it was too plain) = the bar has two faces (`faces`, auto flip when one is done, F any time) of segments bulging over the finished shape (dashed line) in blocks of work laid out by what is made (`SHAPES` / `shapeOf`: blade = toward the tip, disc = the middle, hollow = both rims, fine = at most 2 a segment, block = even); the player moves the hammer (`pos`: ←→ / A D, the mouse, a finger), HOLDS to raise it (`charge` swings 0-1-0 at `CHARGE_RATE`) and lets go to strike with `powerOf` 1 / 2 / 3 (`POWER_AT`), one less on warm metal, below `COLD` cracks, more than is left thins it (`over` counts the excess); the anvil rings every `BEAT_T` s: blows within `beatWin` build `combo` (from 2 the blow doesn't cool the metal; `scoreOf` `rhythm` adds up to 0.15 to the forging score); a blow may land `scatter` off, a seam blow splits with the neighbour (`seam`), back to the fire any time; 담금질 = one press dips it and it cools by itself (owner's call: no minigame there; skill 단단한 담금질 `quench` = +3 quality a rank, facility 물통 (큰 물통 → 기름 물통, 3 steps) = +2 a step, a shorter quench `soak` and at step 3 the 명품 line -2, via `tuning`; Lv.15 담금질의달인 `quenchmaster` = a 명품 comes out twice 25%; 담금질액 `LIQUIDS` (소금물 / 올리브 기름 for TP, 허브 담금질액 from 3 home basil `brewHerbal`), `forge.liquid` / `useLiquid`, one used per quenched piece in `finishCraft`, chosen in the 대장일 tab (`Forge.tsx` `LiquidBar`), `smithTuning(meta, place, liquid)`; the board pays `BOARD_CUT` 0.7); 도구 각인 (`ENGRAVES`, `forge.engrave` per tool, home smithy only, TP + bars, a new one replaces the old; 「도구 강화」 tab `Engraver`): pickaxe 행운 (vein gold +1, dig relic +1) / 강인 (tough +1), reel 인내 (drain x0.88) / 보물찾기 (+6%p, `gearTune(..., engrave)`) (the hoe's and the can's tiers / engravings are only prices now: `farm/refund.ts`); 주괴 (개선안 15, owner's call: the high-grade pieces need bars): ores `bar_iron|copper|silver|gold` (`BAR_OF`, pictures PixelLab `tools/minecraft_pl.py` → `public/forge/ores`), recipes / tool tiers from `INGOT_LEVEL` 5 up ask for bars (`ingotNeeds`: metal / 2 rounded up, coal halved), bars beaten by hand (`bar_*` recipes, `Recipe.bar`: heat + forging only, `Run.bar`, a 명품 = two) or smelted in the 제련로 (facility `furnace`, 3 steps = batch slots, faster: `SMELT_MIN` / `SMELT_SPEED`; `forge.smelt` batches, `startSmelt` takes the ore, `collectSmelt` when done; tab 「제련로」 at home, collected while the window is open); 연마 = hold to press the piece on the wheel, keep `pressure` in `grindBand` until `sharp` reaches 1, above `SCORCH_AT` it burns (owner's call: back to this from the sectioned edge with an angle; 물 숫돌 `edgeHeat` slows the burning); a repair skips the quench; tests `tests/forgeGame.test.ts`) drawn by `ui/components/ForgeGame.tsx` (the piece turns slice by slice from the bar into the thing being made: its own
  icon (owner's call), `public/forge/goods/<recipe>.png` from `tools/forgegoods.py` (real bag icons: Clear Bell = 청동 방울,
  Soothe Bell = 은방울, Razor Claw = 쇠 낫, Reveal Glass = 청동 거울, the Gen 5 Relic Band / Crown tinted gold = 금 장신구 /
  금관; the nails and the hairpin made with PixelLab in that icon style, sources in `tools/forgegoods/`), a held item's
  bag icon (`productSrc`, also shown in the recipe list); canvas stage on a dark backdrop: the light canvas needs an opaque backdrop for `plus-lighter`; the bar's far end sits in the furnace mouth, strikes freeze the frame briefly (hitstop 70 / 45 ms) and flash the segment, the piece sinks into the trough, the blade lies on the wheel top, phases change through a short dark fade); its look and sound: props redrawn with PixelLab from the sheet's own (`public/forge/props`; billet / blade / hammer made with PixelLab in the same style), pixelfx effects `tools/movefx/forgefx.mjs` → `FX_SET=forge node tools/movefx/build.mjs` → `public/forge/fx` (fire sized by heat, hot / warm strikes, cracks, burning, quench bubbles and steam, grinding sparks, grade bursts), ElevenLabs sound effects `public/forge/sfx` (fire / grindstone / soak / wheel-press loops, bellows, strikes, thud, ping, crack, pull, burn, quench, jingle), all played by `ui/forgeFx.ts`; 받기 only takes a press that starts on it). The other minigames' look and sound: `ui/fxKit.tsx`
  (`makeFxKit(dir, sounds)` = sheets + Web Audio sounds; `useFxOverlay` = an effects canvas over a DOM box; the forge's kit is
  `forgeFx.ts`) and `ui/miniFx.ts` (`mini`): pixelfx effects `tools/movefx/minifx.mjs` → `FX_SET=mini node tools/movefx/build.mjs`
  → `public/minifx/fx` (dig pick / hammer / bedrock / find / collapse, win / bigwin / lose, scout sign / shiny / special) and
  ElevenLabs sounds `public/minifx/sfx`; used by `Dig.tsx`, the Game Corner (`frame.tsx` `cornerResult(paid, stake)` /
  `cornerCard()`, slots in `Corner.tsx`), `Quiz.tsx` and `Scout.tsx`. The smithy room uses the same redrawn props (`sheetroom.py`
  `REDRAWN`) and 지하 발굴장 (`asdal/underground`, `maps/underground.py`,
  a cave of our own (owner's call: remade 2026-12, plan redrawn by hand): `PLAN` there is the floor plan as text ('#' rock,
  '.' floor, 's' the deep rooms' rough ground), laid by `mapkit.py` `Map.cave` with Granite Cave's own pieces by FIXED rules
  (`cave_piece`, `CAVE_TILES`: every rock mass is a mesa with lip / sides / cliff face / inner corners, read off
  GraniteCave_B1F); rock one cell thick between two floors has no piece and raises, and the script asserts every spot can be
  reached with all veins standing. That was the old two-layer map; the drawn one is `tools/pixtown/places/underground.mjs` (2026-12 remake: entered from the plaza's adit by its SOUTH tongue = warp 0 at (24,45), three levels joined by slopes,
  a still pool, the shaft to the power plant = warp 1 at (43,22) stepped down into from the north; taxi spot / guide / rift veins in `spots.json`). Only NPC: `ug_guide` (buys treasures and fossils for TP, says what is open, takes you
  up); fossil revival is gone (old saves' fossils became treasures: `dig.ts` `migrateDig`). Spots (`game/mine.ts`): sparkling
  walls `m.dig(...)` open the Platinum mining minigame `ui/components/Dig.tsx` (`game/dig.ts`, graphics `tools/dig.py` →
  `public/dig`; a deep wall holds one treasure more and valuable finds x3), ore veins `m.ore(...)` (Rock Smash rocks, need
  the pickaxe) open 광맥 채굴 `ui/components/Vein.tsx` (timing strike: a needle sweeps the gauge, perfect / good / ok bands,
  a miss cracks the vein, 3 cracks = it crumbles; combos, a last haul when worn out; 채광 skills `VeinOpts` (band, needle, one more crack, haul, gold odds, sift, rhythm);
  ores bank per strike; rock = `public/athlon/rock.png`, backdrop + plate = PokeRogue's cave arena, effects / sounds = `mini`).
  No daily limits: a spot worked is gone and grows back (10 min; ids with `_r` = the deep rooms, 1 hour). 깊은 균열 (`mine.ts` `riftOfHour` /
  `riftAt` / `nextRift`: a pure function of the clock, 45% of hours, 15 min at a hashed minute): three `ore_x<i>` veins (`RIFT_SPOTS` in the
  middle deep room, `RIFT_ORES` gold / silver / gem, rare) added by `TownLobby`; `riftVeinOpen` = once per rift; server `MINE_SPOT` takes `_x`
  (respawn 15 min); the guide says when the next one opens. Online they are
  shared: `server/src/index.ts` `/mine` (D1 `mine_spots`, migration 0007): claim when starting (others then can't; a claim
  lapses after 6 min), done at the end (taken for everyone); the town reads `/mine` every 15 s while you are in the mine and
  room message `mine` hides a claimed spot at once. Your own takes are kept too (`meta.works.mine.taken`, saveSync max), so
  the same rules hold offline. Tests `tests/mine.test.ts`.
  Smithy furniture is shrunk to half (`sheetroom.py` `SCALE`, `shrink`) to match Emerald's people; room 11x9, door x5.
  `mapkit.py` still has the map tools (`Map.copy`, `place`, `mend`, `solve`, `sheet_room`) and `check()` (warps, NPC tiles).
  깊은 갱도 (owner's sheet of 2026-12-30; screens 'shaft' / 'shaftroom', howto 'shaft'): 40 floors under the mine, entered by the lift in 지하 발굴장 (`LIFT_AT`, corner 'shaft'). Rules `game/shaft.ts` (pure, seeded): `STRATA` = four strata of ten floors (흙 / 얼어붙은 / 용암 / 수정: ores, rock
  strength `hp`, oil a rock, the 우두머리 of its last floor), `floorOf(seed, n)` = one of the stratum's six maps with its rocks, veins and chest laid by the seed (the ladder under two of the rocks: never stuck), lamp `LAMP` 600 filled from `oil` (`BOTTLE` 100 at `BOTTLE_TP`; 도구 노점 or 호박기름 from the 가공기,
  `home.ts` `pumpkinoil`); nothing found is ever lost. Up to three box Pokemon: `JOBS` by type, `TRICKS` by ability. A lift every 5 floors (`lifts`), the 우두머리 at 10 / 20 / 30 / 40 is fought once (`shaftBattle.ts`); no other fights. Every blow and find is saved at once (`breakThing`, `descend`, `beatShaftBoss`,
  `goUp`); `meta.shaft`. Screen `ui/components/shaft/ShaftPlay.tsx` = the town's own engine (`Town`) with the floor's things as prefab spots (`Spot.use` = strike; its `start` must be made ONCE a mount: a new object makes the town begin anew), the timing gauge, `ShaftStart.tsx` = the window at the lift. Friends
  (2-4): `game/shaftRoom.ts` (pure) + `ui/multi/shaft.ts` + `ui/screens/ShaftRoom.tsx`: floors and rocks shared, oil / finds / 우두머리 each one's own, down together (15 s after the first; an 우두머리's floor waits for all). Maps `sh tools/pixtown/places/shaft.sh [strata]` (`shaft.mjs <stratum> <0-6>`, 0 =
  the 우두머리's den; 28 maps, `data/shaftmaps.json`; maps may be built side by side since `land.mjs` `locked()`), things `prefabs/shaft.mjs` (`sh_*`), light `hdSky.ts` `SHAFT`. `SHAFTBAL=1 npx vitest run tests/shaft.test.ts` = ore worth a minute by helpers (188-845 TP; oil 180 a trip). `?e2e`: `window.__ptShaft`.
  Tests `tests/shaft.test.ts`, `tests/shaftRoom.test.ts`.
  스카우트 (Pokémon Champions style, `game/scout.ts`, `ui/components/Scout.tsx`, NPC `scout` in `towerlobby`): 6 candidates
  a day (`meta.scout` = today's list; sets from `facility/sets.ts` `makeSet`; its own pool `scout.ts` `poolFor`: EVERY fully evolved
  non-legendary Pokemon, Past ones (Alakazam, Ledian...) and low base stat totals included, by BST band per slot `SLOTS` / `BANDS`;
  at most one 600족/준전설/희귀, drawn from
  day + `meta.scoutSalt` + reroll count + type, so devices agree). Rerolls cost TP with no limit (`REROLL_TP` climbs to
  2,500 and stays; pinned and tried ones stay, signed ones are replaced); a type-designated reroll (+`TYPE_TP`) brings only that type.
  Champions-style rarities per candidate: shiny 1/200, hidden ability 1/10, special individual 1/150 (legendary /
  mythical / `SPECIAL_FORMS` like Bloodmoon Ursaluna), dearer to sign (`candPrice`). Weekly featured generation
  (`featuredGen`, weeks from Monday): 35% of slots draw from it, its shiny / special odds ×1.5; nothing guaranteed.
  The first `SCOUT_FREE` (10) signings are free (`meta.scoutFree`). Each can be tried free for the day (`Mon.trialDay`:
  a box Pokemon that `storageOf` drops the next day; TP can't be spent on it (the box locks its tabs), can't be traded;
  a reminder after 22:00) or signed.
  스카우트 티켓 (`game/tickets.ts`, `meta.scoutTicket` = got / pieces / used, saveSync count): battle content pays TP AND tickets
  (owner's call, 2026-12: climb / facility / tournament TP x6 = `winBp` 120 per point, `advBp` 120, climb 1,800 a stage + 9,000 a clear,
  rooms 360 / PWT 480 / champion 4,800 since the 2026-12 economy pass, `docs/tp-economy.md` 2차 정밀 조정); clears give a ticket (a won climb, a Frontier Brain win `streakTickets`, a tournament won,
  every 10th 하나의 난관 floor), performance gives pieces (10 = a ticket: a piece per climb stage cleared, per tournament round,
  per elite / boss floor, 2 per 7 streak wins). A ticket signs one candidate (`sign(meta, c, true)`); dearer ones (`candPrice` above
  `SCOUT_TP`) pay the difference in TP (`ticketExtra`). Earnings toast via `onTickets` (App.tsx). Tests `tests/tickets.test.ts`.
  Boxes (owner's report, 2026-12: everything piled up in box 1): one box holds `BOX_SIZE` 30 = one 6x5 wallpaper board, never stretched (`Storage.tsx` `.box-wall`, cells inside its frame);
  `settleBoxes(meta)` (idempotent; on load, deposit, trade, from the ranch) passes what is over to the next box with room, then a new one (`MAX_BOXES`); `moveToBox` moves only what fits. Anything that
  puts a Pokemon into `storage.mons` calls it. 「전체」 in box order shows every box's board. Tests `tests/boxes.test.ts`.
  The box is Pokemon Champions-style (`storage.ts`): 30 places (`STORAGE_BASE`), +10 for 2,500 TP up to `STORAGE_MAX` 960 = 32 boxes (owner's report, 2026-12: 80 was too few; several at once with `QtyGo`, `expand(meta, n)`; `capOf`;
  `Storage.capacity` counts expansions from the old base 8 so devices' purchases add up), scout trials take no place, and
  nothing is let go: 「목장으로 보내기」 moves box Pokemon to the unlimited ranch (`Storage.ranch`, `toRanch` / `fromRanch`,
  saveSync `mons` rule), from which they come back as they were while there is room. A reroll keeps pinned and on-trial
  candidates; signed ones make room for new ones.
  The box screen is 포켓몬 박스 · 트레이닝 (`ui/screens/Storage.tsx`): stat-point presets (`SP_PRESETS`,
  `applySpPreset`), real stats next to each slider with the nature's ↑↓ and the change since the window opened, Lv.50 Speed benchmarks against 최속 / 준속 Pokemon of each base Speed (`storage.ts` `speedMarks`, 개선안 6), the nature confirm lists the stat changes, nature names with their effect, a confirm before
  every paid change, filters 「육성 덜 됨」 / 「체험 중」; view sorts (`storage.ts` `viewOrder` / `VIEW_SORTS`: box order, 최근, 레벨,
  종족값, 도감, 타입, 리본, 사용 횟수 = `rec.battles`; ▲/▼ toggle, both remembered in localStorage) and a search (`boxSearchMatch`:
  every word in Korean / English name, types, ability, moves, item, nature), also in the ranch window. Tab 「일기」 = the
  Pokemon diary (`game/diary.ts`, `Mon.diary` = `{ d: day, k, v }`, 50 kept, 'met' never dropped; noted by `deposit` /
  scout signing (met), `noteBattle` (first win, a new best streak per mode from 3, one a day), `addRibbon`, `home.ts`
  `setPets`, `evolveStored`; words + 「12월 14일」 dates in `growth.ts` `diaryLines`; older Pokemon show `rec.at` as met;
  saveSync rule 'diary' = union by (k, d, v)).
  고유 요소 도감 (X menu, screen `uniquedex`, lazy `ui/screens/UniqueDex.tsx`; data `game/uniqueDex.ts`, built at run time from
  custom.ts / newMoves.ts / regionForms.ts / champions.ts (`CHAMPIONS_MOVE_DIFF`, `CHAMPIONS_NEW`) / dex.ts `LUCK_*_DESC`, so new
  entries appear by themselves; only region lore and Mega notes are curated there): tabs 기술 / 특성 / 메가진화 / 리전폼 /
  바뀐 원작 요소 (before → after) / 운빨 전용. All open; ✓ = seen in battle (`meta.uniqueSeen`, saveSync 'set': BattleView
  `ui/uniqueSeen.ts` notes event keys, saved when the battle screen closes) or owned in the box. Test `tests/uniqueDex.test.ts`.
  성장 기록 / 모드별 통계 (`game/growth.ts` `noteBattle`, called from `facility.ts` win/lose, `run.ts` run end, PvP):
  box Pokemon keep battles / wins / best streak (`MonRecord`) with ribbons at `WIN_RIBBONS` / `STREAK_RIBBONS`; every mode
  keeps species usage (`meta.usage[mode][species] = { n, w }`); both shown on the Records screen (기록 · 통계).
  고스트 배틀 (`game/ghost.ts`, `ui/screens/Ghost.tsx`, Y menu): asynchronous 6v6 singles vs other players' saved teams
  played by the AI (skill 5). `meta.ghost.uids` = my 고스트 팀 (1-6 box Pokemon, PvP's default rules: Lv.50, one restricted
  legendary, one 600족 / 준전설 / 희귀, no duplicate species / items: `ghostProblem`), uploaded (`PUT /ghost`, re-sent when its
  `teamPrint` changes) and fought with; received ghosts pass `cleanTeam` (`ghostFromServer`). Server: migration 0008
  (`ghosts`, `ghost_fights`), `server/src/ghost.ts` shape check, `GET /ghost` (my ghost's record + recent challengers),
  `GET /ghost/list` (the opponents to CHOOSE from, owner's call: mutual friends' ghosts first, then up to 8 near my ghost's win
  rate; 「아무나」 = a random one of them; `GET /ghost/opponent` = one random, kept for old pages), `POST /ghost/result` (counted 40 a day, 3 per ghost). Offline /
  too few on the server = NPC stand-ins fill the list to 3 (`npcGhost`, labelled). The battle lives in `slot.ghostBattle` (saved per request, end
  saved at once). No TP reward (owner's call): wins count in the record and the achievements only (TP source 'ghost' stays
  for old TP 수첩 entries). Fuzz case in
  `tests/fuzzFacilities.test.ts`, tests `tests/ghost.test.ts`.
  업적 · 칭호 (`game/achievements.ts`, re-exported by `meta.ts` with `checkAchievements` / `TITLES`): 150 across all content in
  8 categories (`ACH_CATS`), many in tiers (`group` / `tier`: 동 은 금 (백금); each tier pays `TIER_TP` with source 'ach'), each a
  title; `progress(meta) → [now, goal]` reads existing records first (fishDex, works.dig / mine, facilities, pvp, box `rec`,
  market) and `game/stats.ts` counters for the rest (`noteStat(meta, key)` → `meta.stats`, saveSync `count`: climbRuns, forge,
  forgeTop, orders, scout, quiz, `play:<game>` in `startPlay`, `clear:<game>` via `payRound(id, n, clear)`, bigwin in `payOut`).
  Ids are never removed (`OLD_IDS`; gone content = `legacy`, shown only if held). Checked where they were plus when the town
  opens / a town corner closes (`AchievementsScreen.tsx` `checkAchievementsNow`, toasts `achievementText`). Screen: X menu 업적 · 칭호.
  업적 달성 연출 (`ui/components/AchieveFx.tsx`, mounted in `App.tsx`): `meta.ts` `checkAchievements` tells `onAchievements`
  listeners (none in tests), so every place that awards one shows it (no toasts any more): badges fall in from the top in a
  row, land with a tier-tinted burst (pixelfx `ach_0`-`ach_4` in `tools/movefx/minifx.mjs`, `FX_SET=mini`) and a shine sweep,
  one chime (`public/minifx/sfx/achieve.mp3`, ElevenLabs, `mini.sound('achieve')`); checks within 350 ms = one presentation
  (5 badges + 「외 N개」); `reduceMotion` / `lowFx` = a plain fade. Never takes a press.
  알림함 (X menu, `game/inbox.ts`, `ui/components/Inbox.tsx`): `meta.inbox` (newest `INBOX_CAP` 100, oldest first; kinds
  `carry` = `tp.ts` `settleCarry` paid yesterday's cut-off TP, `ach` = each achievement earned, `gift` = TP to claim with 받기
  (`addGift` / `claimGift`, `got`; TP source 'gift'; an unclaimed gift is never capped away and stays unread); ids `carry:<day>` /
  `ach:<id>` / `gift:<key>`, so the same event on two devices is one notice). A gift to EVERYBODY = one line in `MAIL` (`sendMail`, on every load and for a new character; `meta.mail` = the ids handed over, each once; `packs` = 베이직팩 → `meta.tcg.packs`); each
  notice's `read` (set when the inbox opens; unread = the badge on the X row / X button; `meta.inboxRead` = old saves' last
  opening). saveSync rule `inbox` (union by id, read / got = either, by time, capped); `mergeSaves` takes back a gift's TP claimed on both devices.
  친구 소식 (Y menu, `game/feed.ts` rules + lines, `ui/feed.ts` `postFeed` fire-and-forget, online only, no queue,
  `ui/components/FriendFeed.tsx`): mutual friends' events from server `/feed` (migration 0010 `feed`; `server/src/feed.ts`
  `checkFeedPost` shape check: kinds `streak` / `ach` / `scout` / `house`, flat short data stored with sorted keys; 30 posts a
  day, the same event once in 14 days, rows kept 14 days; `GET /feed` = the last 50 of mutual friends). Posted: a facility's
  new best at every 7th win, a tournament won, 하나의 난관's every 10th floor (`Facility.tsx` `winShared`); achievements of gold
  and up or single ones, 3 per batch (`AchieveFx`); rare scout signings (shiny / special / `isRare` class; Scout, Storage
  trials); house upgrades (`DecorPage`). Tests `tests/inbox.test.ts`.
  Trainer card decoration (`meta.card`: `frame` from `cardThemes.ts` `CARD_FRAMES` (CSS gradients, some unlocked by
  achievements), `stickers` = 3 achievement badges (`AchBadge`: icon in a tier-coloured ring), `lead` = 대표 포켓몬 from the box);
  `buildCard` resolves them into the published `CardData` so any client draws them (old cards simply lack them). Tests `tests/achievements.test.ts`.
  랭크 배틀 (`game/rank.ts`, `ui/screens/Ranked.tsx`, X menu): built but locked (`RANKED_OPEN = false`):
  몬스터볼급 → 슈퍼볼급 → 하이퍼볼급 (4 ranks of 100 points each, +25 a win with a streak bonus, -20 a loss, never below
  a reached tier) → 마스터볼급 (Elo rating); monthly seasons start one tier lower. Matching needs server matchmaking
  (`docs/future-work.md`).
  Type-check with `npx tsc -p tsconfig.app.json --noEmit` (the root tsconfig has no files).
- Presentation / convenience (5차): battle `ui/components/battle/` (`BattleWeather` canvas weather from Emerald's field
  sprites, `HitFx` hitstop + damage numbers (`settings.damageNumbers`), `VsIntro` for `TrainerInfo.boss`, `VictorySummary`
  after a won non-wild battle, tallied by `game/battle/tally.ts`; callers may pass `rewards`); doubles undo
  (`controller.unchoose`, `Feed.undo`), target highlight (`.mon.hl`, `.acting`), bag favourites (`settings.bagFav`).
  Move anims (`ui/battleAnim.ts`): PokeRogue `focus` 1/2/3/4 placement; `ALIAS` maps moves without a file.
  This game's own moves get their own effects from pixelfx (owner's call: its library effects, recoloured and combined, are
  fine; MIT, https://github.com/patch-gg/pixelfx, credited in Settings): `tools/movefx/recipes.mjs` (per move: layers of
  pixelfx effects with palette / place user, target or flying / start / speed / cut / scale, plus `dash` and `shake`) →
  `node tools/movefx/build.mjs` (clones pixelfx into the git-ignored `tools/movefx/pixelfx`) → `client/public/movefx`
  (`<move>-<i>.png`: colour frames on top, additive light frames below; `index.json`). `battleAnim.ts` `playFxMove` plays
  them before any PokeRogue file (light on its own `plus-lighter` canvas); not precached, cached on first use (`vite.config.ts`).
  Effect audit (owner's report, 2026-12: the spa's ripples lay over the bathers). `build.mjs` tidies pixelfx's own staging: `HOVER` (no floor shadow under floating things), `ACTED` (throws for an effect that draws the
  stock character: also armoured / ghost figures, never use them), `MIDDLE` (mini / forge sets: bursts have their pivot in the middle; a layer's `foot: true` keeps the foot), layer options `noSmoke`, `solid`, `clip`, `skip`,
  `only`, `under: true` (battle: lies on the ground, drawn behind both sides' Pokemon). Every splash takes `opts.stone: false` (pixelfx drops a pebble). Travelling layers honour `dx` / `dy`.
  Town effects (`townFx`) are placed by `ui/fxPlace.ts` `PLACE`: 'ground' (under everyone: every ripple), 'stand' (sorted with the people by its foot, the default), 'over' (sparkles, hearts, finds); opts `back` (behind its
  own actor), `who` (follows a spot), `dy`; on a game's own canvas `fxOn(layer, feet, body)`. The hot spring's steam is Emerald's own tile animation: `mapkit.py` `m.steam` → map JSON `steam` + `public/town/fx_steam.png`,
  drawn by `Town` on the water. A new town effect gets its place there; tests `tests/townFx.test.ts` (sheets, unused pictures, places).
  Check with `tools/movefx/preview.html` + `shot.cjs`. All 35 of the 신기술 구상안 moves, the owner's earlier own moves (유성연타, 러브웨이브, 곡예춤, 트리플유닛, 뎀프시롤, 모래폭풍), Nihil Light, 서리광격, 퀸즈힐, 결전대비 and the two moves PokeRogue has no file for (Snowscape, Tera Blast) have one; so do 35 original moves whose PokeRogue animation was borrowed from another move or too plain (the Gen 9 moves like Psyblade / Twin Beam / Triple Dive / the four Legends storms, and Bullet Punch, Mach Punch, Triple Axel, Axe Kick, Last Respects, Population Bomb, Rock Blast, Head Smash, Low Kick, Aqua Cutter...: the second block of `recipes.mjs`). pixelfx `impacts/hit-flash` draws the stock character: never use it; give `blunt-hit` light `dust` / `clod` and cut `ground-slam` before its dust column (`ALIAS` stays only as a fallback if a sheet fails to load). Avoid pixelfx `status/*` and actor-mask effects (they need the stock character); check each new recipe for dark smoke or water-box leftovers (`cut` trims them).
  Town life (개선안 13/15/37/38): the plaza shares the farm's weather (`weatherAt`; rain / snow drawn there too); rain days send
  the plaza's kids indoors and change people's lines (`TownLobby` `rain` / `snow`, a rain guest in the Game Corner); the follower
  talks and shows balloons by time, weather and its types (`game/followerTalk.ts` `petTalk` / `petIdle`; plaza only);
  `Town` draws night light (`nightLight`, a `.town-lights` canvas over the sky tint, screen blend: every inner door's warm spill and
  the stalls' lanterns) and on rain days puddle rings + eave drips over doors (`drawRainGround`; not in 가벼운 모드 / 움직임 줄이기).
  Umbrellas for town people need sprites from the owner (sprite rule), not done.
  마을 사람들의 움직임 (owner's report, 2026-12: 「npc들이 너무 정적임 (접수원 같은 것들 말고)」; `game/townActs.ts` = the data, played by `Town.tsx` `lifeStep`): `ACTS[map][spot id]` = `SpotLife`
  {`stops` (goes from one to another, a stay at each, `face` / balloon `emo` on arriving), `run`, `look` (glances aside and back), `chat` (walks up to that spot now and then; side by side they turn to each
  other with balloons), `tag` (kids: runs up to the other, who runs off)}; residents (`life_*`) only look about at their hourly stops. Everyone with a life looks at you walking by within 2 cells, turns to you
  when talked to and goes on afterwards, and gives way like a wanderer (`PUSH_MS`). The walking is a spot order (`orders`, as `spotSend`), so it waits during a talk or under a window; 움직임 줄이기 / 가벼운 모드 =
  2.5x longer stays, no running, no tag, no visits. Never for whoever keeps a desk, a counter, a table or a stall (a test names them). `keepOff(map)` = the cells the player stands on to use a counter / machine
  (`HAND` + quickSpots + the Game Corner's game tiles); `Town` `noStop` adds door fronts (2 cells) and the two cells in front of anybody who keeps a place: no stop is there and plain `wander` people keep off
  them too. A new guest = its `npc(...)` in TownLobby + a line in `ACTS`; a moved counter = `HAND`. Only the eye: nothing saved or sent (no friendship, no requests). Tests `tests/townActs.test.ts`.
  광장의 하루 · 다우징 · 야생 출몰 (2026-12, `game/townLife.ts`, spots by `ui/screens/useTownLife.ts` `build` inside TownLobby's world;
  all pure functions of the clock / day / weather, the same on every device): `RESIDENTS` (6 people with a stop per part of the day
  `slotOf`: late / dawn / morning / day / evening / night, `wet` = rain / snow stops, missing = at home; stops are checked walkable
  and off doors by tests/round6.test.ts) across the plaza, tower lobby, Game Corner, Mart and lab. 다우징: 3 hidden items a day on
  the plaza, the beach and the mine (`DOWSE_MAPS`; not the farm) from `openTiles` (largest walkable area, off
  warps) minus every fixed person / sign / vein / resident stop (TownLobby `fixed`), flat invisible spots; A on the tile =
  `takeDowse` (`meta.dowse` = today's ids, saveSync day max / got set; loot TP / pearls / nuggets / held items / bait / ores, TP
  source 'dowse'); a balloon tells you (`Town` prop `sense`: '?' within 6 tiles, '!' within 2, every 3 s at most). 야생 출몰:
  `WILD` (plaza / beach by time slot, weather, real month, rare ones) → `wildNow` 0-2 per 20-minute window as wandering 'mon'
  spots (2026-12 expansion: 300+ kinds on the plaza, the beach and the mine (`WILD_PLACES`), written in groups with `g(...)`; `legend` = 전설급 at 1/200 an ordinary one's weight, wander 1; every spawn shiny 1/`WILD_SHINY` (200), seeded; tests check each kind has a follower sprite); 「사진 찍기」 = `noteSighting` (shiny ones mark `SightEntry.shiny`, ✨ in the dex, ★ = legend) (`meta.sightings` per species n / d / w, saveSync count / min / max; once per window),
  shown in 목격 도감 (`ui/components/SightDex.tsx`, X menu 도감 submenu, howto 'sightdex'). 개인별 방문자 (owner's call, 2026-12): every player
  sees their OWN visitors (`wildNow(..., salt)`, `meta.wildSalt` made once per save, saveSync 'newer'; shinies and catches are personal),
  a place has `wildSlots` 4-9 slots by its open tiles (+2 per 출현 파워), each slot's visitor changes every `WILD_SEG` (7 min) on its own
  (slots staggered, `WILD_FILL` 85%, a 20-80 s gap before the next walks in), ids `wild:<sp>:<place>:<slot>:<seg>` (unique), `WildSpot.w` =
  the minute it came. While you stay on a map nothing resets (`useTownLife` `pinRef`: the visitors shown when you came in stay, a slot
  fills again only when its visitor is caught / gone, the newcomer with a `townFx`); leaving drops the pins. Tries (`TriedSave` v2) are kept
  by visitor id with `ws` (the minute it came) and pruned after `TRIED_KEEP` (a day). Alpha multi: the guest joins when the asker's 우두머리
  is on the map it is on (each player's visitors differ). An unevolved SHINY visitor can be caught too (`canCatch(sp, shiny)`): it comes as
  a final form (`catchForms`, original forms only, no 포모나); several = `Mon.evoPick`, chosen in the catch window before 닫기
  (`pickCatchForm`), or after a reload from a town notice (`pendingForms`). 야생 포획 (owner's call, 2026-12, `game/catch.ts`, `ui/components/CatchGame.tsx`, howto 'catch'): fully evolved (or never evolving) and
  legendary visitors offer 「포획하기」 (`canCatch`); a Pokemon GO throw (`throwOf` → hit / Nice / Great / Excellent, `THROW_MULT`; the throw itself: see 포획 확장 below); odds
  each species by the main games' capture rate (`captureRate`, `src/data/catchrate.json` from PokeAPI's pokemon_species.csv by dex number; `baseRate` = 0.41 x (rate / 255)^0.6 x `CLASS_MULT` common 1 / rare 0.7 / elite 0.3, a legend at most 3.3%), tiers common / rare / elite (600족 lines, Ultra Beasts, Paradox, rare forms: `passives.ts` `isRare`) / legend with `FLEE_RATE` 10 / 20 / 25 / 22% and turns 5 / 4 / 3 / 3 (owner's call 2026-12, `tests/catchRates.test.ts`: per encounter with 몬스터볼 and average throws a rate-45 common ~56%, rate-200 ~88%, a rare 45 ~34%, a 600족 ~13%, a legend ~9%); spawns by tier share (`townLife.ts` `wildWeights` / `TIER_SHARE`: rare 6%, elite 0.6%, legend 0.02% (since the raids) of all visitors however many kinds, commons the rest; boosts raise their tier's share up to x3; the type sandwich boosts commons / rare ones only; obstacles never hide a 600족); shiny and 전설 · 환상급 visitors never run off (`catch.ts` `staysPut`: no break-out flight, no turn limit, roamers included; the window shows 「도망치지 않음」), and a beaten shiny or 전설 · 환상급 우두머리 is caught at `ALPHA_SURE` 97% (`alphaSure`; legends can be 우두머리 too since then); `catchClass` from WILD) x ball (`CATCH_BALLS` 몬스터볼 1 / 슈퍼볼 1.5 / 하이퍼볼 2) with caps
  `CAP`; a visitor stays only `CATCH_TURNS` turns (one throw = one turn: common 5 / rare 4 / legend 3, `turnsOf`, 「남은 턴」 in the window), then runs off and is gone from the outdoors for its window (owner's call); a break-out may run off too (`FLEE_RATE`); `throwBall` rolls and saves at once (no re-roll on reload),
  a catch = `wildMon(id)` (seeded, same on every device, shiny kept, `rec.from` '야생 포획') straight into the box (`deposit`; a full box
  blocks), `SightEntry.c` counts it (🎯 in the dex). Balls `meta.catchBalls` (saveSync count): 도구 노점 sells 몬스터볼 (`BALL_PRICE`), the
  smithy makes all three (`Recipe.ball`, `BALL_MADE` by grade; 슈퍼볼 / 하이퍼볼 are level 5 / 7 = bars, home smithy). `meta.wildTried` (one
  window: throws per visitor, the gone ones; saveSync 'newer') hides a caught / fled visitor for its window. Achievements catch-1/10/50,
  catch-legend, catch-shiny. Ball pictures: PokeAPI item icons `public/catch`, the throw / shake = `public/balls` sheets. The Pokemon quiz plays no music while open (`Quiz.tsx`). Guessing games (quiz, high-low, memory, race) draw from `dex.ts` `ORIGINAL_SPECIES` (no 포모나 forms).
  야외 사냥터 (owner's call, 2026-12): the plaza's east road (rows 20-21, `plaza.py` warps 13-14) leads to 초록 숲길 `asdal/forest`,
  whose north path goes to 불꽃산 기슭 `asdal/volcano` and east path to 모래바람 사막 `asdal/desert`; all three drawn FROM SCRATCH by
  `tools/region/maps/forest.py` / `desert.py` / `volcano.py` on the shared rules of `tools/region/outdoor.py` (`Plan.coarse` = the wood at
  tree resolution, so a tree is never cut in two; `general` = Emerald's pieces for trees (a one-row wood fails the build), grass, tall grass
  0x00d, flowers, ponds, roads, Route 111's sand with its grass edge, stepped deep sand (an inner corner takes the middle piece, as Route 111 does), boulders, rocks; `edge_warps`, `reachable`);
  the volcano = Mt. Chimney's ash ground, one-wide ash trees, raised rock outcrops (`^`: Mt. Chimney's 3x3 mesa set, lip / sides / cliff face, rectangles with an ash ring round them) and the crater (lava cells with the corner pieces where it narrows,
  the rock walls / ash bank on the ash beside and below it). Names / music (PokeRogue forest / desert / volcano) / arenas in TownLobby
  `placeOf` / `PLACE_BGM`, CatchGame `ARENA`; the forest has the town's weather, the desert a sandstorm on rain days, the volcano falling
  ash (`Town` `SEASON_MAP`). Wild Pokemon: hand-written groups per place in `townLife.ts` `WILD` (original habitats), and EVERY other
  original Pokemon with a town sprite from `src/data/wildmore.json`, made by `tools/wildgen.ts` (`cd client && npx vite-node ../tools/wildgen.ts`;
  re-run after editing WILD's groups): placed by type (`HOME`: water = beach, fire = volcano, ground / rock = desert, bug / grass / poison =
  forest, steel / ice = the mine, ghost / dark at night...), evolved or BST 500+ = rare, legendaries = legend; a test checks every kind is
  somewhere. `WILD_PLACE_NAME`, dowsing on all six outdoor maps (desert ores, volcano coal / magma).
  포획 화면 3D (owner's call, 2026-12-31): `ui/components/catch/stage3d.ts` `Stage3d` = the very spot of the map, seen along the ground: `ui/scene/low.ts` `SceneLow` (`SceneHd` with a near eye 16, `shot` = its own tilt for one picture, the town's put back after it; `dome` = sky, `cave` = dark beyond the walls), spot by
  `game/catchSpot.ts` (`standSpot`: open level ground, nothing that rises before the eye, read off the drawing by `eachFace` / `clutter`; a raid's = its den), size by the Pokedex height (`unitsOf`). The throw's rules stay flat (`catchThrow.ts`); `world(sx, sy, z)` puts a point of the stage where the eye sees it at the rules' depth and `see` is the way back
  (`tests/catchSpot.test.ts`): rings, effects and judging stay one thing with the picture. Balls = `ui/scene/ball3d.ts` (the game's own 16 px ball picture round a sphere of two halves, nothing drawn anew). The Pokemon NEVER just stands there (owner's call): `stir` = walks aside, turns, looks round, sniffs, bounces; `aside` = how far it has walked, the circle and
  `judge` go with it, it holds still while a ball flies. No HD look, no model or a lost context = the flat stage as before (`view` 'flat'). Upright phone (`slim`) = the picture is the window, bait bottom left, balls bottom right; the stage is higher than 320 there (`HU`, `oy`). Look at it: a page with `XQ='&hd=1&hdq=1&mon3d=1'` and the town left
  (it draws in software here).
  포획 확장 (2026-12, owner's picks): Pokemon GO style. Moods `catch.ts` `TEMPERS` (calm / sleepy / timid / curious / fierce: turns, flee, how often it jumps / attacks),
  berries `CATCH_BERRIES` from the bag / shed (라즈 = easier catch, 나나 = calms it (it seldom jumps or attacks: GO's rule), 파인 = double TP; `feedBerry`,
  home berry kinds `razz` / `nanab` / `pinap`), sizes and marks (`Mon.scale` 0-255 → `scaleOf` / `sizeKo` XXS-XXL, `Mon.wmark` = `MARKS` by time /
  place weather / rare, `markOf`; official Korean names from the games' text (PKHeX `text_Ribbons_ko`: 본적없는증표, 가끔보는증표,
  조그만 / 커다란증표, 우두머리의증표 (always on a caught 우두머리), 새벽의 / 정오의 / 황혼의 / 자정의증표, 강우의 / 우레의 / 강설의 / 모래먼지의 /
  짙은안개의 / 건조의증표, 설원의 폭설의증표)), a catch pays NO TP (owner's call, 2026-12: the Pokemon is the reward; 파인열매 = explorer xp x2 and mark odds x2) and shows `CaughtCard`. The throw is Pokemon GO's (owner's call; 2026-12 remake): pure physics in `game/catchThrow.ts` (tests `tests/catchThrow.test.ts`), an upright 180x320 stage (arena backdrop at x`K`; balls / baits / tips or the result in a side panel, stacked under 760 px). Hold the ball = the ring starts shrinking (it only shrinks, then starts full again: `ringAt`), flick it up to throw: `flickOf` (fastest stretch of the last `PEAK_MS`) → `launch` (perspective scene X / Y / z; `V_REF` = dead centre, `pace` = a light assist, weak falls short and rolls, strong flies over), the ring's size counts as the ball LEAVES the hand; winding it round = `turns`, a curve from `SPIN_MIN`, bending more up to `SPIN_FULL` (`bendOf`), x`CURVE_MULT` 1.7, no smaller circle. The Pokemon stands still and now and then jumps (the circle goes with it) or attacks (a ball that comes then is knocked away) after a wind-up (`nextAct`, `poseAt`, `judge`; how often = `catch.ts` `actsOf`: mood `every` / `attack`, tier, 나나열매 x3.5 rarer); it starts nothing while a ball flies. Space held = the ring, let go = a straight throw with a little scatter. After a hit the ball opens, takes it in, drops, bounces, shakes. `CatchGame` draws balls / rings / the sprite's pose from one rAF loop (two canvases + a style), never through React state; effects `mini` catch_* (open / nice / great / excellent / trail / land / star / out / knock). Bonuses `throwOf`: inside the ring = Nice, Great below `GREAT_AT` 0.7, Excellent below `EXCELLENT_AT` 0.3. 우두머리 (official term, owner's call): `isAlpha` (hash,
  `ALPHA_RATE` 8% of catchable non-legends, x the explorer skill / 우두머리 sandwich), drawn big (no TP for it either); talk = 「배틀하기」 → `ui/screens/AlphaBattle.tsx`
  (screen 'alpha': 3 box Pokemon at Lv.50 vs the alpha at `ALPHA_LEVEL` 68, `game/alphaBattle.ts`, fuzz case) → `beatAlpha` (TriedSave `beat`,
  per window) → back in town `takeAlphaCatch` opens the throw (`catchBlock` until beaten); caught = `Mon.alpha`, scale 255, TP x`ALPHA_TP`.
  Place weather (`townLife.ts` `placeWeather` / `wildWx`, `Wx`): plaza / beach = the farm's, forest morning fog, desert heat / sandstorm, volcano
  heat; `WILD` groups may ask for a `wx`; `Town` draws 'heat' and 'aurora'. Wild reactions: a visitor within 3 tiles balloons and cries
  (bold = surprise, shy = sad; once a minute each, `wildHeard`), the follower answers on the plaza. 탐험가 `explorer` (5th profession, `skills.ts` `TREES.explorer`
  포획술 / 관찰 / 채집 / 대탐험, Lv.15 `legendary` / `alphamaster` exclusive (2026-12: the TP skills became 관찰 일지 `fieldnote` = a photographed visitor x1.08 a rank while it is there, 숨은 재능 `talent` = hidden ability +8%p a rank, 우두머리 사냥꾼 = one more throw at an alpha; `pruneSkills` drops the old `phototp` / `bounty` ranks); xp `EXPLORE_XP` from photos, catches, dowsing; `exploreTune` read by
  catch.ts `chanceExtra` / throwBall, `noteSighting`, `takeDowse`, useTownLife shiny / alpha odds; `meta.explorer.xp` saveSync count).
  요리사 (owner's pick 16, 2026-12; `game/chef.ts`): the sixth profession (`TREES.chef`: 손맛 / 든든한 한 끼 / 단골 장사 / 미식 연구). Experience from dishes (`sandwich.ts` `cookDish`), poffins (`makePoffin`) and café shifts
  (`noteShift`); what was cooked before counts once (`migrateChef`). `chefTune` = everything the tree changes: the café's part goes into the shift (`CafeState.k`, `PLAIN` = none), meals through `mealMult` / `mealAfter` (곱빼기 adds up to
  `MEAL_CAP`; 미식의 대가 = a second power in `MealSave.and`, so ask `mealOn` / `mealsNow`, never `meta.meal.p`). `SandwichDef.rank` = 새 요리법's dishes. 요리 도감 `meta.chef.dex` (`cook:` / `cafe:` / `poffin:` ids; gifts
  `chefdex:<pct>`), tab in the 요리 window. The 가공기 stays with farming. Tests `tests/chef.test.ts`.
  샌드위치 (`game/sandwich.ts`, `ui/components/Sandwich.tsx`, X menu 광장 생활 and the kitchen): farm goods → a 30-minute `meta.meal`
  power (catch / sparkle = shiny x2 / encounter = +1 visitor / exp / alpha; saveSync 'newer'; `mealMult`). Farm jobs: see 농장 포켓몬 일손. 통합 도감 (`ui/components/UnifiedDex.tsx`, X menu): tabs 장소별 (each place's kinds, `placeProgress`,
  rewards `PLACE_STEPS` 25 / 50 / 75 / 100% via the inbox `placedex:<place>:<pct>`, paid by `noteSighting`) / 목격 · 포획 / 낚시 / 출하 (the
  old windows with `bare`, `bits.tsx` `MaybeModal`). 지도 app (`ui/components/RotomMap.tsx`, the phone): `game/worldMap.ts` `WORLD` (a new
  outdoor map = one entry: col / row / links), where you are (`placeOfMap`), each place's weather and the visitors out now (useTownLife `WildSeen`
  incl. shiny / legend / alpha) with alerts; the phone tells shinies and legends only of the place you are in and its neighbours (`toldWild`, owner's call: it used to tell the whole world's). Minimap: `Town` `miniCv` on outdoor maps (walk / grass / water from the map JSON, doors, wild
  Pokemon, other players, you), 설정 「야외 미니맵 보이기」 (`settings.minimap`, default on; hidden on the home maps). Tests `tests/explore.test.ts`.
  더 깊은 야외 (2026-12): 초록 숲길's south path (x16-17, forest warps 6-7) → 안개 늪지 `asdal/swamp` (`maps/swamp.py`, Route 120's pieces:
  its 3x3 marsh set meets only grass (build check) in stepped shapes (inner corners = the middle piece, as Route 120), pools in the marsh and puddles on the grass as unions of 2x2 squares joined diagonally (Route 120's corner pieces + General's puddle sides / middle, `swamp.py` `wet`), no deep water (one water style), long grass; the town's rain / snow, else morning / evening
  fog); 모래바람 사막's Desert Ruins mound (Route 111's real mound, door (31,8) = desert warp 2) → 고대 유적 `asdal/ruins` (`maps/ruins.py`,
  indoor, Desert Ruins' row kinds with boulder rings), whose carved door (warp 1) → 하늘기둥 정상 `asdal/skypillar` (`maps/skypillar.py`,
  SkyPillar_Top's clean pieces: no cracks or holes; rubble scattered by hand, the stairs / doorway fronts kept clear). BGM swamp / ruins / space,
  arenas swamp / ruins / mountain; `wildgen.ts` `HOME` sends Poison and water-ground kinds to the swamp, Rock / Steel / Psychic / Ghost to the
  ruins, Dragon / Flying to the sky pillar. 은빛 설원 `asdal/snowfield` (`maps/snowfield.py`, west of the volcano: volcano warps 2-3 ↔ its east edge warps 0-1): Emerald's General primary in the fan-made snow recolour (Team Aqua's Asset Repo 「Emerald Slide」: Ryu / Archie / Pawkkie, credited in Settings; files `tools/region/assets/snow_general/`, loaded by `mapkit.py` `load_snow_general` when a map's primary is `snow:gTileset_General`; its triple-layer metatiles folded to two; the grey rock 0x0bd gets the snow ground under it, its own was un-recoloured soil) with Route 118's secondary: snowy woods, snowy tall grass, a frozen-looking lake, a packed-snow path from the east edge to the north exit and the lake shore (never ending down-right: that end piece has a dark speck in the recolour, build check), rocks. Snowing most days (`placeWeather` 'snow'; catches there get 폭설의증표 `blizzard`), BGM / arena PokeRogue `snowy_forest`, `wildgen.ts` `HOME` sends Ice kinds there first, hand groups `SN` in WILD (Articuno / Regice legends, Kyurem / Glastrier on snow), snowy minimap colours (`Town` `miniCv`).
  꽃밭 언덕 `asdal/flowerhill` (2026-12, owner's pick 6; `maps/flowerhill.py`, south of 안개 늪지: swamp warps 2-3 ↔ its north edge
  warps 0-1): a meadow of flower fields (stepped shapes), copses, tall grass and a pond on Mauville's tilesets; the flowers follow the real
  season: the map's layers are saved once per season (`mapkit.Map.save(img_suffix)` → `flowerhill_<season>_below|above.png`; spring =
  Mauville's pink beds 0x208-0x20F, summer = yellow 0x210-0x217, autumn = red 0x206 + General 0x004, winter = one cell in five) and
  `Town` `layerUrl` / `SEASONAL_IMG` picks them. WILD group `FH` (Flabébé line, Comfey, Cottonee, Petilil...; Sunflora in summer,
  Sawsbuck in autumn, Volbeat / Illumise on summer nights, Shaymin, Enamorus in spring); `wildgen.ts` `HOME` sends Fairy / Grass / Bug
  kinds there too; BGM / arena `tall_grass`, morning haze (`placeWeather`), bush obstacles, honey-heavy dowsing. Test `tests/flowerhill.test.ts`.
  마이 하우스 2026-12 묶음 (owner's picks 1 / 5 / 7 / 8 / 13): 무게 기록 = `catch.ts` `weightTenths(sp, scale, uid)` (Pokedex weight x
  height-scale squared x a per-uid build 0.85-1.15, tenths of a kg; `kgText`), `SightEntry.heavy` / `light` (saveSync max / min), shown on the
  caught card, MonSheet, the 크기 기록 tab (무거운 / 가벼운 순, relative to the Pokedex weight) and the friend compare (`Records.size` 2 or 4 numbers).
  `Town` draws rising 「z」 over every `temper: 'sleep'` spot. 야외 가구 = the
  decor cat 'garden' (tab 야외 가구; `GARDEN` + 바위 정원 from Emerald's boulder 0x0c5 via `farmdecor.py`, 분수 / 장작불 / 새 모이통 and the smithy's
  허수아비 `decor_g_scarecrow`, drawn with Gemini (owner) via `tools/gemini_import.py`); 정원 손님 `game/gardenGuests.ts`: `LURES` per placed farm piece (type weight
  changes added up, kept 0.1-5; some open other places' kinds: 분수 해변 · 늪지, 장작불 화산, 바위 정원 사막), `guestSlots` 0-3 by pieces, pool =
  common / rare kinds only (`guestPool`), seeded by `meta.wildSalt` and the clock (`GUEST_SEG` 10 min), on open tiles within 3 of a piece;
  photo / catch (as a visitor of its own place) / a gift once (`takeGuestGift`, kept in `meta.dowse.got` as `<day>:guest:<id>`). 빵: a sandwich made with home bread
  lasts longer (`sandwich.ts` `breadBonus`: plain +10, 은별 +15, 금별 +20 min, the best first).
  `home.ts` `ART_PENDING` = pieces / crop / building whose pictures are not drawn yet (empty now: the 2026-12 set was drawn with Gemini by the owner
  and brought in with `gemini_import.py`, which darkens the light edge pixels the scaling thins away (`edge_dark`); icons fit 24 px): hidden from
  the 원예 노점, the smithy, the 꾸미기 tab and the 가공기 list (`productShown`) until `python3 tools/farm_pl.py <dir>` (+ `crops_pl.py <dir> wheat`)
  makes them; then copy the chosen drafts to `tools/home_icons/` / `tools/crops/`, run `farm_pl.py build`, `home.py`, `crops_pl.py build` and
  empty the set. Pictures drawn outside instead (Gemini, owner's call): `python3 tools/gemini_import.py <picture> <id>` (ids in its `SPECS`:
  cuts a flat magenta / green background, fits the game size, small palette, hard alpha; writes `tools/home_icons/` / `tools/crops/`), then the
  same builds (`home.py` skips icons / buildings whose pictures are still missing). Tests `tests/farmLife.test.ts`.
  포켓몬 찾기 (owner's pick 22, `game/monFinder.ts` `whereIs`, `ui/components/MonFinder.tsx`, the phone's app + X menu 도감): name / 초성 → wild places with
  hours, weather, months and the next chance (`nextOpen`, 14 days ahead), out there now, fishing, scout (`scoutKind`), evolution, roamers, thieves; taxi there.
  A new way to meet Pokemon = one more field in `MonWhere`. Tests `tests/barn.test.ts`, `tests/monFinder.test.ts`.
  전설 보스전 (owner's call, 2026-12: Legends Z-A style, real time, 전설급 only, each boss its own attacks, never shared templates): `game/legend/`: `engine.ts` (`Fight`, 1/60 s, seeded; `Haz` = circle / ring / line / cone / shot / wall /
  field with `tell` then `live`: `covers` is BOTH what is drawn on the ground and what hits; roll = unhurt; three phases, the big attack leaves it `EXPOSED`; gauge = Mega or 기세), `moves.ts` (`lmove`: any real move → way, prep, cooldown; damage by the battle's
  own calculator), `bosses/` (`groudon` / `kyogre` / `mewtwo.ts`, then one file a group: `gen13` `gen45` `gen67` `beasts` `gen89` `paradox` `rare`; ALL 130 전설급 have one, owner's call (`rare` = 다투곰 붉은 달, met at night in 달빛 숲 / 안개 늪지, and 루카리오 포모나, met in 고대 유적); `kit.ts` `boss(...)`: a boss = one entry, acts = [key, move, phases, weight, rest, script]; weight 0 = the great attack),
  `list.ts` (`LEGEND_BOSSES`, `hasBoss`, `bossGroup`: small, for the town), `bot.ts`, `tune.json` ([HP, damage] factors a boss, made by the bots). Every attack names a look `<shape>.<element>` (`ui/components/legend/looks.ts`: tell, charge, release and afterglow for all of them; sounds by element in `se.ts`). A new boss = its entry, `list.ts`,
  `tools/legend.py` `BOSS`, one line in `tools/legendplaces/places.mjs`, then `npx vitest run tests/legend.test.ts` (every attack must be got through unhurt), `LEGTUNE=<out.json> SP=<sp,...> N=8 ... -t tune` and
  `LEGBAL=1 N=20 SP=<sp> ...` (careful bot ~65-80%, casual ~20-35%). Fair attacks: 0.55 s and more between aimed ones close up, homing turn 1.35 at most, turning beams 1.5 rad/s at most.
  Places (owner's call, 2026-12: drawn with the pixelfx toolkit, and the later real-time dungeon's maps too): `tools/legendplaces/` (`lib.mjs` ground materials, `props.mjs` ~45 props, `places.mjs` one line a boss, `all.sh`) → `public/legend/places`, `data/legendplaces.json`.
  Picture `ui/components/legend/scene.ts` (canvas ~640x360 scaled; pixelfx LIVE from `src/vendor/pixelfx`;
  lava / sea = a picture fixed to the world, an eighth of its rows a frame), sounds `se.ts`, screen `ui/screens/LegendBattle.tsx` (HUD in DOM; `?e2e`: `window.__ptLegend`). Pokemon = SpriteCollab sheets `public/legend/mons` (without one: the town follower). In: a wild boss's 「도전하기」 (`useTownLife` →
  `handoff.ts` `startLegend`; a win = `beatAlpha`, then the throw at `ALPHA_SURE`; it can't be caught before: `catchBlock`; an 우두머리 one = `hard`) or practice from the tower lobby's 전설 연구가 (no catch, no TP). `meta.legend[sp]` {n 'count', t2 'min' tenths of a second; the old `t` = times from before the 2026-12 longer fights, dropped by `compactSave`}.
  The practice window picks any of them (`BossPicker.tsx`). Roamers and Poipole too: `hasBoss` = the fight first (`canCatch`, `catchBlock`). Tests `tests/legend.test.ts`.
  Town speed (2026-12-31): a place's wild draw table is remembered by slot / weather / month (`townLife.ts` `drawOf`, `wildTier`): the town's `world` is made anew at every save and used to work 20 places out each time (32 ms); `scene3.ts` `sendSheets` sends only the rows of the sprite sheet that were drawn on.
  Drawing speed (2026-12, the boss fights and the maze share it): a pixelfx `Frame` knows what was written on it, row by row (`c0`/`c1` colour, `l0`/`l1` light; vendor core `fx.js` `mark` / `wipeFrame` / `boxOf`, hand-kept:
  `tools/movefx/vendor.mjs` only remakes `fx/`). The painter's `put` / `add` / `blendPx` and glows keep the spans; ANY code that writes `frame.color` / `frame.light` itself must call `mark(f, which, x0, x1, y0, y1)` first, or its pixels are
  neither sent to the screen (`Scene.part` sends `boxOf`) nor wiped (`wipeFrame` clears only the spans). Check with `?e2e&spans` (`window.__ptSpans` = pixels outside their span; must be 0). Floor shapes go over their own pixels only:
  `Scene.eachDisc` / `eachRing` / `eachBar` (rows of a disc, a ring, a turned rectangle) instead of a box; the painter's `arc` walks only its slice's box (same pixels as before: scratch `arccheck` / `glowcheck` compared old and new over thousands of random calls); textures by `looks.ts` `TEXF[tex]`, colours made once outside the loop; `hexc.ts` `hex` (cached) and `hyp` (never `Math.hypot`
  per pixel). Scorch / crack marks are baked once (`stain`). The maze bakes a flying thing's strip one picture at first use and the rest a few a frame (`pxfx.ts` `bakeStep`), and `bakeSome` checks its time after every picture.
  The pen (2026-12-30, owner: "단순 그래픽 낮추는 걸로 해결할 생각은 하지 말고": find what is overdone in the code, never answer slowness by a lower quality): the fights (raid, boss fights, maze, tower defense, autobattle) put their picture together through `ui/scene/pen.ts` (`penOf(canvas)`:
  `PenGl` = WebGL2, `Pen2d` where there is none; `?pen=2d|gl`). The ground shapes of attacks (warnings, waves, pools, zones, beams, pillars, tides) are PATCHES: `Scene.patch(...)` hands the numbers over and `ui/scene/patch.ts` works the pixels out on the graphics card by the very formulas of the painted ones
  (up to 70 ms a picture by the processor, 2-3 ms now); the painted ones stay for the 2D pen. A new pattern (`TEXF`) or shape is written in BOTH places (`TEXS` / `PATCH`; `tests/pen.test.ts`). A frame with `glows` / `patches` arrays hands those over instead of painting them. `halve()` = the live effects are painted anew every other picture on the lighter steps.
  Fight length (owner's call, 2026-12: fights were over too soon): `tune.json` = [HP, damage] a boss; a careful bot with the tests' usual teams needs about three minutes, with the three of a strong pool that suit the boss best about two
  (`LEGTIME=1 [SP=..]` prints the time by kind of team; `LEGLONG=<file>` worked the factors out: HP x K, damage / K, so a longer fight costs what the shorter one did). After LEGTUNE re-check the times, not only the win rates.
  The maze's 우두머리 got the same (`foes.ts` `TIERS`: `boss` x1.3, `bossPow` / 1.3; a careful bot needs ~50-60 s a 우두머리, a room ~20-28 s).
  화산 온천 (owner's pick 13, `game/spa.ts`, `ui/components/Spa.tsx`): at 불꽃산 기슭 (`volcano.py` 'o': Lavaridge Town's own rock-rimmed spring, its ground swapped
  for ash by `mapkit` `Map.mix`); up to 3 box Pokemon soak in real time (1 friendship / 4 min, 15 a day each, `meta.spa`), `moodOf` by type: Water swims, Fire /
  Ground / Rock only dip their feet on the rim; bathers are town spots (`Spot.shallow` = clipped less than pond ones), steam / ripples pixelfx `spa_*`.
  `tools/movefx` layers take `skip` = start that many seconds into the effect.
  해저 (owner's pick 25, 2026-12, `game/seaLife.ts`): dive from the dark water patches (Route 124's 0x14e / 0x14f, `dive_patch` in `beach.py` / `island.py`;
  `DIVES`: edge cells you face, the light that leads back up, the shore) into `asdal/seafloor` (`maps/seafloor.py`; its two doors = `asdal/trench` and
  `asdal/sunkship`), all on the shared rules of `tools/region/underwater.py` (Emerald's underwater tileset; build checks for rock pieces and terraces). No breath,
  no fee, no taxi to or from there (`taxiBlock`), no bike. `m.under` → JSON `under`: water behaviours are walked, not surfed; `Town` floats people / Pokemon
  over their shadow, no night lights. Currents: `m.flow` rows ('<' '>' '^' 'v') carry you cell by cell to still water (`ride`; Town, the build BFS and
  `tests/seafloor.test.ts` use the same rule: every still cell reachable, never stuck); wild Pokemon, dowsing and wanderers keep out of them (`openTiles`).
  Four finds a day (`SEA_FINDS`: reef / eddy inside the currents, the trench's bottom, the ship; kept in `meta.dowse.got` as `<day>:sea:<id>`), loot kind `dig` = the dig
  bag's treasures (heart scales). The trench is dark (`TRENCH_LIGHT`, Town prop `light`, no sky tint). `ui/seaFx.ts` draws currents / swirls under everyone and light
  beams, fish schools, jellyfish (they glow over the dark) and bubbles above, all a function of the time (pixelfx `sea_*`; build.mjs layer options `fps`,
  `only: 'color' | 'light'`, `solid`, `clip`). Wild: hand groups `SF` / `TR`, plus `SEA` / `DEEP` in `tools/wildgen.ts`. Diving gear: the owner's Gemini strips `hero_src/dive/<g>_<down|up|left>.png` → `tools/town/hero_dive.py` (read back to their own pixels, repeated rows left out to fit 32 px, right = left mirrored) → `chars/hero_<g>_dive.png`, worn by every protagonist on an `under` map (`Town` `drawPerson`).
  뉴보라 발전소 (owner's pick 4, 2026-12, `game/newMauville.ts`): `asdal/newmauville` (`maps/newmauville.py`, from scratch with New Mauville's tiles by a rule table; its
  ladder = the mine's warp 1, the shaft at (43,22)). Green / blue electric beams shut corridors, a floor button (`onMove` in `TownLobby` → `pressBeam`) puts its colour's beams out and lights the
  other's; the state is the visit's only (blue out as you come in). `data/newmauville.json` {beams, buttons, start} and `chars/nm_beam_*` / `nm_button` are written by the map script, which also
  checks that every cell in every state has a way out. `m.keep` rows (map JSON `keep`) = cells no wild Pokemon, find or wanderer uses. Two finds a day (`PLANT_FINDS`, `<day>:plant:<id>`). WILD
  group `NM` (Electric / Steel; Zapdos / Regieleki are ordinary legends, no boost: owner's call).
  동반 포켓몬 (owner's call, 2026-12): it is the trainer card's 대표 포켓몬 (`meta.card.lead`, also during a climb; none = the first in the box; set in the card or by the box's 「⭐ 대표로 정하기」); the follower walks with you on the plaza (`mauville`) ONLY, never on another map or indoors (`TownLobby` `follower=`); its
  lines (`followerTalk.ts`) are the plaza's; 줍기 is handed over there. The 다우징 sense is `Town` prop `sense`: the balloon shows over the follower on the plaza, over your own head elsewhere.
  대공동 (owner's pick 11, 2026-12; Area Zero): three floors under 고대 유적 (its floor hole = ruins warp 2): `asdal/crater_top` (outdoor meadow in a ring of cliffs) → `crater_mid` (three
  terraces, a river falling from one to the next) → `crater_low` (crystal cave), `maps/crater_*.py` on the shared mesa rules of `tools/region/crater.py` (`edge` = which piece of a rock mass a cell is, from which
  neighbours are open; Route 114's khaki cliffs `GRASS_ROCK` / `ROCK_ROCK`, Meteor Falls' rock `METEOR`; pinched or one-cell rock fails the build). The low floor is Meteor Falls' set in other colours (`Map.recolour`);
  its crystals are the owner's Gemini pictures (`tools/region/crystals.py` reads them back to their own pixels → `tools/region/assets/crystals/`), stood on the floor by `Map.props` (picture, left cell, foot row, cells wide, rows deep: the solid
  foot rows lie under people, the rest over whoever walks behind; `CRYSTALS` in `crater_low.py`); `data/crater.json` = their feet and where they glint (`TownLobby`). Paradox Pokemon and 코라이돈 / 미라이돈 / 테라파고스 live ONLY here (owner's call): ancient ones by day (dawn-day), future ones by
  night (evening-late), `PARADOX_SHARE` 0.5 / 1.5 / 3% of a floor's visitors (`WildDef.share` = a group's own share, outside the tiers), the three legends on the low floor. `wildgen.ts` ignores the crater's groups when
  it decides who is placed by hand (its ordinary Pokemon keep their other homes). Tests `tests/crater.test.ts`.
  포획 크기 기록판 (owner's pick 8): `SightEntry.big` / `small` = the biggest / smallest scale caught of a kind (saveSync max / min;
  `catch.ts` `noteSize` in `throwBall`, `backfillSizes` from the box and ranch in `ui/save.ts` migrate); `heightCm` = Scarlet / Violet's
  height scale (80-120% of the Pokedex height); the caught card shows the height and 「가장 커요 / 작아요」 on a new record; 통합 도감 tab
  「크기 기록」 (`UnifiedDex.tsx` `SizePage`, sorts 도감 / 큰 / 작은 순); `compare.ts` `Records.size` (500 kinds at most: the history upload
  is capped at 40,000 characters) → `RecordCompare` 「둘 다 잡은 포켓몬의 크기 기록」.
  2026-12 야외 확장 2 (owner's picks 7 / 9 / 11 / 12 / 13 / 22): 얼음 동굴 `asdal/icecave` (`maps/icecave.py`, Shoal Cave's ice set: 0x38d ice,
  ground edges 0x387 / 0x38f / 0x38e / 0x38c, ice rocks, bare patches 0x28f that stop a slide; one big ice room, the build BFS checks every
  bare cell is reachable, no softlock and the deep platform is 15+ moves away) north of the snowfield (snowfield warps 2-3); `mapkit.py` writes
  `ice` rows (MB_ICE 0x20) and `Town` slides the player on them (`SLIDE_MS`, `Actor.slide`, the same rules as the build check); wild Pokemon,
  dowsing and wanderers keep off the ice (`openTiles` needs a bare neighbour, Town's wander skips ice); the day's item ball on the deep platform
  (`townLife.ts` `ICE_TREASURE` / `takeIceTreasure`, id `<day>:icecave:deep` in `meta.dowse.got`); WILD group `IC` with Regice `boost: 6`
  (`WildDef.boost` multiplies a kind's weight). 얼음낚시 (`fishing.ts` pool 'ice' = the snowfield lake, needs the pickaxe; no cast meter
  (`ICE_POWER`), bites `ICE_DELAY` slower; Seel / Spheal lines, Shellder, Eiscue...; boss 라프라스 trait 'freeze': the bar shrinks over the
  fight and it sings (`Reel.still` freezes the bar)). 증표 칭호 (`game/marks.ts`: `MARKS` with the games' own title text (SV another_name),
  `markTitle` / `titledName`, `Mon.titleOff` = hidden; shown in the box, MonSheet, the card's lead and the caught card; box filter / search).
  조건부 볼 (`catch.ts` `ballMult`: 퀵 (first throw x5) / 타이머 (x1 + 0.3 a turn, max 4) / 다크 (night or underground x3) / 네트 (Water / Bug
  x3.5) / 다이브 (beach / water x3.5) / 헤비 (by weight) / 문볼 (Moon Stone lines x4); sold at the tool stall, made at the smithy). 전체 지도
  (M key, `keymap` 'map'; or click the minimap): `ui/components/BigMap.tsx` draws the map's layers, doors, wild Pokemon (alpha / shiny), other
  players, you and today's dug dowsing spots (`useTownLife` `found`). 함께 다니기: a visitor's 「함께 다니기」 (TownLobby `following`, `Town`
  prop `follow`): you walk after them (running when 4+ tiles behind, keys take over for a moment), follow them through map changes
  (`fastTravel`, never into a home); they get a toast. 우두머리 멀티 (owner's call: two each, doubles; the single battle stays): an alpha's
  「친구와 함께 배틀하기」 when another player is on that map (`AlphaBattle.tsx` `alphaFriends`, set by TownLobby) → town-room ask kind 'alpha'
  (the guest accepts only if its own town shows that visitor) → `ui/multi/alphaMulti.ts` (room kind 'alpha', the asker hosts and runs the
  battle, each picks for their own Pokemon like the 배틀하우스 rooms) / `ui/screens/AlphaRoom.tsx` (screen 'alpharoom'); battle
  `alphaBattle.ts` `alphaMultiConfig`: the alpha at `ALPHA_MULTI_LEVEL` 78 plus one of its herd (same species, Lv.`ALPHA_HERD_LEVEL` 58: a
  doubles side with one Pokemon crashes the simulator); a win = `beatAlpha` on both saves and each player's own catch (`setAlphaWon`); fuzz case.
  마우스 꾸미기 (owner's pick 13, 2026-12; `ui/home/DecorEditor.tsx`, opened from the 꾸미기 tab while at home): the farm / a room from above; drag, F turn (left-right only: the pictures have one side), Del, Ctrl+Z
  (`layOut` puts a kept list back), `LAYOUTS` 3 kept arrangements a place (`HomeSave.layouts` `<map>:<slot>`). Every step is saved at once; `useFarm` `decorFitter` = the one rule of what may stand where (관리 모드, arrows and editor). The save is
  changed in place, so the window reads it anew each render (no `useMemo` on `meta.home`). Tests `tests/decorEditor.test.ts`.
  축음기 (owner's pick 12): `home.ts` `GRAMOPHONE` (꾸미기 tab 「축음기」, 3,000 TP), `HomeSave.music` = the track per `MUSIC_PLACES` (농장 낮 / 밤, 집 안; '*fav' = a
  favourite drawn per visit), read by `TownLobby` (own home only) before `placeTrack`. Its picture is the owner's Gemini one (`gemini_import.py` `gramophone` → `farm_pl.py build` → `decor_gramophone`).
  작업 현황 (owner's pick 21, `game/rerun.ts`, phone app `ui/components/WorkBoard.tsx`): 파견 원정 and the 제련로 on one page (the farm runs by itself); `rerunAll` takes what is done
  and starts the same again (`resendTrip`; a batch collected leaves its setup in `forge.resmelt`, cleared when the same is started by hand). A new
  real-time job goes in there too. 시작 길잡이 (`game/guide.ts` `STEPS`, `ui/components/GuideWindow.tsx`; X menu + the `GuideChip` in the town HUD; opens by itself once for a new player (`guideGreets`, per device `pt:guide:hi`, not with `?e2e`); every step has a 「바로 가기」 (`goOf` → TownLobby `flyTo`; the stall first while the tool is missing); `guideWaits` = the first crop is growing, so the chip names the next step): first things
  to do, each read off existing records and paid once (`meta.guide.got` 'set'; both devices = paid back in `mergeSaves`). 업데이트 목록 (X menu,
  `src/data/updates.ts`): add player-visible lines there with EVERY deploy.
  파견 원정 (`game/expedition.ts`, `ui/components/Expedition.tsx`, the phone's 「파견 원정」 app): 3 box Pokemon (no trials) to one of
  11 `PLACES` (2026-12: + 불꽃산 화구 / 은빛 설원 / 안개 늪지 / 모래바람 사막 / 먼바다 섬 / 달빛 숲 깊은 곳; balls, bait, berry seeds too) for 1 / 4 / 8 / 12 real hours (`LENGTHS` mult 1 / 4.4 / 9.6 / 15.6: longer = more an hour), at most 3 trips; the haul (`haulOf`, seeded by the trip id) grows with length and the team's
  type fit (`monFit`); `collectTrip` once (`got`, saveSync trips 'newer' / got 'set'), diary kind 'trip', town news kind 'trip'.
  Expedition Pokemon still battle (they are only away on paper).
  빠른 검색 (owner's pick 21, 2026-12): Ctrl+K in town (`Town` `onSearch`; other browser shortcuts are left alone) or the X menu → `ui/components/QuickSearch.tsx`, rules `game/quickSearch.ts` (names, other words
  `also`, 초성; recents per device `pt:search`). It walks the X / Y menus by itself; the town's counters and the tile in front of every game are `game/quickSpots.ts` (a moved machine or a new game = change it there; a test
  checks the tiles). Games open at their machine, never from afar. `TownLobby` `flyTo(to, room, at)` = the taxi and on into a room (no fare inside the place you are in); `openPhone(app, sp)` opens the phone at an app.
  오늘 화면 (owner's pick 22): `game/today.ts` `todayRows` (read-only, worked out on a copy: to take / open now / left today) → `ui/components/Today.tsx`, a phone app and the X menu's first row. A new daily thing or
  real-time job = one more row there. Tests `tests/quickSearch.test.ts`.
  마이 하우스 on the map app (owner's call): `worldMap.ts` `HOME_NODE` (apart from `WORLD`), the ride home is free from anywhere above water, from home fares are the plaza's and the plaza is free.
  아머까오 택시 (owner's call, 2026-12, `game/taxi.ts`): the phone's 지도 app (`RotomMap` `onTaxi`, confirm with the fare) flies you to any `WORLD` place for `TAXI_BASE` + `TAXI_STEP` per road between (`hops`), the island at least `TAXI_ISLAND_MIN` (the ferry's fare), 달빛 숲 only at night; TP source 'taxi'; you land on the map's spawn (the mine: `UG_SPAWN`).
  The plaza's padding (the tower's facade repeated upward, the woods round it) is never walkable (`plaza.py` clears every cell outside the plan: a road there once led onto the tower's roof).
  포켓리프레 연출 (2026-12): its CSS lives in `src/styles.css` (`rf-*`; a stray `src/ui/styles.css` was never loaded), the stage is the plains arena with its plate, the Pokemon leans into the hand (`rf-pet` / `rf-love`), has a favourite spot (`spotOf(uid)`: head / cheek / back, sparkles, named after 3 strokes there), treats fly to its mouth and it munches or pulls a face, ball play arcs a ball it jumps for, a new heart bursts hearts with its cry; a meter to the next heart.
  2026-12 묶음 (owner's picks 4 / 5 / 6 / 11 / 15 / 17 / 20): 동행 줍기 (`game/followerFind.ts`: the follower picks something up by
  its ability, `ABILITY_FIND` (Pickup = items / balls, Honey Gather = honey, ...), at most every `FIND_MIN` minutes, `meta.petFind` saveSync
  `at: 'max'`; talk to it in town = `takeFind`). 요리 확장 (`sandwich.ts`: curries / picnic dishes, powers bite / ore / dowse / type (a type's
  wild kinds x6 in `wildNow`), kitchen goods 훈제토막 (fishing `filletDrop`) / 라이스 / 카레파우더 from the 원예 / kitchen stall). 포켓리프레
  (`game/refresh.ts`, `ui/components/Refresh.tsx`, X menu and the box's 💗 button): stroke / ball play / treats (`TREATS`, liked by nature
  `tasteOf`) raise friendship up to `REFRESH_DAY` a day, hearts `heartsOf`, ribbons 발자국리본 200 / 절친리본 255, diary kind 'refresh';
  `Mon.refresh` saveSync 'newer'; no battle effects (owner's call). 친구 선물 (`game/gifts.ts`, `ui/gifts.ts`, `ui/components/Gifts.tsx`, Y menu;
  server `/gifts`, migration 0013, `server/src/gift.ts` `checkGift`): goods / balls / free furniture / TP to a mutual friend; `packGift` takes
  the things at once (`meta.giftOut[id]` pending, saveSync '*': 'newer'), the receiver takes it once (`giftGot` 'set', token per device), the
  sender may cancel before that (refund); a refused send gives them back. 추천 파티 · 성장 상담 (`game/recommend.ts` `recommendAll` = 3 styles
  that keep `teamProblem`; `game/coach.ts` `monBrief` / `cleanPlan` / `applyPlan` / `planCost`, `Mon.plan` saveSync 'newer';
  `ui/ai.ts` calls the Claude API from the browser with the player's OWN key (localStorage `pt:claude:key`, never uploaded), Sonnet 5.6
  default / Opus 5.6 optional, structured JSON output, server-side fallbacks, the request cancelled when its window closes (`Coach.tsx` `useAbortOnClose`, `AiAborted`); `ui/components/Coach.tsx` `RecommendWindow` (box header
  「⭐ 추천 파티」, local parties + AI ones, 팀 프리셋 save) and `GrowthCoach` (box 「🤖 성장 상담」: a plan, 이대로 적용 at box prices or
  계획만 저장); `@anthropic-ai/sdk` only in the lazy Coach chunk). 외딴 섬 `asdal/island` (`maps/island.py`, from scratch with beach.py's
  pieces): 라프라스 연락선 = a 'sailor' ferryman + Lapras on the beach jetty (32,24) and the island's south shore (21,29) (`TownLobby`
  `FERRY`, `FERRY_TP` 300 one way, back free); fishing pools 'reef' (around the island) / 'lagoon' (the middle, x18-24 y13-18), boss 다크펀치
  `boss_dhelmise` trait 'tide' (the tide rocks the bar, anchor swings); WILD group `IS` (Alola / southern seas, Latias / Latios / Manaphy /
  Tapu Fini, Kyogre on rain, Lugia at night); no season bits. 달빛 숲 `asdal/moonwood` (`maps/moonwood.py`): 초록 숲길's north-east path
  (forest warps 8-9, plan cells 'm') is shut by a fallen log by day (`TownLobby` `MOON_LOG`, `isNight()`; the log tells the moon's phase);
  WILD group `MW` (Ghost / Dark / Fairy), Cresselia (`WildDef.fullMoon`, `daylight.ts` `moonAge` / `isFullMoon` / `moonIcon`, boost 40) only on a
  real full-moon day, Darkrai / Marshadow late at night. Tests `tests/islandMoon.test.ts`, refresh / gifts / coach / followerFind / cooking.
  2026-12 묶음 3 (owner's picks 1 / 2 / 4 / 10-16 / 19-22 / 25): 가방 정리 (`home.ts` `bagSort` / `bagStoreAll` (bag goods into the shed) /
  `shipBag` (every bag good shipped), Hotbar buttons). 날씨 예보 (`game/forecast.ts` `forecast` 7 days of every place's weather, `riftsAhead`,
  `daysToFullMoon`; the phone's 「날씨 예보」 app `Forecast.tsx`). 도감 감상 (`ui/components/DexView.tsx`: cry, size beside the protagonist, where it
  lives; in SightDex / UnifiedDex). 박스 배경화면 (`game/boxWalls.ts` `WALLS`: Emerald's 16 free + 16 「Friends」 ones, half TP half GP,
  `meta.storage.walls`, `tools/town/wallpapers.py` → `public/box`). 숙성통 (`home.ts` `CASKS` / `AGEABLE` / `agingOf` / `agedStar`: processed goods
  turn silver then gold over real days; farm Lv.6, 3 casks; picture `tools/cask_pl.py` PixelLab, a farm building `home_cask`). GP · 경품 교환소 · 캡슐
  (`game/games/gp.ts`: every Game Corner round gives 게임 포인트 `roundGp` (1 a 100 TP staked, machines by result), never bought with TP;
  `PRIZES` corner-only dolls, balls, walls, card frames; 캡슐 머신 `spinCapsule` 200 GP: a doll / cushion (dupes = pieces, `swapPieces`), GP back
  or 꽝; `ui/components/games/PrizeCounter.tsx`, corner counter x17-19 + clerk `d5`, capsule machine (21, 2)). 포핀 (`game/poffin.ts` `cookPoffin` (the main games' flavour
  cancelling, names like 매운떫은포핀 / 리치포핀 / 마일드포핀; Korean names not checked against a wiki: namu.wiki is blocked here), `PoffinWindow`
  a 30 s stirring pot; `meta.poffins` 'byid' (rule merging object arrays by `.id`); 포켓리프레 treats and a catch bait `poffinCatchMult`; X menu and
  the kitchen). 배회 전설 (`game/roam.ts`: 라이코 / 앤테이 / 스이쿤 + 가라르 프리져 / 썬더 / 파이어, each personal (`meta.wildSalt`), moving between
  `ROAM_PLACES` every `ROAM_SEG` 15 min and shown `ROAM_SHOW` 6 min of it at `ROAM_APPEAR` 30% of its stops once you have `ROAM_FROM` 5 catches; 2 throws a meeting, each meeting
  tires it (`roamTire`, catch odds up to x2.5), never flees early; `meta.roam` per roamer n / c / seen; the map app's 「배회 전설 추적」).
  친구 기록 비교 (`game/compare.ts` `recordsOf` / `cleanRecords`, carried in the auto-uploaded history summary (`social.ts` `syncHistory(history,
  meta, soft)`), `RecordCompare.tsx` from a friend's profile 「기록 비교」). 농장 꾸미기 (`home.ts` `GARDEN` → `decor_g_*`, cat 'garden': flowers,
  path, fences, flower boxes, a sign, bushes from Emerald's tiles by `tools/town/farmdecor.py`; always at the 원예 stall). 필드 장애물
  (`game/obstacles.ts`, no field moves: daily seeded 금이 간 바위 / 커다란 바위 / 빽빽한 덤불 on each outdoor map (`obstaclesOn`, 2 a day), cleared by
  `ObstacleGame.tsx` (timing strike / mash push / arrow sequence) → `clearObstacle` loot; rocks need the pickaxe and read `rockTune` (owner's call: the vein's `veinSkills`: band, needle speed, hits (금 곡괭이 = one fewer), misses, more ore, rare ore odds; boulders push harder with the pickaxe tier) and pay 채광 experience, 30% a rare WILD kind behind it (`hiddenMon`, spot
  `obsmon:<id>`); spots `obs:<id>` from useTownLife). 자전거 (`game/bike.ts`: 마하자전거 (step 60 ms) / 더트자전거 (80 ms, hops over `obs:` spots in
  `Town` like a ledge), `BIKES` 6,000 TP each, `meta.bike` own 'set' / on / last 'newer'; ridden on `OUTDOOR_WX` maps only; keymap 'bike' (B) or
  X menu 「자전거」 (`TownLobby` `bikeKey` / `bikeOn` → `Town` props `bike` / `onBikeKey`); 자전거 가게 = Mauville's own bike shop, stamped back into
  the plaza (`plaza.py` 'B' at x38-42 y30-33, its door on a 2-wide road joined to the mine road, warp 2 → `MAP_MAUVILLE_CITY_BIKE_SHOP` = map `bikeshop`, owner `b0` → `BikeShop.tsx`); riding sprite = HGSS's
  CYCLEHERO / CYCLEHEROINE dressed by PixelLab outfit transfer (`hero_pl.py` `bike`) → `hero.py` `bike_sheet` → `chars/hero_<g>_bike.png`).
  포켓몬 퍼즐리그 (owner's pick 13, 2026-12; 게임기 game 'pleague'): Pokemon Puzzle League. Rules `game/games/pleague.ts` (6x12, 60 steps a second, deterministic; `tickPl(board, input)` →
  events, blocks sent in `b.out`, `sendTo` puts them on the other board; CPU `newCpu` / `cpuInput`; `RIVALS` = the ten stadium matches, 마라톤 by score), panels = the games' type icons
  (`tools/pleague.py` → `public/pleague`). `viewOf(board)` = what is drawn AND what goes over the wire (`cleanView` checks it). UI `ui/components/games/PuzzleLeague.tsx`, drawing / keys / drag
  `plDraw.ts`, notes `ui/plSound.ts`; `meta.pleague` {stage, score, chain: max, mon}. Friend match: `ui/multi/pleague.ts` (room kind 'pleague'; `leagueStep` = the host's lobby / result
  rules) + `ui/screens/LeagueRoom.tsx` (screen 'leagueroom'): each player runs their OWN board from the same seed, sends its view 10 times a second and its blocks numbered; no TP,
  stats 'pleague:online' / ':win'. Tests `tests/pleague.test.ts`, `tests/pleagueOnline.test.ts`.
  포켓몬 타워 디펜스 (the 2026-12 remake, owner's call: grid cells, 포지션, a short run of three floors; 게임기 game 'defense'; the old game and its files are gone). Two layers. 전선 `game/games/front/` = the battle itself, shared
  with the autobattle remake (pure, seeded, `DT` 1/30 s; its API is listed at the top of `index.ts`, exported names are only added, never renamed; a change there = a commit starting `front core`): `maps.ts` (a field = rows of cells:
  지상 칸 / 언덕 칸 (never 둔덕), road, bush, water..., `routes`; `mapProblem` checks one), `subs.ts` (the 8 포지션 and 74 세부 포지션: which cell, reach by 승급, 저지 수, 배치 코스트 (never 기운), wait after 철수), `roster.ts` (`MONS`: 120
  final forms, each in a 세부 포지션 by what it IS, with its reason; `docs/td-positions.md` is made from it by `npx vite-node ../tools/frontdoc.ts`), `skills.ts` (four real moves a Pokemon: 기술1 the basic blow, 기술2 by itself, 기술3 from 승급 1
  auto or by hand, 기술4 from 승급 2 by hand: a damaging one always strikes at once as the move it is, `Skill.blast` with `n` = who is held first / `at: 'foe'` = round the foremost foe / the whole reach, shape by the maze's `mmove(id).way`), `talents.ts` (abilities), `foes.ts`, `engine.ts` (`newBattle`, `step`, `place`, `retreat`, `useSkill`, `result`; `step` returns what happened since the step before, hand actions between two steps included (`Battle.evN`: they were lost once, so a hand-used 기술 showed nothing); a `skill` event says what it hit: `what`, `tx` / `ty`, `to`, `r`, `hand`; type match-ups count little: x4 1.2, x2 1.1, x0.5 0.9, x0.25 0.8, x0 0.7). The names of
  포지션 / 세부 포지션 are used as they are; nothing else of that game is (no characters, factions, relic names, maps, bosses, art, texts). The run `game/games/defense/`: `data.ts` (8 분대 `SQUADS`, 난이도 0-10 `DIFF_TEXT` / `foeK` up to
  x1.5, 11 층의 이변 `TWISTS`, 34 우연한 만남 `EVENTS`, bosses: floor 2 `MID_BOSSES`, floor 3 `FINAL_BOSSES` drawn at the start, the hidden fourth floor's `HIDDEN_BOSS` behind the key relic `oddkeystone`; `ENDINGS`), `relics.ts` (100 소장품 =
  the games' own items with effects written here, `SETS`), `maps.ts` (12 fields `TD_MAP_LIST`, `BOSS_MAP`), `waves.ts` (`wavesOf`: who comes, by floor `FLOOR` and node kind; fliers only in small frail groups; `BOSS_ATK`), `run.ts` (`Run`:
  `START` 목숨 6 / 코인 8 / 몬스터볼 6 / 코스트 20, 영입권 by 포지션 + 몬스터볼 by rarity `ballCost`, `redraw` = a 영입권's candidates anew for `REDRAW` 1 ball once, 승급 `promote` (`promoCost` rare + 2 + 승급; balls are meant to stay short: `LV_BALLS` 3-6 a level, the balance run prints what came in / went out), 지휘 레벨 → 편성 `capOf` / 배치 `limitOf`, three floors of four forks and a fixed last node, eight node kinds `KIND_KO`,
  상인 with a deposit kept for the next one, `PAY` per battle won x (1 + 6% a 난이도) `payOf`: a won run ~3,700 TP, all runs ~185 TP a minute of battle, the level set for the old game; NO endless mode), `records.ts` (`meta.td`: wins / runs / kills 'count', diff / floor 'max', ends / seen / evs / boss 'set'; `opened` = what is
  unlocked: squads, difficulties, 소장품 only), `bot.ts` (`playRun`). Screen: `ui/components/front/` (`FrontScene` on the boss fights' `Scene`: field picture, SpriteCollab Pokemon, move effects from the maze's `pxfx.ts` / `moveFx.ts`, pixelfx
  only) + `games/DefenseField.tsx` (one 작전: keys 1-9 / drag from the bench, facing by arrow or drag, R 철수, Space, F; `UnitPop` = 기술 / 철수 buttons beside the picked Pokemon, the same number key again or a double click = its ready big 기술, a red tip says why a cell or the cost refuses, a hand-used 기술3 / 4 = cut-in band + cry). What is shown on the cells is `FrontScene.hint` (additive: the autobattle uses it too): `spots`, `reach` (one outline round the set, an inner frame on 언덕 칸), `rings` (a 기술's reach), `foe` / `foeReach` (foes' range), `routes` (chevrons along the roads still to be used: before the first foe and while paused); a 기술 plays its move's own maze recipe (`moveFx`) and flashes the cells / circle it hit (`areas`) + `games/Defense.tsx` (the run's screens, 도감). A healer's (`dmg: 'heal'`) attacking 기술 strikes at once as the move it is AND mends: a draining move gives `Skill.give` = {share of the damage dealt, how many allies}, another keeps `heal`; an automatic one waits for a foe and a hurt ally in reach (`SELF_DRAIN` 0.3 = what a drain gives its own user). Who did how much: `front/tally.ts` (`Tally`, `tallyOf`, `addTally`, `topOf`, `cleanTally`; numbers in `Bench` and `Result.team`), `Run.last` / `Run.tally`, shown by `ui/components/front/TallyTable.tsx` (any game on `front/` can use it). Kept per device at every step (`pt:td2:<account>:<slot>`, `cleanRun`;
  a battle reloaded starts again with the lives left, lives are written as they are lost; no 닫기 while a battle runs). Pictures: fields `sh tools/tdplaces/all.sh` (pixelfx place tools; `maps.mjs` = the cells, written to `data/tdmaps.json` for the game, so picture and cells are one thing) →
  `public/front/maps`, Pokemon `python3 -I tools/front.py` → `public/front/mons` + `data/frontmons.json` (species the maze already has are read from its files; artists `data/frontcredits.json`, shown in Settings' credits). A new field = one entry in `tools/tdplaces/maps.mjs`, then `all.sh`; a new Pokemon =
  `roster.ts`, then `frontspecies.ts`, `front.py`, `frontdoc.ts`. Balance: `TDBAL=1 [N=60] [CASUAL=1] [ASC=3] [WHY=1] npx vitest run tests/defense.test.ts -t balance` (난이도 0 since the owner's 2026-12 note "too easy, balls left over": a careful bot ~46%, a casual one ~36%, 난이도 3 ~13%; a battle ~96 s, 8.5
  a run; levers and history in `docs/td-balance.md`). Old achievements `td-*` are `legacy`, the new ones `tdx-*`. Tests `tests/front.test.ts`, `tests/defense.test.ts`.
  찌리리공 골프 (owner's pick 3, 2026-12; 게임기 game 'golf'): 27 holes on a golf ground of its own (owner's call: never views of the town's maps). `tools/golf.py`: a hole = 26x16 cells painted from rectangles
  in a `THEMES` look (meadow / beach / desert / volcano / marsh / ice / trick / space / sky, all Emerald pieces), the white kerb (Emerald's own, laid quarter by quarter) runs by itself round every open edge and island
  → `data/golf.json` (`rows` = the ground per HALF cell: the kerb is half a cell thick) + `public/golf/<course>_<n>.png`; whole trees only, also at the picture's edge. `--sheet out.png` = all holes with tee / cup / Pokemon. A new
  hole = one more entry there, then `GOLFPAR=1 npx vitest run tests/golf.test.ts` (a solver sets the pars) and `GOLF_PAR` in `achievements.ts` (a course changed for good gets a new id, or old records count for it). Rules
  `game/games/golf.ts` (1/120 s steps, deterministic: ground by kind, arrow plates `PUSH`, wind, Pokemon, warps; plates and wind let go after `ROLL_MAX` s), UI `components/games/GolfField.tsx` (one hole; `holeStyle` = its
  picture) + `Golf.tsx`. Friends (2-6): `game/games/golfRoom.ts` (pure) + `ui/multi/golf.ts` + `ui/screens/GolfRoom.tsx` (screen 'golfroom').
  포켓몬 카드 배틀 (made anew by the owner's third sheet, 2026-12-30; card counter game 'tcg', screen 'tcgroom', howto 'tcg'; inside the code it is still `tcg`, on the screen never): decks of 30 (one card a species, others two; ex 3, 미니 2, 기술머신 3, 기믹 1 at most), one in
  battle and five on the bench, 6 points (보통 2 / ex 3 / 미니 1, a Mega one more). NO real card's art, frame or text: the game's own sprites in a frame drawn by `tcgFace.ts`; 도구 / 기술머신 pictures = the games' item icons `public/tcg`. What makes it ours: shared typeless PP put on a Pokemon and SPENT by its moves
  (1 the very first turn, then 2, 3 from turn `MORE_AT` 7 on), match-ups by the MOVE's type (the games' own chart, softened), 대응 moves readied face down in one's own turn (or only pretended), a d20 for every attack (1 misses, 20 is a critical hit; thrown on the screen only for those two) and a d6 for statuses, weather and
  field of 4 turns, one switch a turn for 1 PP, the one who loses a Pokemon draws a card and gets a PP. Which card is an ex is about how it plays, never about 600족 or legends (owner's call).
  Rules `game/games/tcg/` (pure, seeded, plain JSON): `cards.ts` (549 Pokemon from `data/tcgcards.json` = `cd client && npx vite-node ../tools/tcgcards.ts`: 383 / 99 ex / 67 미니, each with an ability and moves it really has; 트레이너스 and 기술머신 written here), `engine.ts` (`newGame`, `legal`, `act`; `filmed` = the same step with a
  picture after everything that happens; `wx` / `fd` are always made new, never written into: the pictures share them), `bot.ts` (`think(g, side, 1 | 2 | 3, rnd)`, never sees what is hidden), `decks.ts` (10 `BASE_DECKS` everybody owns, 12 `RIVALS`), `collect.ts` (`meta.tcg` v 2: own 'count', shiny, dust, packs, decks, wins, less =
  lessons done, draft = best run; packs `PACK_GP` 200 GP, never for TP; a caught Pokemon's card does NOT come by itself but for the 포모나 forms; an older `meta.tcg` is dropped by `compactSave`), `caught.ts` (a 포모나 form caught outdoors or in a raid = its 보통 card, once; no imports of the cards), `lessons.ts` (배우기: seven matches with fixed hands and hints), `draft.ts` (골라 뽑아 대전: 24 picks of three, matches until three are lost), `room.ts` (friends, tag 'tc', pure).
  Card texts are `[키워드]: 숫자 (조건)` (owner's call, 2026-12-31: `[드로우]: 포켓몬 1`, `[HP회복]: 40`, `[설치]: 스텔스록`), effects joined by ' · ', a price after ', 대신 ...', a trigger in front (`[등장] [약화]: 2`); no sentences: the full meaning is the keyword's (`keywords.ts`; `only: []` = known only in
  brackets; a test: every bracketed word is a keyword, no text over 63 letters). `Side.rocks` = bits: 1 스텔스록, 2 압정뿌리기 (20 to whoever stands on the ground). After changing texts or the board check that nothing overflows: every card in front, on the bench and in the hand (compare scrollHeight / clientHeight of `.tw-mv .x`, `.tw-abl`, `.tw-hc`).
  Words (owner's call, 2026-12-30): one sense, one KEYWORD (`keywords.ts` `KEYWORDS`: 선공 관통 광역 ...; `fxParts` writes a move's keywords first, then its sentences; explained by `Rich g="tc"`, `KeyNotes` and the filter in the card book). States and boosts count in STACKS, always written 「마비 2」: 강화 / 경감 / 약화
  (one = 10 damage; the engine keeps the damage, `stacks()` shows it), 독 (stacks x 10 a turn), 맹독 (one more each turn), 마비 / 혼란 (fail when the d6 is at or under the stacks), 잠듦 / 얼음 / 화상 (go when the d6 is at or over them, else one less): `ST_START`, `ST_MAX`, `Body.sk`, `mayAil` (again = one more). A new effect uses these words,
  never a new sentence for the same thing. 사이코필드 and 여왕의위엄 stop 선공. `blow(..., why)` / `foretell(g, s, i, why)` = the lines a damage number is made of (a test adds them up).
  `tally.ts` = who did how much (from the film; kept with the match, in the room worked out again from its acts). AI 덱 상담: `talk.ts` (all cards as one unchanging cached system text, `mendDeck` = any answer made a deck the rules allow) + `ui/ai.ts` `askDeck` + `TcgTalk.tsx`; the player's own key, nothing saved before they press it.
  Packs (owner's calls, 2026-12-31): `베이직팩` (200 GP) is the first set, later ones are added beside it (`collect.ts`); an ex within `PITY` 20 packs for sure; every `CHOICE` 100 packs of one set = one card of it chosen (`TcgPack.tsx` `Choose`); the wrapper is torn by dragging. Matches pay GP and TP, never packs. PCB 상점 (`TcgShop.tsx`, `deco.ts`): card backs,
  mats, PP stones, dice... for GP / dust. The very first turn shuts only moves that do damage (`atkWhy`); first player wins ~52%.
  포모나팩 (owner's sheet, 2026-12-31; the first 확장팩, 300 GP, 70 cards): a card's `s` (cards.ts `setIdOf`) = its set, one without is of the 베이직팩; in `tools/tcgcards.ts` everything under `#pomona`. The 11 포모나 forms (보통 and ex; another Pokemon than the original, both may be in a deck), 11 미니 they come from (`evo`), 15 more with our own
  abilities / Megas, 14 트레이너스, 8 기술머신. `[진화]` = the form's card laid over its 미니 (Act `put` with `on`; engine `evolve`: PP / 도구 / 기술머신 / damage stay, states go, one card drawn, in front its [등장] acts); a form may also be put down by itself, no other Pokemon evolves. 도구 and 기술머신 are two places (one of each). `Body.cty` = turned into a type,
  `noab` = its ability taken away (미라), `cyc` = 순환의고리. `TRIAL_DECKS` (ids `t:`) = playable against the computer without the cards (`isTrial`), never with friends (`multi/tcg.ts` asks `allDecks`); four 도전 of its own (`Rival.s`, ids `p:`, open apart). In narrow places a name's 「(포모나)」 is a small mark on the picture (`TcgWide` `Nm`). A next 확장팩 = one more `#set` in the
  tool, one `SETS` entry (with `art` = the wrapper's picture), its stat name in `useNames.ts`; then `-t cards SET=<id>` and `-t "set decks"`. Tests `tests/tcgPomona.test.ts`.
  폼체인지팩 (concept `docs/card-pack-3.md`, 2026-12-31; set `form`, 70 cards, `#form` in `tools/tcgcards.ts`: a 4th column `when[:what]>side`, `+` lines = further sides, `MORE` = HP by measurement). A card may have several SIDES: `sideOf(id, n)` / `faceLook` / `sidesOf` / `flipText` (cards.ts; JSON `l` `fl` `f`), the one that is up =
  `Body.fc`, so always ask `cardOf(b)` / `atksOf` / `lookOf`, never `poke(b.c)`. `[폼체인지]`: types, moves, ability, HP and look are the new side's; PP, 도구, 기술머신, damage, states stay; never knocks out. Triggers (engine.ts `turns` = may it now, `flip` = do it): by a move (strike / use / prep / struck / block / leave / out), by time and
  need (end / till / half / over), by the table (wx / nowx / fd / nofd / bench / few / tool / frz: `settle` after every act, on the bench too), by a card (item / tera). Stopped by t:everstone, 미라 (not for things) and `keep` (람다 = any side, 태홍 = the foe's back to the first). A new trigger = a word in `When`, `whenKo`, `turns` / `asks`. No side may
  simply be better: something is worse there or it lasts only so long. `[합체]` = a partner's card from the hand laid over it (Act `put` with `on`, `fuses`) or out of the deck by its item; `Body.fu`, one more point, both cards go to the trash. The same ability with other effects on each side = pseudo ids `stancechange:1` (words by `PLAIN` or
  `ABILITIES`; the name drops the number); an ability that does what another does = `SAME_AS`, so the engine compares `eff(b)`, the words use `abOf(b)`. 메타몽 wears another's side: `Body.as`. A card for one Pokemon only = `Trainer.fit` (`suits(id, beside)`: decks, 골라 뽑기, AI). Seen: `drawFace(…, look)` finds the side by its look, `Sides` = the
  others in every large view, event `form` turns the card (wide: the whole panel) with a line in the log, a window asks which side when a card leaves the choice. `Trial` decks 뒤집기 / 하나로, 도전 ids `f:` (one a kind of trigger). Tests `tests/tcgForm.test.ts`.
  알로라팩 (concept `docs/card-pack-4.md`, 2026-12-31; set `alola`, 70 cards, `#alola` in `tools/tcgcards.ts`, 4th column `ub` / `totem`). `[시련]` = kind `trial` (8 cards, `TRIAL` = goal, step; two a deck, one of a kind): laid open in `SideState.tr` {c, n, l, k}, everything that may count calls `trial(g, s, card, n, key?)` in the
  engine; met = the one Z크리스탈 (`SideState.zc`, no type; two cards instead when there is one already or the 기믹 is spent), the card to the trash. `[Z기술]` = act `{k:'atk', i, z:1}` (`canZ`, `zOf(b, a)` = only a Pokemon's OWN one, `Z_OWN`: which move it grows out of, its damage and effect; everybody else has none), never misses, half through a 막기, no drawbacks; it is the match's one 기믹 (`q.gim`). `[울트라홀]` = `Game.hole` (open until the end of that
  turn, both sides; `HOLE_TURNS`): only then may an 울트라비스트 (`isUb`, `mayPut`) leave the hand, never at the start (`mayStart`; a first hand always has another). 주인 포켓몬 (`PokeCard.tot`) = once a match, coming to the front: 강화 2 and a random 미니 out of the deck (`Body.au`). `tr`, `zc` are shared by copies: always a new
  object. Screen: the 「Z기술」 button (key Z, `zOn`) shows my moves as what they would become (`wouldDo` / `foretell` take `z`); `trialOf(s)` = a side's 시련 and crystals (under the bench; upright beside the name). `suits`: `ub` things only beside an 울트라비스트, `tri` only beside a 시련, a 시련 only beside a Pokemon with a Z기술 of its own (`ownZ`); `build` and `draft` leave 울트라비스트 out. 도전 ids `a:`.
  Balance (1,742 matches of mixed decks): plain 53 / 울트라비스트 46 / 시련 50%, every card 44-56%. Tests `tests/tcgAlola.test.ts`. Owner's rule (2026-12-31): Dynamax, Z기술 and the like ONLY for a Pokemon with one of its OWN (a Gigantamax form, a Z기술 of its own); no shared ones by type.
  가라르팩 (concept `docs/card-pack-6.md`, 2026-12-31; set `galar`, 70 cards, `#galar` in `tools/tcgcards.ts`). `[거다이맥스]` (다이맥스밴드, or the 함성): only a Pokemon with that form (`isGm`, 41 cards), three turns of its own, HP +`GMAX_HP` 60, damage +`GMAX_UP` 20 (engine `growBig` / `shrink`), its attacks of one type become its own 거다이맥스기술 (`G_OWN`,
  33, `gOf(b, a)`; the official Korean names are in `dex.ts`); states only exist in front, so an effect on 「상대 모두」 = the one in front + 10 damage to the bench. `[함성]` = `Game.roar` (undefined until a 스타디움, kind `std`, was played; then it stays to the end; -`ROAR`..`ROAR`, + = side 0's): `cheer(g, s, n, once)` = a very effective or critical hit
  1 (once a turn), a knock-out 1, by whoever is behind 2, some cards; at an end `SideState.cheer` = that side may 거다이맥스 without the 밴드 or draw two (act `{k:'roar', x: 0 | 1}`, `canRoar`; keys X / C), the gauge goes back to the middle. `[거인 사냥]` = `Fx.giant` (more damage on one 거다이맥스 or Mega Evolved). `sc`, `bind`, `gim` are shared by copies too: always
  a new object. 도전 ids `g:`. The 스타디움's picture `tools/tcgicons.mjs`. On the board: the gauge under the turn (wide) or at the left edge (upright, `.tc-roars`); what lies on a side = a chip under its bench. Balance (2,450 matches of mixed decks): every card 46-54%, 도전 / 체험 decks 40-60% against the base decks. Tests `tests/tcgGalar.test.ts`.
  히스이팩 (`docs/card-pack-5.md`, 2026-12-31; set `hisui`, 70 cards, `#hisui` in `tools/tcgcards.ts`: `!` behind a move = [숙달], `al:<sp>` = an 우두머리). `[숙달]` (`Atk.mst`, one move a card, or given by a TM / 숙달의씨 `Body.mst`): such a move may be used in one of three ways, `How` = the `z` of act / `foretell` / `wouldDo` (1 Z기술, 2 속공, 3 강공; `canHow`, `styled`).
  속공 = damage -20, [선공], the turn goes on but no more moves or 대응 (`SideState.did`); 강공 = a PP more, +30, 빈틈 in the foe's next turn. `[우두머리]` (`PokeCard.alp`, `isAlp`): HP +60, `ALP_PP` 1 of the turn's PP to put down, never the first one in front, the first time in front = foe 약화 2, one point more when it falls; one a deck by `build`. 재료 = Trainer kind `mat` (`isMat`: 오랭열매, 옥돌):
  two from the hand make one thing of `MIX` (act `use` with `x` = its line and no `at`; `mixes`, `mix2`), once a turn, two cards drawn. Board: buttons 속공 (A) / 강공 (D) beside the Z기술 (`way` in `TcgBoard.tsx`), the choice window `.tc-mix`. 도전 ids `h:`. Item pictures `tools/tcgicons2.mjs`. Balance (977 matches of mixed decks): plain / 우두머리 / 숙달 decks 52 / 52 / 46%,
  every card 44-57%. Tests `tests/tcgHisui.test.ts`.
  팔데아팩 (`docs/card-pack-7.md`, 2027-01-01; set `paldea`, 70 cards, `#paldea` in `tools/tcgcards.ts`). `[고대활성]` = ability `protosynthesis:<n>`, awake in the sun; `[쿼크차지]` = `quarkdrive:<n>`, awake on the electric field, whoever turned it on (n 0 = damage +20, 1 = takes 20 less, 2 = switching costs no PP and crit +1; `awakeOf(g, b)`, `sleeper(b)`);
  부스트에너지 is used up by itself in front (`Body.boo`, until it goes back to the bench), never while it is awake anyway. Their HP is 10 under what the tool works out. `[연장]` = `extend` (event `ext`), till `g.turn + WX_MAX` 6 at most; every card that turns a weather / field on goes through `setWx` / `setFd` (뜨거운바위 / 그라운드코트 on the one in front). `[재앙]` = `RUIN` / `ruin`: from the bench too, on everybody
  without the same one, counted once (`ruinsOn(g, side?)` for the screen). `suits`: `par` only beside an ancient / future one, `sky` only beside what turns a weather / field on (`lights`). 어써러셔 fuses with the 싸리용 미니; its look `dondozofull` has no sprite of its own: pictures go through `lookSp(look)`. Board: a glowing rim `.awk-sun` / `.awk-electric`, state 「깨어남」, the 재앙 under the bench (upright: in the sky list). 도전 ids `l:`.
  Portraits no Masters EX bust exists for = the head of PokeRogue's battle sprite (`tools/town/portraits.py` `HEADS`). Balance (628 matches of mixed decks): plain / ancient / future decks 52 / 50 / 48%, every card 43-56%, awake 62% of the turns. Tests `tests/tcgPaldea.test.ts`.
  악의 조직팩 (`docs/card-pack-8.md`, 2027-01-01; set `evil`, 70 cards, `#evil` in `tools/tcgcards.ts`; ids `2:<sp>` = a second ordinary card of a Pokemon, never both in one deck). `[강탈]` = `Fx.rob` [pp / tool / hand, n] (engine `steal`): once a turn (`SideState.rob`), laid under the thief as 전리품 `Body.lt` ('pp' or card ids, `LOOT_MAX` 3; a tool it wears = `wt`,
  `worn`; always ask `lootOf`, spent PP no longer count). An item out of the other's hand is used from the next turn on by Act `use` with a NEGATIVE `h` (`lootAt`; so read a card by `cardAt(g, s, h)`, never `hand[h]`) and then lies in its owner's trash. `[탈환]` = `giveBack`: brought down by a move (`Body.fell`) everything goes back and a card is drawn. Legends never
  steal, from the hand only four cards do. `[두목]` = Trainer kind `boss` (`SideState.boss`, `led`): counts as the turn's 서포터, stands until one of its side's Pokemon falls (`dismiss`; 구즈마 stays once). `prim` = 원시회귀 (주홍구슬과 쪽빛구슬; gim 'mega' under other words). `lt`, `boss` are shared by copies: always new objects. `suits`: `rob` things only beside a card that
  steals (`robs`). Screen: 전리품 as a state, a stolen item as a card at the end of the hand, the 두목 beside the 시련. 도전 ids `e:`. Balance (915 matches of mixed decks): every card 45-55%, 도전 / 체험 decks 44-60% against the base decks, about a third of the loot won back by the computer, a 두목 stands about 5 turns (both sides counted). Tests `tests/tcgEvil.test.ts`.
  Two screens, both flat (owner's call, 2026-12-31: NO 3D in the card battle; the dice stay). Wide (PC, a phone sideways) = `TcgWide.tsx` + `tcgWide.css`: everything one needs is on the screen, never behind a press: both front Pokemon as large panels (ability with its text, states with what they do, tool, every move with its effect and what it
  would do NOW, the foe's too), benches as plates down both sides, readable cards in the hand, what is left to do, the other side's last turn. Laid out in design pixels and scaled as one piece (`wideSize`; `.small` = a phone's own compact sizes, where a tapped card or bench Pokemon opens the words over the middle, never over what it may be used on);
  the board is a fixed full window. Places are found by `[data-spot="me0"]`. Upright phone (`.tall-win`) = the card table of `tcgWays.ts`; there the numbers of the piles stand BELOW them, the states beside the one in front, never on a card. `GameFrame land="any"` = held either way. Held down = a card seen large.
  `wouldDo(g, s, at, i)` / `costFor` = what a move does / costs for the one at place `at`, as if it stood in front (`costOf` alone asks whoever IS in front).
  Screens `ui/components/games/`: `Tcg.tsx` (tabs), `TcgBoard.tsx` (the match; shared with `ui/screens/TcgRoom.tsx`; keys E PP, Q W R T moves, S switch, Z the Z기술, Space end), `TcgWide.tsx`, `TcgDice.tsx`, `tcgWays.ts`, `TcgCards.tsx` (card book, deck editor,
  packs), `tcg.css`. Kept per device: `pt:tcg:<account>:<slot>`, the draft `pt:tcgd:...`. After changing cards, decks or rules: `TCGBAL=1 N=4 [PART=i/3] npx vitest run tests/tcg.test.ts -t balance` (base decks 40-61%, a match ~20 turns), `-t levels [PAIR=21|32]` and `-t cards [SECS=60]` (ex / 미니 / 보통 all near 50%). `?e2e`: `window.__ptTcg`
  {g, set, step, busy}. Tests `tests/tcg.test.ts`.
  포켓몬 리듬 스테이지 (owner's sheet of 2026-12-30; 게임기 game 'rhythm', howto 'rhythm'; on a phone held upright (`GameFrame land="any"`, `.tall-win` rules in rhythm.css) or sideways): four lanes (D F J K / arrows / touch), 80 songs (owner's call, 2026-12-31: more kinds, and exactly whose / what place's music it is), three levels. Charts: `python3 tools/rhythm.py <folder of the mp3s> [song ...]` (about a minute for all) → `data/rhythm.json`. `SONGS` there = [name, game, whose, kind, a fan piece's
  composer], names as in PokeRogue's own list (`ko/bgm-name.json`), only facts one is sure of; `LOOP` = where a track starts over (PokeRogue's own numbers). A song is played WHOLE (owner's call: it used to stop before the best part): once through, a short one goes on through its loop to 88 s, the last note = both hands on
  the first beat of a bar, then `FADE` s of fading; `PART` = what is played of tracks that hold their loop twice; `rhythmAudio.ts` loops the buffer the same way. How a chart is made: a grid fitted through the real onsets, bars that sound alike share one pattern, lanes follow the tune, easy keeps to the beat; the tool prints drift, the
  share on the beat and the loop's `gap`. Leave out a song whose tempo wavers (drift over ~10 frames). A new song = one line there, then `tests/rhythm.test.ts`. `sourceOf` / `SONG_KINDS` / `SongList` (kinds, games, search with 초성). Rules `game/games/rhythm.ts` (`Play` = one song being played; judged by the time of the press, never of the frame), what the save keeps `rhythmRecords.ts` (apart, so that achievements don't load the
  charts; `meta.rhythm` best / acc / full 'max', team), TP = length x `RHYTHM_RATE` x accuracy. Sound `ui/rhythmAudio.ts` (`SongPlayer`: the song's clock; latency and speed per device `pt:rhythm`). Screen `components/games/`: `Rhythm.tsx`, `RhythmField.tsx` (lanes on a canvas, dancers = the box's battle sprites),
  `rhythmStage.ts` (curtain, lights, crowd), `RhythmParts.tsx`. Judging (2026-12-31): a press takes the note it is nearer to, a held note may slip for `SLIP` 0.2 s, `Play.lean` = the player's own habit (result button 「내 박자에 판정 맞추기」 → `pt:rhythm` `adj`), keys by `e.code` (`keys`), Safari's extra 25 ms of an mp3 is taken off (`leadOf`). Friends (2-4): `rhythmRoom.ts` (pure: lobby / load / play / end) + `ui/multi/rhythm.ts` + `ui/screens/RhythmRoom.tsx` (screen 'rhythmroom'): each plays on their own device from the same moment (`at`), points told by 'ry-now'. `?e2e`: `window.__ptRhythm`,
  `__ptCorner.join(kind, code)` = into a friend's room.
  포켓몬 파티 (owner's sheet of 2026-12, all of it but 구경하기; 게임기 game 'party', screens 'party' / 'partyroom', howto 'party'): 2-4 players round a board, a minigame every round; how to add a minigame or a board: `docs/party.md`. Shown in the menus by `common.ts` `PARTY_OPEN` (true since 2026-12-29).
  Rules `game/games/party/` (pure, seeded, plain JSON): `core.ts` (what every minigame shares: bodies, `tell`, 60 steps a second), `mini/<id>.ts` (26 of them, found by `import.meta.glob`: `minis.ts` = names and kinds only), `net.ts` (`MiniHost` / `MiniGuest`: 15 snapshots a second, the guest works on from
  them), `boards.ts` (six boards' own rules on `data/partyboards.json`), `items.ts` (20, three held), `match.ts` (`Match`: turns, two dice, ribbons 20 coins, asks with 15 s, computers, everything told in `m.ev`; `evMs` = how long the screens need for it, `m.free` = when they are through), `room.ts` (seats, picks, a leaver's seat goes to
  the computer and back; `partyPay`), `records.ts` (`meta.party`; dice and footprints open by playing, never bought). `ui/multi/partyRoom.ts`: `Hub` = one face for a room (`makeParty`, tag 'pt') and for playing alone (kept per device `pt:party:<account>:<slot>`).
  Screen `ui/components/party/`: `Match.tsx` (board, windows, minigames, end), `Lobby.tsx`, `board.ts` (`Shown` plays the events behind the match: numbers on the screen come from it, never from the match), `Canvas.tsx` (ONE drawing context), `Play.tsx`, `stage.ts` (the HD map engine with moving bodies), `mini/<id>.ts` / `board/<id>.ts` = light,
  camera, what moves. Places: `tools/pixtown/party/<id>.mjs` → `scenes/hd/party_<id>_2.bin`. All Pokemon are alike in minigames. Tests `tests/partyMinis.test.ts` (`PARTYBAL=1 MINI=<id>`), `partyMatch.test.ts` (`PARTYSIM=1`), `partyOnline.test.ts`; in the browser `e2e/party.cjs`; the lobby's pictures of the boards `e2e/partyboards.cjs`.
  Room rules (`match.ts` `Rules`: coins, ribbon price, 도구 가게, help, 빠른 진행), a badge a minigame (`badges.ts`, `meta.party.badge`; a new minigame needs one), the look back at a match (`review.ts` + `Review.tsx`), computers as strong as the seats ask for (`hardOf`): `docs/party.md` 5. `e2e/partymatch.cjs`.
  작은 단체 방 (`ui/multi/party.ts` `makeParty`): the shared room for group games (host-run state; pure `step` / `tick`; a new host goes on from its last state; players gone 8 s = `<tag>-gone`). A new group game uses it. It asks the server for a handover (`sendSys('handover')`): without it a room has no host once its host leaves; a test's made-up wire must pass the room on only when asked, as the server does. Test `tests/party.test.ts`.
  The 게임기 (machine0) opens one wide window (`GamePick` corner 'machines').
  루브도의 그림 맞히기 (owner's pick 2, 2026-12; 퍼즐 게임기 game 'sketch'): `game/games/sketch.ts` (points by time, `sketchStrokes`), `components/games/Sketch.tsx`: the game's OWN sprite shown through brush strokes, blocky first, sharp at the
  end; never pictures drawn by Claude. Names chosen from six or written (x1.5); 0.7 TP a point; `meta.sketch`. Test `tests/sketch.test.ts`.
  메타몽 숨바꼭질 (owner's pick 1, 2026-12; 게임기 game 'hide'): Ditto hide on six real outdoor maps dressed as things and Pokemon; the seeker is ALWAYS a player, the computer only hides (owner's call). Rules `game/games/hide.ts`:
  `layThings` = everything standing about and the computer's hiders, worked out from the round's seed (same on every device; things never shut a way), `quiver` = every hider's giveaway, room rules `hideStepRoom` / `hideTick` (pure; each player
  seeks once by default). UI `components/games/HideField.tsx` (camera, walking, checking; `hideWalk.ts` = a player's place), `Hide.tsx` (alone: six Ditto in two minutes, TP), `ui/multi/hide.ts` + `ui/screens/HideRoom.tsx` (screen 'hideroom', 2-8,
  no TP). A new map = one entry in `HIDE_MAPS` (pictures with a clear background only: `decor_g_rocks` / `decor_g_bush` have ground painted in). Test `tests/hide.test.ts`.
  시공의 미궁 (owner's call, 2026-12; 게임기 game 'maze', screens 'maze' / 'mazeroom'): the roguelite in REAL time: no Pokemon tiles, free 360° movement, you are the Pokemon (four moves with cooldowns + a roll). The turn-based 불가사의 던전 was removed (owner's call, 2026-12: game id 'dungeon' is gone, its achievements are `legacy`, a seat left open gives its TP back, `meta.dungeon` is dropped by `compactSave`).
  Rules `game/games/maze/` (pure, seeded, 1/60 s): `rooms.ts` (outline collision from `data/mazerooms.json`), `moves.ts` (`mmove`: any real move → its way, reach, damage, cooldown), `boons.ts` (stage 5, 2026-12: 주얼 = `PER_TYPE` six of each of all eighteen types = 108, ids `<type>1..6`, 공명 = three of a type `resIn`, 합체 = two types (25), 희귀 주얼 `RARES` (12, one a run `PRun.rare` / `Build.rare`, offered as a fourth card behind every 우두머리 and 30% behind a 정예 / a 도전 won while none is held; each changes how one plays, most with a cost), 41 held
  items (none used up but the old `maxrevive`; owner's call: no consumables), 24 heroes `HEROES` each with 2-3 sets of starting moves `sets` (a hero and its set travel as one word `riolu:2`: `lineOf` / `lineOk`, in `meta.maze.start`, the room's `lines` and `newRun`'s lines; `PRun.line` stays the bare id), hero abilities; engine asks by id (`bn` / `resOf` / `fus` / `has` / `rare` / `ab`); a new 주얼 that lays an attack uses a plain look `<shape>.<element>` like the old ones; tests `tests/mazeGrowth.test.ts`), `foes.ts` (`DEFS`, `ZONES` = nine zones wood / cave / fort / rift / lake (얼어붙은 호수) / tower (폭풍의 탑) / dune (모래에 묻힌 유적) / grave (달 없는 묘지) / deep (가라앉은 신전), their possible 우두머리; a run goes through `RUN_ZONES` 4 of them: the first is drawn, after each 우두머리 three doors lead to three zones not seen yet (owner's call) (`Run.path` = the zones gone through, `Run.zone` = the place in the run, `Gate.zone`); how hard a room is belongs to its PLACE (`TIERS`: foe HP / strength, 우두머리 HP / strength, wave budget), and a zone's own `bulk` / `sting` and a 우두머리's `sting` are taken out again, so anybody can stand anywhere: `MAZEPROBE=1 N=40 [OFF=40] npx vitest run tests/maze.test.ts -t probe` shows who is hurt how much by whom at each place. A new zone = `tools/mazeplaces/rooms.mjs` (`ZONES` + 8 `ROOMS`), `rooms.ts` `ZoneId`, 9 foes + its 우두머리 in `foes.ts`, their species in `tools/maze.py`, then `all.sh`, `maze.py` and the probe); 적 (2026-12): `foeKit.ts` = the kit (`foe`, `boss` and shared pieces `rushes` / `rain` / `rows` / `dive` / `swing` / `spiral` / `leap` / `lanes` / `calls`), `foesMore.ts` = the later foes and 우두머리 (`MORE`), `foesNew.ts` = the three 2026-12 zones' foes and 우두머리 (`NEW`), both joined in `foes.ts`. A zone has 8 우두머리 (72 in all; the later 36 have five attacks, one of them for the second half) and one foe of each job `FoeDef.role` (`ROLES`, written over its head): 소환 (`World.call` / `kids`: little ones with `mem.kid`, at most its cap, they give no coins), 돌진 (`World.charge`: a long run shown first, a wall leaves it dazed), 저격 (`World.snipe`: a line that follows, `Mz.reach` / `track`, and holds still `lock` s before it lands). 정예 traits `ELITES` (quick / tough / spiky / split / blast / guard: `GUARD` x0.6 for foes within `GUARD_R`, never for another guard or a 우두머리), written over the elite; each job and trait is explained the first time it is met in a run (`Play.tsx` `TOLD`). Small foes (owner's call, 2026-12: plain rooms were harder than the 우두머리): a plain fight has ONE foe with a trait at most (`run.ts` `PREFIX_ODDS` 0.6 / 0.8 a room by zone, none in a run's first two rooms; it takes `PREFIX_COST` x its cost out of the wave's budget, so the room is no fuller), an elite room one (two from the third zone or with two players); every attack of a small foe is warned of (first hit 0.44 s after it starts at the soonest; bites 0.5 s, bursts round the body 0.8 s), a wave (`ring`) comes alone, reaches 125 px at most and shows its reach as a dashed circle (`legend/scene.ts` `reach`), and an attack that takes much ground is marked `wide` in its act (`FAct.wide`: every wave, bursts of 12,000 px² and more) so that only one is under way in a room (`World.wideAt`, `WIDE_GAP`). The owner's play notes (2026-12: an attack's delay could not be dodged, floor areas caught too easily and hurt too much): a roll breaks off a cast AND a dash move's dash (`tryRoll` clears `h.dash`), `Play.tsx` keeps a roll asked for 0.24 s until the roll really starts (never dropped because a dash or the cooldown refused it), one walks at `ACT_WALK` while a move is under way (blow 0.55 before / 0.85 after it comes out, far 0.45 / 0.7); what lies on the floor and goes on hurting (`lying(z)`: a foe's or device's circle with `tick`, not fixed to its foe) is judged by the hero's middle (no `BODY` more), needs `FLOOR_IN` 0.3 s inside before its first tick (the count starts again on leaving) and hurts `FLOOR_K` 0.75 of its number. A first-place blow reaches `BASIC_ARC` 50 / `BASIC_DASH` 44 px and hurts `BASIC_BLOW` 1.25 x a first-place shot (`basicK`; swung moves' `len` 40 + up to 18): a close hero is in reach about a fifth of the time, a far one four fifths. The bot measures a blow's reach to the target's EDGE (`bot.ts` `near`; from the middle it almost never struck a 우두머리 of body 20 and more, which made close heroes look weaker than they are). Those who fight up close: a contact move that lands gives `CLOSE` (2 s of taking x0.8) and breaks a small foe's attack off while it is wound up (`FLINCH` 30% the first move, 70% the others; never an elite's or a 우두머리's). A test holds all of it; `MAZEAREA=1 npx vitest run tests/maze.test.ts -t area` lists the ground each attack takes, `MAZEHERO=1 N=5 [CASUAL=1] ... -t heroes` how each hero does (close next to far: keep the two within a few points). Room devices keep to their corner too (owner's call: they took too much of the room): no device's attack covers 16,000 px² (about an eighth of the ground; `WELL_R` 70 is the widest), a device's wave reaches 110 px at most (a test). 중력의 비석's pull has a look of its own in the maze scene (`scene.ts` `well`: the floor shows through, thin arms, a dashed rim; owner's call: the boss fights' whirl painted the whole circle over and looked pasted on). A new 우두머리 gets its `sting` from `MAZEDUEL=1 [SP=a,b] N=6 npx vitest run tests/maze.test.ts -t duel` (its damage a second on a hero that cannot fall, next to the first twelve), and the got-through test says which attacks a careful bot cannot get out of (rings one after another need 1 s between them or a gap; a bar fixed to its foe, `on` + `spin`, about 1.2 rad/s), `engine.ts` (`World` = one room; attacks are the boss fights' `Haz` / `covers`, looks from `legend/looks.ts`; an attack along a line must get a real `len`: a test checks every attack's numbers; a foe's `aim()` keeps the way an attack was wound up: its believed target swings after the hero `TURN` 0.8 rad/s at most (우두머리 `TURN_BOSS` 1.15), so going round behind it dodges; only `turn` shots follow),
  `run.ts` (7 rooms a zone, doors with their reward, shop, `EVENTS`, evolution, difficulty 0-5, `cleanRun`), `session.ts` (`Session` = room + run), `net.ts` (`Solo` / `Host` / `Guest`: the host runs the room, a guest its own hero and judges what hits it, 20 snapshots a second), `bot.ts`. No lasting stat
  boosts (owner's call): only heroes, the start and difficulties open. Room kinds besides fight / elite / shop / event / rest / boss (2026-12, `devs.ts` = the data): 방 장치 = two kinds a zone (`ZONE_DEVS`, 18 `DEVS`; in 60% of plain fights after the very first room, 2 of
  them, 3 from the third zone or with two players: `optsOf` `o.devs`), placed by the seed (`World.layDevs`), each a `dev` spot (so a guest has them; `solid` ones are walked round: `feet`) that now and then lays a NEUTRAL attack (`dz`: `own` -1, `tag` 'dev',
  `dv` = its kind, looks from the plain list so the scene needs nothing new): heroes are hit as by a foe's, foes by `devHit` (`pw` of a plain foe's health). Pictures = room props in colours the zone's rooms don't use: `node tools/mazeplaces/devs.mjs` →
  `public/maze/devs.png` + `data/mazedevs.json`. 도전 방 (`Gate.kind` 'trial', `Gate.trial` time / clean / hold, `trialOf` = its number: seconds by waves and place, damage to spare = about one ordinary hit, 32 s of endless waves; `World.trial`
  {left, ok}, MEvent `trial`): won = `gate.won` → offers one step better (as 정예), coins, TP x1.6 (x1.2 lost); losing costs nothing. 비밀 방: a plain fight won may hide one (`clearRoom` → `r.sec`, `SECRETS` 2 a run), `Session.lay` puts a
  `secret` spot by a wall (`World.nook`), `sneak(r)` enters a 'secret' room (a rest room's map) without moving `r.step`, three offers (a jewel two steps up, an item, max HP), then the doors of the room left (`r.back`). After changing waves, foes'
  health or heroes' damage re-check the 시간 limit against `MAZEBAL` (it prints clear times by place and waves, devices' share of the damage, trials won / lost, secret rooms). UI `ui/components/maze/` (`scene.ts` canvas, `Play.tsx` HUD + mouse / keys / two sticks / touch, `parts.tsx`; speed: `Scene.paint` sends only the box that was drawn on, the HUD re-renders only when its `sign()` changes and `bars()` writes bar widths / cooldowns straight to the DOM each frame; an event's `icon` (run.ts `EVENTS`) stands in its room and heads its window; item pictures outside Showdown's list need a line in `assets.ts` `EXTRA_ICONS` (a test checks). Moves' own pictures (owner's call, 2026-12: move shapes and effects come from pixelfx ONLY, never drawn by hand in the scene): `moveFx.ts` names every move's picture (`<way> <name>[+extras]: moves`; no two moves of one way and colour share a name), `ui/components/maze/pxfx.ts` `RECIPES` makes each name out of pixelfx effects (layers swung round the body / on a spot / along a ray / flying as a shot, in the type's colours; `Px` plays them, each effect's own hit on the moment the attack lands). The effects are lazy files in `src/vendor/pixelfx/fx`, copied by `node tools/movefx/vendor.mjs` from the pixelfx clone: the library ones named in `tools/movefx/fxlist.txt` plus this game's own in `tools/movefx/own/` (written the pixelfx way and checked with its tools; files starting with `_` are shared helpers; look at them with `node tools/movefx/ownsheet.mjs`): `arcane/ray`, the blows `melee/*` (punch, palm, kick, chop, slap, scratch, stomp, press, toss, tail, wing, horn, snatch, lash, lick, kiss, boo, scuffle, bite, `impact` = the plain mark of a hard hit, `tinge` = what an element leaves on the spot: ember / frost / volt / shade / toxic / drain / aura / crack / swarm) and the flying shapes `projectiles/*` (leaf, crescent, star, rock, bone, needle, seed, flake, feather, note, bubble, drop, glob, heart, coin, ball, ring, ember, fireblast, shuriken). Owner's call (2026-12): EVERY move's picture must fit that move: a limb's blow or a thing with a shape of its own gets an own effect, never a stand-in (a shuriken with two points for a leaf, a lattice for a palm), and the library's effects are 3-5 times a 20 px body, so a contact move's blow is an own one (`B` in pxfx.ts; floor-bound ones `G` are never turned to the aim). Size follows strength: `Dim.k` (`scene.ts` `powerOf`: by base power, a first-place quick attack x0.8) is each own effect's `power`; `fxtimes.mjs` measures each effect's hit time / box into `data/mazefx.json`. Status and self moves (2026-12, owner's call: no big library flash for a move that does no damage) use the own `signs/*` family (`_glyph.js` = shared small shapes; a category of own effects needs no `_lib.js`): `voice` (sound: roar arcs, rings, jagged rings, ripples, a howl), `mark` (one sign over the head: anger, eye, glint, dots, bulb, ?, !, spiral, heart, sweat, arrows up / down, blank), `scatter` (small things thrown round: hearts, notes, Z's, stars, sparks, feathers, leaves, seeds, powder, wisps, tears, squiggles), `web`, `aura` (what a body does to itself: rise, close, shell / plate, halo (+moon), swift, swords, coil); recipe helpers `V` / `MK` / `SC` / `AU`. A new name = a recipe; a shape pixelfx lacks = a new own effect (draft, render, look, refine), never canvas code. Effects that draw the stock character (`o.actor`) or a water tank (`water/bubbles`) are never used. Foes are pixelfx too: `FOE_SHOT` = their flying things by shape (a kind of shot is drawn once into a strip of pictures and stamped, turned, wherever one flies: `Px.shot`), `foeNames(kind, shape, element, r)` = what a strike plays as it lands (`foe.*` recipes sized for foes), played from strips baked a few pictures a frame while the attack is still being warned of (`Px.clip` / `bakeSome` / `stamp`: live pixelfx costs 1-7 ms an effect a frame, a boss lands dozens; an effect whose fire keeps its own colours, like small-explosion, is for fire only); what lies on the floor is pixelfx too (2026-12, the last of the hand-drawn shapes): `maze/floorFx.ts` `floorOf(z, T, haz)` = the floor pictures of one attack (foes, devices, heroes, host and guest alike), made of the own effects `floor/tell` (a warning: a crisp rim on the exact edge of `covers`, a pale see-through inside that fills up, the rim blinking at the end; shapes disc / cone / bar / fan = where a blade will fly / wave = gather ring + dashed reach / aim / runway / spawn), `floor/area` (what goes on hurting: a double rim, sparse marks of its element; kinds pool / zone / lane / breath / vortex / well / caltrop; `friend` = a hero's own, dotted) and `floor/crest` (a piece of a wave's front, laid side by side round the ring's radius); `Px.strip(id, options, box)` draws each once in its own size and colours (whole numbers, so attacks alike share a strip; pictures a few a frame, `bakeSome`) and `Px.lay` stamps it (turned for cones and bars; `stamp` walks an upright picture straight and a mostly empty one by its own pixels, lays see-through pixels over what is there, `swap` = the rim's blink). An attack that only strikes plays `strikeNames` (= `foeNames`, else its kind's plain burst), the 주얼's own bursts too; what a 주얼 or item sets off on a spot is a recipe `gem.<head>` (`MazeScene.gem`), guards round a body are `signs/ward`. The boss fights' plain look (`legend/looks.ts`) is left only for a 최종 보스's `fin` attacks. A test checks every foe attack has its warning in its own size, and a floor picture or a strike's picture (a new kind of area: `floorFx.ts`)), `ui/screens/Maze.tsx`, `MazeRoom.tsx`; the room `ui/multi/maze.ts` (makeParty kind 'maze'; whoever is left goes on alone from its own
  copy: `alone`, `watchMate`). A solo run is kept per device at every room (`pt:maze:<account>:<slot>`); `meta.maze` best / top 'max', clears / runs / kills / duo 'count', heroes 'set'. Pictures: rooms `sh tools/mazeplaces/all.sh` (pixelfx; one field = the picture AND the walls) → `public/maze/<zone><n>.png`, Pokemon
  `python3 -I tools/maze.py` → `public/maze/mons`, `data/mazemons.json` / `mazecredits.json`. Balance: `MAZEBAL=1 N=8 [OFF=16] [CASUAL=1] [DUO=1] [ASC=3] npx vitest run tests/maze.test.ts -t balance` (difficulty 0 after the owner's play notes of 2026-12-27: a careful bot ~95%, a casual one ~65% over 40 runs, it was 85% / 28% before; close and far heroes within a few points: `MAZEHERO` casual 60% / 63%. After stage 5 (108 주얼, 희귀 주얼, 24 heroes; the balance run only counts runs that END at 4-7 = reached the 최종 보스, it has no finals loaded): careful 37/40, casual 27/40; `MAZEHERO` casual N=10 close 63% / far 67%, careful close 94% / far 100%. A new 주얼 is weighed in one room against none (clear time x0.83-0.95 is the usual strength; one that needs rolling does nothing for the casual bot). Difficulties 1-5 are for more; if the owner finds it too easy, raise `TIERS` strength, never the unfairness that was taken out). `?e2e`: `window.__ptMaze`. Tests `tests/maze.test.ts`, `tests/mazeRoom.test.ts`.
  이벤트 · 도감 · 끝없는 미궁 (stage 6, 2026-12): `run.ts` `EVENTS` = 14 (eight of them contracts or trades: max HP / a jewel / an item given up for good; no event leads to another, owner's call); an event room shows TWO (`Run.ev` / `ev2`, spots `event` / `event2`) and each player answers one (`answer(r, i, k, which)`, Ask `answer` `e`; `PRun.ev` = the event answered). 미궁 도감: `Run.met` (what a run met: `f:` foes and `b:` 우두머리 from the session's kills, `e:` events answered; sent to a guest with the run) + what the player holds → `noteDex` → `meta.maze.dex` (`g:` 주얼 `u:` 합체 `r:` 희귀 주얼 `i:` 도구; saveSync 'set', bounded in `compactSave`; `dexAll` / `dexOk`), window `Maze.tsx` `MazeDex` (the 최종 보스 page = `finals`). Result screen `MazeResult`: zones gone through, rooms, kills, damage taken (`PRun.took`), time, TP, build. 끝없는 미궁: after the 최종 보스 is beaten (the run is won and noted as before) the result screen offers it (Ask `deeper`, the first player's call; `deeper(r)`): `Run.endless` = the lap, a zone a lap at the last tier (`lap`, `Run.far` = the zones since), three doors behind each 우두머리, no 최종 보스 again; foes x`ENDLESS_HP` 1.4 HP and x`ENDLESS_POW` 1.18 damage a lap, rooms paid `ENDLESS_PAY` 0.65 of the last tier's; `meta.maze.deep` ('max') = `depthOf`. `MAZEDEEP=1 [N=5] npx vitest run tests/mazeStage6.test.ts -t measure` = TP a minute of fighting, a run next to the laps behind it (a careful bot: 371 a run, 226 in the laps; it must not pay more). Tests `tests/mazeStage6.test.ts`.
  On a phone (owner's call, 2026-12): `ui/components/maze/Pad.tsx`: `layOut` = where everything lies ('tall' = the room fills all above the controls' own panel `pan`, about 330 px of the room wide; 'land' = controls over both edges; 'pc' as before); the stick under
  the thumb (`Stick`), round buttons (`Rounds`: type symbol `public/maze/types.png` from `tools/typesymbols.py`; a tap aims by itself, pulled = by hand (`Pull`, `scene.ts` `guide` = where it would go), pulled and brought back = called off; the basic one also uses what one stands
  at), `PadSettings` (size, left hand, basic attack by itself) in the pause window, kept per device (`pt:maze:pad`). `MazeScene.phone` = HP at the feet and arrows to foes / prize / doors outside the picture. A resize makes the scene anew (`fit`; turned in a fight = paused).
  The controls' `touchend` is prevented and `holdInput` runs as a window opens: else the tap's own click took the button under the thumb in the window it had just opened (never undo). `useWhole` (`Landscape.tsx`) = the whole screen without turning it.
  전설 보스전 uses the same controls (owner's call, 2026-12: `LegendBattle.tsx` `phone()`, shared look `components/maze/pad.css`, same kept settings): `Rounds rollFirst` = the roll has the big corner button (no basic attack there), the four moves round it with a word on
  how well they work (`Rb.mark`); a move goes off as it is pressed (`Rb.now`) unless copies or things stand about, then a pull chooses whom (`toward`, `Scene.pick` = the white ring). Upright the team / gauge / potions lie in a strip between picture and controls (`Lay.strip`), sideways along the top.
  `Scene.phone` = HP at the feet (`feet`) and arrows (`toward`), both used by `MazeScene` too. The result window holds input for 0.7 s.
  텔레포트 (`psychic3`, owner's report 2026-12): no roll: `warpTo` sets the hero at the other end at once (`ROLL_LEN` 72 x its number, over walls and pits, only on floor, else a little to the side); it walks on while the roll's unhurt time runs, unseen for `GONE` s. `warps(h)` asks for it
  (engine, `net.ts` = the other player's copy jumps too, scene, sound); picture = own effect `signs/warp` (out / in / path). A 주얼 that acts along a roll's way does it in `warped`. What a 주얼 leaves on the floor plays no strike picture (`scene.ts` `begin`). Tests `tests/mazeGrowth.test.ts`.
  시공의 미궁 2.0 (owner's call, 2026-12-31: a game of its OWN built from the ground up, the first maze stays as it is; plan `docs/maze2-plan.md`; 게임기 game 'maze2', screen 'maze2', howto 'maze2'; now only step 1 = 시험장: one land, no TP, nothing kept, PC only). The owner judged that 시험장 a failure (2026-12-31): build nothing more on it. Owner's rule (2027-01-01): 2.0 keeps the FIRST maze's basic rules (one Pokemon moved by hand, four moves and a roll, rooms and doors with rewards, 주얼, 우두머리, a 최종 보스); only what it is made of is new (real 3D rooms, bodies, moves one by one by their lore). PUT OFF by the owner: don't start or propose it until they bring it up. NEVER import or change the first maze's files.
  Rules `game/games/maze2/` (pure, seeded, 1/60 s): `land.ts` (`Land` = height, slopes, shallow / deep water, tall grass, cracked rocks, marks: burnt / frozen / broken), `testland.ts` (a land as two texts: height and what stands there), `moves.ts` (`mv(id)` = every real move read off the game's own data: way, reach, charges from PP), `abil.ts`
  (abilities, items), `world.ts` (`World.step(think, hands)`: everybody, wild or ours, is the same `Mon`; `w.ev` = what happened, for the picture), `ai.ts` (allies' four orders, wild ones by temper and herd), `testset.ts` (`PICKS`, `people`). Picture `ui/components/maze2/`: `scene.ts` (`Maze2Scene extends SceneHd`; bodies = the 3D models, hook `extra` of hd.ts),
  `landmesh.ts` (a land's mesh made as it is entered; a tree of a wood with open ground right north of it becomes a bush: nobody may vanish behind it), `air.ts` (quads, motes and ground marks in the 3D space), `sheet.ts` (pixelfx frames baked into one texture as needed), `fx.ts` (events → effects), `look.ts` (a type's look), `Play.tsx` (hands, HUD). Things:
  `node tools/maze2/kit.mjs` → `scenes/hd/maze2_kit_2.bin`. `?e2e`: `window.__ptMaze2` {w, s, hold(true), run(seconds, ai?, hand?)} = the clock by hand for pictures of a moment. Tests `tests/maze2.test.ts`.
  영웅별 숙련 기록 (owner's pick 22, 2026-12): `game/games/maze/records.ts`: `meta.maze.by[<line>]` {runs, wins, duo 'count', was (wins from before the records), room, top, deep 'max', t 'min', fin 'set'}; `noteStart` / `noteHeroRoom` / `noteHeroWin`; a run counts
  once by its id (`inId` / `outId`, 'newer'), also after a reload and in the room (each player's own hero); `backfillHeroes` in migrate, `trimHeroes` in `compactSave`. Shown on the hero picker and as `MazeDex`'s tab 「숙련 기록」. No stat rewards. Tests `tests/mazeRecords.test.ts`.
  Weak heroes / 주얼 measured in `docs/maze-hero-balance.md`; its proposals were taken over on 2026-12-29 (owner's call; stat moves cd 11 s / `UP_SECS` 10 / `UP_ATK` 24%, two sets changed, weak 주얼 raised, 별가루 lowered, 혹한 / 강철 공명 made anew). Eevee (owner's call, 2026-12-30): on evolving it learns the partner Eevee's move of that type (`run.ts` `learnPartner`, `moves.ts`: into a free place, else over its weakest but the first); its starting sets stay. The starting SET matters
  more than the hero. The picker tells what a set is like: `maze/guide.ts` `guideOf(line)` (reach and style read off the moves, ease 0-2 from `data/mazeguide.json` = the casual bot's measured runs); a new set needs its line there (a test checks).
  A 최종 보스 and what it sets up are never flinched (`engine.ts` `breakOff` asks `f.mem.ext`; its attacks belong to the brain).
  최종 보스 (owner's call, 2026-12, the plan's 4단계): after the last zone's 우두머리 one door (`Gate.kind` 'final') leads to room `final:<sp>` = one of ALL 130 전설급 of the boss fights (`maze/final.ts` `finalOf(run id, 난이도)`; `FINAL_TIERS` by tags: 난이도 0-1 = 준전설 · 울트라비스트 · 패러독스 · 희귀 개체 (80), 2-3 = + 환상 (23), 4-5 = + 초전설 (27)); beating it is what wins a run (`FINAL_PAY`, `meta.maze.finals` 'set', achievement maze-finals). The boss is NOT written again: the real legend `Fight` runs as its brain (`brain`, `brainStep()` = boss + things + hazards, no trainer; `bigK` 0.3 = the great attack comes sooner, a fight here is half as long; host only; the scripts come with `loadFinals()` = a lazy `legend/index`), and `Final.step(world)` keeps the two in step every tick. The room lives in LEGEND coordinates (rooms.ts `roomOf('final:..')` = an ellipse with its middle at (0,0): `Field.ox` / `oy`), so the brain's hazards ARE the room's (`Mz.fin` = drawn as in the boss fights, `Mz.ext` = the brain moves it, the room only judges whom it hits), the boss is a maze foe with `mem.ext` (no maze AI; its HP → `b.hp` → phases at 2/3 and 1/3; `Final.takes` = ward / shell / `EXPOSED` 1.5), what it sets up and its copies are `ext` foes (`standDef`), and `World.arena` = the ground's plain state for the hero's physics (edge, shrinking, wind, heavy, water), the scene and the guest (snapshot `ar`; `zx` = where the attacks are that a guest cannot work out; the guest's boss def is `defsOf(r)[arena.sp]` whatever form it has taken). In that room the hero is as hard to hit as the boss fights' trainer, for whom the attacks were made and tried (`ROLL_CD_FINAL` 0.5, `FINAL_SAFE` 0.33, `FINAL_INV` 1.1 / a tick 0.45, `FINAL_BODY` 6; said in the HOWTO). Strength = `FINAL_HP` / `FINAL_POW` x the legend `TUNE` damage factor (`finalSting`) x `finaltune.json` [HP, damage] a boss, made by `MAZEFTUNE=<out.json> [SP=a,b] [N=5] [ROUNDS=3] npx vitest run tests/mazeFinal.test.ts -t tune` (difficulty 0, all 130: a careful bot wins 99% in ~95 s losing about a quarter of its HP, a casual one 80% losing half; the damage factor is 1 at most so that no single hit grows huge) and checked by `MAZEFINAL=1 [CASUAL=1] [DUO=1] [ASC=n] [SP=..] ... -t measure`. The boss fights' own bot does WORSE here than the maze's (tried): those fights are built to be worn through with heals, so here a hit is small instead. A new legend boss is a 최종 보스 by itself: give it its factors with the tune run. Scene: `MazeScene` draws the legend place picture, liquid and props, the boss / copies / things, ward, shell, night and weather from `arena`, and runs the base `Scene`'s looks for `fin` hazards. Tests `tests/mazeFinal.test.ts` (all 130 fight without an error, the run's end, two players over a wire).
  레이드 (owner's plan, 2026-12-29; design sheet v3): four trainers against one boss, real time, bots in the free seats. `game/raid/` (pure, seeded): `fight.ts` (`Raid extends Fight<RaidCrew>`: the boss fight's own engine with four crews, `g.w` = whose turn it is to be
  `hero` / `mon`; shell at 2/3 and 1/3, cheers that charge (`CHARGE_*`, no uses; owner's call, 2026-12-31), a fallen trainer is up again after 20 s (+5 s each time; x`HELP_K` 3 sooner with a mate within `HELP_R`); Pokemon get strength back (owner's call, 2027-01-01, `docs/raid-heal-plan.md`): in the ball `REST_RATE` 1% a second up to `REST_TO` 60%, a healing cheer `CHEER_MON` 25% for everyone's that is out, and with all three fallen (`out`, `wait`) the one that suits the boss best is `back` at half HP after `BACK_T` 20 s (+10 each time, every healing cheer `BACK_CUT` 8 s sooner); lost = all four out at one moment; whoever is left charges, hits and cracks the shell harder (`LEFT_*`, by how many still have Pokemon), who has none left goes on cheering (`OUT_CHARGE`); 8 minutes; one hit takes 45 of a trainer's 100 at most; 강적 aims at 2 → 3 → 4 people), `bots.ts`, `stars.ts` (last forms only: 3 / 4 by base stats, 5 = 535 up, starters and
  the popular ones, 6 / 7 = 전설급; 5 and up always 강적; `RAID_KINDS` 620), `bosses.ts` (전설급 = the boss fights' own; `CRAFTED` five-star ones by hand in `bosses/five*.ts`; the rest = `common.ts`, put together from what a species is and learns with `parts.ts`), `tune.json` ([HP, damage] a boss),
  `dens.ts` (20 `ZONES` = every outdoor place, a den each: `DEN_AT`; opens every 30 min for 15, staggered; `denOf(zone, epoch)` = a pure function of the clock, the same for everybody; `STAR_SHARE` 45 / 28 / 17 / 8 / 2), `score.ts` (score → 프레미어볼 6-12, damage share → luck x1-2), `reward.ts` (`meta.raid`:
  `won` / `by` counts, `claim` = the catch chance kept until its balls are thrown, `last` = settled once; `BALL_RATE` so that six average balls = 50 / 40 / 30 / 20 / 10%), `wins.ts` (apart, or achievements.ts makes a load cycle). A shiny is the HOST's odds, fixed per host and opening, the same for all four; the first shiny one is
  caught for sure. No limit on tries, no alerts by star. Legends roam the outdoors a tenth as often (`TIER_SHARE.legend` 0.0002); 코라이돈 / 미라이돈 / 테라파고스 ONLY in raids; the six roamers and the paradox shares as before.
  Online: `net.ts` (`Net`, pure): one device (`boss`) works out the boss, its attacks and the bots, every trainer's own device moves and judges that trainer; 15 messages a second (~9 KB/s); silent = a bot plays on (`BOT_MS`), the boss's device silent = the next takes over (`term`), back = your own seat again.
  `room.ts` = the lobby's rules (kind 'raid', tag 'rd'; `ui/multi/raid.ts`, `ui/screens/RaidRoom.tsx` 'raidroom'); the town hears of open lobbies by the presence message `raid` (`ui/raidCalls.ts`), the den's talk offers to join. `party.ts`: a host who comes back from a reload asks the others for the state first (`<tag>-ask` / `-keep`).
  Screens: `ui/screens/Raid.tsx` (alone; practice from the 전설 연구가), `ui/components/raid/` (`Play.tsx`, `scene.ts` on the boss fights' `Scene`, `End.tsx`); controls = `ui/components/legend/controls.ts`, shared with 전설 보스전. Ground x1.5: `WIDE=1 sh tools/legendplaces/all.sh` → `public/raid/places`; big sheets
  `python3 -I tools/legend.py --raid` → `public/raid/mons`; dens = prefabs `tools/pixtown/prefabs/den.mjs`, the light pillar with its silhouette `ui/scene/denLight.ts`. A new outdoor place needs a `DEN_AT` (tests/dens.test.ts checks its cells) and a ground. A new Pokemon: nothing by hand but its strength:
  `RAIDTUNE=<out.json> SP=<a,b> N=16 [PART=i/n] [FINE=1 = small steps from the numbers there are] npx vitest run tests/raid.test.ts -t tune` (all 758 set again for the charged cheers on 2026-12-31; look at single kinds too, not only at the averages: five of them had never been beaten; and again on 2027-01-01 for the healing; aim with three bots, owner's call: ordinary 3-4 stars ~84%, 강적 of 5 / 6 / 7 stars 65 / 55 / 45%, two to four minutes; about an hour with four parts side by side), `RAIDBAL=1` = win rates by stars, `RAIDALL=1` = every attack of every one can be got through. Tests `raid`, `raidNet`, `raidRoom`, `dens`. `?e2e`: `window.__ptRaid`, `__ptCorner.raid({ sp, ground, hard, shiny, den })`, `.den()`.
  The fight's screen (owner's call, 2026-12-31; raid and 전설 보스전 alike): `ui/components/legend/Dock.tsx` + `dock.css` = everything of mine in one dock at the foot (`Scene.foot` = how much of the picture lies under it), the boss on top, the banner of its attack with whom it is after; warnings are ONE look (`patch.ts` warn: red fill, white rim),
  the ground is darkened, my trainer has a marker and an HP bar. A giant needs `zoom` 1.6 and `lean` 0.8 (`Pad.tsx` `layOut`) or it stands outside the picture. A den's silhouette = the kind's own 3D model (`denLight.ts`). Look: `?e2e` `__ptCorner.raid(...)` with three box Pokemon.
  레이드 2차 (owner's sheet, 2026-12-30): `second.ts` = Mega raids (`MEGA_OF`, all 105 Megas of the game since 2026-12-31, 원시회귀 included (`isPrimal`: other words); stars = 5, or the legend's own 6-7; Mega Evolves as its first shell goes up, `bosses/megas.ts` + `megasMore.ts`; may leave its stone) and Gigantamax raids (`GMAX_OF`, 33; stands at the far edge, takes the whole ground, `bosses/gmax.ts`; the caught one can Gigantamax), each
  `MEGA_SHARE` / `GMAX_SHARE` 6% of the openings, always 강적; a boss is named by its form, `baseOf` = whom one catches; in a Gigantamax raid the trainers' own Pokemon can Dynamax once (`fight.ts`). Devices that show no bodies need a sheet: whoever the collection has
  none of (63) gets one drawn from its 3D body: `node tools/pokemodels/raidsheet.mjs <i/n> all`, then `... index` (again after `legend.py --raid`, which empties the folder). A new Mega = `MEGA_OF`, its own attack in `megasMore.ts`, `raidsheet.mjs`, its strength (`RAIDTUNE`), a got-through run. `tools/raidmegas.py` = the older way (the owner's Gemini sheets).
  Which way a body looks: `monFight.ts` turns a fight's angle into monBody's heading (`face - π/2`; it was mirrored left to right until 2026-12-31, `tests/monFight.test.ts` holds it). 포모나 forms are all five-star
  강적 with attacks of their own (`bosses/fivePomona.ts`). A raid somebody has beaten is gone for everybody not fighting it until the den opens next (owner's rule): `cleared.ts` (what this page knows), `ui/raidSync.ts` (server `/raid`, table `raid_clears`; town message `raid-gone`), offline `meta.raid.gone`. Bots swap to
  whoever has a move ready instead of waiting (`bots.ts`); strengths in `tune.json` were made again for that.
  포켓몬 오토배틀 (2026-12 remake, owner's call: the rule skeleton of 명일방주 위수 협의; 게임기 game 'auto'; the first game of eight trainers is gone, its achievements `auto-win` / `auto-ultra` are `legacy`). No other trainers and no
  seasons: one game = 12 rounds of foes (+ a hidden 13th) on one of four fields, with nine types drawn for that game (`typesInPlay`) and a pool of 54 kinds (`drawPool`). Rules `game/games/auto/` (pure, seeded; `index.ts` re-exports all but the bot):
  `game.ts` (`Auto` v3 and every rule: 준비 = shop by 가게 등급 Ⅰ-Ⅵ with odds by Pokemon grade `ODDS`, funds `fundsOf` gone when the fight starts, bench 10 / field 8 / bag 5, three of a kind = 승급 + a free pick of three, picks `Pick` plan / promo / card / gift;
  `beginFight` → `settle(g, result)` = HP lost by what got through (`LEAK` 1 / 3 / 12, `LEAK_CAP` 10 outside 우두머리 rounds), TP `PAY` x `payMult(level)`; `hiddenOpen`; records `noteAuto`, kept game `cleanAuto`), `roster.ts` (NO second roster: the rows are the
  shared battle's `MON_LIST`; mine are only grade by base stat rank `GRADE_SHARE`, 표식 `MARKS`, copies `COPIES`), `bonds.ts` (유대: 18 types + 8 포지션 + 표식; steps `stepsFor` 3 · 6 or 2 · 4 by how many kinds the game's pool has; each has a 축적 rule
  `grow`, value = base + per 축적 up to a cap), `effects.ts` (`memberK` = everything a 유대 / 도구 / 작전 adds, as the numbers `K` the shared battle reads), `items.ts` (23 도구, two of a basic one = 강화), `plans.ts` (작전: 7 for any game + a 전문가 per
  type in play, three shapes), `cards.ts` (사건 카드 before rounds 3 / 7 / 10), `fields.ts` (four fields from `data/automaps.json`: the core's meadow + three of our own; cells AND pictures come from `tools/autoplaces/maps.mjs` → `sh tools/autoplaces/all.sh`, which runs the tower defense's painter `tools/tdplaces/build.mjs` over them into `public/front/auto`), `waves.ts` (`ROUND` kinds and limits, `drawFoes` from the core's `FOES`, `waveOf`: points a round, foe HP / attack by round
  and level, a long road = more time and more foes `WALK_SECS` / `WALK_MORE`), `arena.ts` = the ONE seam to the battle shared with the tower defense remake (`game/games/front/`, the other remake's: never edited here; what it lacks for this game is
  listed in `docs/auto-core-needs.md` and worked round in arena.ts), `bot.ts` (`playAuto` careful / casual / random; the screen's 「자동 배치」 = `autoLay`, facing = `faceFor`). Screen `ui/components/games/AutoBattle.tsx` (menu with ten levels → 작전 pick →
  준비 / 전투 / 정산; `?e2e`: `window.__ptAuto`. Controls (2026-12 pass): a shop card clicked = to the bench, dragged onto a cell / bench place = bought and set there (`doBuy(i, to)`); while anything is held the cells it may stand on are lit and its reach previewed (`FieldView` drag / `cur` / `hover` / `peek` → `hintOf`), a held Pokemon or tool shows the 팔기 zone over the shop cards (`.au-sell`, the only `data-drop="sell"`); Esc / right click = put back what is held, then let go of what is chosen (`cancel`; only then the window's own Esc); every 준비 action goes through `run(fn)` = kept for 「되돌리기」 (Z, `hist`: whole-game JSON) unless `g.rng` moved (a draw was shown: then the history is emptied); pressed twice = bench Pokemon to `bestCell`, field Pokemon to the bench; the start asks for a second press when funds or free places are left (`warnOf`, `sure`); keys 1-6 R F L G Z Space, keyboard only: Tab (choose), Enter (옮기기: arrows move the cell `cur`, Enter sets down), arrows = facing, Q turn, B bench, E sell, T tool; in a fight Space = pause, V speed, N = 결과만 보기 (`skip`: the fight stepped to its end, no rule changed), a click only looks; the 정산 window says who got through and what it cost (`Lost`, from the fight's `leak` events) + `ui/components/auto/` (`Field.tsx` = the field: the shared battle's own scene `ui/components/front/scene.ts` `FrontScene`, the tower defense's, over the field's picture; between two fights the board is a battle that is never stepped, arena.ts `still`; only 승급 stars, item pips,
  the way the foes will come and the buying / promoting bursts are drawn there, on a thin canvas over the scene; `parts.tsx`, `auto.css` `au-*`). Only the fight itself has no 닫기 (`useSeat`); the game is kept per device after every step (`pt:auto:<account>:<slot>`; a fight begun restarts from its seed after a reload) and paid at its end (`payRound`).
  `meta.auto`: best {level: rounds} 'max', clears / plans {key: n} 'count', dex 'set' (유대 도감 = `DEX_ALL` steps woken), hidden / plays 'count', top 'max' (levels open one past it); `compactSave` drops the first game's `wins` and grade keys.
  The first game's file `game/games/autobattle.ts` is gone (nothing reads it since the tower defense remake). 빠른 판: `Auto.quick` = six rounds (`waves.ts` `QUICK`, `QUICK_BOSS`; funds / `QUICK_FALL` / `QUICK_GROW` in `game.ts`), records `meta.auto.quick`, opens no level. 협동 (two friends, one road and one HP): `auto/coop.ts` = pure rules (`DuoState` phases
  lobby / plan / prep / fight / end, `duoStep` / `duoTick`, `cleanBoard` checks a `Board`, `duoFight(st)` = the same fight on both devices); each player's own `Auto` has `duo` (the friend's units `mate`, keys + `DUO_KEY`); `ui/multi/auto.ts` (room kind 'auto', tag 'ad'; `hand` = my game, kept per device
  `pt:auto2:<account>`, `payHand` pays once, `settleOldDuo` pays a run never seen to its end) + `ui/screens/AutoRoom.tsx` (screen 'autoroom'). Levers `CREW`, `DUO_FIELD` 5 / `DUO_ALONE` 7, `DUO_PAY` 0.85, `HIDDEN_STACKS_DUO` 210; `DUOBAL=1 [N] [CASUAL|MIX] [LEVEL] [QUICK] [LEAVE] npx vitest run
  tests/autobattle.test.ts -t "협동 balance"`. Records `meta.auto.duo`. Tests `tests/autoCoop.test.ts`. After a drop the pointer sets the facing (`turn`), a held 도구 is dragged off to the bag or another Pokemon (`handOver`). Not built: battle-wide devices. Balance (`docs/auto-balance.md`): `AUTOBAL=1 [N=..]
  [CASUAL=1 | RANDOM=1] [LEVEL=..] [PLAN=..] npx vitest run tests/autobattle.test.ts -t balance` (careful ~65% at level 1, casual ~15%; it prints maps, 작전 and 유대, check that none stands out). After a new `front core` roster / foe list: run the tests
  (a species named in them may be gone) and the balance again. Tests `tests/autobattle.test.ts`.
  Online 피카츄 배구 / 친구 카드 테이블: see the Game Corner notes above. Online blackjack actions carry the hand index and card
  count they were pressed on (`ct-act` `h` / `k`); the host drops stale ones, so a double click never hits twice.
  Town movement rules (2026-12 audit): no diagonal steps anywhere (owner's call: `Town` `tryStepV` walks the facing direction only; the stick takes its stronger axis, two held keys the latest); walking on into a wandering Pokemon or person for `PUSH_MS` (450 ms) swaps places with it (a single bump still stops; not pond Pokemon or ones with `onTouch`);
  held keys walk on round corners without the turn-in-place stop; nothing moves while any `.overlay` window is open; `travelTo`
  waits (250 ms tries) while a trip / warp is busy instead of dropping a paid taxi; the follower is made again whenever a map with
  one is shown (after the farm taxi). An obstacle's hidden Pokemon is stored with its kind (`<id>:w:<species>`); a visitor's
  우두머리 status is decided by the sandwich active when it arrived. Tests `tests/batch14.test.ts`.
  등반 이벤트 방 (`events.ts` `ROOMS`): augtrader / crossroad (augment climbs only, `EventDef.when`), riddle (3 type questions from
  `riddleOf(run.rng)`; labels may be functions: render with `choiceLabel`), fallentrainer, dojo, sealedchest, memoryspring.
  PC keys: 마이 하우스's E is keymap action `bag` = 관리 모드 (Settings 「키 바꾸기」); `<Kbd act="..." />` shows the bound key.
  Climb: `ClimbBanner.tsx` (floor sign, stage clear band), route preview (`game/route.ts`, `MapView` `RouteCard`).
  Town: interaction icons (`Town` facing hint, `hint: 'check'`), dialogue auto
  (`settings.talkAuto`), `game/daylight.ts` sky tint, `ui/footsteps.ts` (synth, `settings.footsteps`),
  badges (`settings.badges`). Shared team presets `game/presets.ts` (`meta.teamPresets`, trimmed per
  picker with `allow`). Right click = Esc and wheel → sideways rows (`ui/keys.ts`). Invites join via `ui/multi/join.ts`;
  sockets reconnect with backoff + ping (`net/room.ts`), `LinkStatus` chip, rejoin offer after reload (`social.ts`).
- Battle mechanics fixes (6차): wild battles end on phazing / Teleport like the games (`game/battle/wildEscape.ts`, `-escape` →
  `escape` event + exit animation), foe knowledge survives a resume (`game/battle/known.ts`, `ControllerSave.seen`), field looks
  (Minior shell / Palafin, `game/battle/look.ts`), locked turns auto-run (`controller.ts` `autoSlots`), AI and preview share
  `calc.ts` `movePower` / `moveTypeOf`; the AI never picks a visibly useless move (`ai.ts` `sureToFail` / `statusUseless`:
  abilities, items, field, Substitute, the 운빨 versions; a style bonus never lifts a 0 score; `tests/aiUseless.test.ts`); Hidden Power is Dark everywhere (IVs are 31, `dex.ts` `moveType`).
- This game's own moves / abilities (owner's designs): `game/battle/custom.ts` adds them to the simulator data for every
  battle (dex.ts imports it first; the 운빨 mod copies the data, and its pools draw them like any other), with Korean
  names / texts (`CUSTOM_KO`), species ability slots and extra level-up moves (`CUSTOM_LEVEL_MOVES`, merged into the
  learnset table), base stat buffs (`STAT_BUFFS`) and changed originals. Owner's buffs so far (hidden abilities replaced):
  Ledian 유성권 `meteorfist` (punches use the user's Sp. Def) + 유성연타 `meteorbarrage` Lv.45 (Flying Surging Strikes);
  Delibird 산타의 자루 `santasack` (Present always 120 on a foe, always a heal on a partner; Present never misses for anyone);
  Luvdisc 러브웨이브 `lovewave` Lv.1 (Water special 70, 30% infatuation whatever the genders); Kricketune 예리한 선율
  `sharpmelody` (sound attacks always crit, x1.3; Technician moved to slot 1; SpA +20, Spe +16); Beautifly 화려한 날갯짓
  `gorgeouswings` (Bug/Flying special moves raise Speed); Dustox 맹독 비늘 `toxicscales` (Flame Body with bad poison).
  Flygon 모래정령 `sandspirit` (new hidden: Levitate via a `Pokemon#isGrounded` patch + sandstorm on entry); Mightyena
  난폭한엄니 `savagefang` (bites x2 when moving first, Fishious Rend's rule); Rapidash 불꽃질주 `flamerush` (Gale Wings for
  Fire); Flareon 작열모피 `blazingfur` (own + partners' Fire x1.3, non-Water contact damage halved, Water damage x2); Dewgong 곡예춤
  `acrobaticdance` Lv.40 (Water Dragon Dance). Third round: Simisage / Simisear / Simipour 삼불원 `simianmastery`
  (Adaptability's rule at 1.8 / 2.2, own-type moves never miss); Ariados 협각 `keenpincer` (contact on a slower foe always
  crits); Vespiquen 여왕의명령 `queenscommand` (hazard-proof via a `Pokemon#hasItem('heavydutyboots')` patch, Def / SpD x1.3
  at full HP); Probopass hidden Steelworker + 트리플유닛 `tripleunit` Lv.1 (non-contact Steel Triple Axel), Atk +20;
  Luxray 투시안광 `xrayvision` (ignores evasion, Substitute, screens; contact hits +1 Spe), Atk +10; Hitmonchan 위빙
  `weaving` (+1 evasion after each foe contact move aimed at it, Protect-stopped ones excepted; +1 Atk / Spe per dodge, read
  from the move's `-miss` log) + 뎀프시롤 `dempseyroll` Lv.1 (Focus Punch rule: +1 evasion at turn start, 125 at -3, fails if
  hit first); Gumshoos Atk +5. 모래폭풍 `sandtempest` (not a signature move: Hurricane in Ground that is also Rock, Flying Press's rule;
  sure to hit in a sandstorm, 30% accuracy -1, reaches Dig via a `dig` condition patch, wind flag): Trapinch line Lv.32, machine move
  (`CUSTOM_MACHINE_MOVES`) for the Larvitar, Nosepass, Sandygast, Cacnea, Hippopotas, Roggenrola, Silicobra lines and Sandy Shocks. Liepard 교활함 `cunning` (hidden, replaces Prankster: status moves +0.5 priority, failing
  on Dark foes like Prankster; a contact move takes the target's positive stages at `PrepareHit`, i.e. after its own checks
  and before Protect / accuracy / immunity / Substitute). Naming (owner's rule): official Korean names, no spaces in move / ability names.
  Delibird and Luvdisc stay out of the 운빨 Pokemon draw. calc.ts / ai.ts know them; anims via `battleAnim.ts` `ALIAS`.
  Test: `tests/customMoves.test.ts`.
  The owner's 신기술 구상안 (35 moves, `game/battle/newMoves.ts`, merged by custom.ts; nums 10010+): 벌레의발악, 일섬, 천둥의울림,
  정화의물방울, 파도가르기, 통찰의일격, 에어로턴, 차가운울음, 괴상한등불, 빙설의춤, 제트윙, 왕의검, 섬광탄, 스톰다이브, 은밀비행, 홍련의불꽃
  (recharge unless it KOs), 사이코점프, 큐어레인, 썬더애로, 사이코아웃, 밤의장막 (Wonder + Magic Room), 신록의폭풍, 폴라스피어 (Focus Punch
  rule), 미스틱리턴, 관통드릴, 서든이터, 타임리콜 (back to the healthiest of the last 3 turn-end states, `healthScore`: HP% + 8/stage -
  status - confusion; states in `p.m.timeLog`, noted by a `Battle#endTurn` patch for sides with a user), 서리의검, 공포가스, 기습수리검,
  고열맹독, 포레스트랩, 잡아뜯기 (item stays but is ignored for the battle: `p.m.ripped`, `rippedItem` in both ignoringItem versions),
  스텔스틸 (= Steelsurge's hazard), 매지컬멜로디. Learners are chosen by LORE, never usefulness (owner's rule, reviewed per move):
  `LEVEL` = moves that define the Pokemon, `MACHINE` = the rest (2,500 TP). Tests `tests/newMoves.test.ts` (incl. a reload fuzz).
- Named trainers PokeRogue lacks (they used class stand-ins): Showdown's sprites via `tools/sdtrainers.py` →
  `public/trainers/sd/<id>` (one-frame atlases like the heroes'), listed in `assets.ts` `SD_TRAINERS` (Silver, N, Tate & Liza,
  Hop, the Alola captains, Nanu, Hapu, and the facility bosses Palmer / Thorton / Dahlia / the four Chatelaines).
- Fan-made Megas (owner's call): `custom.ts` `FAN_MEGAS` (Mega Flygon: Bug/Dragon, Compound Eyes, by Articuno, Atk / SpA swapped to a special attacker (owner's call), 105/90/105/110/100/110 since the 2026-12 trim (was 90/90/90/130/90/130); Mega Jumpluff:
  Wind Rider, by Pokémon Azabache; stats as their authors made them) with stones Flygonite / Jumpluffite (sold like any Mega
  Stone). Sprites: `tools/fanmega.py` (from `tools/town/packs/`, shrunk to 1x) → `public/pokemon/[back/][shiny/]<330|189>-mega`
  atlases, read through `assets.ts` `LOCAL_MONS`; Flygonite's icon → `public/items/flygonite.png`, Jumpluffite borrows Venusaurite's.
  Six more for little-used Pokemon (2026-12, owner's designs, `docs/mega-ideas.md`; tests `tests/newMegas.test.ts`): `parasectmega` Grass/Ghost 기생 `parasitism` (who knocks
  it out with a move loses 1/8 a turn until it leaves: a volatile), `tropiusmega` Grass/Fairy 풍요의뿔 `hornofplenty` (1/16 a turn, 1/8 on Grassy Terrain), `whiscashmega` Water/Dragon Strong Jaw,
  `bronzongmega` Steel/Ghost 무아 `selflessness` (clears every stat change on entry, nobody's stats change while it is there: `onAnyTryBoost`; anything setting `boosts` directly must ask it, as
  타임리콜 does), `torkoalmega` Fire Steam Engine, `palossandmega` Ghost/Ground 모래굳히기 `sandhardening` (1/8 a turn in a sandstorm). Pictures: the owner's Gemini sheets (front / back: a still,
  8 idle frames, 8 gesture frames, 4x2) → `python3 tools/mega_sheets.py <folder>` (each cell read back to its own pixels, frames of another size re-read at the sheet's, feet lined up) →
  `tools/megas/<name>-mega/<side>/iN|mN.png` → `tools/fanmega.py` `SHEETS` (idle three times, then the gesture: `IDLE_HOLD` / `MOVE_HOLD` in 1/12 s; shiny = `ramps` built from the original's own palette pairs). New move 드래곤팽 `dragonchomp` (newMoves.ts; NOT `dragonfang`, that is the held item).
  Who NOT to propose for Megas (`docs/mega-ideas.md`: gimmick / cult Pokemon like Unown or Kecleon are not "minor", they are meant to be that; no Mega or similar for them).
  The owner's OWN Megas (owner's call, an exception to the PixelLab rule below): drawn new with PixelLab `generate-image-v2` (the
  original's battle sprite as subject reference + style image, the owner's concept as text; 4 drafts, the owner picks), then an idle
  loop with `animate-with-text-v3` (8 frames; frame 0 of its output drifts, so frames 1-8 are kept), the back sprite generated from the
  chosen front + the original's back sprite and animated the same way. Frames in `tools/megas/<key>/front|back/NN.png`, built by
  `tools/fanmega.py` `OWN` (shiny = palette swap there; the fan packs are optional). First: Mega Infernape `infernapemega` (Sun Wukong:
  golden circlet, flame mane, red-gold armour, staff, cloud-like smoke around its feet; Fire/Fighting, Technician,
  76/144/86/109/81/138; Infernapite 초염몽나이트, icon borrows Blazikenite's; 96 px) → `392-mega`. Mega Empoleon `empoleonmega` (Poseidon:
  trident crown, gold shoulder armour, a cape of sea water; Water/Steel, 메일스트롬 `maelstrom` (Drizzle + Speed x1.1 in any rain; x1.5 until the 2026-12 trim),
  84/131/98/126/106/85; Empoleonite 엠페르트나이트, icon borrows Swampertite's; 96 px) → `395-mega`. Mega Torterra `torterramega`
  (the Hindu world turtle, but its elephants / serpent must NOT show (owner's call): a world tree, peaks and a waterfall on the shell,
  vines; Grass/Ground, 지탱의힘 `sustainingpower` (super-effective damage x0.8 (x0.75 until the 2026-12 trim), and 1/16 max HP back after any damaging
  hit, once per move), 105/109/155/75/125/56 (was 95/119/...); Torterrite 토대부기나이트, icon borrows Venusaurite's; 112 px) → `389-mega`. The Turtwig line
  can't learn Curse (owner's call): `custom.ts` `CUSTOM_DROP_MOVES` (removed from every learnset source in `dex.ts`).
  Mega Serperior `serperiormega` (Ouroboros: coiled ring, gold crown, infinity marks; Grass, 순환의고리 `cyclering` (a stat its OWN move
  lowered rises by 1.5x the drop rounded up (2x until the 2026-12 trim) at the end of the next turn, pending in `p.m.cycle`; foes' drops don't count; heals 1/5 (was 1/3) of each hit's
  damage), 75/80/125/120/128/100 (was 75/70/125/130/...); Serperiorite 샤로다나이트, icon borrows Sceptilite's; 112 px) → `497-mega`. Mega Samurott `samurottmega`
  (Roland: four legs, NO arms (owner's call), its horn is the holy sword Durandal, steel armour and a cape; Water/Steel, 뒤랑달 `durandal`
  (slicing x1.2, was x1.3; foes can't lower its stats (Clear Body's rule, breakable); its own moves' drops happen since the 2026-12 trim), 95/140/110/90/93/100;
  Samurottite 대검귀나이트, icon borrows Galladite's; 112 px) → `503-mega`. The Oshawott line buys Aqua Cutter / Sacred Sword (King Sword
  via `newMoves.ts`; Hisuian Samurott gets none of them).
- 포모나 regional forms (the owner's 리전폼 구상안, region 포모나; first: Musharna 포모나 폼): `game/battle/regionForms.ts`
  (`REGION_FORMS`, re-exported by custom.ts so it runs after champions.ts): species data (`<base>pomona`, forme `Pomona`,
  `FORME_KO`), learnset edits (`drop` / `level` at Lv.1 / `machine`, built in `dex.ts`), evolutions (Munna + Moon Stone
  only at night: `EvoOption.night` / `faints`, `daylight.ts` `isNight`, `bag.ts`). Region forms are in `ALL_SPECIES` (scout,
  facilities, climb, quiz...), but not in the dex list. They are met outdoors too (owner's call, 2026-12: `townLife.ts` WILD's 포모나 group: each where its lore puts it, 'rare' x2; Lucario as a legend in 고대 유적, boss fight first); a new form gets a line there (a test checks). Musharna-Pomona: Ghost/Fire, 저주받은바디 / 둔감 / 부유, signature
  공포가스 (Terror Gas). Starmie-Pomona: Dark/Psychic shuriken, 의태 / 변색 / 변환자재, signature 기습수리검 (Throw Shuriken);
  Staryu + Water Stone once it has fainted 10 times (`Mon.faints`, counted by `run.ts` `afterBattle` for Pokemon that fought
  and are down at the end; `dex.ts` `evoConditionMet` / `evoConditionText`, used by bag, box and dex). Noctowl-Pomona:
  Grass/Fairy forest druid, 날카로운눈 / 수확 / 그래스메이커, signature 포레스트랩 (Forestrap); Hoothoot + Leaf Stone.
  Mightyena-Pomona: Psychic/Ice (polar radiation), 매직미러 / 우격다짐 / 무아지경; Poochyena + Dawn Stone at night; Lv.1
  서리광격 `frostfrenzy` (owner's design, custom.ts: Ice physical 75 / 100, contact, 20% Def -1; while the user is confused:
  x2, no self-hit that turn (a wrapped `Conditions.confusion.onBeforeMove`) and in doubles a random foe (`onModifyTarget`);
  `calc.ts` knows it; machine for Sneasel / Weavile / Cubchoo / Beartic / Crabrawler / Galarian Darumaka and Darmanitan /
  Glastrier; pixelfx effect). Toxicroak-Pomona: Poison (swamp venom fired at high heat and pressure), 독사슬 / 부식 / 적응력;
  Croagunk + Dawn Stone; signature 고열맹독 (Hot Toxic) at Lv.1, its fighting moves dropped (Focus Blast stays). Dragalge-Pomona:
  Dragon/Fire (its poison drained away in clean water, heat took its place), 불꽃몸 / 적응력; Skrelp + Fire Stone (owner's call);
  고열맹독 at Lv.1 (the original Dragalge must NOT learn it), poison moves and snow weather dropped, sea moves kept.
  Tsareena-Pomona: Grass/Fairy (wears picked-up human jewellery), 여왕의위엄 / 페어리스킨 / 여왕의광채 `queenlyradiance` (owner's
  design, custom.ts: beside a partner that lacks it, foes can't CHOOSE it as a single target (`Side#chooseMove` +
  `Battle#validTargetLoc` patch, `queenShielded`; Stalwart / Propeller Tail can't either; spread moves, moves chosen before the
  partner came and the sim's own retargeting still hit it); others can't take or destroy its item (Sticky Hold's rule), its own
  berries are used as usual; AI (`ai.ts`) skips it, and the target picker reads `SideRequest.noTarget` (made by the host's
  `controller.requestFor`, so remote players' pickers leave it out too)); Steenee levelling up with
  friendship 220+ knowing a Fairy move (`EvoOption.friendship` / `moveType`, `mon.ts` gainExp); signature 퀸즈힐 `queensheels`
  (Fairy physical 70 / 100, contact, always crits) learnt on evolving (`RegionForm.evoMoves` = level 0; Trop Kick stays).
  Swanna-Pomona: Water/Fairy (groomed for people, no longer flies), 미스트메이커 / 페어리오라; Ducklett by friendship 220 knowing a
  Fairy move; 매지컬멜로디 learnt on evolving; flying attacks / Fly / Tailwind dropped; its battle sprite plays only the original's
  idle breathing (the wing-spreading part is cut). Dustox-Pomona: Poison/Ice polar moth, 아이스바디 / 인분 / 얼음인분;
  Cascoon + Ice Stone (owner's call); 빙설의춤 at Lv.1, sun moves dropped. Lucario-Pomona: Ground/Ghost Anubis, 떠도는영혼 / 미라 / 파수견;
  Riolu traded holding a Reaper Cloth (`RegionForm.evo.trade`: the bag's 연결의끈, the box's TP evolution); a rare class (`RegionForm.rare`:
  `passives.ts` `passivePrice`, scout `SPECIAL_FORMS`); signature 결전대비 `finalstand` learnt on evolving (owner's design, custom.ts:
  Ground status, PP 1, priority -1, first turn out only, costs 1/4 max HP (fails at 1/4 or less) for +2 Atk / Def / SpA / SpD; AI
  `sureToFail` knows it; pixelfx effect); Shadow Bone is no longer "Past" (it learns it; Alolan Marowak too); aura and steel moves dropped. Aurorus-Pomona: Ice/Water (lived in water and escaped extinction), 프리즈스킨 / 잔비;
  Amaura + Water Stone (owner's call; not a rare class); 큐어레인 at Lv.1, rock attacks dropped; a single still frame like the original. Sprites: PixelLab `edit-animation-v2` on the original's own animation frames + `interpolation-v2`
  in-betweens (`tools/regionforms/<mon>/front|back/*.png`; PixelLab edit-images-v2 takes at most 8 frames at 80 px, 3 at 100 px), or for an idle-and-gesture animation (Noctowl, Mightyena) every unique
  original frame edited (`edit_with_reference` on one chosen frame keeps the batches alike) and played in the original order
  (`seq.json`); shiny = palette swap; `python3 tools/regionforms.py` →
  `public/pokemon/[back/][shiny/]<518|121|164|262|454|691|763|581|269|448|699>-pomona` atlases (`assets.ts` `LOCAL_MONS`) and the town follower (`<form>/follow.png` = the base follower's frames recoloured
  with PixelLab edit-images-v2 at 2x → `public/town/follow/<id>.png` + `index.json`; re-run it after `followers.py`).
  Test `tests/regionForms.test.ts`.
- Pokemon Champions (owner's call: always its latest balance): `game/battle/champions.ts` (imported first by `custom.ts`)
  merges Showdown's `data/mods/champions/` (copied into `battle/champions/*.ts`; refresh them on a new patch) into the base
  data: move / ability / item / status changes (para 1/8, sleep 2-3, freeze max 3 turns), but entries Champions marks
  "Past" stay usable (owner's call), and the 49 new Mega Evolutions (Z-A, its DLC, Champions) + their stones are enabled
  (`NEW_MEGAS`). Also there: abilities this sim version lacks (Aura Guard 파동의방호, Special Order 특상), the
  9 new Megas whose abilities it still had as placeholders (`MEGA_ABILITIES`), Rage Fist's count reset on leaving the field,
  and Z-A's Mega Zygarde (after Power Construct) turning Core Enforcer into Nihil Light. Not ported: Champions' PP rules.
  New Megas are `battleOnly` and `isMega` (patched: this sim version missed both for the Mega-Z forms; `ui/save.ts` `unMega`
  turns a stray kept one back), new stones get the official description text (`dex.ts` `megaStoneDesc`).
  Changed descriptions: `custom.ts` `CUSTOM_MOVE_DESC_OVERRIDE` / `CUSTOM_ABILITY_DESC_OVERRIDE`. Tests: `tests/champions.test.ts`,
  fuzz `tests/fuzzChampions.test.ts` (every new Mega and new / changed ability).
- New-look maps (owner's call, 2026-12: every map, room and 마이 하우스 goes this way; drawn with the pixelfx toolkit, never Emerald's tiles; NOT deployed until the owner says so): a map whose JSON has `scene`
  (a mark; the file is `public/scenes/<key with / as _>.bin`, per season `_<season>.bin`) is drawn by `client/src/ui/scene/scene3.ts` under one tilted WebGL camera (`TILT` 42° = the lowest tilt, owner's choice): what
  stands keeps its full height, a row of ground is 10.7 px on the screen. `Town.tsx` draws people, Pokemon and spots into it as stands, soil and mats on the floor (`onFloor`). Maps without a scene keep the old two
  layers (none is left but the climb's and old ones nobody visits).
  `tools/pixtown/`: `city.mjs` + `plan.mjs` + `houses.mjs` / `facade.mjs` / `fronts.mjs` / `market.mjs` = 타워 광장 (buildings as solids exactly as big as their cells); every other outdoor place, cave and sea floor =
  `places/<name>.mjs` (run it: `node tools/pixtown/places/<name>.mjs`): the plan is sketched with `design.mjs` `Sketch` (brushes, levels `s.z`, `ramp` = a slope, `way(x, y, to, id, dir)`: `id` = the warp's place in the
  TARGET map's list, a test checks; `finish()` shuts rims, cells hidden behind higher ground and what can't be reached) and `land.mjs` `land(name, theme)` writes the map JSON (walk, grass, water, warps, signs, spawn),
  the scene, the named spots the game reads (`src/data/spots.json`) and, for a region key, its entry in `region/asdal/index.json` (name, outdoor, npcs, signs: a place with people or signs passes them through
  `json()`, or they are wiped). Theme: `of` / `mat` (materials by level, soft joins), `put`, `cliff`, `after(S)` (`S.put` pictures, `S.lights`, `S.fx` = smoke steam ash fog magic spray spark flame glint bubble drip),
  `under` (sea floor), `dim` / `lit` (dark places), `bank`, `beyond`, `view` (a number or [west, north, east, south] cells shown beyond the plan). `chars.mjs` = the day's obstacles in each country's look.
  Six rooms were laid out anew for what the game does in them (owner's call, 2026-12: not Emerald's rooms redrawn; only the door warp and the arrival cell = `exits[0]` one up had to stay), cells as in
  `TownLobby.tsx` / `quickSpots.ts` / `townLife.ts`: `towerlobby` 27x15 (door 12-14,14; the gate's alcove x11-15 with the climb attendant (13,3) behind a lectern (12-14,4), box PCs on the alcove wall
  `pcs` (11,1) / (15,1); long desks row 4 with the attendants shut in behind: 타워 · 하우스 (3,3), 팩토리 · 룰렛 (7,3), 운빨 · 토너먼트 (19,3), 스카우트 (23,3), stood before at row 5 on brass plates;
  lounge west (sofa 2-4,8, table 3-4,10), 전설 연구가 (20,9) before his console (19-20,8) and dais (22-23,8-9)); `mart` 13x10 (door 5-7,9; four gondolas x1-2 / 4-5 / 7-8 / 10-11 rows 4-6, the till's L of
  counter (10,7-9) + (11-12,7), clerk (11,8) served from (9,8)); `house1` 13x10 (researcher (6,3) before the survey screen, quiz desk (10-11,5) with the assistant (10,4) served from (10,6), cases (3-4,6) /
  (8-9,5), bench (1-2,4)); `bikeshop` 13x10 (owner (10,2) behind the counter (8-12,3), the two models on stages (1-2,5) / (4-5,5), parked row x11-12 rows 5-8, bench (0-1,2)); `asdal/smithy` 13x10 with
  side walls (door (6,9); 투발 장인 (6,4) spoken to ACROSS the anvil (6,5) from (6,6): `ahead()` reaches over one blocked cell, so a thing between you and a person must have no sign of its own; tub (5,5),
  rack (7,5), furnace (1-2,2), forge (8-10,3-4), 의뢰 게시판 on the wall = signs at (4,1) / (5,1), bench (1-4,8), grindstone (8,8)); `asdal/fishhouse` 13x10 (owner (6,2) behind the counter (3-9,3), tank
  (11-12,2), tackle table (1-2,6-7), rowboat (8-10,6)). Nothing free on a floor is taller than a counter (~22 px) unless the cells north of it are shut. A sign for a thing hung on the north wall is
  written at the wall cell (y = 1) the player faces. Plaza doors: `pack.mjs` cuts a door's leaves from the FRONTMOST wall face that fits (the tower's porch stands before the hall's wall), and whoever
  goes in through a door stays before the house front to the last (`Town.tsx` stand `dy` / `lift` while `state.door`).
  Rooms = `indoor.mjs` + `rooms/<name>.mjs` (`node tools/pixtown/rooms/<name>.mjs`; 타워 로비, 프렌들리숍, 도감 연구소, 자전거 가게, 게임코너, 타워 대장간, 낚시의 집, 온실, 마이 하우스's four rooms): `room(rows, exits, to, id)` keeps the
  cells the game already knows (same size, walk cells, counters, machines, exits as before: everything in `TownLobby.tsx`, `quickSpots.ts`, `townLife.ts` is written by cell; the build fails when a walkable cell
  changes; `_` = floor shut in behind a counter), walls rise at the north and the sides only, everything in the room is drawn for that room with the kit's pieces (`stand1` on a cell, `hang` on the north wall, 4 px
  before its foot). A table several rows deep is drawn 10.7 px a row or as a piece a row (a tall picture stands like a board and hides whoever is behind it). `Town.tsx` zooms a tilted room counting its walls.
  마이 하우스's rooms (`rooms/house.mjs` + `home_cabin` / `home_1f` (`up` = `home_1f2`) / `home_2f`; all of them and their variants: `sh tools/pixtown/rooms/house.sh`): the player's 바닥 · 벽지 still work.
  A wallpaper = the room drawn once more (`node rooms/<room>.mjs w<i>` → `public/scenes/<key>_w<i>.bin`, the map file's `variants`; `scene3.ts` `variantName` / `sceneIsOf`, `Town` shows it once it is in); a floor =
  one flat picture with the room's own shadows (`land.mjs` `T.done` → `region/asdal/skins/<room>_f<i>.png`, the map file's `floors`; `Town` lays it through `S.ground`), so a room paints nothing on its plain floor
  except through `laid()` (rugs, cushions, stair treads: kept under any floor). `house.mjs` holds the 12 floors / 6 wallpapers in `homeskins.json`'s order and writes `home_skins.png` for the 꾸미기 tab's swatches.
  Furniture a player puts on a wall cell hangs on the wall's face (`Town`: stands at the wall's foot, lifted by its row). The 2층 bed takes both its cells (1,4 was open under its head).
  Things the player places are prefabs: `tools/pixtown/prefab.mjs` `prefab(id, [w, h], build, { over, anchor })` draws one thing as solids on a lot of its own (the lot's south-west corner = 0,0,0; every
  opaque pixel must pass `z <= 0.669 x (its distance to the first cell that must stay seen)`, so whoever stands behind is seen) → `public/scenes/prefab_<id>.bin` + its mark in `src/data/prefabs.json` (`saveMarks`). `prefabs/homefarm.mjs` = the farm's
  buildings (`hf_*`, below; the mill's sails turn), `prefabs/decor.mjs` = 18 garden / play pieces (`decor_g_*`; flat ones are cut into tile-sized quads by `lay`: one
  big flat quad sinks into the ground's smaller ones). A spot with `Spot.prefab` is stood by `Scene3.place(scene, x, y, flip)` at its cell (`anchor` = which column is the spot's; a turned piece is mirrored,
  lights and shadows too); a new building or drawn piece = its entry there (`tests/farmPrefabs.test.ts` checks lots and feet). Other furniture, crops and people stay the game's own sprites, stood upright
  (`Scene3.stand`); field plants are drawn at `PLANT_K` 0.8 so they sit in their soil patch. A room cell newly shut by its drawing gives back whatever stood there (`home.ts` `roomHolds` from
  `src/data/homerooms.json`, written by `rooms/homerooms.mjs`). The 건물 자리 and 꾸미기 windows draw through `ui/home/homeView.ts` `homeFrame` (the town's own engine from far away: `Scene3.begin(…, far)`,
  one snapshot + every tile's quad on the picture for pointing; without WebGL2 the old flat pictures). Rooms' cut walls: a cap as thick as a wall, then the dark outside (`indoor.mjs` `wallTop` / `floorDist`;
  `land.mjs` `cliff.skip` leaves out faces nobody sees). `?e2e`: `window.__ptCorner.manage(page)` opens 「관리 모드」, `.travel(map, at)` goes anywhere.
  Map audit rules (2026-12, owner's reports; build checks in `land.mjs`, tests `tests/warpPairs.test.ts`): (1) a way between two maps keeps its direction: where you arrive you face a way you could have walked INTO the door
  you took. A mouth in a north wall (`way(.., 'down')`) pairs with something entered walking south: a map's south edge (`'up'`: the mine `places/underground.mjs` is entered by its south tongue from the plaza's adit) or a way DOWN
  in the floor stepped into from the north ('O' cells of a `pit` material, the warp on its north row with `s.free.add`, dir `'up'`: the mine's shaft to the power plant, 대공동 중층's cleft, the ruins' hole, the sky pillar's well).
  The house's inner stairs are the only exception. (2) Nothing stands on a terrace's edge: a thing whose foot (and a few px round it) is not on one level is dropped (`gave way: rim`; hand-placed ones are listed to be moved;
  `rimOk: 1` = meant to). (3) What is built shuts its cells (`under what is built`: cells whose feet point lies in a standing solid from `T.solids`); a tower or a gate also gets `s.block` for the cells inside it.
  (4) Shallow water: map JSON `shallow` = water within four cells (theme `shallow` = how many; the wader is drawn sunk to the knees with a ripple, steps in off the bike and can't get on it there; swimmers spawn and wander ONLY in shallow cells where a map has them) of a shore on its own level (not beside a pier, not where something stands; `shallow: 0` in a theme = none: the farm, the frozen lake); never in `walk`, so
  nothing is put there. The player and the follower wade in (`Town` `blocked`; feet under water, no bike, water steps), deep water stays shut; facing water still fishes. Swimmers (`townLife.ts` `aquatic`: Water types of the
  fish / sea-creature egg groups + `SWIMMERS`) appear only on `wetTiles` (shallows and the cells beyond, `WildSpot.sea` → `habitat: 'sea'`) and stay within reach of the shallows. (5) A bridge with open ground under it
  (a deck with its own `z` over lower walkable ground: the desert's gorge): map JSON `spans` {x, y, w, h, dir, low rows, z}; `Town` `spanStep`: entering along the deck = on it, across it = under it (`Actor.low`: drawn on the
  ground below, so the deck hides you), leaving only the same way. `game/spans.ts` = its rules (`underNow`: still under it while the step out is being taken; `spanStep`, `findPath` with levels, `levelOf` for others, `pickSpan` for a click); town positions carry `low` only on a bridge's cells; tests `tests/spans.test.ts`. (6) Depth: `scene3.ts` writes 1/d depth (the coordinator's fix: long quads like a pier no longer sink under water from far away).
  Owner's rules for every map: built for its place, not swapped tile for tile; slopes, never stairs; roads, slopes and bridges join naturally; nothing stands on or beside a path, slope, bridge or door; nothing cut
  off, nobody hidden wrongly, shadows right; no scenery animals and no Pokemon as backdrop (the wandering ones are that); nothing man-made as "nature" (no snowmen); not static (leaves sway `mv`, water, smoke, light);
  no half trees; the picture and the collision agree and every door and road is reached (build checks).
  Farm buildings as rooms: `asdal/home_green` / `home_barn` / `home_mush` / `home_mill` = `rooms/home_*.mjs`; what changes with the save = pictures by `rooms/farmbits.mjs` (`chars/barn_*`, `mush_*`, `mill_*`; bodies of the same names in the HD look) stood by `ui/farm/rooms.ts`
  (test `tests/farmRoomsIn.test.ts`). `home.ts` `FARM_ROOMS`: no furniture, no floors / wallpapers. `Town` prop `haze` = damp air over a room's floor.
  `tools/pixtown/shops.mjs` = the plaza's 프렌들리숍 / 도감 연구소 / 자전거 가게 / 대장간 (each returns `{ lights, fx }`); `pack.mjs` `squeeze` = the smaller of two WebP codings (needed beyond ~2,000 colours).
  Night on outdoor maps: `game/ambient.ts` `NIGHT` (what a map has: one line for a new map) + `ui/scene/nightLife.ts` `drawNight` (light only, on `.town-lights`, only while the night lights are on; reduced motion = the still beams). NO fireflies or other animals (owner's call). The beach's lighthouse (`drawBeacon`): soft nested cones, over the water only, cut off before the camera (`scaleAt`: a point behind it has no place on the screen).
  Fog = `Town` `drawFog` (two seamless sheets of soft noise, pale by day, dim blue at night, thinner round the player; the old 64 px tile is gone).
  Wading: `Town` `wadeFx` (own effect `water/wade`, one pixel = one map pixel: big sheets shrunk to 0.2-0.3 lose their thin lines); the follower by the plaza's pond: `followerTalk.ts` `waterMood` / `petWater`. On a drawn map light on the ground / top canvas goes through `glowSheet` (light sheets are black where dark).
  Clouds seen from above (`move: 9`, the sky pillar) run out into the haze colour at the far edge: such a place needs `sky` = `haze`.
  2026-12-28 notes: `scene3.ts` depth is the usual 1/d kind (near 100, far 4000; a d-linear depth is wrong across big quads in perspective: the sea covered the middle of a jetty from some camera places); cards never share a depth (the vertex shader's `zn`: a small offset by the card's x, and a swaying tree wins against the hedge it grows in), or cards in one row fight for pixels as the
  camera moves; alpha-cut stands can't be translucent, so a swimmer's part under the waterline is tinted with the water's colour (`Town` sea / `shallow` spots). `Spot.mid` = a swimmer keeps a cell off the banks,
  `Spot.still` = one fixed frame (the taxi's Corviknight stands). The plaza fountain (`houses.mjs` `fountain`) returns its own `fx` / `lights` (falling water = kind 6 quads); the bandstand is gone (a flower bed), ponds
  have no reeds (plaza, farm). The farm smithy prefab is a shop with an open work yard (its door stays at [2,3]). 연습 대전 is gone (owner's call), its screen too: the plaza's people only talk. 작업 현황 has a
  「다시」 button per kind (`rerun.ts` `rerunPart` / `waitingPart`).
- HD look (owner's idea, 2026-12: maps as pixel 3D, people and Pokemon stay sprites; ON BY DEFAULT and deployed since 2026-12-29): every map and room (`hd.ts` `HD_MAPS`). Light and things as models, tilt 37°.
  Off = 설정 「그래픽」 평면, 가벼운 모드, `?hd=0` (`?hd=1` = the light alone, `&tilt=` to try others). `Town.tsx`: `sceneReady` waits for a map's plain AND HD files before it is shown (5 s at most, then it changes over by itself), `hdOn`, `lowerGfx` (slow machine or a lost graphics context). No graphics card behind WebGL (`guessGfx`: SwiftShader, llvmpipe..., also the deploy workflow's browser test) = the plain drawing from the start; under 12 frames a second = two steps down after about two seconds. A machine whose shaders fail falls back to the plain drawing, so BOTH files of a map must always be built. `hd.ts` `KEEP` = 4 drawings stay in memory; `__HD_MARKS__` (vite.config.ts) = a hash of each HD file, so a cached one never goes stale.
  `client/src/ui/scene/hd.ts` `SceneHd` (extends `Scene3`; lazy, loaded by `Town.tsx` `hdKit`) = sun / moon shadow map, up to 20 lamps from the scene's `lights`, windows lit at night (a texel's alpha 251 = glass, 247 = a lamp's), leaves / water / haze, ambient occlusion,
  light shafts, bloom, soft foreground and background; `hdSky.ts` = the light by the hour (it replaces `.town-tint` / `.town-lights` there). Scene files `public/scenes/hd/<key>_<1|2>.bin`: `HD=1|2 node tools/pixtown/city.mjs` or `places/forest.mjs` (writes ONLY that file; the painted
  shadows are left out). `tools/pixtown/hd/`: `mesh.mjs` (the model kit), `models.mjs` (which model stands for which picture: `nature.mjs` pictures carry `hd`, the city's furniture is known by its picture), `pack.mjs`. What has no model stays a card (grass, flowers, reeds).
  2026-12-28, owner's calls (go on with `?hd=2`; maps are LAID OUT ANEW for steps of one tile and the low camera, never only repainted; above all nothing may look open that is shut): `s.tile = true` on a sketch (`design.mjs`):
  roads by `s.road(points, width)` (straight lines and right angles, two or three cells wide), clearings by `s.room(c, x, y, w, h, cut)`, `even()` takes out walls and gaps one cell thin, the map's edge is wood but for its ways out.
  `land.mjs` (`TI`) then keeps every edge on the cells' lines, puts a bush or a boulder on each shut cell beside open ground and low stones along a terrace's rim, and runs the cliff's own rock up to both sides of a slope. The build FAILS on
  `SHUT BUT LOOKS OPEN`, `ONE CELL WIDE`, `OPEN AT THE MAP'S EDGE` and more than 12 `HIDDEN` cells (`seen.mjs` `hidden`: a walker there is covered by something nearer the camera); `city.mjs` has the same check for the plaza. `LOOSE=1` = only print.
  Buildings: `kit.mjs` `raise(p, x, y, w, h, d)` / `raiseBy(p, f)` = how many px a part of a wall's picture stands out (+) or lies back (-); `hd/relief.mjs` builds it (windows, doors, sills, bands, lanterns, roof tiles, the tower's round walls);
  `facade.mjs` does it by itself for `win` / `door` / `q.*`, anything painted by hand needs its own `raise`. Thin things: `solids.mjs` `solid(p, px)` gives a card thickness; a fence cell = `hd/mesh.mjs` `picket`.
  Water: `hd/water.mjs` codes the distance to the bank and whether it runs (theme `run: (x, y) =>`) into the ground picture's alpha (184-242), hd.ts draws foam, ripples, light on the bed, streaks; light water = one wades in, dark = shut. A material's `bed` = the colour under it.
  Waterfalls = `hd/water.mjs` `cascade` (owner's call: ONE body of water a fall, never a sheet a step: it lies on the stream above, rolls over the edge, drops to the water below and runs out under it; no splash half way; wet rock behind it, rocks at lip and foot; kinds 5.6 / 5.8 in hd.ts, the
  picture holds side distance / white / cover), `mist` in `life.ts`. A cliff of several steps is ONE face too (`land.mjs` `lean`, `more`: no lip, grass or foot half way; HD: `crags` = the face in the round).
  Audit rules (2026-12-28, owner: "어색한 부분들"): clipped hedges, flower planters and the pond's rim are bodies (`hd/garden.mjs` `hedgeBody` / `bedBody` / `rim`; a planter = the greedy rectangle over its 'F' cells, `scene.mjs` `BED`); tufts and flowers carry no dark outline in the HD look
  (`nature.mjs`); a card's sides take the thing's own colour (`mesh.mjs` `thick`); a hip roof's edge = one ridge cap (`arch.mjs` `skirt`), round things = `arch.mjs` `pipe`. Still water = quiet bands and short glints, never a net or a chequer; lamplight on it is capped and stepped (hd.ts `sp`). Lamps and warm panes are pale
  by day. Trees south of open ground stand far enough back for the low camera (`scene.mjs`: `k / 0.58`). The plaza's crossings lie on the lanes, its benches in paved niches, its shoreline is `plan.mjs` `coast`. Look at every place by day AND at 21:00 before calling it done.
  Whoever walks behind something is simply hidden (owner's call, 2026-12-29: the see-through ellipse round the player is gone in both looks; how it was made: commit 4cf36eb). So the maps' own rules matter more: at most 12 `HIDDEN` cells a map.
  Overlaps: `CLASH=1 node city.mjs` (or `places/<name>.mjs`) lists what covers another thing's foot, hides it mostly or stands in it, and writes nothing. Rules it taught: a lamp by a hedge or a wall stands at the kerb (`scene.mjs` `kerb`), no crowns behind a
  railing, only low stones beside a bridge's end, no tall grass right south of a road or beside a sign, benches between flower beds and not before them.
  Buildings as bodies (owner's call, 2026-12-28: designed anew, not old fronts on boxes): `arch.mjs` = the kit (hip / gable / vault roofs, bays, balconies, awnings, chimneys, dormers; `NEXT` = a neighbour is built on), `homes.mjs` = the town's houses, `shops.mjs` = 도감 연구소 / 자전거 가게 / 대장간, `market.mjs` = the
  stalls, each its own structure walled up to its roof, `mine.mjs` = the mine's portal. `node hd/look.mjs <out.png> [scale] homes:cafe:80 market:stall:64:ore ...` draws them in 2 s without the game. A lot's back rows are shut yards: a ridge 31 px back may be about 82 px high. Trees keep their crowns off everything built
  (`scene.mjs` `into`). Quality: `ui/gfx.ts` (below; `&hdq=0..3` holds it, `&fps=1` shows it in the tab's title; 가벼운 모드 = never HD). At night a small light goes with the player. The plaza's plan changed for BOTH looks (lanes x6-7 / 24-25 / 47-48 / 65-66, houses at y16 / y31, stalls at y3, taxi sign (52,21)), so did the forest's.
  All ten outdoor maps are `s.tile` layouts now (2026-12-28, owner: "그래 해보자"; new map JSON, scenes and warp / spot cells for the NORMAL look too). Their things as bodies: `shore.mjs` (piers, boats, 낚시의 집, lighthouse, huts), `dune.mjs` (cactus, temple, pavilion),
  `magma.mjs` (basalt, bathhouse), `frost.mjs` (standing stones, stumps, lodge, hut on stilts, `stopped` = a frozen fall), `hill.mjs` (windmill, cottage, flower rows `blooms`, `moonGate`, ferry `shelter`, fallen columns `drum` / `stub`, `stairwell` = a way down: painted in `before`, its kerb in `solids`).
  Passing the checks: woods round a room `hide: 1`; tall things on a room's NORTH rows, against a cliff or with only water / shut cells behind (`over: 1` = looked at, may hide); signs and lamps on a room's first row (on the second they leave one-cell slits); a thing over several cells =
  `S.feet.push([x0, y0, x1, y1])` over all of them; nothing by corners; then try seeds. `land.mjs` writes bridges and slopes into the map JSON's `keep` (no obstacle, find or wild Pokemon there). Theme `cliff.move` 6 water, 8 lava, 0 frozen; what `before` paints into `S.ground.d` (WHOLE-number index)
  stays over HD water. `wheels` in the map JSON = turning pictures (`chars/hill_sails.png`: `Town` stands the sails). 꽃밭 언덕 is built once a season, normal and HD (`<key>_<season>_<1|2>.bin`), the cells the same every season. A place whose `sky` is its `haze` (the sky pillar) runs out into cloud.
  Lamplight on water = short strokes, capped (hd.ts `sp`): never one pale patch.
  Below ground (2026-12-28): 지하 발굴장, 고대 유적, 얼음 동굴, 뉴보라 발전소, 대공동 (three floors), 해저, 어두운 해구 are `s.tile` layouts too; places without a sky take their light from `hdSky.ts` `DIM` (`dimSky`; one line a place: key light, sky, ground, air,
  [haze, shafts, exposure, saturation], lift, the player's own light), their black rock mass is a material with `dark: 1` (plainly no floor, so not `SHUT BUT LOOKS OPEN`), its colour the theme's `sky`. Crystals that give light: a lamp every 4.5 cells at most (more on one spot burn it out white), and a terrace's edge is not drawn over the unseen rock (`skip`). `cave.mjs` = the kit for them: `rock` / `wallMat`, `parapet`, `prisms` (crystals), `icicles`, `tunnel` (the
  arched mouth; `back` = what is seen through it), `railing`, `ladder`, `turned`. Theme extras: `thinOk` (characters that may be one cell wide: ice), `cliff.flat` (a built wall: no bulging rock), `rimPiece(r, by)` = what marks a terrace's edge (never tufts: too thin to shut a cell). The sea floor's
  currents (`FLOW`) keep their rules and their checks; the plan lies round them.
  Rooms and 가라앉은 배 (2026-12-28): the room files draw both looks: every piece of `indoor.mjs` carries its body (`hd/body.mjs`: `boxed` = a top strip over a front made a box, `faced`, `upright` = a machine one plays standing, `own` = any mesh, `slab`, `cask`, `wheel`, `drum`, `leaves`), a room's own pieces get theirs in its
  「the HD look」 block. Check with `HD=2 CARDS=<file.webp> node rooms/<name>.mjs`: `still cards` must be 0. The normal look is not changed by a body. A thing hung on a wall must jut OUT of it (`faced`, not `boxed` / `upright`: those run back into the wall and vanish); a counter with somebody behind it is
  at most 10 px high and 11 deep (the lobby's 7 x 8: its attendants are small sprites). Things set on a counter: `onTop`. Rooms' walls throw short shadows (`dimSky` `room`).
  Weight of a place (quads, `HD=2`): rooms 0.5-3.5k, caves 11-32k, outdoors 30-66k (대공동 상층 is the heaviest); 20 lamps a frame at most.
  The new farm `asdal/home_farm` (2026-12, `docs/home-remake.md`): ground `places/homefarm.mjs` (`sh homefarm.sh [season]`; it writes `data/farmplan.json`: zones, gates, yard, worker cells), things `homestead.mjs`, the buildings the player places `steading.mjs` + `prefabs/homefarm.mjs` (ids `hf_*`; `node
  prefabs/homefarm.mjs [id ...]` writes the plain file, the HD file `scenes/hd/prefab_<id>_2.bin`, `<id>_winter` = the same under snow, `data/farmlots.json` = lots and door columns). Prefabs on an HD map: `hd.ts` `prefabHdNow` loads them, `SceneHd.houses` draws them in the shadow and the picture passes; one
  without an HD file is drawn from its plain one. A prefab has ONE lamp at most (20 a frame for the whole view); `wide` / `over` in `prefab()` = how far it may rise over the height rule.
  마이 하우스's things in the HD look (2026-12-29). Crops: `node tools/pixtown/crops.mjs` → `scenes/hd/crops_2.bin` (139 plants of 2-40 quads + the furrows of dug soil): `Town` hands a flat spot's picture name to `Scene3.plant` / `dig`; one without a body stays its picture.
  Furniture: `tools/pixtown/furniture.mjs` (bodies) + `prefabs/decor.mjs` (`BODIES` new, `REDONE` those that had a drawing, `MATS`); `KEPT` = never modelled: dolls, cushions, posters, whatever shows a Pokemon or a Poke Ball. Look at them without the game: `node tools/pixtown/hd/show.mjs <out.png> [scale] [regex]` (`ROOM=1` = the rooms' pieces).
  Rooms: bodies in `rooms/homehd.mjs`; `sh tools/pixtown/rooms/house.sh hd` builds the HD files of all eight rooms and of every wallpaper (`<room>_w<i>_<1|2>.bin`) and the floors without painted shadows (`skins/<room>_f<i>_hd.png`); what changes with the save (`barn_*` `mush_*` `mill_*`) = prefabs of the
  picture's own name by `prefabs/homebits.mjs` (`Town.tsx` `ROOM_BIT`). Light by the hour: `hdSky.ts` `HOME`; a light's 6th number 2 = daylight that goes out with the sun (`indoor.mjs` `daylight`), a texel's alpha 254 = a pane seen from inside (`outdoors`: bright by day, dark blue by night), quad kinds 13 / 14 = turning
  round an upright axis (`f` = the axis; the mill). A room's north wall LEANS (y = 1 at the floor, -2.7 at its top, from a hung thing's foot): what is let into it follows `lean`, or it is hidden behind the wall.
  Flicker (owner's report, 2026-12: "겹쳐진 것들이 깜빡인다"): two faces in one plane fight for the pixels as the camera moves. The packers end it at the build: `hd/fight.mjs` `settleAll` / `settlePlain` / `settleEach` lift the face drawn later by a hair (0.07 px a
  layer; 0.2 in the plain files, which keep eighths of a px) and stand every model a hair off its place; `node tools/pixtown/hd/fight.mjs [-v] [key]` lists what still fights in the built files (must be nothing worth a pixel), `--fix` / `--plain` mend built files (marks included). In the
  browser: `?e2e` `window.__ptFlick(14)` draws the frame from 14 places a hair apart and counts pixels that go back and forth (thin edges give some hundreds of 100,000; a patch = a fight). The shadow map keeps its size while it fits (`smBox`), or every edge would jump as one walks.
  In the water (2026-12): `Town` `wadeDepth` (ankles in the first shallow cell, the chest from the third on) and swimmers' share of their body (`bodyRows`) give `S.stand(…, { wet })`: the picture hangs that much lower, `hd.ts` draws the part under the
  face of the water through it (`dip`: water's colour, wavering, fainter with depth) and a ring round the body. The hot spring is not in the map's `surf`: its bathers carry `Spot.shallow` (swim cells `spa.ts` `inSpa`; without `habitat` = only the feet).
  Water (2026-12, owner: as real as it gets): `hd.ts` FS `wet`: a moving slope (`G`, a noise picture made at start: `noisePixels`; no sine noise per pixel any more) bends the bed, mirrors the sky and, from 높음 up, the bank and what stands on it (looked up along the ray in the frame
  before: `SSR`, `pv` / `pd` / `pc`; people are cards and are not in it), glints of the sun, soft light on a shallow bed, a wet line and a broken wash at the shore, low waves that run in where `surf` > 0 (`Town.tsx`: beach, island 1, plaza 0.45). Running water: streaks along the current.
  Graphics steps (owner's call, 2026-12: by the device's power): `ui/gfx.ts` (설정 「그래픽」 = 자동 / 최고 / 높음 / 보통 / 낮음 / 평면; kept on the DEVICE, `pt:gfx:set`, never in the save: a phone and a PC share one save) → `hd.ts` `TIERS`: screen pixels a map pixel is drawn with, smoothing,
  shadow map and how often it is drawn anew, lamps, reflections, shafts, glow, light models. 자동 = `guessGfx` by the graphics card's name (phones start at 보통 or 낮음), a step down after two slow stretches (`pt:gfx`, three days). Under 높음 the town is drawn 60 times a second at most.
  2026-12-30: one setting for maps AND fights (`ui/gfx.ts`: `fightLook()`, `pacer()` = how often a fight is drawn and its own step down; 자동 keeps the two levels apart, `pt:gfx` / `pt:gfx:fight`; `ui/components/GfxPick.tsx` in 설정 and the pause windows); `tooSoon` = never more than about 100 pictures a second unless 최고 was
  chosen by hand. `hd.ts` sends only what is seen: `sorted` lays a map's own faces into squares of 128 px as it loads, `seen` / `shades` leave out squares and models outside the view or whose shadow can't reach it, what is nearest is drawn first, shadows every second frame.
  2026-12-29 audit (owner: a boat under water, a parasol in the air, doors nobody can enter, roads cut off): `design.mjs` `gaps()` fails nothing but prints `ROAD BROKEN` (crater_mid's at the shaft is meant to be); `s.say(x, y, text)` = words for a door that is only scenery (region index
  signs with `door: 1`; `A DOOR NOBODY STANDS BEFORE` = no cell in front of it is open); `hd/audit.mjs` lists what stands in the way of open cells, `hd/shot.mjs` draws a built map without the game. Door leaves are cut from the frontmost face (`hd/pack.mjs` `doorFace`) and always close again behind whoever came out.
  Lamps: `hd.ts` picks them by a table of cells (which lamps matter where) and fades them, so none goes on as one walks up; outside a cave's walls the clear colour is black. The spring at 불꽃산 기슭 (`magma.mjs` `rimOf` / `flags`): natural stones round an oval pool, paving, a bamboo screen, apart from the bath house;
  steam has soft edges (`life.ts`).
  The town goes on under windows and menus (owner's call): walking people, Pokemon and farm workers move on; only whoever is within 2 cells waits during a talk. What farm workers are SEEN to do = `game/farm/acts.ts` (pure beats per job: which cell they face, lean, water, carry) played by `useFarm.tsx` through
  `Town` `spotFace` / `spotLoad` (a picture carried on the head) / motion 'poke'; tests `tests/farmActs.test.ts`. The home smithy sells ore too (tab 「재료 사기」).
  Blazing leaf edges on phones (owner's report, 2026-12-29: "기괴할 정도", hurting the eyes as one moves): a phone's texture filtering is coarse, so rgb / alpha near alpha 0 came out many times too bright and the glow made a halo of it. Both looks' shaders now drop texels under alpha 0.12 and hold the
  divided colour at 1; the glow's first step weighs bright single pixels down. No divide by a filtered alpha without both. To see it here: add 1/200 to the texture's rgb (scratch `look3.cjs`: overrides `shaderSource`). No pollen in the night air any more (`ambient.ts` `drift` = embers only).
  `hd/order.mjs` (called by `packHd`; also by itself on built files): faces of a standing model nobody ever sees (over half of a tree's leaves) are left out of the file, the rest lie the most seen first, `low` = how many make 88% of what shows: the light copy (`SceneHd.lows`) that shadows
  and the lower steps draw. Check speed with `?fps=1` (title) and `?hdq=0..3`.
- Effect texts of the tower defense, the autobattle and the maze (owner's call, 2026-12: easier to read, by colour and underline): `client/src/ui/richText.ts` = pure rules, no text is rewritten: `richTokens(text, game, known?)` marks
  numbers that mean something (signed, with a unit, `{n}` / `{v}`, right after 피해 / HP / 코인...: bold accent), a type name where it is named as a type (before 타입 / 주얼 / 유대: the type's colour), game words from the
  glossary `GLOSS` there (per game `td` / `ab` / `mz`; first time in a text: colour + dotted underline, explanation in a hover bubble), a price clause (대신 / 하지만 / 단, ... to the period: red) and bracketed notes (lighter);
  `richLines` = one sentence a row for long texts. A new effect text needs nothing; a new game word = one `GLOSS` line; only where a rule can't know, mark by hand `{k:..} {n:..} {bad:..} {dim:..}` (`richPlain` strips them
  for `title=` and the like). Shown by `ui/components/RichText.tsx` `Rich` (`lines`), `RichList` (a window of many lines explains a word once: the three games' HOWTO via `bits.tsx` `RICH_HOWTO`) and `rich.css` (light panels by
  default, `.rt-dark` on an ancestor for a dark one; selectors are `.rt.rt span.x` because some windows colour all their spans). Never colour alone: numbers are bold, words underlined. Icons of our own for those games:
  `node tools/gameicons.mjs` (pixelfx painter, 16 px, plain shapes and everyday things only, never a character or a ball) → `client/public/gameicons/<id>.png` + `sheet.png`, shown by `GIcon` (`pos_<포지션>`, `res_*` = what is
  counted, `cat_*` = kinds of things); real item / type icons stay where they fit. `ui/components/Bubble.tsx`: `Bubble tip={..}` round an element = a hover / focus / held-touch bubble over every window instead of `title=` (`RichTip` = an effect text in it); a button that is off but needs its bubble uses `aria-disabled`. Tests `tests/richText.test.ts` (rules, every text keeps its letters, every icon named is drawn).
- 3D models of our own forms (owner's call, 2026-12-30: all 24 Pomona forms and own / fan Megas first, the pictures only as design sheets; then think about 3D Pokemon in the game): `tools/pokemodels/` (README there): `mons/<id>.mjs` adapts the original species' Bedrock model → `models/<id>/` (Blockbench files). In the game (owner's call, 2026-12-30: ALL maps, raids and 전설 보스전; NOT ordinary battles, the maze, the
  tower defense or the autobattle): `node tools/pokemodels/ingame.mjs <model pack> [id ...]` (`index` = only the list) → `client/public/mon3d/<id>.bin` (1,449 kinds, custom ones included) + `src/data/mon3d.json`. On by default wherever the HD look is on / a fight has WebGL; 설정 「포켓몬을 입체로 표시」 per device (`pt:mon3d`), `?mon3d=0|1` holds it.
  `ui/scene/mon3d.ts` = loading, gait and pose (on the processor, ~0.1 ms a body); `hd.ts` `herd` / `beasts` = drawn in the shadow and picture passes, wet ones after the ground (what lies under the water first, with the depth test turned round), see-through faces (`thin`) last of all; `Town.tsx` hands over followers, wild
  Pokemon, workers, bathers; whoever has no model stays a sprite. The body leans back 12° so that faces are seen from above.
  Fights: `ui/scene/monFight.ts` `FightMons.draw` (which gesture of the sheets (`attack` `shoot` `charge` `roar` `hop` `rotate`...) looks like what on a body, `down` = a beaten boss; `bossSize` = every boss about as large as `Scene.bossTall`), drawn by `pen.ts` `PenGl.body`: each body into a small picture of its own (its own
  depth, dark rim), then laid like a sprite, so the order from back to front stays. `Scene.solid` = whether a scene wants it (`MazeScene` / `FrontScene`: no). No model or no WebGL = the sheets as before.
  2026-12-31 (owner: "문제들이 제법 있어"): a face is drawn from its FRONT only (`CULL_FACE` in `hd.ts` beasts / `pen.ts` body), as in the models' own game: outlines and flames are boxes turned inside out (Rotom's body was hidden in one). The converter: legs that never step in the source get a walk and a run of our own (`tools/pokemodels/gait.mjs`;
  who floats = `NOLEGS` / `GLIDE` in `ingame.mjs`), a loop's end is blended into its beginning, `lift` = motions that stood in the ground are raised, a bone a motion says nothing of keeps what the standing one makes of it (vines drawn in). No texel alpha of 176-189 in a model (178-182 = molten rock to `hd.ts`). After a change regenerate all
  (`node ingame.mjs <pack> 0/4` ... `3/4` side by side, about 90 s, then `index`); tests `tests/mon3dFiles.test.ts`.
  The partner comes to YOU, never along your footprints (owner's call, 2026-12-31): `monBody.ts` `partner` = straight to the farthest point of the way it can go to (`roomy`: as wide as it is), else the shortest way round (`wayTo`); your own way (`trail`) only where
  `Env.short` says no (a ledge you leapt, a bridge).
  The partner never jumps to you: `topOf(kind)` = its own top speed; only when really lost (`LOST`: far off, a long way round or shut out) it goes back into its ball and is let out beside you (`ballStep`, `Town.tsx` `petBall`).
  Effects fit the bodies (owner's call, 2026-12-31): the rules know places on the ground only; what is DRAWN leaves the mouth or the middle of the body and sinks to the ground's line (`components/legend/outOf.ts` `riseOf` / `left`, the same in the shader `scene/patch.ts`: tests/outOf.test.ts), gestures are timed by
  `beatOf` (the next thing that leaves the body), bursts on a body sit on it (`FightMons.spotsOf`, scene `partsOf` / `onBoss` / `topAt`). On the maps balloons, z's, labels and hearts stand over the body's own height (`Town.tsx` `bodyH`).
  They don't go from cell to cell as sprites do (owner's call, 2026-12-30: "다들 너무 굳어있는데"): `ui/scene/monBody.ts` (pure, tests `tests/monBody.test.ts`; `guide` = one the town moves: farm workers, bathers) = a body with a heading, speed and turning of its own; it only ever goes forward, its steps fit the ground (`pace` in the json), it looks at things with its head,
  blinks, does its quirks, naps, calls on others (`wild`), and the partner comes along the way you went and up to you when you stop (`partner`). `Town.tsx` `bodies()` runs them; the cell an Actor stands on follows its body (talk, collisions); two bodies step round each other instead of blocking cells.
- `docs/` balance reports.

## Commands
- `cd client && npm run dev` (dev server), `npm run build` (tsc + vite; must pass), `npx vitest run`.
- `cd server && npm run typecheck`.
- Push to `main` deploys (GitHub Actions → Cloudflare; D1 migrations are applied by the workflow).
  Check with `gh run list -L1` / `gh run watch`.
- PC app (`desktop/`, Electron): loads the live site (falls back to the bundled build offline), so web deploys
  reach it at once. Shell changes need a release: bump `desktop/package.json` version, then `gh workflow run
  desktop.yml` (tag pushes are blocked from Claude sessions); installed apps auto-update from GitHub Releases.
- Version gate (owner's call: only the latest version plays): `ui/pwa.ts` reads `/version.json` (start, back to the front,
  every 5 min, after a room socket fails) against `net/build.ts` `BUILD`; `UpdateGate.tsx` covers the title / login / town
  (no corner open: `setTownBusy`) until `updateNow()` (service worker update, else `hardReload` = no SW, no caches) and the
  title's 시작하기 checks first. Battles and minigames are never cut. Offline = can't tell = play on. The server knows the build
  (`BUILD` var, set by deploy.yml `--var` from `client/dist/version.json`) and answers older pages 426 `update` on login,
  saves, mine claims and rooms (header `x-build`, sockets `?b=`).
- `server/smoke.mjs`: post-deploy API smoke test (deploy.yml runs it after `wrangler deploy`; `node smoke.mjs <url> --build
  <build>` works against `wrangler dev` too): health, the version gate (426), a test account (`SMOKE_USER` / `SMOKE_PASSWORD`
  secrets, else a fresh `smk_*` account; signup `test: true` = `users.is_test`, left out of admin stats, removed after 2 days),
  a slot write / read back / stale write 409, home, ghost, stats. Any unexpected status fails the deploy run.
- `client/e2e/smoke.cjs`: browser smoke test of the built game (`npx vite preview` then `node e2e/smoke.cjs
  http://localhost:4173`); the deploy workflow runs it before deploying. The page exposes `window.__pt` with `?e2e`
  (+ `createMon`; `window.__ptCorner` opens town corners / dig from `TownLobby`).
  `client/e2e/flows.cjs` (same usage, ~15 min, NOT in the deploy workflow; sections as extra args, `E2E_ANIM=1` = default
  settings with animations, `E2E_OUT` = screenshot dir): flow audit of every screen, X/Y menu row, town corner, facility,
  the climb, reloads mid-battle / mid-dialogue / after a battle, two tabs, offline, a slow
  server, phone size. Fails on page errors, the ErrorBoundary screen, Esc or 닫기 not leading out. Run it after UI flow changes, on a BUILT game and with nothing else running (`npm run build`, `npx vite preview --port 4173 --strictPort`: a dev server has no service worker, so offline fails there; a busy machine gives time-outs). A part: `corners:0-13`, `corners:tcg,shaft`, `mobile:defense`, `screens:maze`; a new town corner = its name in `CORNERS`.
  Flow rules it found: a climb battle's paid steps are kept in `run.pending.after` (a reload goes on with them, never the
  battle again); a battle's end is saved the moment it ends (`run.pending.data.ended`, `FacilityState.ended`), so a reload
  during the end animations applies the result instead of replaying the last turn; `BattleView` `patch` never creates a half slot; screens with nothing to show go back to the lobby;
  the ErrorBoundary always offers a way out; `restoreSession` never switches the account under a player; the title never
  opens the game by itself (a kept login is checked at start, `startRestore`, and used when 시작하기 is pressed, waiting 3 s at most); API calls time
  out (45 s). `BattleController` recoveries (`safely`) are reported through `onBattleRecover` (wired in `Report.tsx`).
- Bundle: `tools/build-learnsets.mjs` makes `src/data/gen/learnsets.json`; unused @pkmn/sim data is stubbed in
  `vite.config.ts` (`simStubs`: other generations, legality, the English texts (every description shown is Korean: a move without
  one needs a `CUSTOM_MOVE_DESC_OVERRIDE`), Pokemon GO). Re-run the script after updating @pkmn/sim. `manualChunks` keeps the
  simulator (`sim`), React and the generated tables (`gamedata`) in their own files so a deploy only re-downloads the game's code;
  the town's corner windows (minigames, phone, scout) are `lazy` in `TownLobby.tsx` (`bits.tsx` `Opening` = 「여는 중…」 while one is on its way).
- Browser checks: Playwright is available (`require('playwright')`); log in with "오프라인으로 플레이".

## Rules and decisions
- All player-facing text is natural Korean with correct josa (`game/battle/josa.ts`). Battle log text: `game/battle/text.ts`;
  `tests/battleText.test.ts` fails on raw simulator text or effects with no message. In-battle Pokemon details use the same `MonSheet`
  as everywhere (a foe's shows only what has been revealed: `FoeKnown`).
  Augment text says "자신의 포켓몬 / 자신의 파티", never "우리 편" (confusing in co-op).
- Augments: all unlocked; picks show 3 of one tier, each option rerollable once; no option may be a
  strict upgrade of another (remake it instead). Balance targets per tier (win-rate delta):
  Silver +3–6%p, Gold +6–12%p, Prism +12–20%p; Prism usually carries a cost. See `docs/augment-balance.md`.
  Ideas: s19-s50 / e03-e25 are the stat and opener ones; s51-s77 (battle twists: type changes, echoes,
  mirrors, decoys, rhythms, coin flips, shared damage, revival) and e26-e52 (boss phases, revival, arena rules, lingering
  curses, counters to your strongest Pokemon, an all-in Tera trainer) must change how a battle plays, not add flat stats;
  the shared and enemy scopes keep at least 20 of these per tier (`tests/augTwists.test.ts`). Player-only: p48 / p49.
  Removed by the owner (ids never reused; old saves drop them: `augments/run.ts` `cleanAugments`, `facility/luck.ts`
  `cleanLuckAugs`, both from `ui/save.ts` `migrate`): type masteries s01-s18, s58, the economy / map / growth / catching
  player ones p01-p47 and p50-p52, team-building enemy ones (e05-e07, e20, e21, e24, e39), e01, e02, e15, e17, e43, l03, l05.
- Cloud saves (several devices): each server slot has a `rev` (migration 0005); `ui/save.ts` uploads only on top of
  the revision it built on (`PUT /slots/:n` with `baseRev`, 409 + the newer save otherwise; old clients without
  `baseRev` keep last-save-time-wins). On 409: no local changes = take the server copy; else a three-way merge in
  `game/saveSync.ts` (base = server copy at our rev, kept in `pt:base:*`) with a rule per field (`RULES`: currencies /
  bag counts add both deltas, never max; flags/dex/badges union; box Pokemon by uid; climbs, forge, stocks...
  conflict when both changed). Unmergeable → `SaveSync.tsx` asks which copy to keep; the other goes to the server
  backups with a note. A NEW meta field needs a rule there if both devices can change it (default: objects merge
  key by key, other values conflict). Lost upload answers: `SaveSlot.writes` ids + `pt:pend:*`. Two tabs: the tab that
  opens a slot owns it (BroadcastChannel `pt:saves`), the other stops saving it. Tests: `tests/saveSync.test.ts`.
- Merge rules added by the 2026-12 audit: `wildTried` keeps tries / gone visitors from both devices (n / ws max, done / woke / beat
  set); `works.forge.ore` is `spend` per ore (no forge conflict); a bike or a box wallpaper bought on both devices is paid back once
  (`mergeSaves`), a gift refused / cancelled on both is refunded once (`gifts.ts` `fixGiftMerge`), a cask emptied on both counts once
  (`homeSync.ts`).
- Pokemon sent by another device (PvP / house / rival / 운빨 teams, trade offers) pass `game/validMon.ts` `cleanTeam` / `cleanMon` on the host.
  Messages to an away member wait in `RoomClient.awaiting` (2 min) and go out when it is back; a house host who isn't one of
  its two players passes the room on (server sys `pass`).
- Admin: if the `ADMINS` var is empty, the first account (user id 1) is admin. Admin screen (`Admin.tsx`): reports, notices,
  통계 = every player's daily summaries summed per day (`GET /admin/stats?days=`): players, TP by source (`meta.tpLog`), plays
  by content (`meta.useLog`, `stats.ts` `noteUse`: every `noteStat` key + `battle:<mode>`, dig, vein, slots, stocks). A new counter gets its Korean name in `game/useNames.ts` (`tests/useNames.test.ts`). The game
  uploads changed days (`ui/statsUpload.ts`, `POST /stats/day`, `game/dailyStats.ts`; migration 0011 `daily_stats`).
- Save size (`docs/save-size.md`, `game/saveSize.ts`): `migrate` runs `compactSave` (idempotent; drops a finished paid climb,
  old tpLog / useLog days, old 배틀하우스 rooms, expired mine takes, zero counters, default Mon fields). Anything new that only
  grows gets a bound there (diaries: `diary.ts` `trimDiaries`, `DIARY_BUDGET` lines over the whole box). A room's rules join the first download only by `import()` (`ui/multi/join.ts`, the maze).
- TP prices (owner's call, fixed, no market factor): Mega Stone 10,000, Z-Crystal 7,500, any other item 1,000, box
  expansion 2,500 (+10 places), ability 1,000 / hidden ability 7,500, nature 2,500, Tera type 300, moves: level-up free, any other
  learnable move (egg or TM) 2,500 (bought once, swapped freely). Champions-style stat points replace bought EVs: box
  Pokemon arrive with 0; points cost 50 TP each, 66 in all, 32 at most in one stat (`storage.ts` `buySp` / `setSp`,
  `Mon.sp` / `Mon.spBought`; one point = 8 EVs, the first 4, so 32 = 252: `spToEv`), spread freely; IVs are fixed at 31.
  The climb keeps its own in-run EVs (`Party.tsx`, `Starter.tsx`). Climb starters only use moves they relearn at
  `STARTER_LEVEL`. The climb never sends Pokemon to the box: the box is filled by the scout.
- 완전 운빨 대전 random held items: battle items only (`sets.ts` `luckPools`: items with a sim effect + `LUCK_ITEMS_EXTRA`,
  minus EV training `LUCK_ITEMS_NO`, species-only, evolution items, sweets; drawback items like Iron Ball stay).
- 포켓 증권 (stocks, `game/market.ts`, `ui/components/Market.tsx`; `corner.ts` = slots + re-exports) trade in TP:
  16 companies in 6 sectors + funds, prices a pure function of a 10-minute tick moved by events, news + rumors,
  shorts, reserved orders, dividends; no cap on TP put in, shares held or orders (owner's call). Online battles have turn timers (`ui/multi/turnTimer.ts`);
  a refused AI choice or a simulator error never stalls a battle (`controller.ts` `safely`, `engine.autoChoose`).
- Lobby town: functions live in the X menu (your things) and Y menu (online); NPCs mostly just talk. The old 전체 메뉴
  (a grid of every screen beside the town) is gone (owner's call): the lobby screen is the town. Menu rows (`TownUI.tsx`
  `MenuItem`) may carry `group` (a section header) and `sub` (a submenu opened in place, B / 뒤로 goes back, its badge =
  `subBadge` of its rows); X: 포켓몬 · 소지품 / 광장 생활 / 도감 · 기록 (도감 and 업적 · 기록 submenus) / 나 (card + avatar
  submenu, settings); Y: 친구 (목록 · 소식), 협동 · 대전 방, 대전 (PvP · 고스트, 랭크 only when `RANKED_OPEN`), 교환.
  Card backgrounds (`meta.card.theme`) are bought and chosen in the trainer card's 카드 배경 section, not the shop.
  Exceptions: Battle Tower lobby desks (start a climb), the scout, the smithy, the dig site, the quiz. Controls: fixed joystick
  (side/height in settings), Switch-style XYAB, keyboard, gamepad, optional tap-to-walk.
  Dialogue portraits: real busts (Pokémon Masters EX icons, `tools/town/portraits.py` → `public/portraits/npc`, `'npc:<name>'`
  in `TownLobby` `PORTRAIT`); classes with no bust still use a trainer-sprite crop.
- Sprite standard (owner's call): every original sprite follows one look (GPT pixel art the owner makes:
  HGSS-style chibi field strips, B/W-style full-body battle art; `docs/sprite-prompts.md`). Claude writes prompts and wires
  results in, never draws. PixelLab (`tools/town/pixellab.py`, API key injected by the session proxy, never stored) may be
  used by Claude (owner's call), but only to dress REAL game sprites (outfit transfer keeps their proportions and frames)
  with an owner-supplied picture as the look; never its free-proportioned characters (they don't match the original style). Exception: the owner's own Megas, drawn new
  from the original Pokemon's sprite as reference (see Fan-made Megas); and 마이 하우스 icons / buildings no game has (owner's call, 2026-12:
  in the bag icons' / Emerald houses' style, `tools/home_icons/`), and the 노점 거리 stalls (owner's call: `tools/stalls/`).
- Copyrighted assets are fine (local, small-scale use). NEVER draw our own art (buildings, props, rooms, sprites):
  use real Pokémon game assets, or fan-made Pokémon assets. Owner-supplied art (the protagonists) is the exception.
- PC keys: town WASD/arrows (a tap turns in place), U=A I=B O=X-menu P=Y-menu, K = 스마트로토무 / J = 트레이너 카드 (keymap `phone` / `card`; the same key closes it: `ui/useCloseKey.ts`; `MenuItem.key` shows it in the menu), Shift run, mouse click-to-walk (마이 하우스: click = use the item in hand).
  Battle: number keys press `[data-numkeys]` buttons, Space/Enter/U advance, Esc/I back, G gimmick, L log, F speed.
  Esc anywhere closes the top window / presses the screen's 닫기·돌아가기 (`ui/keys.ts`). Show keys with
  `<Kbd k=".." />` before a label (hidden on touch); never over the text. Touch pad is mobile-only.
  Number keys press the topmost `[data-numkeys]` list's buttons (inside the top `.overlay` when a window is open); a lone
  `<button data-numkeys>` is 1; a list whose buttons sit inside cards (no direct child buttons) presses its `button[data-num]` ones. A gamepad works the top window when one covers the town (d-pad / stick move focus, A presses,
  B = Esc: `Town.tsx` `pollPad`). Every paid change asks first (`await askYes(...)` with the price). 확인 / 입력 창 = `ui/ask.tsx` (owner's report, 2026-12: input now and then stopped until Alt+Tab): `askYes(text)` → true / false, `askLine(text, init)` → the text or null, shown by `AskHost` (App.tsx) over everything; Enter / the A key = 확인, Esc / right click / the B key = 취소, nothing under it gets a key, real-time games hold still (`howtoOpen()` counts it). NEVER the browser's confirm / prompt / alert (`tests/ask.test.ts`): in the PC app a closed native dialog can leave the page without the keyboard until the window is switched away and back, and prompt() doesn't exist there. `?e2e` pages answer yes at once unless `window.__ptAsk = 'show'`. `inputGuard.ts` also takes away the default of the Alt key and F10 (the browser's / the app's menu took the keyboard); the PC shell shows no menu bar (`desktop/main.cjs`).
  Touch running: only with B (held by default; `settings.touchRun = 'toggle'` makes each press switch it), never by pushing the stick.
- Never paste tokens or secrets in chat or commits.

## Battle facilities
Code: `game/facility/` (`rules.ts` entry rules, `sets.ts` generated sets/teams, `facility.ts` state machine
stored in `slot.facility`, `roulette.ts` ~50 roulette effects) and `ui/screens/Facility.tsx` + `Roulette.tsx`.
Done: 배틀타워, 배틀하우스 (NPC partner via `ControllerConfig.allyAi`, or a friend: `ui/multi/house.ts` + `HouseRoom.tsx`),
배틀팩토리, 배틀룰렛, 하나의 난관 (`adversity.ts`, `Adversity.tsx`), 포켓몬 월드 토너먼트 (`pwt.ts`; rooms share
`ui/multi/luck.ts` / `LuckRoom.tsx` with kind 'pwt'), 완전 운빨 대전 (`luck.ts`; random sets, 32-entrant bracket,
round augments incl. 6 luck-only ones `l01`-`l06`, per-Pokemon rewards: move / ability / item / EV spread / Pokemon), records screen (`Records.tsx`).
운빨 대전 extras (solo and rooms): 행운 코인 (`LUCK_COINS` = 1 per tournament, gone at its end): reroll the opening rentals except the
chosen ones (`rerollRentals`) or all three augment options once (`rerollAllAugs`); 황금 뽑기 (`sets.ts` `GOLDEN_RATE` 2%, `luckDraw`:
the player's rentals and 포켓몬 뽑기 offers only, a restricted legendary with random moves/ability/item, `Mon.golden`); 운명의 동전
(`rollFlip`/`applyFlip`: after a won non-final round, 20%, optional throw; heads = a random augment of a random tier, tails = lose one);
NPC entrants play like players (`game/facility/luckBot.ts`: draft the best 3 of 6 by `setValue`, every won round take the best part of
a beaten team and the best reward per Pokemon, augments ranked by the measured win rates in `augValue.ts` = `docs/augment-balance.md`'s table);
in 운빨 battles a foe's ability is never guessed from its species (`Feed.randomAbilities`), only shown once it activates (info box tag).
운빨 own move/ability rules (owner-reviewed, the 「운빨 대전 기술·특성 개편」 review sheet artifact): `game/battle/luckFormat.ts` is a
simulator mod `gen9luck` with its own formats (`BattleConfig.luck` / `ControllerConfig.luck`, set by every 운빨 battle; saves keep
the format): species-only moves/abilities work for anyone (the original Pokemon keep the original), form-change abilities
get 운빨 versions too; `sets.ts` `luckPools(doubles)` leaves some out (`LUCK_NEVER_*`) and draws partner-only ones in doubles only
(`LUCK_DOUBLES_*`: Heal Pulse / Floral Healing, Hospitality / Stalwart...; Eviolite is never drawn: all fully evolved); texts `dex.ts` `LUCK_*_DESC`, shown with 「[운빨]」 while a 운빨 screen calls `setLuckText`. Test: `tests/luckFormat.test.ts`.
The owner's 밸런스 약체 목록 (artifact) did the same for weak ones: removals in `sets.ts` (`LUCK_NEVER_*`, `LUCK_ITEMS_NO`,
`LUCK_NEVER_MONS`), more doubles-only moves, and 운빨 versions of ~25 abilities (Forewarn / Anticipation guard a move, which the AI avoids: `luckGuarded`; Slow Start, Truant, Unnerve / Klutz sealing foes'
items via `Scripts.pokemon.ignoringItem`...), 12 items (`Items`: type items that also go off on use, orbs that spare their first holder
via `Conditions`, Ring Target, Shed Shell) and Lock-On; no memo = unchanged. Tests `tests/luckWeak.test.ts`; strength sim
`LUCKBAL=1 npx vitest run tests/luckWeakBal.test.ts`.
Players and bots alike: 랜덤 강화 (`luckUpgrade.ts`: a reward kind; Mega / Primal / Gigantamax (`Mon.gmax`) / Rotom /
Origin / Bloodmoon / Crowned... forms, the needed item replaces the held one, ability unchanged, 25% miss; a hit uses it up for the
tournament, a miss can be tried again at a later reward or at once for a 행운 코인: `luck.ts` `retryUpgrade`) and, once a tournament, 증강 교체 (after a win,
instead of that round's swap: one of your augments for a same-tier one of the beaten trainer's, `swapAugs`). Doubles 4v4
(`FacilityState.rules.doubles`, 8 rentals; records `recordKey(id, level, true)` = `luck:50:d`). Room rules `LuckRules` (`luck.ts`:
doubles, augment tier, golden rate, coins, fate coin, upgrade, aug swap, turn timer; host message `lk-rules`, `cleanRules`).
운빨 업적 (`luckAch.ts`, `meta.luckAch`): TP only, never titles/backgrounds; `noteLuck` in Facility.tsx counts events.
기묘한 조합 도감 (`game/facility/oddities.ts`: funny pokemon+ability / pokemon+move pairs from won battles, moves only when used,
`meta.oddDex`, `ODD_BP` per new entry, shown in Records); 드래프트 방 (room setting `draft`: pool = players × 6, a fresh random
order each lap, 60 s per pick then random, 3 each; then the usual bracket).
Lobby desks: desk2 = Tower/House, desk3 = Factory/Roulette, desk4 = 하나의 난관 / 월드 토너먼트 / 운빨 대전.
Sim note: register augment effects inside the existing format handlers (`augments/battle.ts`); an extra handler on
the same event changes the simulator's tie-breaking and so every random roll.
Reached from the Battle Tower lobby desks. Common rules: level 50 or 100 (chosen on entry, auto-scaled);
restricted legendaries / mythicals by mode (owner's call, `rules.ts` `LegendRule`, `facilityLegends`): none in Tower / House /
PWT (the original games), one in 하나의 난관 Black (none in White), PvP rooms let the host choose (`PvpState.legends`:
none / one (default) / free, checked on the team of six), ranked = one (`RANKED_LEGENDS`); at most ONE of 600-BST line / sub-legendary / rare (same classes as
passive pricing in `game/passives.ts`) per team; no duplicate species or items; win streaks, TP rewards,
resume mid-streak; multi battles may use a friend or an NPC partner.
- 배틀타워: own Pokémon, singles, 3 mons, 7-win sets, boss = Tower Tycoon.
- 배틀하우스: own Pokémon, MULTI (doubles) only; boss = 2 random of the 4 Battle Chatelaine sisters.
- 배틀팩토리: rentals, pick 3 of 6, swap one with the beaten team after each win.
  Its own pool (owner's call, 2026-12: fixed pool and builds so nothing too weak comes): `game/facility/factoryPool.ts`, used by the factory
  (rentals, opponents incl. the Factory Head, and so the swap offers; `facility.ts` `factoryTeam`), 배틀 토토's entrants (`toto.ts` `entrantTeam`, sets 1-4) and 고스트 배틀's NPC stand-ins (`npcGhost`, set 4): after changing the pool or `qualityOf`
  run `TOTOCAL=1` (the odds = one-on-ones + pool quality); every other facility and the scout keep
  `sets.ts` unchanged (same seed = same team). `factoryPool()` = entries of 1-3 `Build`s (role setup / attacker / allout / bulky: moves, ability, nature, EVs,
  items by role) made by strict rules (attacks only of the build's category, power 60+ / 70+ for coverage, accuracy 80+, an attack of its own type required, no
  charge / recharge / self-KO / conditional moves `NO_ATTACK`, Choice items and Assault Vest only on four attacks, the best non-weather ability) plus the hand
  notes `HAND` (포모나 forms' signature moves, the owner's abilities, concept Pokemon left out); no gimmicks on either side and no bag in battle (owner's call, as in the original games; held items
  work), so no Mega Evolutions and no Mega Stone / Z-Crystal in the pool; `cleanFactory` (load, each win) gives an old streak's stones a fitting item; a battle saved under the old rule keeps its gimmicks (`battle.ts` reads `save.sim.gimmicks`);
  the next trainer is drawn again when the pick or a swap would double a species or item (`facility.ts` `undouble`). Floor `MIN_BST` 420 and quality `FLOOR`; grades C / B / A / S by `qualityOf` (weights fitted on AI-vs-AI battles); `ROUNDS` = grades per set of seven
  and how often a team has its ONE special member (600족 / 준전설 / 희귀; from set 3). Pinned by `tests/factoryPool.test.ts` against
  `tests/snap/factoryPool.json` (`FACTORYSNAP=1` rewrites after a learnset / rule change; read the diff); `weakPoints(mon)` = the weak-case check. Reports:
  `FACTORYSTAT=1` (weak cases old vs pool, `FACTORYDOC=<file>` writes `docs/factory-pool.md`), `FACTORYBAL=1 [N=6000]` (win rates by grade). Saved factory
  states keep the teams they hold. Rental screens: `game/facility/factoryView.ts` (`rentalInfo` = grade / build of a rental, `recommendTrio`, `swapChange`, abilities counted) + `ui/components/FactoryRental.tsx` (icons `role_*`); the trio is only
  shown, never chosen by itself. `SETS=600` with `FACTORYBAL=1` = set against set. Tests `tests/factoryView.test.ts`, fuzz case in `tests/fuzzFacilities.test.ts`.
- 배틀룰렛 (Gen 4 Pt/HGSS Battle Arcade, but with rentals): a roulette before each battle picks a rule/effect;
  effects should be varied and inventive (see the proposal in the conversation / later doc).
- 하나의 난관 (Gen 5 Black City / White Forest style): roguelike, no time limit, same difficulty in both.
  Black mode: all battle gimmicks allowed. White mode: no gimmicks and no passives.
- 포켓몬 월드 토너먼트: 8-person brackets of strong trainers from the whole series picked at random;
  players in the same room can enter together (player vs player = live PvP), NPCs fill the rest.
