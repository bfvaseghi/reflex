# Reflex

A piano trainer that listens through the microphone. It teaches the fundamentals until they are known by heart: the notes of the staff, chords, scales in both hands, sharps and flats, intervals, key signatures and rhythm. A short lesson each day brings back what is due and adds a little that is new.

- **Today** is the lesson. It decides what to practise.
- **Memorize** is for choosing: pick a topic, learn the next few things in it, be tested on what you have, or tap exactly the ones you want. It all goes on the same record as the lesson.
- **Stats** answers six questions: how much is memorized, how much stays, how fast you are, what you mix up, what is coming, and how long you have played. Each has one picture and the study behind it.

Live at https://bfvaseghi.github.io/reflex/

## What is here

| | |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, fonts, icons, libraries, `piano.bin` | the live page, version 9 since the evening of December 23, 2026 |
| `new/` | where a version is tried before it goes live; when nothing is on trial it leads to the live page |
| `src/`, `build.py` | what it is built from (version 8’s is at commit 7fd9fe2) |
| `licenses/` | the licenses of the type, the icons and the piano |

## How it looks

Everything is drawn as music. Today’s lesson is a line of what is due and what is new, a week is an octave whose keys go down as the days are played, a topic is a line of its own notes, and a chart is notes on five lines. Purple is being learned, blue has held a week, green is memorized, pale is still to come, and red is only ever a wrong answer. The pictures come from `src/draw.js` and take their colours by name from `src/styles.css`, where day and night each give the same names their own values. The page follows the device unless Settings says otherwise.

## What counts as memorized

An item is memorized once it has been right and fast on three later days: the next day, a week after that, and after four weeks. The 24 notes on the two staves also have to come in about a second, a typical sight-reader's 0.7 s and an estimated 0.3 to reach the key. After that each item is asked every eight weeks. A miss or a slow answer sends it back to learning. New tracks open once the items they need have held a week.

You can test yourself whenever you like, so the last gap is measured from the last time the item was asked: asking for it early starts its four weeks again. "Test me" therefore goes round the ones that are waiting, and a track's exam opens once everything in it is memorized. Meeting a note in a piece or in the reading run doesn't count as being asked.

The spacing follows Rawson and Dunlosky (2011), Bahrick and Phelps (1987) and Bahrick and others (1993), and the speed Waters, Townsend and Underwood (1998). The Piano page of the Anki dashboard uses the same rule, so change both together. The numbers are `RX_NEXT_DUE_H`, `RX_REST_D`, `RX_GAP_H` and `RX_SIGHT` in `src/app.js`.

## Building

`src/` is joined into a single page, because that is what the offline copy and the Dock and Home Screen apps load. It needs only Python; if Node is installed, the script is checked before anything is written.

    python3 build.py            the live page
    python3 build.py --trial    a copy to try, into new/, leaving the live page alone

Commit and push to `main`. An open copy of the page notices the new build and reloads itself. A trial copy starts from the progress already in the browser and keeps its own record; whatever was practised in it joins the live record the first time the live page opens after the trial ends.

## Going back

Restore the root files from an earlier commit, then commit and push:

    git checkout 7fd9fe2 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 8
    git checkout 351f44b -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 7

Versions 8 and 9 keep the same record. The fonts and the library that only version 7 used (`cormorant-*.woff2`, `instrument-sans-*.woff2`, `tone-14.8.49.js`) are still in the folder, and the record as version 7 last left it is kept in the browser under `reflex_before_8`.

## Made with

| | |
|---|---|
| [VexFlow](https://www.vexflow.com) | the engraving (MIT) |
| [Bravura](https://github.com/steinbergmedia/bravura) | clefs, noteheads, flags, rests, sharps and flats (SIL Open Font License) |
| [Jost](https://github.com/indestructible-type/Jost) | the type (SIL Open Font License) |
| [Edwin](https://github.com/MuseScoreFonts/Edwin) | figures and chord names on the staff, cut down and renamed Reflex Score (SIL Open Font License) |
| [Phosphor](https://phosphoricons.com) | the icons (MIT) |
| [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm | the piano that Listen plays (CC BY 3.0) |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | the memory model behind the stats (MIT) |
| [Pitchy](https://github.com/ianprime0509/pitchy), [Tonal](https://github.com/tonaljs/tonal), [@tonejs/midi](https://github.com/Tonejs/Midi) | pitch from the microphone, note names, MIDI files |
