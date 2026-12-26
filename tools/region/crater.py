"""Shared rules for 대공동 (maps/crater_top.py, crater_mid.py, crater_low.py; 2026-12, owner's pick 11): rock drawn as mesas.
A mesa is a set of solid cells: a wall ring along its outline (west side, east side, the face along its bottom row, a plain
lip along its top row, corners) round a flat top, every piece chosen from which neighbours are open. Two piece sets, read
off the originals: Route 114's khaki cliffs (on grass, and a second one for a mesa standing on that rock) and Meteor Falls'
rock, whose flat top also has lips just inside the walls. Never pasted together from other maps (owner's call)."""
GRASS_ROCK = {'tl': 0x238, 't': 0x239, 'tr': 0x23a, 'l': 0x240, 'c': 0x241, 'r': 0x22a, 'bl': 0x248, 'b': 0x249, 'br': 0x24a,
              'in_se': 0x244, 'in_sw': 0x24c, 'in_nw': 0x233, 'in_ne': 0x234}
ROCK_ROCK = {'tl': 0x23b, 't': 0x23c, 'tr': 0x23d, 'l': 0x243, 'c': 0x241, 'r': 0x245, 'bl': 0x24b, 'b': 0x265, 'br': 0x24d,
             'in_se': 0x244, 'in_sw': 0x24c, 'in_nw': 0x233, 'in_ne': 0x234}
METEOR = {'tl': 0x208, 't': 0x286, 'tr': 0x20a, 'l': 0x228, 'c': 0x201, 'r': 0x22a, 'bl': 0x230, 'b': 0x231, 'br': 0x232,
          'in_se': 0x213, 'in_sw': 0x214, 'in_nw': 0x286, 'in_ne': 0x286}


def edge(S, x, y, w, h):
    """Which piece of the mesa S the cell (x, y) is ('c' = its flat top). Cells off the map count as part of it."""
    s = lambda dx, dy: not (0 <= x + dx < w and 0 <= y + dy < h) or (x + dx, y + dy) in S
    N, B, L, R = not s(0, -1), not s(0, 1), not s(-1, 0), not s(1, 0)
    assert not (N and B) and not (L and R), f'rock one cell thick at {x},{y}'
    if N or B or L or R:
        return ('t' if N else 'b' if B else '') + ('l' if L else 'r' if R else '')
    inner = [k for k, (dx, dy) in {'in_se': (1, 1), 'in_sw': (-1, 1), 'in_nw': (-1, -1), 'in_ne': (1, -1)}.items() if not s(dx, dy)]
    assert len(inner) < 2, f'rock pinched at {x},{y}'
    return inner[0] if inner else 'c'


def shrink(S, w, h, n):
    """The mesa standing on S, n cells inside its walls (parts too thin for a wall ring are left out)."""
    s = lambda T, x, y: not (0 <= x < w and 0 <= y < h) or (x, y) in T
    T = {(x, y) for x, y in S if all(s(S, x + dx, y + dy) for dx in range(-n, n + 1) for dy in range(-n, n + 1))}
    while True:
        bad = set()
        for x, y in T:
            v = {(dx, dy): s(T, x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
            if (not v[0, -1] and not v[0, 1]) or (not v[-1, 0] and not v[1, 0]) or (not v[-1, -1] and not v[1, 1] and v[0, -1] and v[0, 1] and v[-1, 0] and v[1, 0]) or (not v[1, -1] and not v[-1, 1] and v[0, -1] and v[0, 1] and v[-1, 0] and v[1, 0]) \
               or (v[0, -1] and v[0, 1] and v[-1, 0] and v[1, 0] and sum(not v[c] for c in ((-1, -1), (1, -1), (-1, 1), (1, 1))) > 1):
                bad.add((x, y))
        if not bad:
            return T
        T -= bad


def meteor_top(S, x, y, w, h):
    """The flat top of a Meteor Falls mesa: its lips just inside the walls."""
    k = lambda dx, dy: edge(S, x + dx, y + dy, w, h) if 0 <= x + dx < w and 0 <= y + dy < h and (x + dx, y + dy) in S else 'c'
    L, R, B = k(-1, 0) in ('l', 'bl', 'in_nw') and k(-1, 0) != 'in_nw', k(1, 0) in ('r', 'br'), k(0, 1) in ('b', 'bl', 'br', 'in_se', 'in_sw')
    L = k(-1, 0) in ('l', 'in_sw'); R = k(1, 0) in ('r', 'in_se')
    if B:
        return 0x23d if L else 0x23f if R else 0x23e
    return 0x23c if L else 0x234 if R else 0x201
