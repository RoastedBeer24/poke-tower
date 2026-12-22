"""마이 하우스 floors and wallpapers (개선안 19): real floor / wall textures taken from Emerald's own rooms and the secret
bases (each source room rendered by mapkit, its most common floor metatile and its plain wall column cut out), and for
each house room which colours are its floor, its floor's shadows and its wall, so the game can swap them pixel for pixel.
-> client/public/region/asdal/home_skins.png (floors 16x16 in row 0, walls 16x32 below) + client/src/data/homeskins.json.
Run after maps/home.py: python3 tools/region/homeskins.py"""
import json
import os
import shutil
import sys
from collections import Counter
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'town'))
import mapkit  # noqa: E402
from mapkit import Map  # noqa: E402

OUT = mapkit.OUT
CLIENT = os.path.join(HERE, '..', '..', 'client')
SOLID = 3 << 10

# id, Korean name, source room ('copy' map or secret base 'lay'out), price in TP (the default costs nothing)
FLOORS = [
    ('pc', '포켓몬센터 타일', 'copy', 'OldaleTown_PokemonCenter_1F', 3000),
    ('mart', '프렌들리숍 타일', 'copy', 'OldaleTown_Mart', 3000),
    ('stone', '루네시티 돌바닥', 'copy', 'SootopolisCity_House1', 4000),
    ('corner', '게임코너 카펫', 'copy', 'MauvilleCity_GameCorner', 5000),
    ('fanclub', '팬클럽 카펫', 'copy', 'SlateportCity_PokemonFanClub', 4000),
    ('dept', '백화점 바닥', 'copy', 'LilycoveCity_DepartmentStore_1F', 5000),
    ('devon', '데본 타일', 'copy', 'RustboroCity_DevonCorp_1F', 5000),
    ('bluecave', '비밀기지 · 푸른 동굴', 'lay', 'LAYOUT_SECRET_BASE_BLUE_CAVE1', 4000),
    ('browncave', '비밀기지 · 갈색 동굴', 'lay', 'LAYOUT_SECRET_BASE_BROWN_CAVE1', 4000),
    ('redcave', '비밀기지 · 붉은 동굴', 'lay', 'LAYOUT_SECRET_BASE_RED_CAVE1', 4000),
    ('shrub', '비밀기지 · 수풀', 'lay', 'LAYOUT_SECRET_BASE_SHRUB1', 4000),
    ('tree', '비밀기지 · 나무 위', 'lay', 'LAYOUT_SECRET_BASE_TREE1', 4000),
]
WALLS = [
    ('pc', '포켓몬센터 벽', 'copy', 'OldaleTown_PokemonCenter_1F', 3000),
    ('stone', '루네시티 벽', 'copy', 'SootopolisCity_House1', 4000),
    ('contest', '콘테스트 커튼', 'copy', 'LilycoveCity_ContestLobby', 5000),
    ('corner', '게임코너 하늘 벽화', 'copy', 'MauvilleCity_GameCorner', 6000),
    ('dept', '백화점 벽', 'copy', 'LilycoveCity_DepartmentStore_1F', 5000),
    ('wood', '검방울시티 나무 벽', 'copy', 'FortreeCity_House1', 4000),
]
# The house rooms (maps/home.py): which metatiles are plain floor, the floor's shadows, the wall's upper and lower row
# (the textures go only on those cells, and there only on the floor's / wall's own colours, so furniture never changes).
# (cells with furniture on the floor, the rug's edges and the wall behind the kitchen count too: only the floor's / wall's
# own colours change there)
B1F = dict(floor={0x201}, shade={0x204, 0x205}, top={0x26e, 0x21e, 0x20d, 0x24d}, low={0x226, 0x215, 0x216, 0x231, 0x232, 0x233},
           more={0x242, 0x264, 0x207, 0x235, 0x236, 0x22e, 0x218, 0x219, 0x21c, 0x21d, 0x220, 0x221, 0x224, 0x225,
                 0x228, 0x229, 0x22a, 0x22b, 0x22c, 0x22d, 0x248, 0x249, 0x24a, 0x202, 0x203})
ROOMS = {
    'asdal/home_cabin': ('lay', 'LAYOUT_HOUSE_WITH_BED', dict(floor={0x223}, shade={0x224, 0x239}, top={0x205, 0x206}, low={0x20d, 0x20e}, more={0x25a, 0x25b, 0x262, 0x263})),
    'asdal/home_1f': ('copy', 'LittlerootTown_BrendansHouse_1F', B1F),
    'asdal/home_1f2': ('copy', 'LittlerootTown_BrendansHouse_1F', B1F),
    'asdal/home_2f': ('copy', 'LittlerootTown_BrendansHouse_2F', dict(floor={0x201}, shade={0x204, 0x205, 0x206, 0x207}, top={0x254, 0x250, 0x256, 0x287, 0x20b, 0x20c, 0x20d}, low={0x255, 0x213, 0x215, 0x28f},
                 more={0x262, 0x263, 0x278, 0x266, 0x25d, 0x27b, 0x27c, 0x27d, 0x298, 0x299, 0x29a, 0x283, 0x284, 0x285, 0x2a0, 0x2a1, 0x2a2, 0x28b, 0x28c, 0x28d, 0x2a8, 0x2a9, 0x2aa})),
}
# maps/home.py's cabin edits (the shelf, plant, table and chairs give way to wall and floor)
CABIN_EDITS = [(0, 0, 0x205), (1, 0, 0x205), (8, 0, 0x205), (9, 0, 0x205), (0, 1, 0x20d), (1, 1, 0x20d), (8, 1, 0x20d), (9, 1, 0x20d),
               (0, 2, 0x224), (1, 2, 0x224), (8, 2, 0x224), (9, 2, 0x224), (9, 3, 0x223), (8, 4, 0x223), (9, 4, 0x223), (7, 5, 0x223), (8, 5, 0x223), (9, 5, 0x223)]


def render(kind, src, n):
    m = Map.copy('skintmp/m%d' % n, src) if kind == 'copy' else Map.from_layout('skintmp/m%d' % n, src)
    m.save()
    im = Image.open(os.path.join(OUT, 'skintmp', 'm%d_below.png' % n)).convert('RGBA')
    above = Image.open(os.path.join(OUT, 'skintmp', 'm%d_above.png' % n)).convert('RGBA')
    return m, im, above


def cell(im, x, y, h=1):
    return im.crop((x * 16, y * 16, x * 16 + 16, y * 16 + 16 * h))


def colours(im, cells):
    c = Counter()
    for x, y in cells:
        for p in cell(im, x, y).get_flattened_data():
            if p[3]:
                c['#%02x%02x%02x' % p[:3]] += 1
    return c


def main():
    n = 0
    floors, walls = [], []
    for fid, name, kind, src, price in FLOORS:
        m, im, _ = render(kind, src, n); n += 1
        ids = Counter(m.cells[y * m.w + x] & 0x3FF for y in range(2, m.h) for x in range(m.w) if not m.cells[y * m.w + x] & SOLID)
        best = ids.most_common(1)[0][0]
        at = next((x, y) for y in range(2, m.h) for x in range(m.w) if m.cells[y * m.w + x] & 0x3FF == best and not m.cells[y * m.w + x] & SOLID)
        floors.append((fid, name, price, cell(im, *at)))
    for wid, name, kind, src, price in WALLS:
        m, im, above = render(kind, src, n); n += 1
        im.alpha_composite(above)
        # the plain wall: the most common solid metatile of the top row with a solid one under it
        top = Counter(m.cells[x] & 0x3FF for x in range(m.w) if m.cells[x] & SOLID and m.cells[m.w + x] & SOLID)
        best = top.most_common(1)[0][0]
        x = next(x for x in range(m.w) if m.cells[x] & 0x3FF == best and m.cells[m.w + x] & SOLID)
        top = cell(im, x, 0)
        # the lower row: the same wall without its ceiling edge (rows 4-15, then 4-7 again), so furniture under the wall
        # in the source room never comes along
        low = Image.new('RGBA', (16, 16))
        low.paste(top.crop((0, 4, 16, 16)), (0, 0)); low.paste(top.crop((0, 4, 16, 8)), (0, 12))
        both = Image.new('RGBA', (16, 32)); both.paste(top, (0, 0)); both.paste(low, (0, 16))
        walls.append((wid, name, price, both))
    rooms = {}
    for key, (kind, src, ids) in ROOMS.items():
        m = Map.copy('skintmp/r%d' % n, src) if kind == 'copy' else Map.from_layout('skintmp/r%d' % n, src)
        n += 1
        grid = [c & 0x3FF for c in m.cells]
        if key == 'asdal/home_cabin':
            for x, y, mid in CABIN_EDITS:
                grid[y * m.w + x] = mid
        im = Image.open(os.path.join(OUT, key + '_below.png')).convert('RGBA')   # the room as maps/home.py saved it
        cells = lambda which: [(i % m.w, i // m.w) for i, c in enumerate(grid) if c in ids.get(which, ())]
        keep = lambda c, k=0.02: sorted(h for h, v in c.items() if v >= sum(c.values()) * k)
        fc = colours(im, cells('floor')) + colours(im, cells('shade'))
        idx = lambda which: [y * m.w + x for x, y in cells(which)]
        rooms[key] = {'w': m.w, 'floor': keep(fc), 'floorCells': idx('floor') + idx('more'), 'shadeCells': idx('shade'),
                      'wallTop': keep(colours(im, cells('top'))), 'wallLow': keep(colours(im, cells('low'))), 'topCells': idx('top'), 'lowCells': idx('low')}
    shutil.rmtree(os.path.join(OUT, 'skintmp'), ignore_errors=True)
    sheet = Image.new('RGBA', (16 * max(len(floors), len(walls)), 48), (0, 0, 0, 0))
    for i, f in enumerate(floors):
        sheet.paste(f[3], (i * 16, 0))
    for i, w in enumerate(walls):
        sheet.paste(w[3], (i * 16, 16))
    sheet.save(os.path.join(OUT, 'asdal', 'home_skins.png'), optimize=True)
    data = {
        'floors': [{'id': f[0], 'name': f[1], 'price': f[2], 'i': i} for i, f in enumerate(floors)],
        'walls': [{'id': w[0], 'name': w[1], 'price': w[2], 'i': i} for i, w in enumerate(walls)],
        'rooms': rooms,
    }
    json.dump(data, open(os.path.join(CLIENT, 'src', 'data', 'homeskins.json'), 'w'), ensure_ascii=False, indent=1)
    print('floors', len(floors), 'walls', len(walls), {k: {a: len(b) for a, b in v.items() if isinstance(b, list)} for k, v in rooms.items()})


if __name__ == '__main__':
    main()
