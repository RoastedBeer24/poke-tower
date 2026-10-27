"""Read Nintendo DS NSBTX texture files (BTX0 / TEX0): HGSS keeps its overworld people and follower Pokemon in
them (pokeheartgold files/data/mmodel). textures(path) -> {name: RGBA image}, using the palette of the same name
(or the only palette)."""
import struct
from PIL import Image


def _dict(buf, off, entry):
    """A Nitro dictionary at `off`: [(name, entry bytes)]."""
    count = buf[off + 1]
    _, unk_size = struct.unpack_from('<HH', buf, off + 4)
    p = off + unk_size   # the unknown block's size counts from the start of the dictionary
    esize, _ = struct.unpack_from('<HH', buf, p)
    p += 4
    entries = [buf[p + i * esize:p + (i + 1) * esize] for i in range(count)]
    p += count * esize
    names = [buf[p + i * 16:p + (i + 1) * 16].split(b'\0')[0].decode('latin1') for i in range(count)]
    return list(zip(names, entries))


def _colors(buf, off, n):
    out = []
    for i in range(n):
        v = struct.unpack_from('<H', buf, off + i * 2)[0]
        r, g, b = v & 31, (v >> 5) & 31, (v >> 10) & 31
        out.append(((r << 3) | (r >> 2), (g << 3) | (g >> 2), (b << 3) | (b >> 2)))
    return out


def textures(path, palette=None):
    """pal: a palette's index (HGSS followers: 0 normal, 1 shiny); default the texture's own / the first."""
    buf = open(path, 'rb').read()
    assert buf[:4] == b'BTX0', path
    nblocks = struct.unpack_from('<H', buf, 0x0E)[0]
    tex = struct.unpack_from('<I', buf, 0x10)[0]
    assert buf[tex:tex + 4] == b'TEX0' and nblocks >= 1
    tex_info = struct.unpack_from('<H', buf, tex + 0x0E)[0]
    tex_data = struct.unpack_from('<I', buf, tex + 0x14)[0]
    pal_info = struct.unpack_from('<I', buf, tex + 0x34)[0]
    pal_data = struct.unpack_from('<I', buf, tex + 0x38)[0]
    texs = _dict(buf, tex + tex_info, 8)
    pals = [(n, (struct.unpack_from('<H', e, 0)[0] << 3)) for n, e in _dict(buf, tex + pal_info, 4)]
    out = {}
    for name, e in texs:
        p0 = struct.unpack_from('<I', e, 0)[0]
        off = (p0 & 0xFFFF) << 3
        w, h = 8 << ((p0 >> 20) & 7), 8 << ((p0 >> 23) & 7)
        fmt, transp = (p0 >> 26) & 7, (p0 >> 29) & 1
        pal_off = pals[palette][1] if palette is not None and palette < len(pals) else next((o for n, o in pals if n == name or n == name + '_pl'), pals[0][1] if pals else 0)
        base = tex + tex_data + off
        img = Image.new('RGBA', (w, h))
        px = img.load()
        if fmt in (2, 3, 4):
            bits = {2: 2, 3: 4, 4: 8}[fmt]
            pal = _colors(buf, tex + pal_data + pal_off, 1 << bits)
            per = 8 // bits
            for y in range(h):
                for x in range(w):
                    i = y * w + x
                    b = buf[base + i // per]
                    c = (b >> ((i % per) * bits)) & ((1 << bits) - 1)
                    px[x, y] = (0, 0, 0, 0) if (c == 0 and transp) else pal[c] + (255,)
        elif fmt in (1, 6):   # A3I5 / A5I3
            ib, ab = (5, 3) if fmt == 1 else (3, 5)
            pal = _colors(buf, tex + pal_data + pal_off, 1 << ib)
            for y in range(h):
                for x in range(w):
                    b = buf[base + y * w + x]
                    c, a = b & ((1 << ib) - 1), b >> ib
                    px[x, y] = pal[c] + (round(a * 255 / ((1 << ab) - 1)),)
        elif fmt == 7:
            for y in range(h):
                for x in range(w):
                    v = struct.unpack_from('<H', buf, base + (y * w + x) * 2)[0]
                    r, g, bl = v & 31, (v >> 5) & 31, (v >> 10) & 31
                    px[x, y] = (r << 3, g << 3, bl << 3, 255 if v >> 15 else 0)
        else:
            continue   # 4x4 compressed: not used by the overworld models
        out[name] = img
    return out
