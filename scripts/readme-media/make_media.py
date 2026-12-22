"""Usage: python -I make_media.py <frames dir> <output dir>   (needs Pillow; run.js calls this)
Builds <lang>-demo.gif from <lang>-fNN.png frames and compresses the feature screenshots."""
import re
import sys
from pathlib import Path

from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
GIF_WIDTH = 900   # shown at ~600px on GitHub; extra pixels keep text sharp on high-DPI screens
PNG_WIDTH = 1200


def resize(img, width):
    if img.width <= width:
        return img
    return img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)


for lang, typing_ms in (("zh", 260), ("en", 110)):
    files = sorted(src.glob(f"{lang}-f*.png"), key=lambda p: int(re.search(r"-f(\d+)", p.name).group(1)))
    if not files:  # only some captures were redone
        continue
    frames = [resize(Image.open(p).convert("RGB"), GIF_WIDTH) for p in files]
    n = len(frames)
    # first frame: empty search; then typing; last typed frame; arrow down; copied toast
    durations = [1100] + [typing_ms] * (n - 4) + [900, 700, 2400]
    # one shared palette so colors don't shift between frames
    sheet = Image.new("RGB", (frames[0].width, frames[0].height * n))
    for i, f in enumerate(frames):
        sheet.paste(f, (0, i * f.height))
    pal = sheet.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    out = dst / f"{lang}-demo.gif"
    q[0].save(out, save_all=True, append_images=q[1:], duration=durations, loop=0, optimize=False, disposal=1)
    print(out.name, n, "frames", out.stat().st_size // 1024, "KB")

for p in sorted(src.glob("*.png")):
    if re.search(r"-f\d+\.png$", p.name):
        continue
    img = resize(Image.open(p).convert("RGB"), PNG_WIDTH)
    out = dst / p.name
    img.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(out, optimize=True)
    print(out.name, img.size, out.stat().st_size // 1024, "KB")
