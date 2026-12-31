# Our own forms as 3D models (Bedrock / Blockbench)

The 24 forms only this game has (11 Pomona forms, 13 Megas) as models. The battle pictures are design sheets, never the answer (owner's call): a model has to look natural from every side.

- `mons/<id>.mjs` = one form: takes the original species' model (`base/`), recolours it, takes parts off, puts our own on. `kit.mjs` = the pieces (`cube`, `ball`, `sheet`, `chain`, `spike`, `crystal`, `coat`, `sway` = a part's own looping motion). `geo.mjs` = reading, motions, drawing.
- `node show.mjs <out.png> <id,id> [cell] [yaws] [motion] [sec]` draws them beside their design picture. `BASE=1` = the original species, `POSES=1` = motions, `SHINY=1` = shiny colours (carried over from the game's own shiny picture), `SAVE=1` = writes `models/<id>/`.
- `python3 -I bones.py <species>` lists the bones of an original. New bones hang on old ones, so every original motion carries them.
- `models/<id>/` = what is opened in Blockbench: `.geo.json`, `.animation.json`, `.png`, `_shiny.png` (`_glow` = what shines by itself).
- One texel = one unit everywhere. A part the owner wants as in the original (Swanna's wings) keeps its bones and shape: only the colour changes.

Sources and licence of the base models: `base/CREDITS.txt` (must be credited in Settings once a model is used in the game).

## In the game (trial)
`node ingame.mjs <pack> [id ...]` makes what the game shows: `client/public/mon3d/<id>.bin` (gzip: a JSON head, then the faces by bone, the motions read off 12 times a second, the ordinary picture over the shiny one) and, with `index`
alone, `client/src/data/mon3d.json` (the ids there are). 1,449 kinds, 31 MB. The pack is the owner's own collection (not in the repository). A folder's pictures lie over one another (`LAYER`: body, patterns, wings; `SHINES` last = alpha 247,
glows after dark); see-through texels (alpha under 190) make their faces the last ones (`thin`), drawn after everything solid. Size: by height, held down for small stout ones (`24 * min(4, height) ** 0.45 / sqrt(skin / 6)`).
A kind without a model stays its sprite. After converting anew look at all of them once. Sources: Cobblemon (CC BY-NC, see base/CREDITS.txt) and the mods named in the game's Settings credits.

`gait.mjs` = walking and running for models whose source has legs but no step (used by `ingame.mjs`). It finds the legs by their names and where they stand; who floats is listed in `ingame.mjs` (`NOLEGS`, `GLIDE`).
