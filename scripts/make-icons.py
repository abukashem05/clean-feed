#!/usr/bin/env python3
"""Draws the Clean Feed icon (red rounded square, white play sign, black slash)
at any size with no dependencies. Writes the extension icons and a macOS .iconset."""
import os, struct, sys, zlib

def draw(n):
    rows, r = [], n * 0.22
    for y in range(n):
        row = bytearray(b"\x00")
        for x in range(n):
            cx, cy = min(max(x, r), n - 1 - r), min(max(y, r), n - 1 - r)
            if (x - cx) ** 2 + (y - cy) ** 2 > r * r:
                row += b"\x00\x00\x00\x00"; continue
            tx, ty = (x - n * 0.36) / (n * 0.34), (y - n * 0.5) / (n * 0.30)
            if abs(x - y) < n * 0.05 and n * 0.15 < x < n * 0.85: row += b"\x11\x11\x11\xff"
            elif 0 <= tx <= 1 and abs(ty) <= 1 - tx:             row += b"\xff\xff\xff\xff"
            else:                                                 row += b"\xe6\x21\x1b\xff"
        rows.append(bytes(row))
    def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))

def write(path, n):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(draw(n))

if __name__ == "__main__":
    root = os.path.join(os.path.dirname(__file__), "..")
    if "--iconset" in sys.argv:
        out = sys.argv[sys.argv.index("--iconset") + 1]
        for s in (16, 32, 128, 256, 512):
            write(f"{out}/icon_{s}x{s}.png", s)
            write(f"{out}/icon_{s}x{s}@2x.png", s * 2)
    else:
        for s in (48, 96, 128):
            write(f"{root}/extension/icons/icon{s}.png", s)
