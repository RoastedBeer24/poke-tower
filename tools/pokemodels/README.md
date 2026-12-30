# Our own forms as 3D models (Bedrock / Blockbench)

The 24 forms only this game has (11 Pomona forms, 13 Megas) as models. The battle pictures are design sheets, never the answer (owner's call): a model has to look natural from every side.

- `mons/<id>.mjs` = one form: takes the original species' model (`base/`), recolours it, takes parts off, puts our own on. `kit.mjs` = the pieces (`cube`, `ball`, `sheet`, `chain`, `spike`, `crystal`, `coat`, `sway` = a part's own looping motion). `geo.mjs` = reading, motions, drawing.
- `node show.mjs <out.png> <id,id> [cell] [yaws] [motion] [sec]` draws them beside their design picture. `BASE=1` = the original species, `POSES=1` = motions, `SHINY=1` = shiny colours (carried over from the game's own shiny picture), `SAVE=1` = writes `models/<id>/`.
- `python3 -I bones.py <species>` lists the bones of an original. New bones hang on old ones, so every original motion carries them.
- `models/<id>/` = what is opened in Blockbench: `.geo.json`, `.animation.json`, `.png`, `_shiny.png` (`_glow` = what shines by itself).
- One texel = one unit everywhere. A part the owner wants as in the original (Swanna's wings) keeps its bones and shape: only the colour changes.

Sources and licence of the base models: `base/CREDITS.txt` (must be credited in Settings once a model is used in the game).

## In the game (trial)
`node ingame.mjs <pack> [id ...]` makes what `?mon3d=1` / `?mon3d=2` shows (client/public/mon3d). Kinds without a walk or with two sets of wings (Corviknight: the folded ones must be chosen) are left out so far. Ordinary species come from Cobblemon (CC BY-NC, see base/CREDITS.txt).
