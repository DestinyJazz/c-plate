"""Makes the website's social preview images and icons (run once; the results are committed).
Usage: python -I site/tools/make_og.py      (needs Pillow; uses Windows fonts)
Writes site/static/og-en.png, og-zh.png (1200x630), favicon.ico and apple-touch-icon.png."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "site" / "static"
FONTS = Path("C:/Windows/Fonts")
BG, LINE, FG, MUTED = (22, 23, 26), (52, 54, 59), (230, 230, 230), (154, 160, 166)
YELLOW, INK, BLUE = (247, 201, 72), (45, 42, 38), (91, 156, 255)
W, H = 1200, 630

COPY = {
    "en": {
        "font": "segoeuib.ttf", "body": "segoeui.ttf",
        "title": ["Forgot a command?", "Press a key, type, copy."],
        "sub": "Free, offline command cheat sheet for Windows\n560+ built-in commands, plus your own",
        "shot": "en-platform-dark.png",
    },
    "zh": {
        "font": "msyhbd.ttc", "body": "msyh.ttc",
        "title": ["忘了命令怎么写？", "按一下，打字，复制。"],
        "sub": "免费、离线的 Windows 命令速查工具\n内置 560+ 条常用命令，也能加入你自己的",
        "shot": "zh-platform-dark.png",
    },
}


def background():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    for x in range(0, W, 36):
        d.line([(x, 0), (x, H)], fill=(28, 29, 33))
    for y in range(0, H, 36):
        d.line([(0, y), (W, y)], fill=(28, 29, 33))
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse([-120, -160, 620, 460], fill=(58, 46, 14))
    g.ellipse([760, 120, 1400, 700], fill=(22, 40, 74))
    glow = glow.filter(ImageFilter.GaussianBlur(140))
    return ImageChops.add(im, glow)


def make(lang):
    c = COPY[lang]
    im = background()
    d = ImageDraw.Draw(im)
    icon = Image.open(ROOT / "assets" / "icon.png").convert("RGBA").resize((72, 72), Image.LANCZOS)
    im.paste(icon, (64, 60), icon)
    d.text((152, 74), "C-Plate", font=ImageFont.truetype(str(FONTS / "consolab.ttf"), 40), fill=FG)

    # screenshot on the right, tilted card look
    shot = Image.open(ROOT / "docs" / "images" / c["shot"]).convert("RGB")
    sw = 470
    shot = shot.resize((sw, round(shot.height * sw / shot.width)), Image.LANCZOS)
    shot = shot.crop((0, 0, sw, min(shot.height, 420)))
    mask = Image.new("L", shot.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, shot.width - 1, shot.height - 1], radius=18, fill=255)
    sx, sy = W - sw - 56, 112
    shadow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shadow).rounded_rectangle([sx - 6, sy + 10, sx + sw + 6, sy + shot.height + 26], radius=24, fill=170)
    im.paste(Image.new("RGB", (W, H), (0, 0, 0)), (0, 0), shadow.filter(ImageFilter.GaussianBlur(26)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([sx - 2, sy - 2, sx + sw + 1, sy + shot.height + 1], radius=20, outline=(90, 78, 40), width=2)
    im.paste(shot, (sx, sy), mask)

    tf = ImageFont.truetype(str(FONTS / c["font"]), 50 if lang == "en" else 54)
    y = 196
    d.text((64, y), c["title"][0], font=tf, fill=FG)
    d.text((64, y + 74), c["title"][1], font=tf, fill=YELLOW)
    bf = ImageFont.truetype(str(FONTS / c["body"]), 26 if lang == "en" else 25)
    d.multiline_text((64, y + 180), c["sub"], font=bf, fill=MUTED, spacing=12)

    # download pill
    pf = ImageFont.truetype(str(FONTS / "consolab.ttf"), 22)
    label = "c-plate.poetreex.com"
    tw = d.textlength(label, font=pf)
    d.rounded_rectangle([64, 528, 64 + tw + 40, 574], radius=12, fill=YELLOW)
    d.text((84, 538), label, font=pf, fill=INK)
    d.rectangle([0, H - 6, W, H], fill=YELLOW)
    im.save(OUT / f"og-{lang}.png", optimize=True)
    print(f"og-{lang}.png", (OUT / f"og-{lang}.png").stat().st_size // 1024, "KB")


def icons():
    src = Image.open(ROOT / "assets" / "icon.png").convert("RGBA")
    src.save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    bg = Image.new("RGBA", (180, 180), (247, 201, 72, 255))
    ic = src.resize((180, 180), Image.LANCZOS)
    bg.alpha_composite(ic)
    bg.convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    print("favicon.ico, apple-touch-icon.png")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in COPY:
        make(lang)
    icons()
