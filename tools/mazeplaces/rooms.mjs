// The rooms of the real-time dungeon (client/src/game/games/maze). A room = 960 x 704 pixels: the ground is what the shapes below cover (added one after the other, `-` cuts out), its edge
// bent by noise; what is drawn IS what stops you (build.mjs writes both from the same field). Shapes in pixels: e = ellipse x y rx ry, b = box x0 y0 x1 y1 corner, c = corridor x0 y0 x1 y1 width.
// `-` + shape = a rock mass left standing, `~` + shape = a pit (liquid). `o` = things that stand on the ground and block: picture x y, ... The way in is at the bottom, up to three doors at the top.
export const C2 = { rind: [0.33, 0.34, 0.05, 0.42], deepgr: [0.4, 0.4, 0.06, 0.5], abyss: [0.7, 0.4, 0.05, 0.5], astral: [0.72, 0.46, 0.1, 0.8], ember: [0.02, 0.5, 0.05, 0.5], cave: [0.63, 0.26, 0.06, 0.56], glow: [0.5, 0.7, 0.16, 0.9] };
/** g ground, i = the second one and where (patch / inner n / edge n), wall = top and face, sea = scene.ts SEAS, wob = how ragged the edge is, deco = small things strewn about, high = what stands on the rock round the room. */
export const ZONES = {
  wood: { g: 'grass.leaf', i: 'dirt.earth inner 54', wall: 'moss.rind brush.deepgr', h: 13, sea: 'aqua', wob: 34, deco: 'flowers.leaf.rose flowers.leaf.yellow stones.grey bush.leaf.rose mushroom.red.cream reeds.leaf.wood', high: 'tree.leaf.wood tree.deepgr.wood pine.pinegr.wood tree.moss.wood', low: 'bush.leaf.rose bush.moss.yellow', thick: 1 },
  cave: { g: 'cobble.cave', i: 'facet.slate patch', wall: 'shard.cave rock.cave', h: 30, sea: 'aqua', wob: 26, deco: 'shardlet.aqua shardlet.violet stones.slate rock.slate mushroom.aqua.cream', high: 'crystal.aqua crystal.violet stalag.cave spire.slate', low: 'shardlet.aqua rock.slate', thick: 0.42 },
  fort: { g: 'basalt.ash', i: 'slab.rust edge 40', wall: 'slab.ember brick.rust', h: 32, sea: 'lava', wob: 9, deco: 'stones.ash rock.ash stump.rust stones.rust', high: 'brazier.iron.fire pillar.rust banner.iron.fire', low: 'rock.ash stump.rust', thick: 0.3, near: 46, gap: 2.4 },
  rift: { g: 'marble.astral', i: 'tile.dusk edge 34', wall: 'stars.space brick.abyss', h: 26, sea: 'space', wob: 7, deco: 'shardlet.lilac stump.dusk stones.dusk', high: 'crystal.violet monolith.dusk.lilac pillar.dusk lantern.iron.neon', low: 'shardlet.lilac stump.dusk', thick: 0.3, near: 60, gap: 2 },
};
const R = (z, k, s, o = '', x = {}) => ({ z, k, s, o, ...x });
export const ROOMS = {
  wood1: R('wood', 'fight', 'e 480 380 300 200, e 300 330 170 130, e 680 330 170 130', 'stump.earth 330 330, stump.earth 640 420'),
  wood2: R('wood', 'fight', 'e 300 440 210 150, e 660 440 210 150, c 300 440 660 440 170, e 480 240 200 110, c 480 240 480 440 150, - e 480 460 46 30', 'boulder.grey 300 400, boulder.grey 664 400'),
  wood3: R('wood', 'fight', 'e 480 370 330 230, ~ e 480 350 110 62', 'tree.leaf.wood 280 320, tree.leaf.wood 690 330, log.wood.moss 480 520'),
  wood4: R('wood', 'fight', 'c 210 520 480 380 190, c 480 380 760 520 190, c 480 380 480 190 210, e 210 500 130 100, e 750 500 130 100, e 480 210 210 100', 'stump.earth 480 330, boulder.grey 230 480, boulder.grey 740 480'),
  wood5: R('wood', 'fight', 'e 480 380 350 220, - e 300 370 52 38, - e 660 370 52 38, ~ e 480 480 60 30', 'tree.moss.wood 480 300'),
  wood6: R('wood', 'fight', 'b 170 230 790 540 90, - e 480 390 90 44, e 480 210 160 80', 'log.wood.moss 280 330, log.wood.moss 680 330, stump.earth 300 470, stump.earth 660 470'),
  wood7: R('wood', 'rest', 'e 480 370 250 170, e 480 240 150 90', '', { mark: 'flower.pink.0.4' }),
  wood8: R('wood', 'boss', 'e 480 370 370 240', '', { mark: 'tree.lime.0.45' }),
  cave1: R('cave', 'fight', 'e 480 370 330 210, - e 480 370 56 34', 'crystal.aqua 300 330, crystal.violet 660 420'),
  cave2: R('cave', 'fight', 'e 290 380 180 170, e 670 380 180 170, c 290 330 670 330 110, c 290 470 670 470 110, ~ e 480 400 70 26, e 480 210 150 70, c 480 210 480 330 130', 'stalag.cave 290 380, stalag.cave 670 380'),
  cave3: R('cave', 'fight', 'b 160 220 800 540 110, ~ e 320 390 80 44, ~ e 640 390 80 44', 'crystal.aqua 480 330, stalag.cave 480 480'),
  cave4: R('cave', 'fight', 'e 480 480 330 120, e 480 270 240 120, c 480 270 480 480 260, ~ e 230 400 40 30', 'crystal.violet 370 380, crystal.violet 590 380'),
  cave5: R('cave', 'fight', 'e 480 380 350 220, - e 350 300 48 32, - e 610 300 48 32, - e 480 470 60 34', ''),
  cave6: R('cave', 'fight', 'c 220 300 740 300 200, c 220 480 740 480 170, c 220 300 220 480 170, c 740 300 740 480 170, ~ b 330 370 630 410 18', 'stalag.cave 240 390, stalag.cave 720 390'),
  cave7: R('cave', 'rest', 'e 480 370 250 170, e 480 240 140 90', '', { mark: 'ripple.aqua.0.4' }),
  cave8: R('cave', 'boss', 'e 480 370 370 235', '', { mark: 'gem.aqua.0.45' }),
  fort1: R('fort', 'fight', 'b 170 200 790 560 26, - b 440 340 520 410 8', 'pillar.rust 310 310, pillar.rust 650 310, pillar.rust 310 470, pillar.rust 650 470'),
  fort2: R('fort', 'fight', 'b 150 330 810 570 26, b 330 180 630 400 26, ~ b 250 430 370 480 10, ~ b 590 430 710 480 10', 'pillar.rust 480 370'),
  fort3: R('fort', 'fight', 'b 160 200 800 560 26, ~ b 300 300 660 340 10, ~ b 300 430 660 470 10', 'statue.rust.fire 230 385, statue.rust.fire 730 385'),
  fort4: R('fort', 'fight', 'b 350 180 610 580 20, b 160 290 800 470 26', 'pillar.rust 260 380, pillar.rust 700 380, stump.rust 420 290, stump.rust 540 480'),
  fort5: R('fort', 'fight', 'b 160 200 800 560 90, ~ e 480 380 96 56', 'pillar.rust 330 290, pillar.rust 630 290, pillar.rust 330 480, pillar.rust 630 480'),
  fort6: R('fort', 'fight', 'b 160 200 430 560 24, b 530 200 800 560 24, b 160 200 800 320 24, b 160 440 800 560 24, ~ b 440 330 520 430 8', 'statue.rust.fire 300 380, statue.rust.fire 660 380'),
  fort7: R('fort', 'rest', 'b 260 220 700 530 30', '', { mark: 'sun.fire.0.45' }),
  fort8: R('fort', 'boss', 'b 130 160 830 580 60', '', { mark: 'crack.fire.0.7' }),
  rift1: R('rift', 'fight', 'b 170 210 790 550 30, ~ b 300 320 380 440 10, ~ b 580 320 660 440 10', 'monolith.dusk.lilac 480 340'),
  rift2: R('rift', 'fight', 'e 270 420 150 130, e 690 420 150 130, e 480 270 200 110, e 480 500 160 90, c 270 420 480 270 110, c 690 420 480 270 110, c 270 420 480 500 100, c 690 420 480 500 100', 'crystal.violet 480 260'),
  rift3: R('rift', 'fight', 'b 330 170 630 590 24, b 170 300 790 460 24', 'pillar.dusk 390 300, pillar.dusk 570 300, pillar.dusk 390 460, pillar.dusk 570 460'),
  rift4: R('rift', 'fight', 'e 480 380 350 220, ~ e 480 380 150 80, e 480 380 80 40, c 480 200 480 560 70', ''),
  rift5: R('rift', 'fight', 'b 150 220 450 420 20, b 510 220 810 420 20, b 270 340 690 560 20, b 380 200 580 380 20', 'monolith.dusk.lilac 300 320, monolith.dusk.lilac 660 320, pillar.dusk 480 450'),
  rift6: R('rift', 'fight', 'b 170 200 790 560 30, - b 330 300 400 340 6, - b 560 300 630 340 6, - b 330 430 400 470 6, - b 560 430 630 470 6', ''),
  rift7: R('rift', 'rest', 'e 480 370 240 165, e 480 240 140 90', '', { mark: 'clock.lilac.0.5' }),
  rift8: R('rift', 'boss', 'e 480 375 370 235', '', { mark: 'rune.neon.0.5' }),
};
