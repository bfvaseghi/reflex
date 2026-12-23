# Reflex

A piano trainer that listens through the microphone. It teaches the fundamentals until they are known by heart: the notes of the staff, chords, scales in both hands, sharps and flats, intervals, key signatures and rhythm. A short lesson each day brings back what is due and adds a little that is new.

Live at https://bfvaseghi.github.io/reflex/

## What is here

| | |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, fonts, icons, libraries | the live page, version 7.2 |
| `new/` | version 8, to try at https://bfvaseghi.github.io/reflex/new/ |
| `src/`, `build.py` | what version 8 is built from |
| `licenses/` | the fonts' licenses |

The page in `new/` starts from the progress already in the browser and keeps its own record. It never writes to the live one.

## What counts as memorized

An item is memorized once it has been right and fast on three later days: the next day, a week after that, and after four weeks. The 24 notes on the two staves also have to come in about a second, a typical sight-reader's 0.7 s and an estimated 0.3 to reach the key. After that each item is asked every eight weeks. A miss or a slow answer sends it back to learning. New tracks and exams still open once the items they need have held a week.

The spacing follows Rawson and Dunlosky (2011), Bahrick and Phelps (1987) and Bahrick and others (1993), and the speed Waters, Townsend and Underwood (1998). The Piano page of the Anki dashboard uses the same rule, so change both together. The numbers are `RX_NEXT_DUE_H`, `RX_REST_D`, `RX_GAP_H` and `RX_SIGHT` in `src/app.js`, and `RX_NEXT_DUE_H` and `RX_SIGHT` in the live `index.html`.

## Building

`src/` is joined into a single page, because that is what the offline copy and the Dock and Home Screen apps load. It needs only Python; if Node is installed, the script is checked before anything is written.

    python3 build.py --trial    version 8 into new/, leaving the live page alone
    python3 build.py            version 8 as the live page

## Making version 8 the live page

1. Run `python3 build.py`. It writes the root files and turns `new/` into a pointer to them.
2. Remove the old fonts: `git rm cormorant-*.woff2 instrument-sans-*.woff2`.
3. Commit and push to `main`. An open copy of the page notices the new build and reloads itself.

Whatever was practised in `new/` joins the live record the first time the live page opens. To go back, restore the root files from the commit before the change.
