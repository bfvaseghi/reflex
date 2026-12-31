#!/bin/bash
# fetch.sh [few]: the recorded pianos and the noises that the listening is tested and trained on, into ~/reflex-ear (or REFLEX_EAR), and from there into bank/,
# all in one form. All of them take about 5 GB and half an hour; "few" fetches three pianos and the noises, which is enough to test with.
set -e
export REFLEX_EAR="${REFLEX_EAR:-$HOME/reflex-ear}"; HERE="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$REFLEX_EAR/bank" "$REFLEX_EAR/sf"; cd "$REFLEX_EAR"
clone() { [ -d "$2" ] || git clone -q --depth 1 "https://github.com/$1" "$2"; }
some() { local r=$1 d=$2; shift 2; [ -d "$d" ] || { git clone -q --depth 1 --filter=blob:none --no-checkout "https://github.com/$r" "$d"; git -C "$d" sparse-checkout set --no-cone "$@"; git -C "$d" checkout -q; }; }
clone karolpiczak/ESC-50 ESC-50; clone Jakobovski/free-spoken-digit-dataset free-spoken-digit-dataset; python3 "$HERE/noises.py"
clone fuhton/piano-mp3 piano-mp3; some nbrosowsky/tonejs-instruments tonejs-instruments '/samples/piano/*'
for s in MusyngKite FluidR3_GM FatBoy; do [ -s "sf/$s.js" ] || curl -sSfL -o "sf/$s.js" "https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/$s/acoustic_grand_piano-mp3.js"; done
if [ "$1" = few ]; then python3 "$HERE/pianos.py" iowa tonejs fluidr3_gm; exit; fi
clone sfzinstruments/SalamanderGrandPiano SalamanderGrandPiano; clone sfzinstruments/SplendidGrandPiano SplendidGrandPiano; clone freepats/upright-piano-KW upright-piano-KW; clone freepats/old-piano-FB old-piano-FB
some sgossner/VCSL vcsl '/Chordophones/Zithers/*Piano*/'
some surikov/webaudiofontdata webaudiofontdata '/sound/00[012][01]_*_sf2*.js'
python3 "$HERE/pianos.py"; python3 "$HERE/pianos_more.py"
