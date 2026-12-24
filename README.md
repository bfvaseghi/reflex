# Reflex

A piano trainer that listens through the microphone. It teaches the fundamentals until they are known by heart: the notes of the staff, chords, scales in both hands, sharps and flats, intervals, key signatures and rhythm. A short lesson each day brings back what is due, adds a little that is new, puts notes and chords in rows the way music has them, and ends with a few lines of real music to read.

- **Today** is the lesson. It decides what to practise.
- **Memorize** is for choosing: pick a topic, learn the next few things in it, be tested on what you have, play notes or chords in a row, or tap exactly the ones you want. “Read something new” gives one line of music after another. It all goes on the same record as the lesson.
- **Stats** answers six questions: how much is memorized, how much stays, how fast you are, what you mix up, what is coming, and how long you have played. Each has one picture and the study behind it.

Live at https://bfvaseghi.github.io/reflex/

## What is here

| | |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, fonts, icons, libraries, `piano.bin` | the live page, version 9 since the evening of December 23, 2026 |
| `new/` | where a version is tried before it goes live, version 10 since that same night; when nothing is on trial it leads to the live page |
| `src/`, `build.py` | version 10’s parts, which the trial is built from (version 9’s are at commit 8dbe3f6) |
| `licenses/` | the licenses of the type, the icons, the piano and the lead sheets |

## How it looks

Everything is drawn as music. Today’s lesson is a line of what is due and what is new, a week is an octave whose keys go down as the days are played, a topic is a line of its own notes, and a chart is notes on five lines. Purple is being learned, blue has held a week, green is memorized, pale is still to come, and red is only ever a wrong answer. The pictures come from `src/draw.js` and take their colours by name from `src/styles.css`, where day and night each give the same names their own values. The page follows the device unless Settings says otherwise.

## What counts as memorized

An item is memorized once it has been right and fast on three later days: the next day, a week after that, and after four weeks. The 24 notes on the two staves also have to come in about a second, a typical sight-reader's 0.7 s and an estimated 0.3 to reach the key. After that each item is asked every eight weeks. A miss or a slow answer sends it back to learning. New tracks open once the items they need have held a week.

You can test yourself whenever you like, so the last gap is measured from the last time the item was asked: asking for it early starts its four weeks again. "Test me" therefore goes round the ones that are waiting, and a track's exam opens once everything in it is memorized. Meeting a note in a piece or in a line you read doesn't count as being asked.

The spacing follows Rawson and Dunlosky (2011), Bahrick and Phelps (1987) and Bahrick and others (1993), and the speed Waters, Townsend and Underwood (1998). The Piano page of the Anki dashboard uses the same rule, so change both together. The numbers are `RX_NEXT_DUE_H`, `RX_REST_D`, `RX_GAP_H` and `RX_SIGHT` in `src/app.js`.

## How new things are asked

If you can play C, G and A major you can work out the other nine, because every major chord is built the same way. So a new thing is asked before it is shown whenever something like it has been met: the second major chord, the third note on a staff, the scales that share their fingers. What counts as alike is `rxFamily` in `src/app.js`.

- Right and quick means you knew it already. It counts as held overnight, is asked again in a week to ten days, and takes none of the day’s room for new things. After two known in a row, the rest of that family is asked there and then.
- Right but slow, or missed, or “Show me”: it is learned like anything new. Three right answers that day at growing gaps are enough, quick or not, and the next day’s check comes after that. Having tried first is no loss (Richland, Kornell and Kao 2009).

## In a row

Known notes come back in short rows that move the way tunes do, and known chords in the orders songs and piano pieces put them in, set as a lead sheet: C G Am F, then Dm G7 C. A row never holds anything new, and being met in one doesn’t count as being asked. A slip brings the one that was missed back on its own, and again tomorrow if it had been passed. The rows, how common each is, and the keys are in `src/rows.js`.

## Reading at the end of a lesson

A lesson keeps about a fifth of its time for lines of real music that haven’t been seen before: 113 tunes, four bars at a time, from folk songs and carols to Berlin and Gershwin, the 65 piano pieces, and the chords of songs with the bottom note in the left hand. A line uses only the notes, keys and rhythms that have been met. It is moved to any key and octave where that holds, and written with sharps and flats when its key hasn’t been met. Right hand, left hand and both take turns, each with a level of its own that rises when a line goes well and falls when it doesn’t. A line doesn’t come back for months, carols come around Christmas, and the name of a tune comes after it has been played, so that it is read and not remembered.

How much someone has practised accounts for nearly half of the difference between one sight reader and another (Meinz and Hambrick 2010), which is why a lesson spends time on it. A note missed at least twice in one lesson’s reading, and at least half the times it came, is asked alone the next day. The choosing is in `src/lines.js` and the tunes are in `src/songs-data.js`, where a line looks like `"G4e A4e|B4 D5 D5 E5"`.

## How it listens

Two listeners share the work. The quick one, in the page itself, waits for the note that is asked and turns it green the moment it is sure. The other is `rxLineListener` in `src/app.js`, which runs beside the page in a worker and goes over a whole recording at once: a line that was read, or a row while it is still being played.

- **Finding the way.** It works out how far the piano stands from 440, which can be nearly a quarter tone, and finds the attacks. A line is followed through them at whatever speed was kept, through stops and fresh starts. A row has no speed to keep, so it is followed by its keys alone.
- **Judging each key.** At every attack it looks at eight overtones of the key that was asked for, and of each key within an octave that could have been struck in its place: how strong they are, how much they rose, how far they stand out, and whether they belong to another key that is sounding. Two small networks weigh that up. One says how likely another key was struck instead, the other how likely this one was struck at all. Each is the average of four, and all of them are in `src/ear.json`.
- **Too close to call.** Between right and wrong there is a narrow band that is marked gray and counts as neither. An octave out inside a chord is still the slip it is least sure of.

The networks were trained on simulated practice whose truth is known: lines, rows, chords and scales from this page, played with slips, rolled chords, held keys and pedal on recordings of ten pianos, some of them out of tune, in made-up rooms, through made-up microphones, with noise. They were measured on pianos left out of the training, and the ones in the page were then trained on all of them. The numbers that decide a verdict are `SURE`, `enough` and `lost`.

`src/follow.js` is what ties a row to the page. After every key the whole row is listened to again, so a wrong key that is played on from, one that is put right, or a note left out doesn’t throw off what comes after it. A missed note is red, the ones around it stay green, and the last look at the whole of it decides the marks.

A note or chord asked on its own gets the same second look. It turns green as soon as the quick listener is sure, and a quarter of a second later the other one has heard whether every key was right, before the answer counts. The time an answer took is measured to the moment it was played.

## A lesson left partway

After every answer and every line the state of the lesson is written to the browser under the record’s name with `_open` added, so a page the phone has dropped goes on where it was the same day. One blue button starts the lesson or goes on with it, on Today and, until the day’s lesson is over, on every other page as well. A lesson that is still open at midnight can be finished within three hours of the last answer, and counts for the day it was begun. After twenty minutes away the page opens on Today.

## The order of the chords

It comes from counting every chord in 890 hit songs (the McGill Billboard set, 1958 to 1991) and 607 piano pieces from Bach to Debussy (the DCML scores), each weighed equally. The first 9 cover about 46% of the chords in them, 24 cover 73%, and all 52 cover 88%; the best order possible would cover 48%, 73% and 89%. Read on the staff, chords on the white keys come first. The common rows of four come from the same two collections, with four loops of newer pop beside them, since C G Am F is the most used row of four in Hooktheory’s count of 1,300 songs.

## Building

`src/` is joined into a single page, because that is what the offline copy and the Dock and Home Screen apps load. It needs only Python; if Node is installed, the script is checked before anything is written.

    python3 build.py            the live page
    python3 build.py --trial    a copy to try, into new/, leaving the live page alone

Commit and push to `main`. An open copy of the page notices the new build and reloads itself. A trial copy starts from the progress already in the browser and keeps its own record; whatever was practised in it joins the live record the first time the live page opens after the trial ends.

## Going back

Restore the root files from an earlier commit, then commit and push:

    git checkout 8dbe3f6 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 9
    git checkout 7fd9fe2 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 8
    git checkout 351f44b -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 7

Versions 8, 9 and 10 keep the same record; an older one passes over the chords it doesn’t teach. The fonts and the library that only version 7 used (`cormorant-*.woff2`, `instrument-sans-*.woff2`, `tone-14.8.49.js`) are still in the folder, and the record as version 7 last left it is kept in the browser under `reflex_before_8`.

## Made with

| | |
|---|---|
| [VexFlow](https://www.vexflow.com) | the engraving (MIT) |
| [Bravura](https://github.com/steinbergmedia/bravura) | clefs, noteheads, flags, rests, sharps and flats (SIL Open Font License) |
| [Jost](https://github.com/indestructible-type/Jost) | the type (SIL Open Font License) |
| [Edwin](https://github.com/MuseScoreFonts/Edwin) | figures and chord names on the staff, cut down and renamed Reflex Score (SIL Open Font License) |
| [Phosphor](https://phosphoricons.com) | the icons (MIT) |
| [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm | the piano that Listen plays (CC BY 3.0), and one of those the listener learned from |
| [VCSL](https://github.com/sgossner/VCSL) (a Steinway B, a Yamaha and a Knight upright), [Upright Piano KW](https://github.com/freepats/upright-piano-KW), [old piano FB](https://github.com/freepats/old-piano-FB), [Splendid Grand Piano](https://github.com/sfzinstruments/SplendidGrandPiano), and the FluidR3, MusyngKite and FatBoy pianos of [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) | the other nine the listener learned from; none of their sound is in the page |
| [OpenEWLD](https://github.com/00sapo/OpenEWLD) | the lead sheets that most of the popular songs and carols were cut from (MIT); every song was published in 1930 or before |
| [music21](https://github.com/cuthbertLab/music21) | the lead sheet of Alexander’s Ragtime Band, from its collection (BSD) |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | the memory model behind the stats (MIT) |
| [Pitchy](https://github.com/ianprime0509/pitchy), [Tonal](https://github.com/tonaljs/tonal), [@tonejs/midi](https://github.com/Tonejs/Midi) | pitch from the microphone, note names, MIDI files |
