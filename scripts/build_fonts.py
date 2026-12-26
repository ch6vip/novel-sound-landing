#!/usr/bin/env python3
"""Build subsetted web fonts for fq-landing.

Builds:
- assets/fonts/NotoSerifSC-Display-subset.woff2 (SemiBold wght=600 for display headings)
- assets/fonts/NotoSerifSC-Regular-subset.woff2 (Regular for interactive reader serif mode)
- assets/fonts/RobotoMono-Medium.woff2 (Mono for versions, filenames, and numbers)

Usage:
    python scripts/build_fonts.py                 # build all available font jobs
    python scripts/build_fonts.py --display-only  # rebuild only the display heading subset

Requires: fonttools, brotli.
"""
from __future__ import annotations

import argparse
import html
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "fqapp" / "assets" / "fonts"
OUT = ROOT / "assets" / "fonts"

DISPLAY_FONT_CANDIDATES = [
    SRC / "NotoSerifSC-SemiBold.otf",
    SRC / "NotoSerifSC-VF.ttf",
    Path(r"C:\Windows\Fonts\NotoSerifSC-VF.ttf"),
    Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-SemiBold.ttc"),
]

SAFETY = (
    "，。、；：？！“”‘’（）《》〈〉【】—…·￥ %+×÷=<>@#&*_|/\\[]{}-."
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
)

DISPLAY_EXTRA = (
    "什锦铺首页下载赞助正式版预览版历史版本安装步骤解压启动说明"
    "浅色深色墨水屏外观双风格爱发电预览图片"
)

PAGES = ("index.html", "download.html", "sponsor.html")


def strip_tags(raw: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", raw))


def collect_display_chars() -> str:
    chunks = [SAFETY, DISPLAY_EXTRA]

    for page_name in PAGES:
        page_path = ROOT / page_name
        if not page_path.exists():
            continue
        text = page_path.read_text(encoding="utf-8")

        for pattern in (
            r"<h1\b[^>]*>(.*?)</h1>",
            r"<h2\b[^>]*>(.*?)</h2>",
            r'<span class="brand-name">(.*?)</span>',
            r'<span class="demo-chapter">(.*?)</span>',
            r'<h3 id="appearance-title">(.*?)</h3>',
            r'<h3 id="guide-dialog-title">(.*?)</h3>',
        ):
            for match in re.finditer(pattern, text, flags=re.S):
                if 'class="om-group-heading"' in match.group(0):
                    continue
                chunks.append(strip_tags(match.group(1)))

        gateway_grid = re.search(r'<div class="gateway-grid[^>]*>[\s\S]*?</div>\s*</div>\s*</section>', text)
        if gateway_grid:
            for h3 in re.finditer(r"<h3>(.*?)</h3>", gateway_grid.group(0), flags=re.S):
                chunks.append(strip_tags(h3.group(1)))

    appearance_js = ROOT / "assets" / "js" / "modules" / "appearance.js"
    if appearance_js.exists():
        for match in re.finditer(r'title:\s*"([^"]+)"', appearance_js.read_text(encoding="utf-8")):
            chunks.append(match.group(1))

    download_js = ROOT / "assets" / "js" / "modules" / "download.js"
    if download_js.exists():
        for match in re.finditer(r'"(Windows 解压启动说明|Android 安装步骤)"', download_js.read_text(encoding="utf-8")):
            chunks.append(match.group(1))

    return "".join(sorted(set("".join(chunks))))


def build_display_font() -> int:
    source = next((p for p in DISPLAY_FONT_CANDIDATES if p.exists()), None)
    if not source:
        print("display font source not found (checked fqapp/assets/fonts and system NotoSerifSC-VF.ttf)", file=sys.stderr)
        return 1

    OUT.mkdir(parents=True, exist_ok=True)
    chars = collect_display_chars()

    font = TTFont(str(source))
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": 600}, inplace=False)

    opts = Options()
    opts.hinting = False
    opts.desubroutinize = True
    opts.layout_features = ["kern", "liga", "palt"]
    opts.drop_tables += ["vhea", "vmtx"]
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]  # Include the source copyright and license.

    subsetter = Subsetter(options=opts)
    subsetter.populate(text=chars)
    subsetter.subset(font)

    target = OUT / "NotoSerifSC-Display-subset.woff2"
    font.flavor = "woff2"
    font.save(str(target))
    size_kb = target.stat().st_size / 1024
    print(f"{target.name}: {len(chars)} chars, {len(font.getGlyphOrder())} glyphs, {size_kb:.1f} KB")
    return 0


def build_reader_and_mono() -> int:
    if not SRC.exists():
        print(f"source font dir not found: {SRC}", file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    reader = None
    for page_name in ("features.html", "index.html"):
        candidate = ROOT / page_name
        if not candidate.exists():
            continue
        page = candidate.read_text(encoding="utf-8")
        reader = re.search(r'<p class="demo-text"[^>]*>(.*?)</p>', page, flags=re.S)
        if reader:
            break
    if not reader:
        print("reader sample not found in features.html or index.html", file=sys.stderr)
        return 1
    reader_chars = "".join(sorted(set(html.unescape(reader.group(1))) | set(SAFETY)))
    mono_chars = "".join(sorted(set(SAFETY)))

    jobs = [
        ("NotoSerifSC-Regular.otf", "NotoSerifSC-Regular-subset.woff2", reader_chars),
        ("RobotoMono-Medium.ttf", "RobotoMono-Medium.woff2", mono_chars),
    ]

    with tempfile.TemporaryDirectory() as temp_dir:
        text_file = Path(temp_dir) / "characters.txt"
        for source, target, selected in jobs:
            src = SRC / source
            if not src.exists():
                print(f"missing: {src}", file=sys.stderr)
                return 1
            text_file.write_text(selected, encoding="utf-8")
            cmd = [
                sys.executable, "-m", "fontTools.subset", str(src),
                f"--text-file={text_file}",
                "--flavor=woff2",
                f"--output-file={OUT / target}",
                "--no-hinting",
                "--desubroutinize",
                "--layout-features=kern,liga,palt",
                "--name-IDs=1,2,3,4,5,6",
            ]
            subprocess.run(cmd, check=True)
            size = (OUT / target).stat().st_size
            print(f"{target}: {len(selected)} characters, {size / 1024:.1f} KB")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Build subsetted web fonts for fq-landing.")
    parser.add_argument("--display-only", action="store_true", help="Rebuild only NotoSerifSC-Display-subset.woff2")
    args = parser.parse_args()

    rc = build_display_font()
    if rc != 0 or args.display_only:
        return rc
    return build_reader_and_mono()


if __name__ == "__main__":
    raise SystemExit(main())
