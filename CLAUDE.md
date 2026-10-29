# 포켓몬 타워 — notes for Claude Code

Korean Pokémon fan game: a roguelike tower climb (10 stages × 20 floors) with a lobby town,
co-op/versus, PvP, Tera raids and an Augment Climb mode. Played locally / small scale.
The owner plans and reviews; Claude implements, tests, commits, pushes and checks the deploy.
**Every reply to the owner is in Korean (한국어), always — no exceptions.** Code, comments and commit bodies may stay as they are.
**Don't ask the owner about obvious things:** game mechanics follow the original games, and any known bug or loose end gets fixed
right away (then reported). Ask only real design decisions with no clear answer.

## Layout
- `client/` React + Vite + TS. Battles run on `@pkmn/sim` in the browser.
  - `src/game/` rules with no UI: `run.ts` (a climb), `trainers.ts`, `map.ts`, `events.ts`, `items.ts`,
    `mon.ts`, `raid*.ts`, `storage.ts` (external box), `augments/` (531 augments: 181 ideas, most in 3 tiers, `tiers` = tier-only ones; `defs.ts` data,
    `battle.ts` sim hooks, `run.ts` run effects, `team.ts` enemy team effects), `battle/`
    (`engine.ts` BattleSession wrapping the sim, `controller.ts` turn flow + AI sides, `ai.ts`,
    `calc.ts` damage preview, `text.ts` log → Korean messages).
  - `src/ui/screens/` screens. `Town.tsx` (canvas engine) + `TownUI.tsx` (joystick/XYAB, dialogue,
    menus) + `TownLobby.tsx` (who stands where, X/Y menus) = the lobby town.
  - `src/ui/multi/` co-op (host-authoritative `coop.ts`), versus, raid rooms.
  - `public/town/` generated town assets (maps, characters, follower sprites).
  - `tests/` vitest. `BALANCE=1` / `AUGBAL=1` enable the slow balance sims.
    Battle fuzz (`tests/fuzzHarness.ts`; `fuzzBattles` / `fuzzFacilities` / `fuzzRaids`): every battle entry point (configs
    built by `game/climbBattle.ts`, `game/facility/battle.ts`, roulette's `rouletteBattle`) played with random choices,
    gimmicks, switches and items, once never reloaded and once saved + reloaded at every request: no `battle error`, no
    stuck turn, an end, and both plays identical. `FUZZ=1` = many more seeds. A new battle mode or install hook gets a case
    there. Hook state that must survive a reload lives in the battle (`p.m`, side fields, `battle/once.ts`), never closures.
- `server/` Cloudflare Worker + D1 (`migrations/`) + Durable Object rooms (`room.ts`).
- `tools/town/` Python scripts that render pokeemerald maps/sprites into `client/public/town`
  (`render.py` maps incl. the baked-in Battle Tower, `sprites.py` overworld people,
  `followers.py` follower Pokémon from pokeemerald-expansion). `tools/balls.py`: battle ball sprites → `client/public/balls` (+ ball-open particles, the unknown-item icon, the Tera symbol and the Pokémon Center heal machine / healing balls). `tools/fieldicons.py`: battle field-effect icons (Masters EX weather / side icons, ally blue `_L` / foe tan `_R`) and Showdown's
  weather / terrain / room textures and hazard sprites → `client/public/fieldfx` (`BattleState` `FieldChips`, `battle.css` overlays). Downloads go to `tools/town/cache`.
- Protagonists (남/여, fixed; chosen at new game → `meta.townLook` 'm'/'f', `ui/avatars.ts` `heroOf`): the owner's GPT pixel art
  (the grunt standard) in `tools/town/hero_src/` (`<g>_walk_<dir>.png` 3 frames on black; no run frames (owner's call: running plays the walk cycle faster, `Town.tsx` `walkRun`), `<g>_battle.png` and `<g>_throw.png`
  5 frames on green, `<g>_portrait.webp` the illustrated card portrait); `tools/town/hero.py` (shrinks like `npcs.pixel_shrink`,
  each direction scaled on its standing frame, loose pieces join the nearest figure) → `public/town/chars/hero_<m|f>.png`
  (4 directions x stand/walk 1-2 (+ the walk frames again in the run columns), 128 px cells drawn into 32x32, `Town.tsx`), battle front `public/trainers/hero_<g>`
  (one-frame PokeRogue atlas, 200 px, `assets.ts` `isHero`), the throw strip `hero_<g>_back.png` (5 cells 136:96) played at battle
  start (`BattleView` `heroBack`), portraits `public/portraits/hero_<g>.png` + `_bust.png` (profiles, the avatar picker, the card,
  the dialogue box and the gimmick cut-in band (1.9 s; yours, the other player's via room `avatars`, or an NPC with its own bust:
  `BattleView` `uniqueBust`) via `heroBust` / `AvatarImage`). New saves use the hero as `character.avatar`; the basic avatars are
  only the two heroes (other trainers are special avatars).
- Town people: the town runs walk frames step / stand / other step and the run frames back and forth once per tile, keeping
  the run pose between steps. Owner-supplied town people: `tools/town/npcs.py` (sources in `npc_src/`: a 4x5
  walk sheet on black + a portrait on white) → `chars/hg/<gfx>.png` (64 px cells) + bust `portraits/npc/<gfx>.png`; so far
  `office_f` (회사원, 포켓 증권 직원 in the corner). 기원단 grunts `giwon_m/f` (field gfx, bust, battle sprite; light
  brown clothes with bronze jewellery, so story text says 「청동 목걸이를 건 사람들」, never 「검은 옷」): bust from the owner's
  picture (light hair: `PALE`, hand fixes `CUT`); `PIXEL` people come as GPT pixel art the owner makes (Claude never draws):
  `npc_src/<gfx>_<down|left|right|up>.webp` (stand, step, other step on black) → 128 px cells (`PIXEL_RES`, the town draws
  any cell size into 32x32) and `<gfx>_battle.webp` (chroma green) → a local 200 px atlas (`BATTLE_H`; `assets.ts`
  `isLocalTrainer`; the battle fits any atlas into the trainer box). Prompts: one direction per request, 3 frames.
  Owner's call: EVERY new sprite follows this grunt look; the prompt kit is `docs/sprite-prompts.md` (character block +
  action block; walk, run, battle front 2 frames, back throw 5 frames).
  Busts are cut out with `npcs.py` `matte` (edge pixels un-mixed from the background colour; closed-in gaps between hair strands
  removed by their dark surroundings; `KEEP` boxes protect light details like a hair clip). Check them on dark and light backgrounds.
- Battle music is chosen per content, never for the whole game: `settings.battleBgms[content]` (`audio.ts` `BGM_CONTENTS`,
  `bgmContent()` from the screen / facility id); Settings and each content's ♪ button (`BgmButton`) edit one content at a time.
- `tools/region/` 아스달 지방 maps (new region, in development): `mapkit.py` builds maps from pokeemerald metatiles
  (fill, paint, "stamps" cut from real maps on the same tileset pair, rooms copied whole) into `client/public/region/<region>/`
  (+ `index.json` with each map's name/NPCs/signs). One file per area in `maps/`; `python3 tools/region/build.py` builds all
  and checks warps / NPC tiles. The game walks them with the town engine (`Town.tsx`, keys like `asdal/solmoe`): they are part of the
  lobby world (`TownLobby.tsx` merges `index.json`; story roles by NPC id, `meta.asdal`). New saves wake up in
  여명마을 (home 2F), get a starter (나몰빼미/수댕이/브케인) from 시더 박사, and walk 1번 도로 north to 첨탑시티 (the
  old Mauville town; its south road warps to `asdal/route1`, set in `tools/town/render.py`). Edge warps carry `dir`
  (which way you walk in). Plan: the 아스달 plan artifact (story A, chapter 1). Wild Pokemon are visible in the
  grass (symbol encounters: map `wild` tables in `maps/*.py` → index; `TownLobby` spawns a few per map every
  10 min; touching one opens `ui/screens/Wild.tsx`). The adventure party = the first six box Pokemon; HP/status/PP
  carry over, exp is permanent, mom (home) and the Pokemon Center heal, all fainted = back home. Story money is 원
  (`meta.asdal.money`, `game/asdalBag.ts`: prizes from trainers, shop in 원, bag `meta.asdal.bag` with balls/potions;
  NEVER give or charge BP for story things). Buildings are real pokeemerald buildings stamped with `m.place(name, x, y)`
  (`BUILDINGS` in `mapkit.py`: Littleroot/Oldale/Rustboro/Dewford houses, labs, gyms, centers...); rooms are whole pokeemerald
  rooms (`Map.copy`); checkable field objects (boulder / Rock Smash rock) via `m.thing()`. Tone: serious, not childish.
  Chapter 1 「하늘 거울」 (done): 여명 → 1번 도로 → 첨탑시티 (west road) → 2번 도로 → 청동시티 (세미라, rock gym; museum) →
  별빛숲 (기원단 간부 아누 at the star altar) → 3번 도로 (rival 리라 2) → 물보라시티 (우트나, water gym) → ending at the pier.
  Story code: `ui/asdal.ts` (`regionWorld`: NPC `when`/`unless` flags, trainers with sight, story roles by id, flags in
  `meta.asdal.flags`, badges `meta.asdal.badges`, last center `meta.asdal.center`); battles in `ui/screens/Wild.tsx`
  (`startEncounter`, level caps by badges `LEVEL_CAPS`). Trainers in maps: `m.trainer(...)` in `tools/region/maps/*.py`; item balls `m.item(id, x, y, item, n)` (bag id or "won", picked up once, flag `item:<id>`).
  Field systems: `m.obstacle(id, x, y, 'rock'|'boulder')` (바위깨기 with 고인돌 배지 / 괴력 with 물보라 배지, flag `cleared:<id>`),
  `m.berry(id, x, y, kind)` (sprites by `tools/town/berries.py`; a few berries a day, `meta.asdal.berryDay`; berries heal from the
  bag, `asdalBag.ts` `BERRIES`), fishing (`m.fish` table; water tiles in the map JSON; rod = flag `rod` from 수철; `TownLobby`
  `fishAt`), dark rooms (`gym.dark`, `asdal.ts` `lightIn`), story scenes (`Town.tsx` `playScene`: walk/say/hide; use
  `exitScene` in `asdal.ts`, which sets the flag first), 아스달 도감 (`game/asdalDex.ts`, X menu; 시더 박사 rewards `dexr:<n>`).
  청동 대장간 (`asdal/smithy`): a room from the fan-made smithy sheet (`tools/region/sheetroom.py`, `Map.sheet_room` + `m.obj`,
  sheet in `tools/region/assets/forge_tiles.png`); 투발 장인 (`smith`) gives the 곡괭이 and opens `ui/components/Forge.tsx`
  (heat / hammer / quench minigame, grades, selling, daily orders; rules in `game/forge.ts`, state `meta.asdal.forge`);
  mining spots `m.ore(id, x, y, kinds)` once a day; 좋은낚싯대 (flag `goodrod`) unlocks fish rows marked 'good'.
  지하대동굴 (`asdal/underground`, Platinum's Underground on Emerald's Granite Cave B2F): the 지하 탐험가 (`ug_man`, 청동시티
  석공의 집) gives the 탐사 키트 (flag `kit`, needs `pickaxe`); X menu → 탐사 키트 digs down from any outdoor 아스달 map and
  back up to the same spot (`meta.asdal.ugReturn`, `fastTravel(map, at)`). Sparkling walls `m.dig(id, x, y)` (on wall
  tiles; 5 of them sparkle a day, `asdal.ts` `sparkling`) open the Platinum mining minigame `ui/components/Dig.tsx`
  (rules ported from pokeplatinum `src/underground/mining.c` in `game/dig.ts`; graphics by `tools/dig.py` → `public/dig`).
  Finds: spheres / stones / shards → smithy ores (incl. 은광석, 보석 원석, only from digging), fossils → 화석 연구원
  (`fossil_sci`, 청동 박물관) revives them into the box, other treasures sell for 원 to the explorers. State `meta.asdal.dig`.
  Outdoor maps are whole Emerald maps (`Map.copy`, `.crop(x, y, w, h)` for a stretch of a long route): 여명=Littleroot,
  1번=Route101, 2번=Route117, 청동=Rustboro, 별빛숲=Petalburg Woods, 3번=Route104 north, 물보라=Dewford, 4번=Route106,
  해송=Lilycove, 5번=Route120 north, 6번=Route111 desert, 잿빛마을=Lavaridge, 등대시티=Slateport, 7번=Route105. Where pieces are joined (an exit closed with trees, a gap opened), `m.mend(cells)` redraws
  them with metatiles that sit side by side in the original maps (the town renderer mends its forest padding the same way).
  Copied maps also save the layout's 2x2 border blocks (`<key>_border.png`, `border` in the JSON); `Town.tsx` repeats them
  round a map smaller than the screen. 천둥봉 is walled with the dojo set's own palisade.
  `build.py`'s check also fails on signs on bare ground, doors/stairs with no warp (use `m.close()`), warps off door tiles.
  Gates (ids with gate/guard/road/seal, obstacles) must really cut the way: the check fails if you can walk around them.
  Story auto-play: `client/tests/storyPlaythrough.test.ts` (+ `tests/storyWalk.ts`, Town.tsx's movement rules) walks a new save
  through 1장-4장, the league and 기원단의 남은 자들 on the real maps (warps, ledges, surf, guards/rocks by flag, regionWorld's talk
  spots, battles won) step by step as `asdalGoal` names them, and checks no `when`/`later` flag is dead and every gate opens;
  the kings are reported, not required. New chapters add their steps to its `STORY` (and to asdalGoal).
  Tile behaviours (`tools/town/doors.py`, used by both renderers): animated doors (`doors` + `<key>_doors.png`, pokeemerald
  door_anims), ledges (`ledges`, hop down one way), PCs (`pcs`, open the box), escalators (`escalators`) in each map JSON.
  Chapter 2 「바다 건너」 (done): 물보라 pier 우트나 (`naru_pier`) teaches 파도타기 (flag `surf`; `Town.tsx` surfing, water tiles
  are `surf` in the map JSON, `m.surfwild` tables) → 4번 수로 (Route106 sea) → 해송시티 (Lilycove: rival 리라 3, 비행 gym 에타나
  badge `wind`, contest hall, 키우미집, hideout cave guarded until `badge:wind`) → 기원단 아지트 (Aqua Hideout, 이슈타르 (id `mago1`) → flag
  `hideout`, which opens the west road) → 5번 도로 (Route120) → 천둥봉 (TAAR fan tileset dojo, 격투 gym 엔키두 badge `fist`, 주지
  스님 heals) → 옛 도읍 유적 (statues `rp_*` in order ne→se→sw→nw → `ruins_open`) → 고분 (이슈타르 2, then 레지스틸 → flags
  `registeel`, `mirror2`, `ch2`). Fan tilesets: `Map.taar(...)` (TAAR triple-layer sheets in `tools/region/assets/taar/`).
  Chapter 3 「불과 얼음」 (done): 옛 도읍 유적 south road (rubble until `ch2`) → 6번 도로 (Route111 desert crop, `m.roam = 'sand'`:
  wild Pokemon roam the sand) → 잿빛마을 (Lavaridge; 불꽃 gym 사르곤=Blaine badge `fire`, Lavaridge gym's two floors, holes and
  ladders with `dir`; 온천 할머니 heals) → rival 리라 4 at the south-east road (guards until `badge:fire`) → 등대시티 (Slateport;
  얼음 gym 아다파=Pryce badge `ice` in the battle tent = Sootopolis gym B1F) → 등대항: 아누 2, then 기원단 두목 마르두크 (Giovanni, id `chiu`)
  and 리라 leave on the black ship (`ch3`). 7번 수로 (Route105) east of 등대시티 by surf.
  Chapter 4 「탑의 문」 (done): 해송 east sea → 8번 수로 (Route124) → 에리두시 (Mossdeep; 에스퍼 gym 니사바=Sabrina in FireRed's
  Saffron Gym with its pads, badge `psy`, leader `when='ch3'`; 별 관측소 = Space Center: 우제트 토트=Will) → 9번 수로 (Route131, the
  pillar's pool opened to the sea) → 하늘기둥 (Sky Pillar, all floors; 기원단 간부 네르갈=Proton on 5F; on top 마르두크 1 + Rayquaza +
  리라 who comes back, flag `sky`) → 5번 도로's north forest path (guards until `sky`) → 니네베 (Fortree; 풀 gym 아루루=Erika badge
  `garden`; 세크메트=Karen at the west gate) → 아비도스 계곡 (FireRed Ruin Valley; 아누비스=Koga) → 우제트의 성소 (Tanoby chamber; 라=Lance,
  flag `ujet`) → 첨탑 tower lobby elevator → 포켓몬 타워 꼭대기 (FireRed Trainer Tower roof): 마르두크 2, the gate opens a crack and he
  walks through; 라 seals it (`ch4`). 아스달 리그 (A2): 9번 수로 east → 우르 (Ever Grande) → 챔피언로드 (Victory Road, obstacles from
  its boulders/rocks, guard until `ch4`) → 리그 본관 → 사천왕 길가메시=Bruno, 아르테미시아=Misty, 다리우스=Surge, 쿠푸=Brock (each room's
  back door sealed until beaten) → 챔피언 니므롯=Blue (`champion`) → 전당 (`fame`). `m.autodir = True` on copied floors picks the
  arrival side of ladders. 세상이 반응하는 마을 (A3): NPC `later=[(flag, text), ...]` (last that holds wins).
  Three kings (optional): 바위의 왕의 무덤 (Desert Ruins on 6번 도로: push the boulder the inscription names, `dr_open`),
  얼음의 왕의 동굴 (Island Cave on 7번 수로: read the inscription, keep still a minute, `ic_open`, TownLobby), 쇠의 왕 (고분).
  Inscriptions are 아스달 옛글 (`game/oldScript.ts`): in map text ⟪...⟫ is carved letter by letter in Unown glyphs
  (`tools/town/glyphs.py` → `public/glyph`, pokeemerald Unown icons); the 해독표 comes in 6 pieces from NPCs with
  `glyph=n` (flag `glyph:<n>`), and the dialogue shows what you can read under each syllable. Caught = flag `regi:<species>`; beaten, a
  king stays for another try; all three (`regi3`, derived in `flags()`) wake Regigigas in the 고분. Story NPC gfx
  `mon:<species>` draws a Pokemon with its follower sprite. Quick battle is only for grass spawns and fishing.
  Night: map objects with `time='night'` (NPCs, trainers, items) and `'night'` wild rows. Strong wild Pokémon (big, red aura)
  and shinies show on the map (`TownLobby` `wildsFor`). Systems: 키우미집/eggs `game/daycare.ts`, 포켓블럭/콘테스트
  `game/contest.ts` (Emerald contest data/graphics by `tools/contest.py`), habitats in the 아스달 도감, 비밀기지 + 구슬 상인
  `game/base.ts` (bases ride on the trainer card so others can visit), smithy held items (`held` recipes) and repair jobs.
  사파리존 (`tools/region/maps/safari.py`: Emerald's Safari Zone, four areas + rest house, gate off 5번 도로's west edge): pay
  `SAFARI_FEE` 원 at the desk (`sf_desk`) for 사파리볼 and steps (`meta.asdal.safari`); no battles, touching a wild one opens
  `ui/components/Safari.tsx` (ball / bait / mud, rules in `game/safari.ts`); out of steps or balls you are sent back to the gate;
  walking in unpaid bounces you. Many species live only there.
  Field weather (`game/weather.ts`): `m.weather = [(kind, %)]` per map (rain / fog / snow / sand), rolled every 6 hours
  (`weatherOf`, same for everyone); wild rows with a weather as 5th item come out only then; battles there start in it
  for good (`fieldWeather` install; fog has none). Drawn in `Town.tsx` `drawWeather` with Emerald's sprites
  (`tools/town/weather.py` → `public/town/weather`).
  아스달 지도 (X menu, `ui/components/AsdalMap.tsx`): Emerald's region map (`tools/region/regionmap.py`, run by build.py); each
  map sits on its source map's section (`sec` in index.json; fan-tileset maps set `m.sec`, rooms take the section of the outdoor
  map that leads in). Outdoor maps you enter set `visit:<key>`; with 갈매기 배지 (`wind`) 공중날기 to visited towns (`FLY`), outdoors
  only. Asdal towns are not in 빠른 이동.
  함께 걷기 (`ui/multi/together.ts`, screen `Together.tsx`): talk to another player → 함께 걷기 신청; partners fight ordinary
  trainers (not story / boss ones) as a doubles team when both are on the same map: the spotted player hosts the sim, 3
  Pokemon each from their own parties, each picks for their own; each save applies its own result (`tgApply`: HP, exp via
  `Wild.tsx` `giveExp`, prize, `t:<id>`). Messages go through the town's room (`to`-addressed); the subscription outlives
  the town screen. A partner who can't answer in 4 s = a solo battle. Test: `tests/together.test.ts`.
  Online, everyone on the same build sees each other in the world (`/presence/<build>/ws` room, `getPresence`).
  Cast: each story character is an HGSS character, the same on the field (`hgss.py` CAST), in the dialogue bust and in battle
  (세미라=Jasmine, 우트나=Morty, 에타나=Clair, 엔키두=Chuck, 사르곤=Blaine, 아다파=Pryce, 니사바=Sabrina, 아루루=Erika, 아누=Archer, 이슈타르=Ariana, 마르두크=Giovanni, 네르갈=Proton,
  리라=Lyra (battle: `rival_f`, no Lyra art exists), 시더 박사=Oak; 기원단 grunts = the owner's own `giwon_m/f`). Generic NPCs show a bust only
  when it is the same class (`TownLobby` `PORTRAIT`), otherwise their own overworld sprite. Trainers say their intro on the
  field (Talk `then` starts the battle), like the games; trainer teams draw on all generations by class.
  Presentation: a trainer who spots you shows pokeemerald's "!" emote (`tools/town/emotes.py` → `public/town/emote_*.png`);
  field battles open with `ui/battleTransition.ts` (flashes, then black bands; wild / trainer / boss variants). In battle a
  Pokemon waiting for its ball is `.fx.hidden` (no fade, keyed by slot+index so a new one never shows early); when the foe
  trainer steps back in (last Pokemon, the end) their Pokemon go `away` and the foe info box hides.
  `tests/lobbySpots.test.ts` fails if a lobby-town person stands on a blocked tile (roof, wall, trees).
  HGSS field sprites (owner's choice: maps stay Emerald): `tools/town/hgss.py` reads pokeheartgold's overworld models
  (NSBTX textures, `tools/town/nsbtx.py`; repo cloned into `tools/town/cache/pokeheartgold`) into `chars/hg/<gfx>.png`
  (32x32, the protagonists' layout; `"hg": true` in chars.json, drawn like the hero) for ordinary classes, and into
  `follow/<id>.png` for gen 1-4 followers (run it after followers.py).
  Tall grass parts and covers feet (Emerald's field effect, `fx_tall_grass.png` from emotes.py).
  Convenience: area name pop-up (`tools/town/popup.py` → `public/town/popup`, Emerald frames per MAPSEC; `Town` `place`,
  `TownLobby` `placeOf`: outdoor maps + caves/ruins `DUNGEON`), 대화 다시 보기 (`Town` `dialogueLog`), 모험 파티
  (`ui/components/AsdalParty.tsx`: swap order, bring in from the box, team presets), habitats and other players on the
  아스달 지도 (`AsdalMap` `marks`/`players`), scene camera (`playScene` steps with `who` turn the camera to that NPC,
  `state.focus`), place music by map + night tracks (`PLACE_BGM`, `NIGHT_BGM`), 가벼운 모드 (`settings.lowFx`).
  PC keys can be rebound (`ui/keymap.ts`, 설정 → 키 바꾸기; read keys with `keyFor(action)`, never hard-code U/I/G/L/F).
  External box: boxes with names and Emerald wallpapers (`tools/town/wallpapers.py` → `public/box`, `Storage.boxes`,
  `Mon.box`), markings ●▲■♥ (`Mon.marks`).
  기원단의 남은 자들 (after `ch4`): 시더 박사 points to 에리두; 기원단 서기 나부 (Petrel, `nabu`, 서기관의 집 = his father's) tells
  the origin (the openers' star-priests; 마르두크 revived them 20 years ago; his village on the 등대시티 coast was lost to a tidal
  wave) → flag `nabu` → 해송 아지트 again: 네르갈 2 (`nergal2`), 에레시키갈 (`ereshkigal`, Nergal's sister, Emerald hex maniac
  `mystic_f` + PokeRogue `hex_maniac`) with 이슈타르 → the remnants scatter (`giwon`); 아누 waits at 등대항 (`anu_sea`).
  Chapter 5 「문 너머」 (`maps/beyond.py`, after `fame` + `giwon` = derived `ch5ready`): someone knocks inside the gate; at the
  tower top 에레시키갈 2 (`eresh5`) tests you, 라 and the mirror open it (`ch5_gate`, 라 `ra_door` lets you back in) → 문 너머
  (Emerald's Navel Rock: harbor `bd_harbor` with 토트 to go back, island 「처음의 바다」 `bd_shore`, its sea made surfable) → west
  over the sea 「잠긴 마을」 (Pacifidlog `bd_village`, 마르두크's village on the evening before the tidal wave, people are memories
  but the boy = young 마르두크) → 마르두크 3 (`marduk3`, `ch5_marduk`) → the island cave down to 「바다의 심장」 (`bd_bottom`):
  가이오가 Lv.70 with the 쪽빛구슬 (`tiamat`, `ch5`; caught = `kyo:caught`, otherwise it stays) → back at the tower; 마르두크 at
  등대항 with 아누 (`marduk_sea`). Level cap: 70 after `champion`, none after `ch5` (`Wild.tsx` `levelCap`).
  Player-facing text NEVER names real countries (Babylon, Egypt, the Nile...): say 「두물 왕국」 (the clay-tablet kingdom across
  the western sea) and 「모래강」 (the river kingdom); gods' names (마르두크, 티아마트...) are fine.
  Story direction (owner's call): ancient civilisations are the main axis, Korean myth only in old names. The tower =
  the sky stair that 아스달's founders, Babylon and Egypt all built (Etemenanki); its top = 「신들의 문」; 하늘 거울 = the
  key (Ishtar's eight-pointed star). 기원단 = a cult of the old gods of the clay-tablet kingdom (Babylonian names) ONLY: head 마르두크 (Giovanni, id `chiu`), officers 아누
  (Archer), 이슈타르 (Ariana, ids `mago1/2`), 네르갈 (Proton), 나부 (Petrel), 에레시키갈; new officers also take those gods' names. Third faction 「우제트」 (the Eye of Horus; renamed by the owner)
  (Egyptian, from ch. 4): heirs of those who sealed the gate, will break the mirror to keep it shut; 라 = Lance, 토트 =
  Will, 아누비스 = Koga, 세크메트 = Karen (HGSS models + PMEX busts + PokeRogue sprites). New towns / people get names from
  ancient places and myths (not gods' names: those belong to 기원단 / 우제트) or Pokémon-localization-style plain names; never
  names straight from Korean history or myth, and no object-words as personal names (renamed by the owner: 솔뫼→여명,
  송학→첨탑, 곰나루→물보라, 무학사→천둥봉, 가마골→잿빛마을, 미추홀→등대시티, 단목→시더, 하늬→리라...; ids, map keys and flags keep
  the old romanised names: `solmoe`, `hanui1`, `dodam`...). The 곰 제단 is only a local folk tale over older star altars.
  FireRed maps: `Map.copy(key, 'fr:<MapName>')` reads pokefirered (Tanoby chambers, Ruin Valley, Dotted Hole, Sevault
  Canyon...; `render.py` `fr:` paths, 32-bit attributes and behaviours translated by name, 640-tile primaries); set
  `m.sec` to an Emerald section for the region map. There is no Pokémon fan-made Egyptian tileset worth using; ancient
  places use these real ruins (+ Emerald's Desert Ruins, Sky Pillar, Mirage Tower, Sealed Chamber).
  Field extras (4차): 연속 포획 + 빛나는 부적 (`game/asdalLuck.ts`, `meta.asdal.chain`, flag `charm` from 시더 박사 when the 아스달 도감 is full),
  패러독스 rows wait for `ch4` (wild row 5th item = a flag → `when`), 자전거 (flag `bike` from the lobby bike-shop owner, `Town` `bike`,
  `meta.asdal.riding`), 도구 등록 key (`keymap` action `item`, `meta.asdal.registered`), 최대어 기록 (`game/fishRecord.ts`, the
  3번 도로 fisherman pays for new records), 떠도는 세 마리 (`game/roamers.ts`: hourly maps, Suicune follows rain, `wildFlees`
  in the controller, caught = `roam:<species>`).
  동행 포켓몬과 대화 (HGSS walks, `game/followerTalk.ts`): A on the follower (`Town` pet spot → `Follower.talk`, glue in
  `TownLobby` `petTalkRef`) picks a line by place (`placeKind`: center/gym/cave/ruins/forest/desert/shore/sea...), field
  weather, hour, season, HP/status, friendship, its types and story maps (`SPECIAL`), with an HGSS emote balloon over it
  (`emote_follow.png`: pokeemerald-expansion's HGSS rip, `emotes.py`; `EMOTIONS` order), sometimes on its own while walking
  (`Follower.idle`). Talks give +1 friendship up to `TALK_GAIN_MAX` a day; in 아스달 it may hand over a bag item once a day
  (`petTalk`, deterministic by uid/day/talk; `meta.pet`). A fainted Pokemon doesn't follow (first one that can walk). Test: `tests/followerTalk.test.ts`.
  야생 성격 (`TownLobby` `temperOf`: shy ones keep away, bold ones chase, day creatures sleep at night and start the battle
  asleep), 발자국 추적 (`game/trail.ts`, one trail a day, Emerald's sand footprints `fx_footprints.png`, `Town` `prints`),
  field-move cut-in (`Town` `fieldMoveCutin`), boss AI (`aiPotions`, trainer `last=` line in maps).
  박물관 전시 (`game/museum.ts`, `ui/components/Museum.tsx`: lend dug finds to the 청동 박물관 curator; full halls pay),
  별의 신전 (`maps/startemple.py`: Mirage Tower floors off 6번 도로; roof altar `st_altar` at night opens `ui/components/Stars.tsx`,
  join tonight's MUL.APIN constellation (`game/stars.ts`, `meta.asdal.starNight`) → its Pokemon; meteor nights: Jirachi once).
  하피 강 (`maps/river.py`, Route119's south half, west edge of 6번 도로): floods one week in two (`game/flood.ts`): the client
  loads `asdal/river_flood` for `asdal/river` (`seasonal` in `Town` mapUrl, index aliased in `TownLobby`); `paint()` there solves
  shore pieces for new water with `Map.solve` (a constraint search: every side-by-side metatile pair must occur in
  Emerald; also closes cropped edges in `base()`); 강지기 (`rv_keeper`) tells the season.
  사막 대상단 (`game/caravan.ts`, `ui/components/Trade.tsx`): a caravan (merchant + mon:hippowdon/camerupt, injected by `regionWorld`
  `extraNpcs`) stands in one town a day (`CAMP`), sells goods (`meta.asdal.cargo`, 10 max); marts buy them (`clerk_ball`, `MARTS`),
  dear where wanted. Carrying goods, 사막 도적 trainers (`bandit<day>`, `AMBUSH`) wait on some roads; losing takes half the load.
  전차 경주 (`game/race.ts` sim, `ui/components/Race.tsx` canvas; 니네베 `nv_race`): 잔디=제브라이카/tall grass, 더트=만마드/boulders,
  돌파=뿔카노/breakable rocks, 장애물=가라르 날쌩마/fences; art cut from Emerald maps by `tools/race.py` → `public/race`; records `meta.asdal.race`.
  공중정원 텃밭 (`game/garden.ts`): six plots `gd_1..6` in 니네베 (one row, neighbours cross into rarer berries `MUTATIONS`), 2 h stages,
  water once a stage (물뿌리개 = flag `pail` from 정원사 `nv_man`; rain in 니네베 waters all), stage sprites from `tools/town/berries.py`.
  샌드위치 파워 (`game/sandwich.ts`, `ui/components/Sandwich.tsx`): bread + fillings (등대시티 장터 `mc_market`) + berries → 30 min `meta.asdal.meal`:
  type ×4 in `wildsFor`, catch ×1.5 (`catchMult`), exp ×1.5, shiny ×3 (`shinyOdds`); X menu 샌드위치 when you have bread.
  포켓몬 목장 (`game/ranch.ts`, `ui/components/Ranch.tsx`): 2번 도로's old day-care pen; 목장지기 `r2_ranch` takes up to 8 box Pokemon
  (not the party), shown as `ranch:<uid>` mons (`extraNpcs`); talking: friendship 2/hour stayed, a found item once a day (35%).
  아스달 라디오 (`game/radio.ts`, `ui/components/Radio.tsx`, X menu): 행진곡/자장가 change grass spawn counts (`density`), 박사 방송 =
  today's 대량발생 (`outbreak`, species ×6 on one map), the night ??? 주파수 names where unfound 해독표 pieces wait.
  탑의 고대 층 (`game/ancient.ts`): with `ch4`, a solo non-augment climb gets `options.ancient` (Starter) and goes on to stage 11
  (에테메난키: 네르갈 → 마르두크) and 12 (신들의 문: 세크메트 → 라); `lastStage(run)` replaces the fixed 10.
  피라미드 탐사 (`game/pyramid.ts`, `ui/screens/Pyramid.tsx`, screen 'pyramid' from the raid desk / lobby): Max Adventure, solo + 3 bots,
  rental Lv.65, 4 forked chambers + a legendary; `RaidEngine` with `{ max: true }` (boss Dynamaxed, gauge → Dynamax); `RaidBattle` exported with `send`.
  With friends: `ui/multi/pyramidRoom.ts` (host-authoritative like the raid room; solo = the same host with no room): each
  picks a rental, fork by vote (tie = host), the first to ask takes the beaten Pokemon, a trainer who leaves is played by a
  bot (`RaidEngine.autopilot`); each keeps one beaten Pokemon at the end. Invites kind 'pyramid'. Test: `tests/pyramidRoom.test.ts`.
  Type-check with `npx tsc -p tsconfig.app.json --noEmit` (the root tsconfig has no files).
- Presentation / convenience (5차): battle `ui/components/battle/` (`BattleWeather` canvas weather from Emerald's field
  sprites, `HitFx` hitstop + damage numbers (`settings.damageNumbers`), `VsIntro` for `TrainerInfo.boss`, `VictorySummary`
  after a won non-wild battle, tallied by `game/battle/tally.ts`; callers may pass `rewards`); doubles undo
  (`controller.unchoose`, `Feed.undo`), target highlight (`.mon.hl`, `.acting`), bag favourites (`settings.bagFav`).
  Move anims (`ui/battleAnim.ts`): PokeRogue `focus` 1/2/3/4 placement; `ALIAS` maps moves without a file.
  Climb: `ClimbBanner.tsx` (floor sign, stage clear band), route preview (`game/route.ts`, `MapView` `RouteCard`).
  Town: `game/asdalGoal.ts` (다음 목표 HUD), interaction icons (`Town` facing hint, `hint: 'check'`), dialogue auto
  (`settings.talkAuto`), `game/daylight.ts` sky tint, `ui/footsteps.ts` (synth, `settings.footsteps`), 오늘 할 일
  (`game/todo.ts`), badges (`settings.badges`). Shared team presets `game/presets.ts` (`meta.teamPresets`, trimmed per
  picker with `allow`). Right click = Esc and wheel → sideways rows (`ui/keys.ts`). Invites join via `ui/multi/join.ts`;
  sockets reconnect with backoff + ping (`net/room.ts`), `LinkStatus` chip, rejoin offer after reload (`social.ts`).
- Battle mechanics fixes (6차): wild battles end on phazing / Teleport like the games (`game/battle/wildEscape.ts`, `-escape` →
  `escape` event + exit animation), foe knowledge survives a resume (`game/battle/known.ts`, `ControllerSave.seen`), field looks
  (Minior shell / Palafin, `game/battle/look.ts`), locked turns auto-run (`controller.ts` `autoSlots`), AI and preview share
  `calc.ts` `movePower` / `moveTypeOf`; Hidden Power is Dark everywhere (IVs are 31, `dex.ts` `moveType`).
- `docs/` balance reports.

## Commands
- `cd client && npm run dev` (dev server), `npm run build` (tsc + vite; must pass), `npx vitest run`.
- `cd server && npm run typecheck`.
- Push to `main` deploys (GitHub Actions → Cloudflare; D1 migrations are applied by the workflow).
  Check with `gh run list -L1` / `gh run watch`.
- PC app (`desktop/`, Electron): loads the live site (falls back to the bundled build offline), so web deploys
  reach it at once. Shell changes need a release: bump `desktop/package.json` version, then `gh workflow run
  desktop.yml` (tag pushes are blocked from Claude sessions); installed apps auto-update from GitHub Releases.
- `client/e2e/smoke.cjs`: browser smoke test of the built game (`npx vite preview` then `node e2e/smoke.cjs
  http://localhost:4173`); the deploy workflow runs it before deploying. The page exposes `window.__pt` with `?e2e`
  (+ `createMon`; `window.__ptCorner` opens town corners / dig / safari from `TownLobby`).
  `client/e2e/flows.cjs` (same usage, ~15 min, NOT in the deploy workflow; sections as extra args, `E2E_ANIM=1` = default
  settings with animations, `E2E_OUT` = screenshot dir): flow audit of every screen, X/Y menu row, town corner, facility,
  the climb, raid/pyramid, 아스달 battles, reloads mid-battle / mid-dialogue / after a battle, two tabs, offline, a slow
  server, phone size. Fails on page errors, the ErrorBoundary screen, Esc or 닫기 not leading out. Run it after UI flow changes.
  Flow rules it found: a climb battle's paid steps are kept in `run.pending.after` (a reload goes on with them, never the
  battle again); `BattleView` `patch` never creates a half slot; screens with nothing to show go back to the lobby;
  the ErrorBoundary always offers a way out; `restoreSession` never switches the account under a player; API calls time
  out (45 s). `BattleController` recoveries (`safely`) are reported through `onBattleRecover` (wired in `Report.tsx`).
- Bundle: `tools/build-learnsets.mjs` makes `src/data/gen/learnsets.json`; unused @pkmn/sim data is stubbed in
  `vite.config.ts` (`simStubs`). Re-run the script after updating @pkmn/sim.
- Browser checks: Playwright is available (`require('playwright')`); log in with "오프라인으로 플레이".

## Rules and decisions
- All player-facing text is natural Korean with correct josa (`game/battle/josa.ts`). Battle log text: `game/battle/text.ts`;
  `tests/battleText.test.ts` fails on raw simulator text or effects with no message. In-battle Pokemon details use the same `MonSheet`
  as everywhere (a foe's shows only what has been revealed: `FoeKnown`).
  Augment text says "자신의 포켓몬 / 자신의 파티", never "우리 편" (confusing in co-op).
- Augments: all unlocked; picks show 3 of one tier, each option rerollable once; no option may be a
  strict upgrade of another (remake it instead). Balance targets per tier (win-rate delta):
  Silver +3–6%p, Gold +6–12%p, Prism +12–20%p; Prism usually carries a cost. See `docs/augment-balance.md`.
  Ideas: s01-s50 / p01-p25 / e01-e25 are the stat, economy and opener ones; s51-s77 (battle twists: type changes, echoes,
  mirrors, decoys, rhythms, coin flips, shared damage, revival), p26-p52 (gambles, route leaps, shop twists, recruiting,
  party-shape synergies, play-style prizes) and e26-e52 (boss phases, revival, arena rules, lingering curses, counters to
  your strongest Pokemon, an all-in Tera trainer) must change how a battle or climb plays, not add flat stats. Each tier of
  each scope keeps at least 25 of these (`tests/augTwists.test.ts`). Team-building enemy augments that do nothing in a
  battle alone go in 운빨 대전's `TEAM_ONLY` (`facility/luck.ts`).
- Cloud saves (several devices): each server slot has a `rev` (migration 0005); `ui/save.ts` uploads only on top of
  the revision it built on (`PUT /slots/:n` with `baseRev`, 409 + the newer save otherwise; old clients without
  `baseRev` keep last-save-time-wins). On 409: no local changes = take the server copy; else a three-way merge in
  `game/saveSync.ts` (base = server copy at our rev, kept in `pt:base:*`) with a rule per field (`RULES`: currencies /
  bag counts add both deltas, never max; flags/dex/badges union; box Pokemon by uid; climbs, forge, stocks...
  conflict when both changed). Unmergeable → `SaveSync.tsx` asks which copy to keep; the other goes to the server
  backups with a note. A NEW meta field needs a rule there if both devices can change it (default: objects merge
  key by key, other values conflict). Lost upload answers: `SaveSlot.writes` ids + `pt:pend:*`. Two tabs: the tab that
  opens a slot owns it (BroadcastChannel `pt:saves`), the other stops saving it. Tests: `tests/saveSync.test.ts`.
- Admin: if the `ADMINS` var is empty, the first account (user id 1) is admin.
- BP prices (owner's call, fixed, no market factor): Mega Stone 1000, Z-Crystal 750, any other BP item 100, box expansion 250,
  ability 100 / hidden ability 750, box egg moves 250 (TM moves can't be bought; level-up moves free). Rare Candy can't be
  bought with BP (box Pokemon grow outside; experience candies come from raids). Box Pokemon arrive with 0 EVs: EVs are
  bought (2 BP per 4, up to 508, `storage.ts` `buyEvs`, `Mon.evBought`) and spread freely within what was bought.
  Exception: elite wild Pokemon (강한 기운, `enc.alpha`) keep their EVs. The climb's 알기술 해금 was removed (save v4
  refunded it); climb starters only use moves they relearn at `STARTER_LEVEL`.
- The climb no longer sends Pokemon to the external box at the end: the box is filled by outside content only
  (아스달, raids, pyramid, safari...).
- 완전 운빨 대전 random held items: battle items only (`sets.ts` `luckPools`: items with a sim effect + `LUCK_ITEMS_EXTRA`,
  minus EV training `LUCK_ITEMS_NO`, species-only, evolution items, sweets; drawback items like Iron Ball stay).
- 포켓 증권 (stocks, `game/market.ts`, `ui/components/Market.tsx`; `corner.ts` = slots + re-exports) trade in 원 (story money), not BP:
  16 companies in 6 sectors + funds, prices a pure function of a 10-minute tick moved by the world (caravan, flood, weather,
  outbreak, meteors, weekly race/contest, 기원단 raids), news + rumors, shorts, reserved orders, dividends, capped by badges. Online battles have turn timers (`ui/multi/turnTimer.ts`);
  a refused AI choice or a simulator error never stalls a battle (`controller.ts` `safely`, `engine.autoChoose`).
- Raid board (`game/raid.ts`) is always 10 normal (★1-5, new board every 2h; a beaten one is replaced by a
  random normal raid within a minute) + 3 hard (★6-7) + 1 event (admin event if running), new every 12h; a beaten
  hard/event raid respawns 10 minutes later until the board resets. Respawns are per player (`meta.raidGen`);
  raid ids `kind:window:slot:gen` rebuild the boss on any client. ★7 species are caught only once.
- Lobby town: functions live in the X menu (your things) and Y menu (online); NPCs mostly just talk.
  Exceptions: Battle Tower lobby desks (start a climb), raid cave desk. Controls: fixed joystick
  (side/height in settings), Switch-style XYAB, keyboard, gamepad, optional tap-to-walk.
  Dialogue portraits: real busts (Pokémon Masters EX icons, `tools/town/portraits.py` → `public/portraits/npc`, `'npc:<name>'`
  in `TownLobby` `PORTRAIT` / `asdal.ts` `STORY_PORTRAIT`); classes with no bust still use a trainer-sprite crop.
- Sprite standard (owner's call): every original sprite follows the 기원단 grunts' look (GPT pixel art the owner makes:
  HGSS-style chibi field strips, B/W-style full-body battle art; `docs/sprite-prompts.md`). Claude writes prompts and wires
  results in, never draws.
- Copyrighted assets are fine (local, small-scale use). NEVER draw our own art (buildings, props, rooms, sprites):
  use real Pokémon game assets, or fan-made Pokémon assets. Owner-supplied art (the protagonists) is the exception.
- PC keys: town WASD/arrows (a tap turns in place), U=A I=B O=X-menu P=Y-menu, Shift run, mouse click-to-walk.
  Battle: number keys press `[data-numkeys]` buttons, Space/Enter/U advance, Esc/I back, G gimmick, L log, F speed.
  Esc anywhere closes the top window / presses the screen's 닫기·돌아가기 (`ui/keys.ts`). Show keys with
  `<Kbd k=".." />` before a label (hidden on touch); never over the text. Touch pad is mobile-only.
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
are drawn again; `sets.ts` `luckPools(doubles)` leaves some out (`LUCK_NEVER_*`) and draws partner-only ones in doubles only
(`LUCK_DOUBLES_*`); texts `dex.ts` `LUCK_*_DESC`, shown with 「[운빨]」 while a 운빨 screen calls `setLuckText`. Test: `tests/luckFormat.test.ts`.
Once a tournament (players and bots alike): 랜덤 강화 (`luckUpgrade.ts`: a reward kind; Mega / Primal / Gigantamax (`Mon.gmax`) / Rotom /
Origin / Bloodmoon / Crowned... forms, the needed item replaces the held one, ability unchanged, 25% miss) and 증강 교체 (after a win,
instead of that round's swap: one of your augments for a same-tier one of the beaten trainer's, `swapAugs`). Doubles 4v4
(`FacilityState.rules.doubles`, 8 rentals; records `recordKey(id, level, true)` = `luck:50:d`). Room rules `LuckRules` (`luck.ts`:
doubles, augment tier, golden rate, coins, fate coin, upgrade, aug swap, turn timer; host message `lk-rules`, `cleanRules`).
운빨 업적 (`luckAch.ts`, `meta.luckAch`): BP only, never titles/backgrounds; `noteLuck` in Facility.tsx counts events.
기묘한 조합 도감 (`game/facility/oddities.ts`: funny pokemon+ability / pokemon+move pairs from won battles, moves only when used,
`meta.oddDex`, `ODD_BP` per new entry, shown in Records); 드래프트 방 (room setting `draft`: pool = players × 6, a fresh random
order each lap, 60 s per pick then random, 3 each; then the usual bracket).
Lobby desks: desk2 = Tower/House, desk3 = Factory/Roulette, desk4 = 하나의 난관 / 월드 토너먼트 / 운빨 대전.
Sim note: register augment effects inside the existing format handlers (`augments/battle.ts`); an extra handler on
the same event changes the simulator's tie-breaking and so every random roll.
Reached from the Battle Tower lobby desks. Common rules: level 50 or 100 (chosen on entry, auto-scaled);
no restricted legendaries or mythicals; at most ONE of 600-BST line / sub-legendary / rare (same classes as
passive pricing in `game/passives.ts`) per team; no duplicate species or items; win streaks, BP rewards,
resume mid-streak; multi battles may use a friend or an NPC partner.
- 배틀타워: own Pokémon, singles, 3 mons, 7-win sets, boss = Tower Tycoon.
- 배틀하우스: own Pokémon, MULTI (doubles) only; boss = 2 random of the 4 Battle Chatelaine sisters.
- 배틀팩토리: rentals, pick 3 of 6, swap one with the beaten team after each win.
- 배틀룰렛 (Gen 4 Pt/HGSS Battle Arcade, but with rentals): a roulette before each battle picks a rule/effect;
  effects should be varied and inventive (see the proposal in the conversation / later doc).
- 하나의 난관 (Gen 5 Black City / White Forest style): roguelike, no time limit, same difficulty in both.
  Black mode: all battle gimmicks allowed. White mode: no gimmicks and no passives.
- 포켓몬 월드 토너먼트: 8-person brackets of strong trainers from the whole series picked at random;
  players in the same room can enter together (player vs player = live PvP), NPCs fill the rest.
