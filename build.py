#!/usr/bin/env python3
"""Puts Reflex together: src/ in, one page out.

    python3 build.py --trial    a copy to try, into new/, leaving the live page alone
    python3 build.py            the live page; if new/ is there it becomes a pointer to it
    python3 build.py --check    write nothing, only report whether the script parses

The page has to stay a single file (that is what the offline copy and the Dock and Home Screen apps load), so the
parts live in src/ and this joins them:

    src/shell.html       the page
    src/styles.css       how it looks
    src/app.js           the engine: staff, listening, memory, practice pages
    src/draw.js          the pictures: lines, heads, stems, beams and keys, drawn bold
    src/screens.js       the pages, the stage and the panel
    src/fsrs.js          when a thing comes back: the memory model of Anki, on this record
    src/stats.js         what the record says: how much is remembered, for how long, how fast
    src/memorize.js      a page for each topic: learn the next few, be tested, or pick
    src/follow.js        following you through a row or a scale: where you are, what slipped, what was put right
    src/ear.json         the weights of the two small networks that judge which key was struck
    src/misheard.js      “Misheard”: the last half minute of sound, kept and handed over so the listening can be put right
    src/rows.js          notes and chords in a row: which rows, how they count, and the lead sheet
    src/hits.js          the chords you know in songs: which songs, in which key, on the staff or by name
    src/hits-data.js     the songs, each with the four chords it goes round on
    src/lesson.js        the day's lesson: its plan, its five parts and which question comes next
    src/quiz.js          the check of what you know already
    src/path.js          which chords come next and why, and how a lesson works
    src/lines.js         reading at the end of a lesson: tunes, piano pieces and the chords of songs
    src/songs-data.js    the tunes most people know, all out of copyright
    src/tunes-data.js    thousands more, for reading as long as you like
    src/pieces-data.js   the public-domain pieces
    src/sw.js            the offline worker
    src/fonts/           Jost, and the figures and chord names cut from Edwin
    src/piano/           the recorded piano notes Listen plays, one for every three keys, named by MIDI number
    src/icons/           the app icon
    src/sample.json      eight weeks of made-up progress, only for the trial copy

The stamp goes into the page and its worker together: an open copy of the page compares the two and reloads itself
when a newer one is out."""
import datetime, pathlib, re, shutil, struct, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
FONTS = sorted((SRC / "fonts").glob("*.woff2"))
ICONS = sorted((SRC / "icons").glob("*.png"))
read = lambda name: (SRC / name).read_text(encoding="utf-8")

# the notes travel as one file: how many, then each key's number, its length and its sound
def piano():
    clips = sorted((SRC / "piano").glob("*.mp3"), key=lambda f: int(f.stem))
    return struct.pack("<I", len(clips)) + b"".join(struct.pack("<II", int(f.stem), f.stat().st_size) + f.read_bytes() for f in clips)

def put(text, mark, body):
    if text.count(mark) != 1:
        sys.exit(f"{mark} appears {text.count(mark)} times, not once")
    return text.replace(mark, body)

app = read("app.js")
app = put(app, "/*@@EAR@@*/", "const RX_EAR = " + read("ear.json").strip() + ";")
app = put(app, "/*@@PIECES@@*/", read("pieces-data.js").rstrip("\n").lstrip())
app = put(app, "/*@@SCREENS@@*/", read("draw.js").rstrip("\n") + "\n" + read("screens.js").rstrip("\n") + "\n" + read("fsrs.js").rstrip("\n") + "\n" + read("stats.js").rstrip("\n") + "\n" + read("memorize.js").rstrip("\n") + "\n" + read("follow.js").rstrip("\n") + "\n" + read("misheard.js").rstrip("\n") + "\n" + read("rows.js").rstrip("\n") + "\n" + read("hits-data.js").rstrip("\n") + "\n" + read("hits.js").rstrip("\n") + "\n" + read("lesson.js").rstrip("\n") + "\n" + read("quiz.js").rstrip("\n") + "\n" + read("path.js").rstrip("\n") + "\n" + read("songs-data.js").rstrip("\n") + "\n" + read("tunes-data.js").rstrip("\n") + "\n" + read("lines.js").rstrip("\n"))
stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
app = re.sub(r'const mine = "[^"]*";', f'const mine = "{stamp}";', app)
version = re.search(r'const APP_BUILD_VERSION = "([^"]+)"', app).group(1)

page = put(read("shell.html"), "<!--@@CSS@@-->", read("styles.css").rstrip("\n"))
page = put(page, "<!--@@APP@@-->", app.rstrip("\n"))

if shutil.which("node"):
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as f:
        f.write(app)
    r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
    pathlib.Path(f.name).unlink()
    if r.returncode:
        sys.exit("the script does not parse:\n" + r.stderr[:1500])
if "--check" in sys.argv:
    print("parses"); sys.exit()

new = ROOT / "new"
if "--trial" in sys.argv:
    # beside the live page, at new/: its own record, its own (empty) worker, the live page's libraries
    new.mkdir(exist_ok=True)
    page = put(page, "const RX_TRIAL = false,", "const RX_TRIAL = true,")
    page = put(page, '  <link rel="manifest" href="manifest.webmanifest">\n', "")
    page = put(page, "<title>Reflex</title>", "<title>Reflex, new version</title>")
    for name in [p.name for p in ROOT.glob("*.js") if p.name != "sw.js"]:
        page = page.replace(f'"{name}"', f'"../{name}"')
    (new / "index.html").write_text(page, encoding="utf-8")
    (new / "sw.js").write_text(f"""/* The trial copy keeps nothing offline. This worker is here so that the live page's worker leaves the copy alone. */
const BUILD = "{stamp}";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
""", encoding="utf-8")
    for f in FONTS + ICONS:
        shutil.copy(f, new / f.name)
    shutil.copy(SRC / "sample.json", new / "sample.json")
    (new / "piano.bin").write_bytes(piano())
    print(f"Reflex {version} to try, build {stamp}, in new/")
    sys.exit()

(ROOT / "index.html").write_text(page, encoding="utf-8")
sw = read("sw.js")
sw = put(sw, 'const VERSION = "reflex-";', f'const VERSION = "reflex-{version}-{stamp}";')
sw = put(sw, 'const BUILD = "";', f'const BUILD = "{stamp}";')
(ROOT / "sw.js").write_text(sw, encoding="utf-8")
shutil.copy(SRC / "manifest.webmanifest", ROOT / "manifest.webmanifest")
(ROOT / "piano.bin").write_bytes(piano())
for f in FONTS + ICONS:
    shutil.copy(f, ROOT / f.name)
if (new / "index.html").exists():
    # the trial is over: its address leads to the live page, and its worker removes itself
    for f in [new / x.name for x in FONTS] + [new / "sample.json", new / "piano.bin"]:
        f.unlink(missing_ok=True)
    (new / "index.html").write_text("""<!DOCTYPE html>
<html lang="en">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=../">
<title>Reflex</title>
<p><a href="../">Open Reflex</a></p>
</html>
""", encoding="utf-8")
    (new / "sw.js").write_text(f"""const BUILD = "{stamp}";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.registration.unregister()));
""", encoding="utf-8")
print(f"Reflex {version}, build {stamp}, {len(page.encode()) / 1e6:.2f} MB")
