"""Build one standalone HTML file from the Software/ folder.

Inlines every local stylesheet (css/), script (js/) and logo (Asset/images/) into a single file:
    dist/Square-BGV.html
Edit the normal files (index.html, css/, js/), then run:
    python tools/build-single.py
Only Google Fonts stays online; without internet the page falls back to the system font.
"""
import base64
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent          # Software/
OUT = ROOT / "dist" / "Square-BGV.html"


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def svg_uri(rel):
    data = (ROOT / rel).read_bytes()
    return "data:image/svg+xml;base64," + base64.b64encode(data).decode("ascii")


def inline_images(text):
    # "Asset/images/x.svg" and "../Asset/images/x.svg" → data URI
    return re.sub(r'(?:\.\./)?(Asset/images/[\w.-]+\.svg)', lambda m: svg_uri(m.group(1)), text)


def strip_query(path):
    return path.split("?", 1)[0]


subprocess.run([sys.executable, str(ROOT / "tools" / "build-loader.py")], check=True)      # start-up logo
html = read("index.html")


def css_tag(m):
    css = inline_images(read(strip_query(m.group(1))))
    assert "</style" not in css.lower()
    return f"<style>/* {strip_query(m.group(1))} */\n{css}\n</style>"


def js_tag(m):
    js = inline_images(read(strip_query(m.group(1))))
    js = re.sub(r"</(script)", r"<\\/\1", js, flags=re.I)      # never close the <script> early
    return f"<script>/* {strip_query(m.group(1))} */\n{js}\n</script>"


html = re.sub(r'<link rel="stylesheet" href="((?:css)/[^"]+)">', css_tag, html)
html = re.sub(r'<script src="((?:js)/[^"]+)"></script>', js_tag, html)
html = inline_images(html)                                     # favicon + logos inside the app code

left = re.findall(r'(?:href|src)="(?!https?:|data:|#|mailto:|tel:)([^"$]+\.(?:css|js|svg|png))"', html)
assert not left, f"still linked to local files: {left}"

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(html, encoding="utf-8", newline="")
print(f"Built {OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024 / 1024:.2f} MB)")
