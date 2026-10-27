"""Hand-drawn props for 아스달 (things Gen 3 tilesets don't have): 고인돌, 장승, 솟대, 돌탑, 오벨리스크.
Each prop is drawn from a small character grid (one letter per pixel) in a GBA-like palette, then given a dark
outline. `PROPS[name]` = (image, tiles wide, tiles high, blocked rows from the bottom)."""
from PIL import Image

PAL = {
    '.': None,
    'k': (40, 36, 44), 'd': (88, 84, 96), 'g': (136, 132, 144), 'l': (184, 180, 188), 'w': (224, 220, 228),   # stone
    'b': (72, 44, 28), 'm': (120, 76, 44), 'n': (168, 112, 64), 't': (208, 160, 104),                        # wood
    'r': (176, 48, 40), 'R': (224, 88, 72), 'y': (232, 200, 88), 'Y': (248, 232, 152),                        # paint / gold
    's': (160, 132, 88), 'S': (200, 172, 120), 'L': (232, 212, 160), 'D': (112, 88, 56),                      # sandstone
    'e': (40, 40, 40), 'W': (248, 248, 248), 'h': (0, 0, 0, 70),                                               # eyes, shadow
}


def draw(rows, w_tiles, h_tiles):
    W, H = w_tiles * 16, h_tiles * 16
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    oy = H - len(rows)
    ox = (W - max(len(r) for r in rows)) // 2
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            col = PAL.get(c)
            if col:
                px[ox + x, oy + y] = col if len(col) == 4 else col + (255,)
    # Dark outline around everything that isn't shadow.
    out = img.copy()
    op = out.load()
    for y in range(H):
        for x in range(W):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < W and 0 <= yy < H and px[xx, yy][3] == 255:
                        op[x, y] = (32, 28, 36, 255)
                        break
    return out


DOLMEN = [  # 고인돌: a heavy capstone on two standing stones
    "..llllllllllllllllll..",
    ".lwwwwlllllllllllllgl.",
    "lwwllllllllllggglllggd",
    "lllllllggglllllllllggd",
    "gglllllllllllgggllgggd",
    "dggggggggggggggggggggd",
    ".ddddddddddddddddddd..",
    "...hhhhhhhhhhhhhhhh...",
    "...lgd..........lgd...",
    "...lgd..........lgd...",
    "..llgdd........llggd..",
    "..lggdd........lgggd..",
    "..lggdd........lgggd..",
    "..lgggd........lgggd..",
    "..lgggd........lggdd..",
    "..ggggd........ggddd..",
    "..dgggd........gggdd..",
    ".hhhhhhhhhhhhhhhhhhhh.",
]
JANGSEUNG = [  # 장승: a stern carved guardian in an official's hat
    "...kkkkkk...",
    "..kkddddkk..",
    "..kkkkkkkk..",
    ".kkkkkkkkkk.",
    "..bnnnnnnb..",
    ".bnbbnnbbnb.",
    ".bbnnnnnnbb.",
    ".bnWeennWeb.",
    ".bnWWnnnWWb.",
    ".bnnnttnnnb.",
    ".bnnnttnnnb.",
    ".bnbbbbbbnb.",
    ".bnbwbwbwbb.",
    ".bnbbbbbbnb.",
    ".bnnnbbnnnb.",
    "..bnnnnnnb..",
    "..bmmmmmmb..",
    "..bmrmmmmb..",
    "..bmrmmmmb..",
    "..bmrmmnmb..",
    "..bmrmmmmb..",
    "..bmrmnmmb..",
    "..bmrmmmmb..",
    "..bmmmmmmb..",
    "..bbmmmmbb..",
    "hhhhhhhhhhhh",
]
SOTDAE = [  # 솟대: a wooden bird on a tall pole
    "...nnnnny.",
    "..nttttnyy",
    ".nttttttn.",
    "..nnnnnn..",
    ".....m....",
    ".....m....",
    ".....n....",
    ".....m....",
    ".....n....",
    ".....m....",
    ".....n....",
    ".....m....",
    ".....n....",
    ".....m....",
    ".....n....",
    ".....m....",
    ".....n....",
    ".....m....",
    "....bmb...",
    "...bmmmb..",
    "..hhhhhhh.",
]
CAIRN = [  # 돌탑: stones stacked by passing travellers
    "....lll....",
    "...lwlgd...",
    "....ggd....",
    "..llllggd..",
    ".lwllllggd.",
    "..ddddddd..",
    "..lllgggd..",
    ".lwlllllgd.",
    "lwlllllgggd",
    ".ddddddddd.",
    ".lllllgggd.",
    "lwllllllggd",
    "llllllgggdd",
    ".ddddddddd.",
    "hhhhhhhhhhh",
]
OBELISK = [  # 오벨리스크: an ancient pillar with carved signs
    ".....YY.....",
    "....LLSS....",
    "...LLLSSD...",
    "...LSSSSD...",
    "...LSDDSD...",
    "...LSSSSD...",
    "...LSDSSD...",
    "...LSDDSD...",
    "...LSSSSD...",
    "...LSSDSD...",
    "...LSDDSD...",
    "...LSSSSD...",
    "...LSDSSD...",
    "...LSSSSD...",
    "...LSDDSD...",
    "...LSSSSD...",
    "...LSSDSD...",
    "...LSSSSD...",
    "...LSDSSD...",
    "...LSSSSD...",
    "...LSSSSD...",
    "..LLSSSSDD..",
    "..LSSSSSSD..",
    ".LLSSSSSSDD.",
    ".DDDDDDDDDD.",
    "hhhhhhhhhhhh",
]

ALTAR = [  # 곰 제단: a stone table with a crouching bear carved at its back
    "....dgd..........dgd....",
    "...dgggd........dgggd...",
    "...dgllgddddddddgllgd...",
    "....dgllllllllllllgd....",
    "...dgllwlllllllllllgd...",
    "...dglelllllllllelllgd..",
    "....dgllllkkkkllllgd....",
    ".....dggllllllllggd.....",
    "...yYyyyyyyyyyyyyyyYy...",
    "..lwwwwwwwwwwwwwwwwwwl..",
    "..lllllllllllllllllllg..",
    "..ggggggggggggggggggggd.",
    "..dddddddddddddddddddd..",
    "....lgd..........lgd....",
    "....lgd..........lgd....",
    "....ggd..........ggd....",
    "...hhhhhhhhhhhhhhhhhh...",
]

LANTERN = [  # 석등: a stone lantern
    "....ddd....",
    "..dllllld..",
    ".dlllllllg.",
    "..ddddddd..",
    "...lgYgd...",
    "...lYyYd...",
    "...lgYgd...",
    "..ddddddd..",
    "...lllgd...",
    "....lgd....",
    "....lgd....",
    "....lgd....",
    "....lgd....",
    "...llggd...",
    "..lllgggd..",
    "..ddddddd..",
    "hhhhhhhhhhh",
]
WELL = [  # 우물: a stone well with a little tiled roof on posts
    "..ddddddddddddddddddd..",
    ".dggggggggggggggggggggd",
    "dgllllllllllllllllllgd.",
    ".ddddddddddddddddddddd.",
    "...mb..............mb..",
    "...mb..............mb..",
    "...mb...nnnnnnnn...mb..",
    "...mb......m.......mb..",
    "...mb......m.......mb..",
    "..lllllllllllllllllllg.",
    ".lwwlllllllllllllllllgd",
    ".llddddddddddddddddlggd",
    ".lldbbbbbbbbbbbbbbdlggd",
    ".llgllllgllllgllllllggd",
    ".lllllgllllllllgllllggd",
    "..ddddddddddddddddddd..",
    "hhhhhhhhhhhhhhhhhhhhhhh",
]

PROPS = {
    'lantern': (draw(LANTERN, 1, 2), 1, 2, 1),
    'well': (draw(WELL, 2, 2), 2, 2, 1),
    'altar': (draw(ALTAR, 2, 2), 2, 2, 1),
    'dolmen': (draw(DOLMEN, 2, 2), 2, 2, 1),
    'jangseung': (draw(JANGSEUNG, 1, 2), 1, 2, 1),
    'sotdae': (draw(SOTDAE, 1, 2), 1, 2, 1),
    'cairn': (draw(CAIRN, 1, 1), 1, 1, 1),
    'obelisk': (draw(OBELISK, 1, 2), 1, 2, 1),
}

if __name__ == '__main__':
    import sys
    sheet = Image.new('RGBA', (160, 48), (120, 176, 120, 255))
    x = 4
    for name, (im, w, h, _) in PROPS.items():
        sheet.alpha_composite(im, (x, 48 - im.height - 4))
        x += im.width + 8
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(sys.argv[1])
