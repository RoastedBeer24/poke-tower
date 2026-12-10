"""Regional forms of the 포모나 region (the owner's 리전폼 구상안) → PokeRogue-style atlases in client/public/pokemon.

Sources: tools/regionforms/<form>/front|back/NN.png, one loop each (owner's call: made with PixelLab from the real sprite —
edit-animation-v2 over every fifth frame of the original PokeRogue animation, then interpolation-v2 for two frames between
each pair, so the form moves like the original). The shiny is a palette swap of the same frames, like the games' own.
Each frame is shown twice (the atlas player runs at 12 fps; the original loops in about five seconds), unless the folder has a
seq.json: then every unique frame of the original was edited (no in-betweens) and played in the original's own order.
Run: python3 tools/regionforms.py
"""
import colorsys, os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fanmega import put  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'regionforms')


def ember_to_frost(rgb):
    """몽얌나 (포모나의 모습)'s shiny: embers turn icy blue, ash turns bone white, the violet smoke and pattern turn navy / teal."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s < 0.16 and l > 0.18:                      # ash grey body → bone white
        l2 = min(0.95, 0.28 + l * 0.85); return colorsys.hls_to_rgb(45 / 360, l2, 0.22)
    if s >= 0.16 and (deg < 60 or deg > 340):      # embers, flame tips → cold blue glow
        return colorsys.hls_to_rgb(198 / 360, min(0.92, l * 1.05), min(1, s))
    if s >= 0.12 and 230 <= deg <= 340:            # violet / purple-black smoke and pattern → navy and teal
        return colorsys.hls_to_rgb((215 if l < 0.3 else 188) / 360, l * 0.95, s * 0.85)
    return (r, g, b)


def steel_to_shadow(rgb):
    """아쿠스타 (포모나의 모습)'s shiny: gunmetal blades turn deep indigo, the gold frame turns silver, the cracked crimson core cyan."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s < 0.18:                                   # gunmetal / steel blades → deep indigo, edges stay pale
        return colorsys.hls_to_rgb(255 / 360, l * (0.9 if l < 0.75 else 1), 0.30 if l < 0.75 else 0.18)
    if 30 <= deg <= 70:                            # gold frame → silver
        return colorsys.hls_to_rgb(210 / 360, min(0.92, l * 1.08), 0.10)
    if deg < 25 or deg > 320:                      # crimson core → cyan
        return colorsys.hls_to_rgb(186 / 360, l, s)
    return (r, g, b)


def leaves_to_autumn(rgb):
    """야부엉 (포모나의 모습)'s shiny: the green leaves and moss turn bright autumn red-orange (antlers, eyes and body stay)."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.12 and 65 <= deg <= 170:
        return colorsys.hls_to_rgb((6 + (deg - 65) * 0.22) / 360, min(0.8, l * 1.05), max(0.62, min(1, s * 1.4)))
    return (r, g, b)


def frost_to_amber(rgb):
    """그라에나 (포모나의 모습)'s shiny: the frosty blue fur and ice turn pale amber, the violet psychic runes radioactive green."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.08 and 170 <= deg < 245:             # frosty blue fur, ice spikes → pale amber / bronze
        return colorsys.hls_to_rgb(38 / 360, l, min(1, s * 1.3))
    if s >= 0.2 and 245 <= deg <= 320:             # violet runes → radioactive green
        return colorsys.hls_to_rgb(105 / 360, l, s)
    return (r, g, b)


def venom_to_acid(rgb):
    """독개굴 (포모나의 모습)'s shiny: the violet skin turns dark teal, the molten orange venom sac and claws acid chartreuse."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.1 and 240 <= deg <= 330:             # violet-purple skin → dark teal
        return colorsys.hls_to_rgb(172 / 360, l, s * 0.9)
    if s >= 0.3 and (deg < 35 or deg > 340):       # molten sac, claws → acid chartreuse (yellow eyes stay)
        return colorsys.hls_to_rgb(78 / 360, min(0.85, l * 1.05), s)
    return (r, g, b)


def ember_to_bluefire(rgb):
    """드래캄 (포모나의 모습)'s shiny: the orange-yellow flame fins and ember markings burn blue, the crimson scales turn deep indigo."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.25 and 18 <= deg <= 65:              # orange / yellow flames → cyan-blue flames
        return colorsys.hls_to_rgb((205 - (deg - 18) * 0.6) / 360, l, s)
    if s >= 0.2 and (deg < 18 or deg > 330):       # crimson scales and crest → deep indigo
        return colorsys.hls_to_rgb(238 / 360, l, s * 0.8)
    return (r, g, b)


def leaves_to_lilac(rgb):
    """달코퀸 (포모나의 모습)'s shiny: the green leaves turn lilac and its gold jewellery silver (the pink body stays)."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.15 and 65 <= deg <= 170:             # green leaves → lilac
        return colorsys.hls_to_rgb(282 / 360, l, s * 0.75)
    if s >= 0.35 and 38 <= deg < 65:               # gold tiara, bangles, anklets → silver
        return colorsys.hls_to_rgb(215 / 360, min(0.95, l * 1.1), 0.12)
    return (r, g, b)


def blush_to_sky(rgb):
    """스완나 (포모나의 모습)'s shiny: the pastel pink plumage and ribbon turn sky blue, the aqua tail feathers pale gold."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.12 and (deg >= 290 or deg < 25):     # pink tint, ribbon, plume tips → sky blue
        return colorsys.hls_to_rgb(205 / 360, l, s)
    if s >= 0.12 and 150 <= deg <= 200:            # aqua tail feathers → pale gold
        return colorsys.hls_to_rgb(45 / 360, l, s)
    return (r, g, b)


def violet_to_lime(rgb):
    """독케일 (포모나의 모습)'s shiny: the violet body and poison eye-spots turn acid lime (the original's shiny green), the ice stays."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.15 and 250 <= deg <= 330:
        return colorsys.hls_to_rgb(85 / 360, l, s)
    return (r, g, b)


def gold_to_silver(rgb):
    """루카리오 (포모나의 모습)'s shiny: the gold ornaments and accents turn silver, the turquoise collar lapis blue."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.2 and 25 <= deg <= 65:
        return colorsys.hls_to_rgb(215 / 360, min(0.92, l * 1.05), 0.08)
    if s >= 0.2 and 150 <= deg <= 200:
        return colorsys.hls_to_rgb(228 / 360, l * 0.85, s)
    return (r, g, b)


def sea_to_coral(rgb):
    """아마루르가 (포모나의 모습)'s shiny: the aqua fins turn coral pink, the sea-blue body lavender."""
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.15 and 150 <= deg < 188:
        return colorsys.hls_to_rgb(8 / 360, l, s * 0.9)
    if s >= 0.15 and 188 <= deg <= 245:
        return colorsys.hls_to_rgb(268 / 360, l, s * 0.8)
    return (r, g, b)


def swap(im, fn):
    px = im.load(); out = im.copy(); po = out.load(); memo = {}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] == 0: continue
            if p[:3] not in memo: memo[p[:3]] = tuple(round(c * 255) for c in fn(p[:3]))
            po[x, y] = memo[p[:3]] + (p[3],)
    return out


# form folder: (atlas key, shiny palette swap, species id for the town follower)
FORMS = {'musharna-pomona': ('518-pomona', ember_to_frost, 'musharnapomona'),
         'starmie-pomona': ('121-pomona', steel_to_shadow, 'starmiepomona'),
         'noctowl-pomona': ('164-pomona', leaves_to_autumn, 'noctowlpomona'),
         'mightyena-pomona': ('262-pomona', frost_to_amber, 'mightyenapomona'),
         'toxicroak-pomona': ('454-pomona', venom_to_acid, 'toxicroakpomona'),
         'dragalge-pomona': ('691-pomona', ember_to_bluefire, 'dragalgepomona'),
         'tsareena-pomona': ('763-pomona', leaves_to_lilac, 'tsareenapomona'),
         'swanna-pomona': ('581-pomona', blush_to_sky, 'swannapomona'),
         'dustox-pomona': ('269-pomona', violet_to_lime, 'dustoxpomona'),
         'lucario-pomona': ('448-pomona', gold_to_silver, 'lucariopomona'),
         'aurorus-pomona': ('699-pomona', sea_to_coral, 'auroruspomona')}
FOLLOW = os.path.join(os.path.dirname(ROOT), '..', 'client', 'public', 'town', 'follow')


def follower(name, sid, shiny):
    """Town follower strip (tools/town/followers.py's layout: 6 frames of 32x32, row 0 normal, row 1 shiny) from
    <form>/follow.png, the base form's own follower frames recoloured with PixelLab (edit-images-v2 at 2x, scaled back).
    Re-run this after followers.py: it adds the form to index.json."""
    import json
    src = os.path.join(ROOT, name, 'follow.png')
    if not os.path.exists(src): return
    row = Image.open(src).convert('RGBA')
    out = Image.new('RGBA', (row.width, row.height * 2)); out.alpha_composite(row, (0, 0)); out.alpha_composite(swap(row, shiny), (0, row.height))
    out.save(os.path.join(FOLLOW, sid + '.png'), optimize=True)
    ip = os.path.join(FOLLOW, 'index.json'); index = json.load(open(ip))
    index[sid] = [row.width // 6, row.height]
    json.dump(index, open(ip, 'w'), separators=(',', ':'))


def main():
    for name, (key, shiny, sid) in FORMS.items():
        follower(name, sid, shiny)
        for back in (False, True):
            d = os.path.join(ROOT, name, 'back' if back else 'front')
            frames = [Image.open(os.path.join(d, f)).convert('RGBA') for f in sorted(os.listdir(d)) if f.endswith('.png')]
            seq = os.path.join(d, 'seq.json')
            if os.path.exists(seq):  # the original's own frame order (idle poses and gestures): seq.json lists frame numbers
                import json
                frames = [frames[i] for i in json.load(open(seq))]
            else:  # one loop of in-betweened frames, each shown twice
                frames = [f for f in frames for _ in (0, 1)]
            put(key, back, False, frames)
            put(key, back, True, [swap(f, shiny) for f in frames])
            print(name, 'back' if back else 'front', len(frames), 'frames')


if __name__ == '__main__':
    main()
