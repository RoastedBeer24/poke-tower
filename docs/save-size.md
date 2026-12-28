# Save size

Measured by `SAVESIZE=1 npx vitest run tests/saveSize.test.ts` (`game/saveSize.ts` `measureSave`) on a synthetic
heavily played save (`heavySave()` in the test): a full box of 80 + 200 ranch Pokemon, 50 finished climbs, species
usage in all 10 modes (150 species each), every dex / record table filled, 300 배틀하우스 rooms played, 60 mine spots
taken, a 30-day TP log (what a merge from an older copy can leave: `tpLog` is a `newer` field), a finished and paid
climb left in the save, zero counters.

| part | before | after `compactSave` |
| --- | ---: | ---: |
| **total** | **333,908 B** | **297,539 B** (-11%) |
| meta.storage (box + ranch, 280 Pokemon) | 162,027 | 161,243 |
| meta.usage | 39,725 | 39,725 |
| meta.oddDex (200 entries) | 25,819 | 25,819 |
| meta.history (50 climbs) | 23,624 | 23,624 |
| run (finished and paid) | 16,462 | 0 |
| meta.tpLog | 11,761 | 4,593 |
| meta.seen (1,000) | 10,598 | 10,598 |
| meta.augStats | 9,758 | 9,758 |
| meta.useLog | 9,141 | 3,200 |
| meta.houseSeen (300 rooms) | 4,501 | 301 |
| meta.works (mine takes) | 1,462 | 131 |
| meta.stats | 998 | 522 |

Server limit per save: 1,500,000 B (`MAX_SLOT_BYTES`); a save like this is about a fifth of it.

## What `compactSave` drops (ui/save.ts `migrate`, every load / every copy a merge sees; idempotent)

- `run` once it has ended and been paid (`status !== 'active'` and `rewarded`): only 로비로 was left to press.
- `meta.tpLog`: days older than the last 14 (`TP_LOG_DAYS`; `logTp` trims only when something is logged), zero sources.
- `meta.useLog` (plays per day, admin stats): the last 7 days (`USE_LOG_DAYS`).
- `meta.houseSeen`: the latest 20 배틀하우스 rooms (one key per room ever played; only a room still open can come back).
- `meta.works.mine.taken`: takes older than the spot's regrowth (they no longer block anything).
- `meta.home.petDay`: Pokemon that no longer live at the house.
- `meta.stats`: counters at 0.
- Box / ranch Pokemon: fields holding their default (`fav: false`, `marks: 0`, `box: 0`, `noEvolve: false`, `faints: 0`...).
  Current builds already leave these unset, so this mostly cleans climb Pokemon that joined the box. `spBought` is kept
  (unset = new to the box, `storage.ts`).

Already bounded elsewhere: `history` 50, `writes` 32, `coopPaid` 20, `trades` 50, `market.days` 30, scout (today only),
daily caps (today only). Rank seasons keep no past seasons (`meta.ranked` is the current one).

## 2026-12 recheck (after the maze's dex, the farm log, the diaries, sightings...)

- A Pokemon is about 610 B; one with a full diary (50 entries, 2,050 B) and eight ball stickers 2,900 B.
- 목격 도감 with all 1,100 kinds, every field filled: 112 KB. 미궁 도감 complete: 3.8 KB. Tower defense / autobattle
  records and the farm log: a few KB at most, all bounded.
- The one thing that could reach the limit: a box of 960 Pokemon that all have full diaries (2.6 MB). So all diaries
  together keep at most `DIARY_BUDGET` = 8,000 entries (`game/diary.ts` `trimDiaries`): over that the longest ones keep
  fewer, always the newest and the day the Pokemon joined. An ordinary save never gets there.

## Left as they are

The box itself (~580 B a Pokemon), `usage` (per mode and species: read by the Records screen), `oddDex`, the dex lists
and `history` are the player's records, not leftovers. If saves ever get near the limit, the next candidates are
`usage` (an `[n, w]` pair instead of `{ n, w }`, a saveSync rule change) and `oddDex` (`label` / `why` can be rebuilt
from the key).
