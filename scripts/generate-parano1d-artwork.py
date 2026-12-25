#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "parano1d"
OUT.mkdir(parents=True, exist_ok=True)

PAPER = "#f4f1ec"
PAPER_DEEP = "#ece7df"
INK = "#1c1b1a"
INK_SOFT = "#5c5852"
INK_QUIET = "#67625a"
RULE = "#d9d3cb"
TERRA = "#9f4c2f"
NIGHT = "#0a0d12"
NIGHT_RAISE = "#121720"
NIGHT_RULE = "#232b37"
FOG = "#e7eaef"
FOG_QUIET = "#8c96a6"
SIGNAL = "#4d8dff"
GO = "#3ddc97"
STOP = "#ff5d4f"
SAGE = "#5a6d53"

SERIF = "/System/Library/Fonts/Supplemental/Georgia.ttf"
SERIF_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
SANS = "/System/Library/Fonts/Helvetica.ttc"
MONO = "/System/Library/Fonts/SFNSMono.ttf"


def font(path, size, index=0):
    try:
        return ImageFont.truetype(path, size=size, index=index)
    except TypeError:
        return ImageFont.truetype(path, size=size)


def text(draw, xy, value, typeface, fill, spacing=8):
    draw.multiline_text(xy, value, font=typeface, fill=fill, spacing=spacing)


def centered(draw, box, value, typeface, fill):
    x0, y0, x1, y1 = box
    b = draw.textbbox((0, 0), value, font=typeface)
    draw.text((x0 + (x1 - x0 - (b[2] - b[0])) / 2, y0 + (y1 - y0 - (b[3] - b[1])) / 2 - b[1]), value, font=typeface, fill=fill)


def cover():
    im = Image.new("RGB", (1600, 900), PAPER)
    d = ImageDraw.Draw(im)
    serif = font(SERIF, 96)
    serif_small = font(SERIF, 42)
    sans_small = font(SANS, 22)
    sans_tiny = font(SANS, 17)
    mono = font(MONO, 20)
    mono_small = font(MONO, 16)

    for x in range(0, 1600, 80):
        d.line((x, 0, x, 900), fill="#eee9e1", width=1)
    for y in range(0, 900, 80):
        d.line((0, y, 1600, y), fill="#eee9e1", width=1)

    d.rectangle((0, 0, 1600, 10), fill=TERRA)
    text(d, (82, 58), "LIGIS × PARANO1D", sans_small, INK_QUIET)
    d.line((82, 104, 790, 104), fill=RULE, width=2)
    text(d, (78, 146), "Evidence decides.\nThe chain enforces.", serif, INK, spacing=6)
    text(
        d,
        (84, 390),
        "Payment control for autonomous finance.\nOrder evidence before the transfer; a hard\ncontract boundary behind it.",
        serif_small,
        INK_SOFT,
        spacing=10,
    )
    d.rounded_rectangle((84, 590, 700, 722), radius=18, fill=PAPER_DEEP, outline=RULE, width=2)
    text(d, (116, 620), "GO only when the payment is still justified.", mono, INK)
    text(d, (116, 660), "STOP before money moves when it is not.", mono, INK)
    text(d, (86, 790), "BEYONDQUANTUM · FINANCE & PAYMENTS · JANUARY 2027", sans_tiny, INK_QUIET)

    d.rounded_rectangle((880, 82, 1518, 792), radius=30, fill=NIGHT)
    d.rounded_rectangle((902, 104, 1496, 770), radius=22, outline=NIGHT_RULE, width=2)
    text(d, (940, 140), "MANDATE BOUNDARY", sans_small, FOG_QUIET)
    d.line((940, 184, 1456, 184), fill=NIGHT_RULE, width=2)

    cards = [
        (232, "01", "ORDER + INVOICE", "supplier · amount · retry state", TERRA),
        (360, "02", "LIGIS VERDICT", "GO / STOP / REVIEW", GO),
        (488, "03", "PARANO1D CONTRACT", "budget · ceiling · recovery", SIGNAL),
        (616, "04", "VERIFIABLE RECEIPT", "call · inclusion · closing", FOG_QUIET),
    ]
    for y, num, title, sub, accent in cards:
        d.rounded_rectangle((940, y, 1458, y + 92), radius=16, fill=NIGHT_RAISE, outline=NIGHT_RULE, width=1)
        d.rounded_rectangle((940, y, 950, y + 92), radius=5, fill=accent)
        text(d, (974, y + 15), num, mono_small, FOG_QUIET)
        text(d, (1028, y + 12), title, mono, FOG)
        text(d, (1028, y + 48), sub, mono_small, FOG_QUIET)
        if y != 616:
            d.line((1198, y + 94, 1198, y + 124), fill=FOG_QUIET, width=2)
            d.polygon(((1198, y + 126), (1192, y + 116), (1204, y + 116)), fill=FOG_QUIET)

    im.save(OUT / "cover.png", optimize=True)


def logo():
    im = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((12, 12, 500, 500), radius=92, fill=NIGHT)
    d.rounded_rectangle((34, 34, 478, 478), radius=74, outline=NIGHT_RULE, width=4)

    serif = font(SERIF_BOLD, 218)
    centered(d, (48, 38, 464, 348), "Li", serif, PAPER)

    d.rounded_rectangle((92, 335, 420, 357), radius=11, fill=RULE)
    d.rounded_rectangle((92, 335, 292, 357), radius=11, fill=GO)
    d.rounded_rectangle((310, 335, 420, 357), radius=11, fill=STOP)
    d.rectangle((288, 319, 314, 373), fill=PAPER)
    d.rounded_rectangle((144, 410, 368, 426), radius=8, fill=TERRA)
    mono = font(MONO, 29)
    centered(d, (70, 428, 442, 480), "LIGIS", mono, FOG)
    im.save(OUT / "logo.png", optimize=True)


if __name__ == "__main__":
    cover()
    logo()
    for path in (OUT / "cover.png", OUT / "logo.png"):
        im = Image.open(path)
        print(path, im.size, path.stat().st_size)
