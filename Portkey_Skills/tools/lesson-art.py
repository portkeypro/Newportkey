#!/usr/bin/env python3
"""วาดรูปเส้นมินิเกมจาก server/glyphs.json -> ui/img/lesson/<id>.png (เส้นทองคู่) และ <id>_m.png (ไล่ดำไปขาวตามระยะ)
ใช้เมื่อแก้หรือเพิ่มลาย: python3 tools/lesson-art.py  (ต้องมี Pillow)"""
import json, math, os
from PIL import Image, ImageChops, ImageDraw

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "ui", "img", "lesson")
N, S = 1024, 3            # ขนาดรูปที่เกมต้องการ / วาดใหญ่กว่าแล้วย่อให้ขอบเนียน
OUTER, INNER = 28, 19     # ความกว้างนอก / ในของเส้นคู่ (พิกเซลบนผืน 1024)


def stroke(pts, w):
    m = Image.new("L", (N * S, N * S), 0)
    d = ImageDraw.Draw(m)
    r = w * S / 2
    for a, b in zip(pts, pts[1:]):
        d.line([(a[0] * S, a[1] * S), (b[0] * S, b[1] * S)], fill=255, width=round(w * S))
    for x, y in pts:
        d.ellipse([x * S - r, y * S - r, x * S + r, y * S + r], fill=255)
    return m


def shade(pts):
    """ไล่สีตามระยะบนเส้น ดำ = จุดเริ่ม ขาว = จุดจบ"""
    im = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(im)
    seg = [math.dist(a, b) for a, b in zip(pts, pts[1:])]
    total, at, r = sum(seg), 0.0, OUTER / 2 + 4
    for (a, b), n in zip(zip(pts, pts[1:]), seg):
        steps = max(1, math.ceil(n / 2))
        for i in range(steps + 1):
            t = i / steps
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            d.ellipse([x - r, y - r, x + r, y + r], fill=round(255 * (at + n * t) / total))
        at += n
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(HERE, "server", "glyphs.json"), encoding="utf8") as f:
        glyphs = json.load(f)
    white = Image.new("L", (N, N), 255)
    for key, g in glyphs.items():
        kind, name = key.split(":")
        fid = f"pk_{kind[0]}_{name}"[:32]
        alpha = ImageChops.subtract(stroke(g["path"], OUTER), stroke(g["path"], INNER)).resize((N, N), Image.LANCZOS)
        sh = shade(g["path"])
        sh.paste(0, mask=alpha.point(lambda v: 0 if v else 255))   # นอกเส้นเป็นดำ ไฟล์จะเล็กลง
        Image.merge("RGBA", (white, white, white, alpha)).save(os.path.join(OUT, f"{fid}.png"), optimize=True)
        Image.merge("RGBA", (sh, sh, sh, alpha)).save(os.path.join(OUT, f"{fid}_m.png"), optimize=True)
    print(len(glyphs), "glyphs")


if __name__ == "__main__":
    main()
