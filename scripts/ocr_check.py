"""Optional synthetic integration check. Requires Pillow with libraqm, Noto fonts and Tesseract."""
import argparse
import json
from pathlib import Path
import shutil
import sys
import unicodedata

from PIL import Image, ImageDraw, ImageFont, features

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from shield import installed, recognize

samples = {
    "eng": ("NotoSans-Regular.ttf", ["Share your OTP", "Interview tomorrow", "Never send money"]),
    "tel": ("NotoSansTelugu-Regular.ttf", ["ఓటీపీ పంపండి", "రేపు ఇంటర్వ్యూ", "డబ్బు పంపవద్దు"]),
    "hin": ("NotoSansDevanagari-Regular.ttf", ["ओटीपी भेजें", "कल इंटरव्यू है", "पैसे मत भेजें"]),
}


def clean(text):
    return " ".join(unicodedata.normalize("NFC", text).split())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fonts", type=Path, default=Path("/usr/share/fonts/truetype/noto"))
    args = parser.parse_args()
    exe = shutil.which("tesseract")
    langs = installed(exe)
    for lang, (font, phrases) in samples.items():
        if lang not in langs or not (args.fonts / font).is_file() or not features.check("raqm"):
            print(json.dumps(dict(language=lang, status="blocked")))
            continue
        face = ImageFont.truetype(str(args.fonts / font), 54)
        lines = []
        for phrase in phrases:
            image = Image.new("L", (1100, 160), 255)
            ImageDraw.Draw(image).text((30, 25), phrase, font=face, fill=0)
            observed = recognize(exe, lang, *image.size, image.tobytes())
            lines.append(dict(expected=phrase, observed=observed, exact=clean(phrase) == clean(observed)))
        print(json.dumps(dict(language=lang, exact=sum(r["exact"] for r in lines), cases=lines), ensure_ascii=False))


if __name__ == "__main__":
    main()
