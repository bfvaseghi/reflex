(() => {
  "use strict";

  const APP_BUILD_VERSION = "12.1";
  const MY_BOOT_GEN = (window.__REFLEX_GEN__ = (window.__REFLEX_GEN__ || 0) + 1);

  /* =====================================================================
     0. STUDIO ACOUSTIC PIANO PITCH, OCTAVE & POLYPHONIC CHORD ENGINE
     ===================================================================== */
  let tuningA4Hz = 440;
  let calibratedBandFloorDb = null;
  let isCalibratingRoom = false;
  let calibrationFrames = [];
  let calibrationRmsSum = 0;

  function midiToHz(midi) {
    return tuningA4Hz * Math.pow(2, (midi - 69) / 12);
  }

  function pianoInharmonicityB(midi) {
    const dist = Math.abs(midi - 54);
    return 0.000095 * Math.pow(2, dist / 21.5);
  }

  function partialFreq(f0, k, B) {
    return k * f0 * Math.sqrt(1 + B * k * k);
  }

  function calibratedNoiseOffsetAtBin(binIdx, numBins) {
    if (!calibratedBandFloorDb) return -96;
    const band = Math.min(63, Math.floor((binIdx / Math.max(1, numBins)) * 64));
    return calibratedBandFloorDb[band];
  }

  function spectralPeakSnrDb(freqDbBuf, sampleRate, fftSize, targetHz) {
    if (!freqDbBuf || targetHz < 38 || targetHz > sampleRate * 0.45) return 0;
    const binHz = sampleRate / fftSize;
    const numBins = freqDbBuf.length;
    const center = Math.round(targetHz / binHz);
    const radius = Math.max(1, Math.round((targetHz * 0.021) / binHz));
    if (center - radius < 2 || center + radius >= numBins - 2) return 0;

    let bestBin = center;
    let maxDb = -140;
    for (let b = center - radius; b <= center + radius; b++) {
      const v = freqDbBuf[b];
      if (v > maxDb) {
        maxDb = v;
        bestBin = b;
      }
    }
    if (maxDb < -84) return 0;

    if (bestBin > 1 && bestBin < numBins - 2) {
      const y0 = freqDbBuf[bestBin - 1];
      const y1 = freqDbBuf[bestBin];
      const y2 = freqDbBuf[bestBin + 1];
      const denom = y0 - 2 * y1 + y2;
      if (denom < -1e-5) {
        const delta = 0.5 * (y0 - y2) / denom;
        if (Math.abs(delta) <= 1) {
          maxDb = y1 - 0.25 * (y0 - y2) * delta;
        }
      }
    }

    let bgSum = 0;
    let bgCount = 0;
    const lo = Math.max(2, center - Math.max(11, radius + 9));
    const hi = Math.min(numBins - 2, center + Math.max(11, radius + 9));
    for (let b = lo; b <= hi; b++) {
      if (Math.abs(b - bestBin) > radius + 1) {
        bgSum += freqDbBuf[b];
        bgCount++;
      }
    }
    const localBg = bgCount > 0 ? bgSum / bgCount : -94;
    const calBg = calibratedNoiseOffsetAtBin(bestBin, numBins);
    const floorDb = Math.max(localBg, calBg - 3);
    return Math.max(0, maxDb - floorDb);
  }

  function inharmonicCombScore(freqDbBuf, sampleRate, fftSize, candMidi) {
    if (!freqDbBuf || candMidi < 21 || candMidi > 100) return 0;
    const f0 = midiToHz(candMidi);
    const B = pianoInharmonicityB(candMidi);
    const weights = candMidi < 48
      ? [0.95, 1.0, 0.82, 0.60, 0.40, 0.25]
      : [1.15, 0.68, 0.42, 0.26, 0.16, 0.10];
    let total = 0;
    for (let k = 1; k <= 6; k++) {
      const fk = partialFreq(f0, k, B);
      if (fk > 4200) break;
      total += spectralPeakSnrDb(freqDbBuf, sampleRate, fftSize, fk) * weights[k - 1];
    }
    return total;
  }


  // Track recently solved notes so lingering strings / sustain pedal from the previous bar never false-miss
  let lingeringSolvedMap = new Map(); // midi -> solvedAtTimestamp

  function recordSolvedMidisForDecay(midis, ts) {
    const cutoff = ts - 1800;
    for (const [m, oldTs] of lingeringSolvedMap.entries()) {
      if (oldTs < cutoff) lingeringSolvedMap.delete(m);
    }
    for (const m of midis) {
      lingeringSolvedMap.set(m, ts);
    }
  }

  function getLingeringDecayFactor(midi, nowTs) {
    const t0 = lingeringSolvedMap.get(midi);
    if (!t0) return 0;
    const age = nowTs - t0;
    if (age <= 0 || age > 1550) return 0;
    return Math.max(0, 1 - age / 1550);
  }


  /* =====================================================================
     1. GRAND STAFF 34 POSITIONS & 7 LANDMARK + INTERVAL CLUES
     ===================================================================== */
  const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
  const LETTER_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const BLACK_CHROMA = new Set([1, 3, 6, 8, 10]);

  function diatonicToPitch(d) {
    const lIdx = ((d % 7) + 7) % 7;
    const octave = 4 + Math.floor(d / 7);
    const letter = LETTERS[lIdx];
    const naturalMidi = (octave + 1) * 12 + LETTER_SEMI[letter];
    return { letter, octave, naturalMidi };
  }

  const POSITIONS = [];
  for (let d = -16; d <= 0; d++) {
    const p = diatonicToPitch(d);
    const id = d === 0 ? "C4_LH" : `${p.letter}${p.octave}`;
    POSITIONS.push({ id, clef: "bass", d, letter: p.letter, octave: p.octave, naturalMidi: p.naturalMidi });
  }
  for (let d = 0; d <= 16; d++) {
    const p = diatonicToPitch(d);
    const id = d === 0 ? "C4_RH" : `${p.letter}${p.octave}`;
    POSITIONS.push({ id, clef: "treble", d, letter: p.letter, octave: p.octave, naturalMidi: p.naturalMidi });
  }
  // notes past middle C written in the other clef, and the outer ledger notes, which real music uses all the time
  [["treble", [-1, -2, -3, -4, -5]], ["bass", [1, 2, 3, 4, -17]]].forEach(([clef, ds]) => ds.forEach(d => {
    const p = diatonicToPitch(d);
    POSITIONS.push({ id: `${p.letter}${p.octave}_${clef}`, clef, d, letter: p.letter, octave: p.octave, naturalMidi: p.naturalMidi, extra: true });
  }));
  const RX_HISTORY_KEEP = 800;   // sessions kept: more than a year of them, for the stats page
  const POS_BY_ID = Object.fromEntries(POSITIONS.map(p => [p.id, p]));

  function getStaffPos(clef, d) {
    if (clef === "treble" && d >= 0 && d <= 16) {
      return d === 0 ? POS_BY_ID["C4_RH"] : POSITIONS.find(p => p.clef === "treble" && p.d === d);
    }
    if (clef === "bass" && d >= -16 && d <= 0) {
      return d === 0 ? POS_BY_ID["C4_LH"] : POSITIONS.find(p => p.clef === "bass" && p.d === d);
    }
    const p = diatonicToPitch(d);
    if (POS_BY_ID[`${p.letter}${p.octave}_${clef}`]) return POS_BY_ID[`${p.letter}${p.octave}_${clef}`];
    return { id: `${p.letter}${p.octave}_${clef}`, clef, d, letter: p.letter, octave: p.octave, naturalMidi: p.naturalMidi, ext: true };
  }

  const UNLOCK_LADDER = [
    "C4_RH", "G4", "F3", "C4_LH", "C5", "C3",
    "D4", "E4", "F4", "A4", "B4", "B3", "A3", "G3", "E3", "D3",
    "D5", "E5", "F5", "G5", "B2", "A2", "G2", "F2",
    "C6", "C2", "A5", "B5", "D6", "E6", "E2", "D2", "B1", "A1"
  ];

  const LANDMARK_7_IDS = ["C4_RH", "C4_LH", "G4", "F3", "C5", "C3", "C6", "C2"];
  const MIDDLE_12_IDS = ["C4_RH", "D4", "E4", "F4", "G4", "C4_LH", "B3", "A3", "G3", "F3", "E3", "D3", "C3"];
  const CORE_24_IDS = UNLOCK_LADDER.slice(0, 24);
  // notes near middle C written in the other clef, which two-hand music uses constantly
  const ACROSS_C_IDS = ["C4_RH", "B3_treble", "A3_treble", "G3_treble", "F3_treble", "E3_treble", "C4_LH", "D4_bass", "E4_bass", "F4_bass", "G4_bass"];

  const KEYBOARD_POSITIONS = [
    { group: "2-Black-Key Group", hand: "White key immediately left of the 2 black keys" },
    { group: "2-Black-Key Group", hand: "Left black key of the 2-black-key group" },
    { group: "2-Black-Key Group", hand: "White key between the 2 black keys" },
    { group: "2-Black-Key Group", hand: "Right black key of the 2-black-key group" },
    { group: "2-Black-Key Group", hand: "White key immediately right of the 2 black keys" },
    { group: "3-Black-Key Group", hand: "White key immediately left of the 3 black keys" },
    { group: "3-Black-Key Group", hand: "Left black key of the 3-black-key group" },
    { group: "3-Black-Key Group", hand: "White key between the 1st & 2nd of the 3 black keys" },
    { group: "3-Black-Key Group", hand: "Center black key of the 3-black-key group" },
    { group: "3-Black-Key Group", hand: "White key between the 2nd & 3rd of the 3 black keys" },
    { group: "3-Black-Key Group", hand: "Right black key of the 3-black-key group" },
    { group: "3-Black-Key Group", hand: "White key immediately right of the 3 black keys" }
  ];

  const STAFF_CLUES = {
    "C4_RH": { title: "C4 · Middle C Landmark (RH)", zone: "Landmark · 1 ledger line below Treble", eye: "1 ledger line below the Treble staff (same physical Middle C key as LH C4)." },
    "C4_LH": { title: "C4 · Middle C Landmark (LH)", zone: "Landmark · 1 ledger line above Bass",   eye: "1 ledger line above the Bass staff (same physical Middle C key as RH C4)." },
    "D4":    { title: "D4 · 1 Step Above Middle C",  zone: "Space below Treble bottom line",        eye: "Sits directly below Treble's bottom line (1 step above Middle C4, 1 step below E4)." },
    "E4":    { title: "E4 · Treble Bottom Line",     zone: "1st line of Treble · 1 skip above C4",  eye: "Bottom line of the Treble staff (1 skip above Middle C4, 1 skip below Treble G4)." },
    "F4":    { title: "F4 · Treble Bottom Space",    zone: "1st space of Treble · 1 step below G4", eye: "Lowest space of the Treble staff, 1 step below the G4 clef line." },
    "G4":    { title: "G4 · Treble G Landmark",      zone: "Landmark · G-clef spiral line",         eye: "2nd line of Treble — the G-clef spiral wraps directly around this line." },
    "A4":    { title: "A4 · 1 Step Above Treble G",  zone: "2nd space of Treble",                   eye: "2nd space of Treble, sitting directly above the G4 spiral line (1 skip below C5)." },
    "B4":    { title: "B4 · Treble Middle Line",     zone: "3rd line of Treble · 1 step below C5",  eye: "Middle line of the Treble staff, 1 step below the Treble C5 landmark space." },
    "C5":    { title: "C5 · Treble C Landmark",      zone: "Landmark · 3rd space of Treble",        eye: "3rd space of the Treble staff (mirror C space, 1 octave above Middle C4)." },
    "D5":    { title: "D5 · 1 Step Above Treble C",  zone: "4th line of Treble",                    eye: "4th line of the Treble staff, directly above the C5 landmark space." },
    "E5":    { title: "E5 · Treble Top Space",       zone: "4th space of Treble · 1 skip above C5", eye: "Top space of the Treble staff (1 skip above Treble C5)." },
    "F5":    { title: "F5 · Treble Top Line",        zone: "5th line of Treble",                    eye: "Top line of the Treble staff." },
    "G5":    { title: "G5 · Space Above Treble",     zone: "Above Treble top line",                 eye: "Rests directly on top of Treble's top line with no ledger line." },
    "A5":    { title: "A5 · 1st Upper Ledger Line",  zone: "1 ledger line above Treble",            eye: "1st ledger line above the Treble staff (1 skip below High C6)." },
    "B5":    { title: "B5 · 1 Step Below High C",    zone: "Above 1st upper ledger line",           eye: "Sits on top of the 1st upper ledger line, 1 step below High C6." },
    "C6":    { title: "C6 · High C Landmark",        zone: "Landmark · 2 ledger lines above Treble",eye: "2 ledger lines above the Treble staff (mirrors Low C2 on 2 ledger lines below Bass)." },
    "D6":    { title: "D6 · 1 Step Above High C",    zone: "Above 2nd upper ledger line",           eye: "Sits directly on top of High C6's 2nd ledger line." },
    "E6":    { title: "E6 · 3rd Upper Ledger Line",  zone: "3 ledger lines above Treble",           eye: "3 ledger lines above the Treble staff (1 skip above High C6)." },
    "B3":    { title: "B3 · 1 Step Below Middle C",  zone: "Space above Bass top line",             eye: "Rests directly on top of Bass's top line, 1 step below Middle C4." },
    "A3":    { title: "A3 · Bass Top Line",          zone: "5th line of Bass · 1 skip below C4",    eye: "Top line of the Bass staff (1 skip below Middle C4, 1 skip above Bass F3)." },
    "G3":    { title: "G3 · 1 Step Above Bass F",    zone: "4th space of Bass",                     eye: "Top space of the Bass staff, directly above the F3 clef line." },
    "F3":    { title: "F3 · Bass F Landmark",        zone: "Landmark · F-clef line",                eye: "4th line of Bass — passes directly between the two F-clef dots." },
    "E3":    { title: "E3 · 1 Step Below Bass F",    zone: "3rd space of Bass",                     eye: "3rd space of Bass, directly below the F3 clef line (1 skip above Bass C3)." },
    "D3":    { title: "D3 · Bass Middle Line",       zone: "3rd line of Bass · 1 step above C3",    eye: "Middle line of the Bass staff, 1 step above the Bass C3 landmark space." },
    "C3":    { title: "C3 · Bass C Landmark",        zone: "Landmark · 2nd space of Bass",          eye: "2nd space from the bottom of Bass (mirror C space, 1 octave below Middle C4)." },
    "B2":    { title: "B2 · 1 Step Below Bass C",    zone: "2nd line of Bass",                      eye: "2nd line from the bottom of Bass, directly below the C3 landmark space." },
    "A2":    { title: "A2 · Bass Bottom Space",      zone: "1st space of Bass · 1 skip below C3",   eye: "Lowest space of the Bass staff (1 skip below Bass C3)." },
    "G2":    { title: "G2 · Bass Bottom Line",       zone: "1st line of Bass",                      eye: "Bottom line of the Bass staff." },
    "F2":    { title: "F2 · Space Below Bass",       zone: "Below Bass bottom line",                eye: "Hangs directly below Bass's bottom line with no ledger line." },
    "E2":    { title: "E2 · 1st Lower Ledger Line",  zone: "1 ledger line below Bass",              eye: "1st ledger line below the Bass staff (1 skip above Low C2)." },
    "D2":    { title: "D2 · 1 Step Above Low C",     zone: "Below 1st lower ledger line",           eye: "Hangs directly below the 1st lower ledger line, 1 step above Low C2." },
    "C2":    { title: "C2 · Low C Landmark",         zone: "Landmark · 2 ledger lines below Bass",  eye: "2 ledger lines below the Bass staff (mirrors High C6 on 2 ledger lines above Treble)." },
    "B1":    { title: "B1 · 1 Step Below Low C",     zone: "Below 2nd lower ledger line",           eye: "Hangs directly below Low C2's 2nd ledger line." },
    "A1":    { title: "A1 · 3rd Lower Ledger Line",  zone: "3 ledger lines below Bass",             eye: "3 ledger lines below the Bass staff (1 skip below Low C2)." }
  };

  /* =====================================================================
     2. KEY SIGNATURES, BOTH-HANDS SCALES (1 & 2 OCTAVES) & FAMILIAR CHORDS
     ===================================================================== */
  const KEY_SIGS = {
    "C":  { vex: "C",  type: "none",  tonicD: 0, alter: {}, trebleD: [], bassD: [], chords: ["C", "Dm", "Em", "F", "G", "Am"] },
    "G":  { vex: "G",  type: "sharp", tonicD: 4, alter: { F: 1 }, trebleD: [10], bassD: [-4], chords: ["G", "Am", "Bm", "C", "D", "Em"] },
    "D":  { vex: "D",  type: "sharp", tonicD: 1, alter: { F: 1, C: 1 }, trebleD: [10, 7], bassD: [-4, -7], chords: ["D", "Em", "F#m", "G", "A", "Bm"] },
    "A":  { vex: "A",  type: "sharp", tonicD: 5, alter: { F: 1, C: 1, G: 1 }, trebleD: [10, 7, 11], bassD: [-4, -7, -3], chords: ["A", "Bm", "C#m", "D", "E", "F#m"] },
    "E":  { vex: "E",  type: "sharp", tonicD: 2, alter: { F: 1, C: 1, G: 1, D: 1 }, trebleD: [10, 7, 11, 8], bassD: [-4, -7, -3, -6], chords: ["E", "F#m", "G#m", "A", "B", "C#m"] },
    "B":  { vex: "B",  type: "sharp", tonicD: 6, alter: { F: 1, C: 1, G: 1, D: 1, A: 1 }, trebleD: [10, 7, 11, 8, 5], bassD: [-4, -7, -3, -6, -9], chords: ["B", "C#m", "D#m", "E", "F#", "G#m"] },
    "F#": { vex: "F#", type: "sharp", tonicD: 3, alter: { F: 1, C: 1, G: 1, D: 1, A: 1, E: 1 }, trebleD: [10, 7, 11, 8, 5, 9], bassD: [-4, -7, -3, -6, -9, -5], chords: ["F#", "G#m", "A#m", "B", "C#", "D#m"] },
    "F":  { vex: "F",  type: "flat",  tonicD: 3, alter: { B: -1 }, trebleD: [6], bassD: [-8], chords: ["F", "Gm", "Am", "Bb", "C", "Dm"] },
    "Bb": { vex: "Bb", type: "flat",  tonicD: 6, alter: { B: -1, E: -1 }, trebleD: [6, 9], bassD: [-8, -5], chords: ["Bb", "Cm", "Dm", "Eb", "F", "Gm"] },
    "Eb": { vex: "Eb", type: "flat",  tonicD: 2, alter: { B: -1, E: -1, A: -1 }, trebleD: [6, 9, 5], bassD: [-8, -5, -9], chords: ["Eb", "Fm", "Gm", "Ab", "Bb", "Cm"] },
    "Ab": { vex: "Ab", type: "flat",  tonicD: 5, alter: { B: -1, E: -1, A: -1, D: -1 }, trebleD: [6, 9, 5, 8], bassD: [-8, -5, -9, -6], chords: ["Ab", "Bbm", "Cm", "Db", "Eb", "Fm"] },
    "Db": { vex: "Db", type: "flat",  tonicD: 1, alter: { B: -1, E: -1, A: -1, D: -1, G: -1 }, trebleD: [6, 9, 5, 8, 4], bassD: [-8, -5, -9, -6, -10], chords: ["Db", "Ebm", "Fm", "Gb", "Ab", "Bbm"] },
    "Am": { vex: "Am", type: "none",  tonicD: 5, alter: {}, trebleD: [], bassD: [], chords: ["Am", "Dm", "E7", "F", "G", "C"] },
    "Em": { vex: "Em", type: "sharp", tonicD: 2, alter: { F: 1 }, trebleD: [10], bassD: [-4], chords: ["Em", "Am", "B7", "C", "D", "G"] },
    "Dm": { vex: "Dm", type: "flat",  tonicD: 1, alter: { B: -1 }, trebleD: [6], bassD: [-8], chords: ["Dm", "Gm", "A7", "Bb", "C", "F"] },
    "Cm": { vex: "Cm", type: "flat",  tonicD: 0, alter: { B: -1, E: -1, A: -1 }, trebleD: [6, 9, 5], bassD: [-8, -5, -9], chords: ["Cm", "Fm", "G7", "Ab", "Bb", "Eb"] }
  };

  const SCALE_ORDER = [
    "C", "G", "D", "A", "E", "B", "F#", "F", "Bb", "Eb", "Ab", "Db",
    "Am_harm", "Am_nat", "Em_harm", "Dm_harm", "Cm_harm",
    "CHR", "ARP_C", "ARP_G", "ARP_F", "ARP_Am"
  ];

  const SCALE_SPECS = {
    "C":       { name: "C Major",          short: "C",     ks: "C",  rhD: 0,  lhD: -7,  rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: Middle fingers (3) meet together on E & A · RH tucks on F, LH crosses on A", ruleRH: "RH Ring 4 plays only B · Thumb tucks to F", ruleLH: "LH Ring 4 plays only D · Finger 3 crosses to A" },
    "G":       { name: "G Major",          short: "G",     ks: "G",  rhD: 4,  lhD: -10, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: Middle fingers (3) meet together on B & E · Watch F♯ before top G", ruleRH: "RH Ring 4 plays F♯ · Thumb tucks to C", ruleLH: "LH Ring 4 plays A · Finger 3 crosses to E" },
    "D":       { name: "D Major",          short: "D",     ks: "D",  rhD: 1,  lhD: -6,  rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: Fingers 3 meet together on F♯ & B · Watch F♯ and C♯", ruleRH: "RH Ring 4 plays C♯ · Thumb tucks to G", ruleLH: "LH Ring 4 plays E · Finger 3 crosses to B" },
    "A":       { name: "A Major",          short: "A",     ks: "A",  rhD: 5,  lhD: -9,  rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: Fingers 3 meet together on C♯ & F♯ · Thumbs on D (RH) and E (LH)", ruleRH: "RH Ring 4 plays G♯ · Thumb tucks to D", ruleLH: "LH Ring 4 plays B · Finger 3 crosses to F♯" },
    "E":       { name: "E Major",          short: "E",     ks: "E",  rhD: 2,  lhD: -5,  rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: Fingers 3 meet together on G♯ & C♯ · 4 sharps (F♯ C♯ G♯ D♯)", ruleRH: "RH Ring 4 plays D♯ · Thumb tucks to A", ruleLH: "LH Ring 4 plays F♯ · Finger 3 crosses to C♯" },
    "B":       { name: "B Major",          short: "B",     ks: "B",  rhD: 6,  lhD: -8,  rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [4,3,2,1,4,3,2,1], lhF2: [4,3,2,1,4,3,2,1,3,2,1,4,3,2,1], ruleBoth: "Both Hands: Thumbs land together on white keys E and B", ruleRH: "RH Ring 4 plays A♯ · Thumb on white E", ruleLH: "LH starts on Finger 4 · Thumbs on white E & B" },
    "F#":      { name: "F# Major",         short: "F#",    ks: "F#", rhD: 3,  lhD: -11, rhF: [2,3,4,1,2,3,1,2], rhF2: [2,3,4,1,2,3,1,2,3,4,1,2,3,1,2], lhF: [4,3,2,1,3,2,1,4], lhF2: [4,3,2,1,3,2,1,4,3,2,1,3,2,1,4], ruleBoth: "Both Hands: Thumbs meet together on the 2 white keys (B and E♯/F)", ruleRH: "RH 2-3-4 on 3 black keys · Thumb on white B & E♯", ruleLH: "LH 4-3-2 on 3 black keys · Thumb on white B & E♯" },
    "F":       { name: "F Major",          short: "F",     ks: "F",  rhD: 3,  lhD: -4,  rhF: [1,2,3,4,1,2,3,4], rhF2: [1,2,3,4,1,2,3,1,2,3,4,1,2,3,4], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: RH Ring 4 plays B♭ (tucks to C) · LH Finger 2 plays B♭ (crosses 3 to D)", ruleRH: "RH Ring 4 plays B♭ · Thumb tucks to C (ends on 4)", ruleLH: "LH Ring 4 plays G · Finger 3 crosses to D" },
    "Bb":      { name: "Bb Major",         short: "Bb",    ks: "Bb", rhD: 6,  lhD: -8,  rhF: [2,1,2,3,1,2,3,4], rhF2: [2,1,2,3,1,2,3,4,1,2,3,1,2,3,4], lhF: [3,2,1,4,3,2,1,3], lhF2: [3,2,1,4,3,2,1,3,2,1,4,3,2,1,3], ruleBoth: "Both Hands: RH thumb on white C & F · LH Ring 4 crosses onto E♭, Finger 3 on B♭", ruleRH: "RH starts on 2 (4 on B♭) · Thumb on white C & F", ruleLH: "LH starts on 3 · Ring 4 crosses onto E♭" },
    "Eb":      { name: "Eb Major",         short: "Eb",    ks: "Eb", rhD: 2,  lhD: -5,  rhF: [3,1,2,3,4,1,2,3], rhF2: [3,1,2,3,4,1,2,3,1,2,3,4,1,2,3], lhF: [3,2,1,4,3,2,1,3], lhF2: [3,2,1,4,3,2,1,3,2,1,4,3,2,1,3], ruleBoth: "Both Hands: Both start on Finger 3 · RH 4 on B♭, LH 4 on A♭", ruleRH: "RH starts on 3 · Ring 4 on B♭ · Thumb on F & C", ruleLH: "LH starts on 3 · Ring 4 crosses onto A♭" },
    "Ab":      { name: "Ab Major",         short: "Ab",    ks: "Ab", rhD: 5,  lhD: -9,  rhF: [3,4,1,2,3,1,2,3], rhF2: [3,4,1,2,3,1,2,3,4,1,2,3,1,2,3], lhF: [3,2,1,4,3,2,1,3], lhF2: [3,2,1,4,3,2,1,3,2,1,4,3,2,1,3], ruleBoth: "Both Hands: RH 3-4 on A♭-B♭ (thumb C & F) · LH 3-2-1 then 4 on D♭", ruleRH: "RH 3-4 on A♭-B♭ · Thumb on white C & F", ruleLH: "LH starts on 3 · Ring 4 crosses onto D♭" },
    "Db":      { name: "Db Major",         short: "Db",    ks: "Db", rhD: 1,  lhD: -6,  rhF: [2,3,1,2,3,4,1,2], rhF2: [2,3,1,2,3,4,1,2,3,1,2,3,4,1,2], lhF: [3,2,1,4,3,2,1,3], lhF2: [3,2,1,4,3,2,1,3,2,1,4,3,2,1,3], ruleBoth: "Both Hands: Thumbs meet together on the 2 white keys (F and C)", ruleRH: "RH 2-3 on D♭-E♭ · 2-3-4 on G♭-A♭-B♭ · Thumb on F & C", ruleLH: "LH 3-2 on D♭-E♭ · 4-3-2 on G♭-A♭-B♭ · Thumb on F & C" },
    "Am_harm": { name: "A Harmonic Minor", short: "Am♯7",  ks: "Am", raised7: true,  rhD: 5, lhD: -9, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands (Für Elise key): All white keys except raised 7th G♯", ruleRH: "RH Ring 4 stretches to raised G♯ · Thumb tucks to D", ruleLH: "LH Finger 2 plays raised G♯ · Finger 3 crosses to F" },
    "Am_nat":  { name: "A Natural Minor",  short: "Am",    ks: "Am", raised7: false, rhD: 5, lhD: -9, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: All white keys A to A · Fingers 3 meet together on C & F", ruleRH: "RH 1-2-3-1-2-3-4-5 on white keys A to A", ruleLH: "LH 5-4-3-2-1-3-2-1 on white keys A to A" },
    "Em_harm": { name: "E Harmonic Minor", short: "Em",    ks: "Em", raised7: true,  rhD: 2, lhD: -5, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: F♯ (2nd note) + raised 7th D♯ · Fingers 3 meet on G & C", ruleRH: "RH Finger 2 on F♯, Ring 4 on raised D♯", ruleLH: "LH Ring 4 on F♯, Finger 2 on raised D♯" },
    "Dm_harm": { name: "D Harmonic Minor", short: "Dm",    ks: "Dm", raised7: true,  rhD: 1, lhD: -6, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: B♭ (6th note) + raised 7th C♯ · Fingers 3 meet on F & B♭", ruleRH: "RH Finger 3 on B♭, Ring 4 stretches to raised C♯", ruleLH: "LH Finger 3 crosses to B♭, Finger 2 on raised C♯" },
    "Cm_harm": { name: "C Harmonic Minor", short: "Cm",    ks: "Cm", raised7: true,  rhD: 0, lhD: -7, rhF: [1,2,3,1,2,3,4,5], rhF2: [1,2,3,1,2,3,4,1,2,3,1,2,3,4,5], lhF: [5,4,3,2,1,3,2,1], lhF2: [5,4,3,2,1,3,2,1,4,3,2,1,3,2,1], ruleBoth: "Both Hands: E♭ & A♭ + raised 7th B natural · Fingers 3 meet on E♭ & A♭", ruleRH: "RH Finger 3 on E♭ & A♭ · Ring 4 on raised B♮", ruleLH: "LH Finger 3 on E♭ & A♭ · Finger 2 on raised B♮" },
    "CHR":     { name: "C Chromatic",      short: "Chr",   ks: "C",  kind: "chromatic", rhD: 0, lhD: -7, rhF: [1,3,1,3,1,2,3,1,3,1,3,1,2], lhF: [1,3,1,3,2,1,3,1,3,1,3,2,1], ruleBoth: "Both Hands: Finger 3 plays every black key in both hands · 1-2 (RH) / 2-1 (LH) on white pairs E-F & B-C", ruleRH: "RH Finger 3 on every black key · 1-2 on E-F & B-C", ruleLH: "LH Finger 3 on every black key · 2-1 on E-F & B-C" },
    "ARP_C":   { name: "C Major Arpeggio", short: "C Arp", ks: "C",  kind: "arpeggio", steps1: [0,2,4,7], steps2: [0,2,4,7,9,11,14], rhD: 0,  lhD: -7,  rhF: [1,2,3,5], rhF2: [1,2,3,1,2,3,5], lhF: [5,4,2,1], lhF2: [5,4,2,1,4,2,1], ruleBoth: "Both Hands C–E–G–C Arpeggio: Open relaxed hand · tuck thumb smoothly under Finger 3/4 on 2-octave runs", ruleRH: "RH 1-2-3-5 (1-2-3-1-2-3-5 for 2 oct)", ruleLH: "LH 5-4-2-1 (5-4-2-1-4-2-1 for 2 oct)" },
    "ARP_G":   { name: "G Major Arpeggio", short: "G Arp", ks: "G",  kind: "arpeggio", steps1: [0,2,4,7], steps2: [0,2,4,7,9,11,14], rhD: 4,  lhD: -10, rhF: [1,2,3,5], rhF2: [1,2,3,1,2,3,5], lhF: [5,4,2,1], lhF2: [5,4,2,1,4,2,1], ruleBoth: "Both Hands G–B–D–G Arpeggio: All white keys · RH 1-2-3-5 · LH 5-4-2-1", ruleRH: "RH 1-2-3-5 on G–B–D–G", ruleLH: "LH 5-4-2-1 on G–B–D–G" },
    "ARP_F":   { name: "F Major Arpeggio", short: "F Arp", ks: "F",  kind: "arpeggio", steps1: [0,2,4,7], steps2: [0,2,4,7,9,11,14], rhD: 3,  lhD: -11, rhF: [1,2,3,5], rhF2: [1,2,3,1,2,3,5], lhF: [5,4,2,1], lhF2: [5,4,2,1,4,2,1], ruleBoth: "Both Hands F–A–C–F Arpeggio: All white keys · RH 1-2-3-5 · LH 5-4-2-1", ruleRH: "RH 1-2-3-5 on F–A–C–F", ruleLH: "LH 5-4-2-1 on F–A–C–F" },
    "ARP_Am":  { name: "A Minor Arpeggio", short: "Am Arp",ks: "Am", kind: "arpeggio", steps1: [0,2,4,7], steps2: [0,2,4,7,9,11,14], rhD: 5,  lhD: -9,  rhF: [1,2,3,5], rhF2: [1,2,3,1,2,3,5], lhF: [5,4,2,1], lhF2: [5,4,2,1,4,2,1], ruleBoth: "Both Hands A–C–E–A Arpeggio (Für Elise harmony): All white keys · LH 5-4-2-1", ruleRH: "RH 1-2-3-5 on A–C–E–A", ruleLH: "LH 5-3-2-1 on A–C–E–A" }
  };

  // Hands together, the scale is written one octave apart, as it is played. Where that takes a hand off its usual spot, this is
  // how far, in steps: [right, left].
  const RX_TOGETHER = { G: [0, 7], A: [0, 7], Ab: [0, 7], "F#": [0, 7], Am_harm: [0, 7], Am_nat: [0, 7], ARP_G: [0, 7], ARP_F: [0, 7], ARP_Am: [0, 7], B: [-7, 0], Bb: [-7, 0] };

  const FAMILIAR_CHORDS = [
    {
      id: "C", symbol: "C", name: "C Major", group: "core12",
      shapeCue: "All-white triad: C – E – G",
      rh: { notes: [["C",4,null,60],["E",4,null,64],["G",4,null,67]], f: [1,3,5] },
      lh: { notes: [["C",3,null,48],["E",3,null,52],["G",3,null,55]], f: [5,3,1] },
      bassRoot: ["C",3,null,48]
    },
    {
      id: "G", symbol: "G", name: "G Major", group: "core12",
      shapeCue: "All-white triad: G – B – D",
      rh: { notes: [["G",4,null,67],["B",4,null,71],["D",5,null,74]], f: [1,3,5] },
      lh: { notes: [["G",2,null,43],["B",2,null,47],["D",3,null,50]], f: [5,3,1] },
      bassRoot: ["G",2,null,43]
    },
    {
      id: "F", symbol: "F", name: "F Major", group: "core12",
      shapeCue: "All-white triad: F – A – C",
      rh: { notes: [["F",4,null,65],["A",4,null,69],["C",5,null,72]], f: [1,3,5] },
      lh: { notes: [["F",2,null,41],["A",2,null,45],["C",3,null,48]], f: [5,3,1] },
      bassRoot: ["F",2,null,41]
    },
    {
      id: "Am", symbol: "Am", name: "A Minor", group: "core12",
      shapeCue: "All-white minor triad: A – C – E",
      rh: { notes: [["A",4,null,69],["C",5,null,72],["E",5,null,76]], f: [1,3,5] },
      lh: { notes: [["A",2,null,45],["C",3,null,48],["E",3,null,52]], f: [5,3,1] },
      bassRoot: ["A",2,null,45]
    },
    {
      id: "Dm", symbol: "Dm", name: "D Minor", group: "core12",
      shapeCue: "All-white minor triad: D – F – A",
      rh: { notes: [["D",4,null,62],["F",4,null,65],["A",4,null,69]], f: [1,3,5] },
      lh: { notes: [["D",3,null,50],["F",3,null,53],["A",3,null,57]], f: [5,3,1] },
      bassRoot: ["D",3,null,50]
    },
    {
      id: "Em", symbol: "Em", name: "E Minor", group: "core12",
      shapeCue: "All-white minor triad: E – G – B",
      rh: { notes: [["E",4,null,64],["G",4,null,67],["B",4,null,71]], f: [1,3,5] },
      lh: { notes: [["E",3,null,52],["G",3,null,55],["B",3,null,59]], f: [5,3,1] },
      bassRoot: ["E",2,null,40]
    },
    {
      id: "D", symbol: "D", name: "D Major", group: "core12",
      shapeCue: "White–Black–White triad: D – F♯ – A",
      rh: { notes: [["D",4,null,62],["F",4,"#",66],["A",4,null,69]], f: [1,3,5] },
      lh: { notes: [["D",3,null,50],["F",3,"#",54],["A",3,null,57]], f: [5,3,1] },
      bassRoot: ["D",3,null,50]
    },
    {
      id: "A", symbol: "A", name: "A Major", group: "core12",
      shapeCue: "White–Black–White triad: A – C♯ – E",
      rh: { notes: [["A",4,null,69],["C",5,"#",73],["E",5,null,76]], f: [1,3,5] },
      lh: { notes: [["A",2,null,45],["C",3,"#",49],["E",3,null,52]], f: [5,3,1] },
      bassRoot: ["A",2,null,45]
    },
    {
      id: "E", symbol: "E", name: "E Major", group: "core12",
      shapeCue: "White–Black–White triad: E – G♯ – B",
      rh: { notes: [["E",4,null,64],["G",4,"#",68],["B",4,null,71]], f: [1,3,5] },
      lh: { notes: [["E",3,null,52],["G",3,"#",56],["B",3,null,59]], f: [5,3,1] },
      bassRoot: ["E",2,null,40]
    },
    {
      id: "G7", symbol: "G7", name: "G Dominant 7th", group: "core12", is7th: true,
      shapeCue: "All-white 4-note 7th: G – B – D – F (resolves to C Major)",
      rh: { notes: [["G",4,null,67],["B",4,null,71],["D",5,null,74],["F",5,null,77]], f: [1,2,3,5] },
      lh: { notes: [["G",2,null,43],["B",2,null,47],["D",3,null,50],["F",3,null,53]], f: [5,3,2,1] },
      bassRoot: ["G",2,null,43]
    },
    {
      id: "C7", symbol: "C7", name: "C Dominant 7th", group: "core12", is7th: true,
      shapeCue: "C triad + top black B♭: C – E – G – B♭ (resolves to F Major)",
      rh: { notes: [["C",4,null,60],["E",4,null,64],["G",4,null,67],["B",4,"b",70]], f: [1,2,3,5] },
      lh: { notes: [["C",3,null,48],["E",3,null,52],["G",3,null,55],["B",3,"b",58]], f: [5,3,2,1] },
      bassRoot: ["C",3,null,48]
    },
    {
      id: "D7", symbol: "D7", name: "D Dominant 7th", group: "core12", is7th: true,
      shapeCue: "D Major + top white C: D – F♯ – A – C (resolves to G Major)",
      rh: { notes: [["D",4,null,62],["F",4,"#",66],["A",4,null,69],["C",5,null,72]], f: [1,2,3,5] },
      lh: { notes: [["D",3,null,50],["F",3,"#",54],["A",3,null,57],["C",4,null,60]], f: [5,3,2,1] },
      bassRoot: ["D",3,null,50]
    },
    {
      id: "Bb", symbol: "Bb", name: "Bb Major", group: "ext",
      shapeCue: "Black–White–White triad: B♭ – D – F",
      rh: { notes: [["B",4,"b",70],["D",5,null,74],["F",5,null,77]], f: [1,3,5] },
      lh: { notes: [["B",2,"b",46],["D",3,null,50],["F",3,null,53]], f: [5,3,1] },
      bassRoot: ["B",2,"b",46]
    },
    {
      id: "Eb", symbol: "Eb", name: "Eb Major", group: "ext",
      shapeCue: "Black–White–Black triad: E♭ – G – B♭",
      rh: { notes: [["E",4,"b",63],["G",4,null,67],["B",4,"b",70]], f: [1,3,5] },
      lh: { notes: [["E",3,"b",51],["G",3,null,55],["B",3,"b",58]], f: [5,3,1] },
      bassRoot: ["E",2,"b",39]
    },
    {
      id: "Bm", symbol: "Bm", name: "B Minor", group: "ext",
      shapeCue: "White–White–Black minor triad: B – D – F♯",
      rh: { notes: [["B",4,null,71],["D",5,null,74],["F",5,"#",78]], f: [1,3,5] },
      lh: { notes: [["B",2,null,47],["D",3,null,50],["F",3,"#",54]], f: [5,3,1] },
      bassRoot: ["B",2,null,47]
    },
    {
      id: "F#m", symbol: "F#m", name: "F# Minor", group: "ext",
      shapeCue: "Black–White–Black minor triad: F♯ – A – C♯",
      rh: { notes: [["F",4,"#",66],["A",4,null,69],["C",5,"#",73]], f: [1,3,5] },
      lh: { notes: [["F",3,"#",54],["A",3,null,57],["C",4,"#",61]], f: [5,3,1] },
      bassRoot: ["F",2,"#",42]
    },
    {
      id: "Gm", symbol: "Gm", name: "G Minor", group: "ext",
      shapeCue: "White–Black–White minor triad: G – B♭ – D",
      rh: { notes: [["G",4,null,67],["B",4,"b",70],["D",5,null,74]], f: [1,3,5] },
      lh: { notes: [["G",2,null,43],["B",2,"b",46],["D",3,null,50]], f: [5,3,1] },
      bassRoot: ["G",2,null,43]
    },
    {
      id: "A7", symbol: "A7", name: "A Dominant 7th", group: "ext", is7th: true,
      shapeCue: "A Major + white G: A – C♯ – E – G (resolves to D Major or D Minor)",
      rh: { notes: [["A",4,null,69],["C",5,"#",73],["E",5,null,76],["G",5,null,79]], f: [1,2,3,5] },
      lh: { notes: [["A",2,null,45],["C",3,"#",49],["E",3,null,52],["G",3,null,55]], f: [5,3,2,1] },
      bassRoot: ["A",2,null,45]
    },
    {
      id: "E7", symbol: "E7", name: "E Dominant 7th", group: "ext", is7th: true,
      shapeCue: "E Major + white D: E – G♯ – B – D (Für Elise & A-Minor dominant)",
      rh: { notes: [["E",4,null,64],["G",4,"#",68],["B",4,null,71],["D",5,null,74]], f: [1,2,3,5] },
      lh: { notes: [["E",3,null,52],["G",3,"#",56],["B",3,null,59],["D",4,null,62]], f: [5,3,2,1] },
      bassRoot: ["E",2,null,40]
    },
    {
      id: "Cmaj7", symbol: "Cmaj7", name: "C Major 7th", group: "ext", is7th: true,
      shapeCue: "All-white major 7th: C – E – G – B",
      rh: { notes: [["C",4,null,60],["E",4,null,64],["G",4,null,67],["B",4,null,71]], f: [1,2,3,5] },
      lh: { notes: [["C",3,null,48],["E",3,null,52],["G",3,null,55],["B",3,null,59]], f: [5,3,2,1] },
      bassRoot: ["C",3,null,48]
    },
    {
      id: "Fmaj7", symbol: "Fmaj7", name: "F Major 7th", group: "ext", is7th: true,
      shapeCue: "All-white major 7th: F – A – C – E",
      rh: { notes: [["F",4,null,65],["A",4,null,69],["C",5,null,72],["E",5,null,76]], f: [1,2,3,5] },
      lh: { notes: [["F",2,null,41],["A",2,null,45],["C",3,null,48],["E",3,null,52]], f: [5,3,2,1] },
      bassRoot: ["F",2,null,41]
    },
    {
      id: "Am7", symbol: "Am7", name: "A Minor 7th", group: "ext", is7th: true,
      shapeCue: "All-white minor 7th: A – C – E – G",
      rh: { notes: [["A",4,null,69],["C",5,null,72],["E",5,null,76],["G",5,null,79]], f: [1,2,3,5] },
      lh: { notes: [["A",2,null,45],["C",3,null,48],["E",3,null,52],["G",3,null,55]], f: [5,3,2,1] },
      bassRoot: ["A",2,null,45]
    },
    {
      id: "Dm7", symbol: "Dm7", name: "D Minor 7th", group: "ext", is7th: true,
      shapeCue: "All-white minor 7th: D – F – A – C",
      rh: { notes: [["D",4,null,62],["F",4,null,65],["A",4,null,69],["C",5,null,72]], f: [1,2,3,5] },
      lh: { notes: [["D",3,null,50],["F",3,null,53],["A",3,null,57],["C",4,null,60]], f: [5,3,2,1] },
      bassRoot: ["D",3,null,50]
    },
    {
      id: "Csus4", symbol: "Csus4", name: "C Suspended 4th", group: "ext",
      shapeCue: "Suspended 4th: C – F – G (Finger 4 on F resolves down to E)",
      rh: { notes: [["C",4,null,60],["F",4,null,65],["G",4,null,67]], f: [1,4,5] },
      lh: { notes: [["C",3,null,48],["F",3,null,53],["G",3,null,55]], f: [5,2,1] },
      bassRoot: ["C",3,null,48]
    }
  ];

  const CHORD_BY_ID = Object.fromEntries(FAMILIAR_CHORDS.map(c => [c.id, c]));

  const CHORD_PROGRESSIONS = {
    "prog_alfred": { name: "Alfred Primary Cadence", seq: ["C", "F", "G7", "C"] },
    "prog_pop":    { name: "Anthem 4-Chord Loop",    seq: ["C", "G", "Am", "F"] },
    "prog_indie":  { name: "Indie Minor Loop",       seq: ["Am", "F", "C", "G"] },
    "prog_arctic": { name: "Harmonic Minor Loop",    seq: ["Dm", "Bb", "F", "A7"] },
    "prog_g":      { name: "G Major Primary",        seq: ["G", "C", "D7", "G"] },
    "prog_jazz":   { name: "ii7 – V7 – Imaj7 – vi7", seq: ["Dm7", "G7", "Cmaj7", "Am7"] }
  };

  const PING_PONG_PAIRS = [
    ["C", "G7"], ["C", "F"], ["Am", "F"], ["G", "D7"], ["Dm", "A7"], ["Em", "C"], ["D", "A"], ["Am", "E7"]
  ];

  const LH_LOOPS = {
    "C": {
      ks: "C",
      bars: [
        { roman: "I",  chord: "C",  rootMod: 0, raised3: false },
        { roman: "V",  chord: "G",  rootMod: 4, raised3: false },
        { roman: "vi", chord: "Am", rootMod: 5, raised3: false },
        { roman: "IV", chord: "F",  rootMod: 3, raised3: false }
      ]
    },
    "Am": {
      ks: "Am",
      bars: [
        { roman: "i",   chord: "Am", rootMod: 5, raised3: false },
        { roman: "VI",  chord: "F",  rootMod: 3, raised3: false },
        { roman: "III", chord: "C",  rootMod: 0, raised3: false },
        { roman: "V7",  chord: "E7", rootMod: 2, raised3: true }
      ]
    },
    "F": {
      ks: "F",
      bars: [
        { roman: "I",  chord: "F",  rootMod: 3, raised3: false },
        { roman: "V",  chord: "C",  rootMod: 0, raised3: false },
        { roman: "vi", chord: "Dm", rootMod: 1, raised3: false },
        { roman: "IV", chord: "Bb", rootMod: 6, raised3: false }
      ]
    },
    "Dm": {
      ks: "Dm",
      bars: [
        { roman: "i",   chord: "Dm", rootMod: 1, raised3: false },
        { roman: "VI",  chord: "Bb", rootMod: 6, raised3: false },
        { roman: "III", chord: "F",  rootMod: 3, raised3: false },
        { roman: "V7",  chord: "A7", rootMod: 5, raised3: true }
      ]
    },
    "G": {
      ks: "G",
      bars: [
        { roman: "I",  chord: "G",  rootMod: 4, raised3: false },
        { roman: "V",  chord: "D",  rootMod: 1, raised3: false },
        { roman: "vi", chord: "Em", rootMod: 2, raised3: false },
        { roman: "IV", chord: "C",  rootMod: 0, raised3: false }
      ]
    }
  };

  // Smooth "Keep-Your-Hand-in-Place" Beginner Chord Transitions (Alfred Book 1 & Complete Book of Scales)
  const SMOOTH_CHORD_LOOPS = {
    "smooth_c": {
      name: "Smooth C-Position",
      steps: [
        {
          baseChordId: "C",
          symbol: "C",
          fullTitle: "C Major (Home Position)",
          cue: "Home C Major (C–E–G): Thumb on Middle C, middle finger on E, pinky on G.",
          rh: { notes: [["C",4,null,60],["E",4,null,64],["G",4,null,67]], f: [1,3,5] },
          lh: { notes: [["C",3,null,48],["E",3,null,52],["G",3,null,55]], f: [5,3,1] },
          bassRoot: ["C",3,null,48]
        },
        {
          baseChordId: "F",
          symbol: "F/C",
          fullTitle: "F Major (Easy C-Anchor Shape)",
          cue: "Keep thumb on C! Move your top 2 fingers up 1 white key to F and A (C–F–A).",
          rh: { notes: [["C",4,null,60],["F",4,null,65],["A",4,null,69]], f: [1,3,5] },
          lh: { notes: [["C",3,null,48],["F",3,null,53],["A",3,null,57]], f: [5,2,1] },
          bassRoot: ["F",2,null,41]
        },
        {
          baseChordId: "C",
          symbol: "C",
          fullTitle: "C Major (Home Position)",
          cue: "Keep thumb on C! Relax top 2 fingers back down 1 white key to E and G.",
          rh: { notes: [["C",4,null,60],["E",4,null,64],["G",4,null,67]], f: [1,3,5] },
          lh: { notes: [["C",3,null,48],["E",3,null,52],["G",3,null,55]], f: [5,3,1] },
          bassRoot: ["C",3,null,48]
        },
        {
          baseChordId: "G7",
          symbol: "G7/B",
          fullTitle: "G7 (Easy 3-Note Beginner Shape)",
          cue: "Keep top finger on G! Slide thumb 1 white key left to B, and play F (B–F–G).",
          rh: { notes: [["B",3,null,59],["F",4,null,65],["G",4,null,67]], f: [1,4,5] },
          lh: { notes: [["B",2,null,47],["F",3,null,53],["G",3,null,55]], f: [5,2,1] },
          bassRoot: ["G",2,null,43]
        }
      ]
    },
    "smooth_am": {
      name: "Smooth A-Minor (Für Elise)",
      steps: [
        {
          baseChordId: "Am",
          symbol: "Am",
          fullTitle: "A Minor (Home Position)",
          cue: "Home A Minor (A–C–E): All white keys — anchor bottom finger on A.",
          rh: { notes: [["A",4,null,69],["C",5,null,72],["E",5,null,76]], f: [1,3,5] },
          lh: { notes: [["A",2,null,45],["C",3,null,48],["E",3,null,52]], f: [5,3,1] },
          bassRoot: ["A",2,null,45]
        },
        {
          baseChordId: "Dm",
          symbol: "Dm/A",
          fullTitle: "D Minor (Easy A-Anchor Shape)",
          cue: "Keep bottom finger on A! Move top 2 fingers up 1 white key to D and F (A–D–F).",
          rh: { notes: [["A",4,null,69],["D",5,null,74],["F",5,null,77]], f: [1,3,5] },
          lh: { notes: [["A",2,null,45],["D",3,null,50],["F",3,null,53]], f: [5,2,1] },
          bassRoot: ["D",3,null,50]
        },
        {
          baseChordId: "Am",
          symbol: "Am",
          fullTitle: "A Minor (Home Position)",
          cue: "Keep A anchored — bring top 2 fingers back down 1 white key to C and E.",
          rh: { notes: [["A",4,null,69],["C",5,null,72],["E",5,null,76]], f: [1,3,5] },
          lh: { notes: [["A",2,null,45],["C",3,null,48],["E",3,null,52]], f: [5,3,1] },
          bassRoot: ["A",2,null,45]
        },
        {
          baseChordId: "E7",
          symbol: "E7/G#",
          fullTitle: "E7 (Easy Für Elise Dominant Shape)",
          cue: "Keep top finger on E! Slide bottom finger to black key G# and play white D (G#–D–E).",
          rh: { notes: [["G",4,"#",68],["D",5,null,74],["E",5,null,76]], f: [1,4,5] },
          lh: { notes: [["G",2,"#",44],["D",3,null,50],["E",3,null,52]], f: [5,2,1] },
          bassRoot: ["E",2,null,40]
        }
      ]
    },
    "smooth_g": {
      name: "Smooth G-Position",
      steps: [
        {
          baseChordId: "G",
          symbol: "G",
          fullTitle: "G Major (Home Position)",
          cue: "Home G Major (G–B–D): All white keys starting on G.",
          rh: { notes: [["G",4,null,67],["B",4,null,71],["D",5,null,74]], f: [1,3,5] },
          lh: { notes: [["G",2,null,43],["B",2,null,47],["D",3,null,50]], f: [5,3,1] },
          bassRoot: ["G",2,null,43]
        },
        {
          baseChordId: "C",
          symbol: "C/G",
          fullTitle: "C Major (Easy G-Anchor Shape)",
          cue: "Keep bottom finger on G! Move top 2 fingers up 1 white key to C and E (G–C–E).",
          rh: { notes: [["G",4,null,67],["C",5,null,72],["E",5,null,76]], f: [1,3,5] },
          lh: { notes: [["G",2,null,43],["C",3,null,48],["E",3,null,52]], f: [5,2,1] },
          bassRoot: ["C",3,null,48]
        },
        {
          baseChordId: "G",
          symbol: "G",
          fullTitle: "G Major (Home Position)",
          cue: "Keep G anchored — relax top 2 fingers back down 1 white key to B and D.",
          rh: { notes: [["G",4,null,67],["B",4,null,71],["D",5,null,74]], f: [1,3,5] },
          lh: { notes: [["G",2,null,43],["B",2,null,47],["D",3,null,50]], f: [5,3,1] },
          bassRoot: ["G",2,null,43]
        },
        {
          baseChordId: "D7",
          symbol: "D7/F#",
          fullTitle: "D7 (Easy 3-Note Beginner Shape)",
          cue: "Keep top finger on D! Slide bottom finger to black key F# and play white C (F#–C–D).",
          rh: { notes: [["F",4,"#",66],["C",5,null,72],["D",5,null,74]], f: [1,4,5] },
          lh: { notes: [["F",2,"#",42],["C",3,null,48],["D",3,null,50]], f: [5,2,1] },
          bassRoot: ["D",3,null,50]
        }
      ]
    }
  };

  // Bite-Sized Beginner Repertoire & Lesson Phrases (1 Bar at a Time, Clear Fingerings)
  const BEGINNER_PIECES = {
    "ode_rh": {
      name: "Ode to Joy (RH 5-Finger C)",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Place RH thumb (1) on Middle C and keep all 5 fingers resting on C–D–E–F–G. Starts on Finger 3 (E4).",
          cols: [
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Step smoothly down one white key at a time from pinky (G4) to Finger 2 (D4).",
          cols: [
            { dur: "q", notes: [["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Land on Middle C (Thumb 1) twice, then step up C → D → E.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Gentle half-cadence: E4 down to D4 twice — zero hand movement required.",
          cols: [
            { dur: "qd", notes: [["treble","E",4,null,64,3]] },
            { dur: "8", notes: [["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["treble","D",4,null,62,2]] }
          ]
        }
      ]
    },
    "ode_both": {
      name: "Ode to Joy (Easy Both Hands)",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Play LH Bass C3 (Pinky 5) + RH E4 (Finger 3) together on Beat 1, then continue the RH melody.",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Beat 1 pairs LH G3 (Thumb 1) with RH G4 (Pinky 5) — an easy 1-octave G anchor.",
          cols: [
            { dur: "q", notes: [["bass","G",3,null,55,1], ["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Beat 1 pairs LH Bass C3 (5) + RH Middle C4 (1) — both C Landmarks together!",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Resolve to LH G3 (Thumb 1) + RH D4 (Finger 2) on the final beat.",
          cols: [
            { dur: "qd", notes: [["treble","E",4,null,64,3]] },
            { dur: "8", notes: [["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["bass","G",3,null,55,1], ["treble","D",4,null,62,2]] }
          ]
        }
      ]
    },
    "sakura": {"name":"Sakura (Cherry Blossoms)","ks":"Am","bars":[{"label":"Bar 1","tip":"White keys only, starting with finger 3 on A.","cols":[{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"h","notes":[["treble","B",4,null,71,4]]}]},{"label":"Bar 2","tip":"","cols":[{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"h","notes":[["treble","B",4,null,71,4]]}]},{"label":"Bar 3","tip":"","cols":[{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"q","notes":[["treble","B",4,null,71,4]]},{"dur":"q","notes":[["treble","C",5,null,72,5]]},{"dur":"q","notes":[["treble","B",4,null,71,4]]}]},{"label":"Bar 4","tip":"Two eighth notes on beat 2.","cols":[{"dur":"q","notes":[["treble","A",4,null,69,3]]},{"dur":"8","notes":[["treble","B",4,null,71,4]]},{"dur":"8","notes":[["treble","A",4,null,69,3]]},{"dur":"h","notes":[["treble","F",4,null,65,1]]}]}]},
    "alfred_prelude": {
      name: "Broken-chord prelude in C",
      ks: "C",
      bars: [
        {
          label: "Bar 1 (C)",
          tip: "Broken C Major triad (C4–E4–G4–E4) — notice the line-to-line skip shape on the staff.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] }
          ]
        },
        {
          label: "Bar 2 (F/C)",
          tip: "Smooth F/C shape: keep Thumb 1 on Middle C, and open Finger 3 & 5 up 1 white key to F4 and A4.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","F",4,null,65,3]] },
            { dur: "q", notes: [["treble","A",4,null,69,5]] },
            { dur: "q", notes: [["treble","F",4,null,65,3]] }
          ]
        },
        {
          label: "Bar 3 (G7/B)",
          tip: "Smooth G7/B shape: slide Thumb 1 down 1 white key to B3, with Finger 4 on F4 and Pinky 5 on G4.",
          cols: [
            { dur: "q", notes: [["treble","B",3,null,59,1]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] }
          ]
        },
        {
          label: "Bar 4 (C)",
          tip: "Home resolution: LH Bass C3 + RH C Major triad together!",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1], ["treble","E",4,null,64,3], ["treble","G",4,null,67,5]] }
          ]
        }
      ]
    },
    "minuet_g": {"name":"Minuet in G (first eight bars)","ks":"G","bars":[{"label":"Bar 1","tip":"Three beats in a bar. Every F is F♯.","cols":[{"at":"0","notes":[["bass","G",3,null,55,null],["bass","B",3,null,59,null],["bass","D",4,null,62,null],["treble","D",5,null,74,5]]},{"at":"1","notes":[["treble","G",4,null,67,1]]},{"at":"1.5","notes":[["treble","A",4,null,69,2]]},{"at":"2","notes":[["bass","A",3,null,57,null],["treble","B",4,null,71,3]]},{"at":"2.5","notes":[["treble","C",5,null,72,4]]}],"t":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}],"b":[{"d":"h","c":0},{"d":"q","c":3}]},{"label":"Bar 2","tip":"","cols":[{"at":"0","notes":[["bass","B",3,null,59,null],["treble","D",5,null,74,5]]},{"at":"1","notes":[["treble","G",4,null,67,1]]},{"at":"2","notes":[["treble","G",4,null,67,1]]}],"t":[{"d":"q","c":0},{"d":"q","c":1},{"d":"q","c":2}],"b":[{"d":"hd","c":0}]},{"label":"Bar 3","tip":"","cols":[{"at":"0","notes":[["bass","C",4,null,60,null],["treble","E",5,null,76,3]]},{"at":"1","notes":[["treble","C",5,null,72,1]]},{"at":"1.5","notes":[["treble","D",5,null,74,2]]},{"at":"2","notes":[["treble","E",5,null,76,3]]},{"at":"2.5","notes":[["treble","F",5,null,78,4]]}],"t":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}],"b":[{"d":"hd","c":0}]},{"label":"Bar 4","tip":"","cols":[{"at":"0","notes":[["bass","B",3,null,59,null],["treble","G",5,null,79,5]]},{"at":"1","notes":[["treble","G",4,null,67,1]]},{"at":"2","notes":[["treble","G",4,null,67,1]]}],"t":[{"d":"q","c":0},{"d":"q","c":1},{"d":"q","c":2}],"b":[{"d":"hd","c":0}]},{"label":"Bar 5","tip":"","cols":[{"at":"0","notes":[["bass","A",3,null,57,null],["treble","C",5,null,72,4]]},{"at":"1","notes":[["treble","D",5,null,74,5]]},{"at":"1.5","notes":[["treble","C",5,null,72,4]]},{"at":"2","notes":[["treble","B",4,null,71,3]]},{"at":"2.5","notes":[["treble","A",4,null,69,2]]}],"t":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}],"b":[{"d":"hd","c":0}]},{"label":"Bar 6","tip":"","cols":[{"at":"0","notes":[["bass","G",3,null,55,null],["treble","B",4,null,71,3]]},{"at":"1","notes":[["treble","C",5,null,72,4]]},{"at":"1.5","notes":[["treble","B",4,null,71,3]]},{"at":"2","notes":[["treble","A",4,null,69,2]]},{"at":"2.5","notes":[["treble","G",4,null,67,1]]}],"t":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}],"b":[{"d":"hd","c":0}]},{"label":"Bar 7","tip":"","cols":[{"at":"0","notes":[["bass","D",4,null,62,null],["treble","F",4,null,66,2]]},{"at":"1","notes":[["bass","B",3,null,59,null],["treble","G",4,null,67,1]]},{"at":"1.5","notes":[["treble","A",4,null,69,2]]},{"at":"2","notes":[["bass","G",3,null,55,null],["treble","B",4,null,71,3]]},{"at":"2.5","notes":[["treble","G",4,null,67,1]]}],"t":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}],"b":[{"d":"q","c":0},{"d":"q","c":1},{"d":"q","c":3}]},{"label":"Bar 8","tip":"","cols":[{"at":"0","notes":[["bass","D",4,null,62,null],["treble","A",4,null,69,2]]},{"at":"1","notes":[["bass","D",3,null,50,null]]},{"at":"1.5","notes":[["bass","C",4,null,60,null]]},{"at":"2","notes":[["bass","B",3,null,59,null]]},{"at":"2.5","notes":[["bass","A",3,null,57,null]]}],"t":[{"d":"hd","c":0}],"b":[{"d":"q","c":0},{"d":"8","c":1},{"d":"8","c":2},{"d":"8","c":3},{"d":"8","c":4}]}]},
    "fur_elise": {"name":"Für Elise (opening)","ks":"Am","bars":[{"label":"Bar 1","tip":"Six even sixteenths in a bar.","cols":[{"at":"0","notes":[["treble","E",5,null,76,5]]},{"at":"0.25","notes":[["treble","D",5,"#",75,4]]},{"at":"0.5","notes":[["treble","E",5,null,76,5]]},{"at":"0.75","notes":[["treble","B",4,null,71,2]]},{"at":"1","notes":[["treble","D",5,"n",74,4]]},{"at":"1.25","notes":[["treble","C",5,null,72,3]]}],"t":[{"d":"16","c":0},{"d":"16","c":1},{"d":"16","c":2},{"d":"16","c":3},{"d":"16","c":4},{"d":"16","c":5}],"b":[{"d":"8","r":1},{"d":"8","r":1},{"d":"8","r":1}]},{"label":"Bar 2","tip":"","cols":[{"at":"0","notes":[["bass","A",2,null,45,5],["treble","A",4,null,69,1]]},{"at":"0.25","notes":[["bass","E",3,null,52,2]]},{"at":"0.5","notes":[["bass","A",3,null,57,1]]},{"at":"0.75","notes":[["treble","C",4,null,60,1]]},{"at":"1","notes":[["treble","E",4,null,64,2]]},{"at":"1.25","notes":[["treble","A",4,null,69,5]]}],"t":[{"d":"8","c":0},{"d":"16","r":1},{"d":"16","c":3},{"d":"16","c":4},{"d":"16","c":5}],"b":[{"d":"16","c":0},{"d":"16","c":1},{"d":"16","c":2},{"d":"16","r":1},{"d":"8","r":1}]},{"label":"Bar 3","tip":"","cols":[{"at":"0","notes":[["bass","E",2,null,40,5],["treble","B",4,null,71,5]]},{"at":"0.25","notes":[["bass","E",3,null,52,2]]},{"at":"0.5","notes":[["bass","G",3,"#",56,1]]},{"at":"0.75","notes":[["treble","E",4,null,64,1]]},{"at":"1","notes":[["treble","G",4,"#",68,2]]},{"at":"1.25","notes":[["treble","B",4,null,71,4]]}],"t":[{"d":"8","c":0},{"d":"16","r":1},{"d":"16","c":3},{"d":"16","c":4},{"d":"16","c":5}],"b":[{"d":"16","c":0},{"d":"16","c":1},{"d":"16","c":2},{"d":"16","r":1},{"d":"8","r":1}]},{"label":"Bar 4","tip":"","cols":[{"at":"0","notes":[["bass","A",2,null,45,5],["treble","C",5,null,72,5]]},{"at":"0.25","notes":[["bass","E",3,null,52,2]]},{"at":"0.5","notes":[["bass","A",3,null,57,1]]},{"at":"0.75","notes":[["treble","E",4,null,64,1]]},{"at":"1","notes":[["treble","E",5,null,76,5]]},{"at":"1.25","notes":[["treble","D",5,"#",75,4]]}],"t":[{"d":"8","c":0},{"d":"16","r":1},{"d":"16","c":3},{"d":"16","c":4},{"d":"16","c":5}],"b":[{"d":"16","c":0},{"d":"16","c":1},{"d":"16","c":2},{"d":"16","r":1},{"d":"8","r":1}]}]},
    "au_clair": {
      name: "Au Clair de la Lune (French Folk Tune)",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Public-domain French folk melody using just 3 white keys: Thumb 1 on Middle C, Finger 2 on D4, Finger 3 on E4.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Two warm half notes stepping gently from E4 (Finger 3) back down to D4 (Finger 2).",
          cols: [
            { dur: "h", notes: [["treble","E",4,null,64,3]] },
            { dur: "h", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Step up C4 → E4 → D4 → D4 while keeping your hand relaxed in Middle C position.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Home arrival: pair Left Hand Bass C3 (5) with Right Hand Middle C4 (1) and let it ring.",
          cols: [
            { dur: "w", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] }
          ]
        }
      ]
    },
    "mozart_twinkle": {
      name: "Twinkle theme, K. 265 (Mozart)",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Mozart's famous theme (K. 265): leap cleanly from Middle C4 (Thumb 1) to the Treble G4 Landmark (Finger 4).",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["bass","E",3,null,52,3], ["treble","G",4,null,67,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,4]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Step up 1 white key to A4 (Pinky 5) above Bass F3 Landmark, then settle back on Treble G4.",
          cols: [
            { dur: "q", notes: [["bass","F",3,null,53,2], ["treble","A",4,null,69,5]] },
            { dur: "q", notes: [["treble","A",4,null,69,5]] },
            { dur: "h", notes: [["bass","E",3,null,52,3], ["treble","G",4,null,67,4]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Walk smoothly down the white keys: F4 (3) → E4 (2) with gentle Left Hand harmony.",
          cols: [
            { dur: "q", notes: [["bass","D",3,null,50,4], ["treble","F",4,null,65,3]] },
            { dur: "q", notes: [["treble","F",4,null,65,3]] },
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","E",4,null,64,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,2]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Finish the phrase: D4 (Finger 2) resolving down to Middle C4 + Bass C3 together.",
          cols: [
            { dur: "q", notes: [["bass","G",3,null,55,1], ["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] }
          ]
        }
      ]
    },
    "schumann_melody": {"name":"Melody, Op. 68 No. 1 (right hand)","ks":"C","bars":[{"label":"Bar 1","tip":"Start with finger 5 on E and sing it downward.","cols":[{"dur":"q","notes":[["treble","E",5,null,76,5]]},{"dur":"q","notes":[["treble","D",5,null,74,4]]},{"dur":"q","notes":[["treble","C",5,null,72,3]]},{"dur":"q","notes":[["treble","B",4,null,71,2]]}]},{"label":"Bar 2","tip":"","cols":[{"dur":"8","notes":[["treble","A",4,null,69,null]]},{"dur":"8","notes":[["treble","C",5,null,72,null]]},{"dur":"8","notes":[["treble","B",4,null,71,null]]},{"dur":"8","notes":[["treble","D",5,null,74,null]]},{"dur":"q","notes":[["treble","C",5,null,72,null]]},{"dur":"q","notes":[["treble","G",4,null,67,null]]}]},{"label":"Bar 3","tip":"","cols":[{"dur":"q","notes":[["treble","G",5,null,79,5]]},{"dur":"q","notes":[["treble","F",5,null,77,4]]},{"dur":"q","notes":[["treble","E",5,null,76,3]]},{"dur":"q","notes":[["treble","C",5,null,72,1]]}]},{"label":"Bar 4","tip":"Two notes together on beat 2.","cols":[{"dur":"q","notes":[["treble","B",4,null,71,null]]},{"dur":"q","notes":[["treble","F",4,"#",66,null],["treble","A",4,null,69,null]]},{"dur":"q","notes":[["treble","G",4,null,67,null]]},{"dur":"qr","rest":true}]}]},
    "bach_prelude_c": {
      name: "J.S. Bach — Prelude in C (BWV 846)",
      ks: "C",
      bars: [
        {
          label: "Bar 1 (C)",
          tip: "Written here in eighth notes, each figure once. Left Hand holds C4–E4 base while Right Hand rolls G4–C5–E5.",
          cols: [
            { dur: "8", notes: [["bass","C",4,null,60,2]] },
            { dur: "8", notes: [["bass","E",4,null,64,1]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","C",5,null,72,3]] },
            { dur: "8", notes: [["treble","E",5,null,76,5]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","C",5,null,72,3]] },
            { dur: "8", notes: [["treble","E",5,null,76,5]] }
          ]
        },
        {
          label: "Bar 2 (Dm7/C)",
          tip: "Keep Left Hand C4 anchored! Move LH thumb down 1 key to D4, and open RH to A4–D5–F5.",
          cols: [
            { dur: "8", notes: [["bass","C",4,null,60,3]] },
            { dur: "8", notes: [["bass","D",4,null,62,2]] },
            { dur: "8", notes: [["treble","A",4,null,69,1]] },
            { dur: "8", notes: [["treble","D",5,null,74,3]] },
            { dur: "8", notes: [["treble","F",5,null,77,5]] },
            { dur: "8", notes: [["treble","A",4,null,69,1]] },
            { dur: "8", notes: [["treble","D",5,null,74,3]] },
            { dur: "8", notes: [["treble","F",5,null,77,5]] }
          ]
        },
        {
          label: "Bar 3 (G7/B)",
          tip: "Slide LH down 1 white key to B3–D4, while RH rolls G4–D5–F5 (all white keys).",
          cols: [
            { dur: "8", notes: [["bass","B",3,null,59,3]] },
            { dur: "8", notes: [["bass","D",4,null,62,2]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","D",5,null,74,4]] },
            { dur: "8", notes: [["treble","F",5,null,77,5]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","D",5,null,74,4]] },
            { dur: "8", notes: [["treble","F",5,null,77,5]] }
          ]
        },
        {
          label: "Bar 4 (C)",
          tip: "Resolve smoothly back to home C Major (C4–E4–G4–C5–E5) — click Listen to hear the pedal bloom!",
          cols: [
            { dur: "8", notes: [["bass","C",4,null,60,2]] },
            { dur: "8", notes: [["bass","E",4,null,64,1]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","C",5,null,72,3]] },
            { dur: "8", notes: [["treble","E",5,null,76,5]] },
            { dur: "8", notes: [["treble","G",4,null,67,1]] },
            { dur: "8", notes: [["treble","C",5,null,72,3]] },
            { dur: "8", notes: [["treble","E",5,null,76,5]] }
          ]
        }
      ]
    },
    "beethoven_russian": {
      name: "Folk tune in A minor",
      ks: "Am",
      bars: [
        {
          label: "Bar 1",
          tip: "RH Thumb 1 on A4 stepping up A4–B4–C5 above Bass A2.",
          cols: [
            { dur: "h", notes: [["bass","A",2,null,45,5], ["treble","A",4,null,69,1]] },
            { dur: "q", notes: [["treble","B",4,null,71,2]] },
            { dur: "q", notes: [["treble","C",5,null,72,3]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Touch D5 (Finger 4) above Bass D3, then step down to B4 over Bass E3.",
          cols: [
            { dur: "h", notes: [["bass","D",3,null,50,2], ["treble","D",5,null,74,4]] },
            { dur: "h", notes: [["bass","E",3,null,52,1], ["treble","B",4,null,71,2]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Sing Treble C5 Landmark (Finger 3) over Bass A2, then step C5 → D5 → E5.",
          cols: [
            { dur: "q", notes: [["bass","A",2,null,45,5], ["treble","C",5,null,72,3]] },
            { dur: "q", notes: [["treble","D",5,null,74,4]] },
            { dur: "h", notes: [["bass","C",3,null,48,3], ["treble","E",5,null,76,5]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Step back down B4 → A4 to close cleanly in A Minor.",
          cols: [
            { dur: "h", notes: [["bass","E",3,null,52,1], ["treble","B",4,null,71,2]] },
            { dur: "h", notes: [["bass","A",2,null,45,5], ["treble","A",4,null,69,1]] }
          ]
        }
      ]
    },
    "beyer_op101_8": {
      name: "Five-finger study in C",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "RH steps smoothly up from Middle C4 to E4 over LH Bass C3.",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","C",4,null,60,1]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Step up from D4 to Treble G4 Landmark (Finger 5) over LH G3 (Thumb 1).",
          cols: [
            { dur: "q", notes: [["bass","G",3,null,55,1], ["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Skip gently G4 → E4 → C4 (line-to-line skips) above LH Bass C3.",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Settle home on E4 → C4 with both hands together.",
          cols: [
            { dur: "h", notes: [["bass","G",3,null,55,1], ["treble","E",4,null,64,3]] },
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] }
          ]
        }
      ]
    },
    "czerny_op599_12": {
      name: "Broken-chord study in C",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Broken C Major triad (C4–E4–G4) with steady fingers 1–3–5.",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "G7 harmony: LH plays Bass F3 Landmark + G3 step while RH steps F4 → D4.",
          cols: [
            { dur: "q", notes: [["bass","F",3,null,53,2], ["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["bass","G",3,null,55,1], ["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Repeat the C Major broken triad cleanly without looking down at your fingers.",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] },
            { dur: "q", notes: [["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Finish on a warm two-hand C Major chord (LH C3 + RH C4–E4–G4).",
          cols: [
            { dur: "w", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1], ["treble","E",4,null,64,3], ["treble","G",4,null,67,5]] }
          ]
        }
      ]
    },
    "gurlitt_op117_6": {
      name: "Little song in C",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "Start RH Thumb 1 on Treble G4 Landmark and sing up to C5 Landmark.",
          cols: [
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","G",4,null,67,1]] },
            { dur: "q", notes: [["treble","A",4,null,69,2]] },
            { dur: "q", notes: [["treble","B",4,null,71,3]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Land on Treble C5 Landmark (3rd space up, Finger 4) over LH E3.",
          cols: [
            { dur: "h", notes: [["bass","E",3,null,52,3], ["treble","C",5,null,72,4]] },
            { dur: "h", notes: [["bass","G",3,null,55,1], ["treble","G",4,null,67,1]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Touch D5 (Finger 5) above Bass F3 Landmark, then step smoothly down C5 → B4.",
          cols: [
            { dur: "h", notes: [["bass","F",3,null,53,2], ["treble","D",5,null,74,5]] },
            { dur: "q", notes: [["treble","C",5,null,72,4]] },
            { dur: "q", notes: [["treble","B",4,null,71,3]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Resolve B4 → C5 over Bass C3 Landmark.",
          cols: [
            { dur: "w", notes: [["bass","C",3,null,48,5], ["treble","C",5,null,72,4]] }
          ]
        }
      ]
    },
    "kunz_canon_1": {
      name: "Two-hand echo",
      ks: "C",
      bars: [
        {
          label: "Bar 1",
          tip: "RH introduces C4–D4–E4–G4 alone first.",
          cols: [
            { dur: "q", notes: [["treble","C",4,null,60,1]] },
            { dur: "q", notes: [["treble","D",4,null,62,2]] },
            { dur: "q", notes: [["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "LH echoes C3–D3–E3–G3 one octave below while RH holds F4 → E4!",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,5], ["treble","F",4,null,65,4]] },
            { dur: "q", notes: [["bass","D",3,null,50,4]] },
            { dur: "q", notes: [["bass","E",3,null,52,3], ["treble","E",4,null,64,3]] },
            { dur: "q", notes: [["bass","G",3,null,55,1]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Contrary step motion: LH steps F3 → E3 while RH steps D4 → G4.",
          cols: [
            { dur: "h", notes: [["bass","F",3,null,53,2], ["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["bass","E",3,null,52,3], ["treble","G",4,null,67,5]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Both hands meet on C3 and Middle C4 together.",
          cols: [
            { dur: "h", notes: [["bass","D",3,null,50,4], ["treble","D",4,null,62,2]] },
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","C",4,null,60,1]] }
          ]
        }
      ]
    },
    "turk_carefree": {
      name: "Study in G",
      ks: "G",
      bars: [
        {
          label: "Bar 1",
          tip: "Key of G Major (every F is F♯): RH starts on Treble G4 Landmark over Bass G2.",
          cols: [
            { dur: "q", notes: [["bass","G",2,null,43,5], ["treble","G",4,null,67,1]] },
            { dur: "q", notes: [["treble","A",4,null,69,2]] },
            { dur: "q", notes: [["treble","B",4,null,71,3]] },
            { dur: "q", notes: [["treble","G",4,null,67,1]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Step up to D5 (Finger 5) above Bass B2, then skip down to B4.",
          cols: [
            { dur: "h", notes: [["bass","B",2,null,47,3], ["treble","D",5,null,74,5]] },
            { dur: "h", notes: [["bass","D",3,null,50,1], ["treble","B",4,null,71,3]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Notice F♯4 (black key right of F) leading upward to G4!",
          cols: [
            { dur: "q", notes: [["bass","C",3,null,48,2], ["treble","C",5,null,72,4]] },
            { dur: "q", notes: [["treble","A",4,null,69,2]] },
            { dur: "q", notes: [["bass","D",3,null,50,1], ["treble","F",4,null,66,2]] },
            { dur: "q", notes: [["treble","A",4,null,69,4]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Resolve warmly on G2 + Treble G4 Landmark.",
          cols: [
            { dur: "w", notes: [["bass","G",2,null,43,5], ["treble","G",4,null,67,1]] }
          ]
        }
      ]
    },
    "gurlitt_morning_f": {
      name: "Study in F",
      ks: "F",
      bars: [
        {
          label: "Bar 1",
          tip: "Key of F Major (every B is B♭, rightmost of 3 black keys): RH Thumb 1 on F4 over Bass F3 Landmark.",
          cols: [
            { dur: "h", notes: [["bass","F",3,null,53,5], ["treble","F",4,null,65,1]] },
            { dur: "q", notes: [["treble","G",4,null,67,2]] },
            { dur: "q", notes: [["treble","A",4,null,69,3]] }
          ]
        },
        {
          label: "Bar 2",
          tip: "Touch B♭4 with Finger 4 (rightmost of 3 black keys), then step back to A4.",
          cols: [
            { dur: "h", notes: [["bass","B",3,null,58,2], ["treble","B",4,null,70,4]] },
            { dur: "h", notes: [["bass","F",3,null,53,5], ["treble","A",4,null,69,3]] }
          ]
        },
        {
          label: "Bar 3",
          tip: "Sing Treble C5 Landmark (Finger 5) over Bass C3 Landmark, then step down B♭4 → G4.",
          cols: [
            { dur: "h", notes: [["bass","C",3,null,48,5], ["treble","C",5,null,72,5]] },
            { dur: "q", notes: [["treble","B",4,null,70,4]] },
            { dur: "q", notes: [["treble","G",4,null,67,2]] }
          ]
        },
        {
          label: "Bar 4",
          tip: "Home to F Major (Bass F3 Landmark + Treble F4).",
          cols: [
            { dur: "w", notes: [["bass","F",3,null,53,5], ["treble","F",4,null,65,1]] }
          ]
        }
      ]
    }
  };

  /* =====================================================================
     2A-2. 15-LEVEL LANDMARK-ALIGNED PROGRESSIVE BEGINNER CURRICULUM
     (Inspired by ftrain/sightreading + astraedus/piano + PDMX Milestones)
     ===================================================================== */
  const GUIDED_CURRICULUM_LEVELS = [
    {
      level: 1, title: "Middle C & Treble G (5-Note C Position)", ks: "C", style: "single",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4"],
      lhIds: ["C4_LH", "B3", "A3", "G3", "F3"],
      chords: ["C"], milestone: "ode_rh",
      cue: "Anchor on Middle C4 (center ledger) and Treble G4 (G-clef spiral) / Bass F3 (F-clef dots)."
    },
    {
      level: 2, title: "Bass F3 Anchor & Smooth 4-Note Steps", ks: "C", style: "flow",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4"],
      lhIds: ["F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "G"], milestone: "au_clair",
      cue: "Read 4-note step phrases forward without stopping after every single note."
    },
    {
      level: 3, title: "Steps vs. Skips (Line-to-Line & Space-to-Space)", ks: "C", style: "intervals",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4"],
      lhIds: ["F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "G"], milestone: "beyer_op101_8",
      cue: "Line-to-space is 1 step (next key); line-to-line or space-to-space is 1 skip."
    },
    {
      level: 4, title: "Bass C3 Landmark (Low C-Position Anchor)", ks: "C", style: "flow",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4"],
      lhIds: ["C3", "D3", "E3", "F3", "G3"],
      chords: ["C", "G7"], milestone: "ode_both",
      cue: "Bass C3 sits in the 2nd space from the bottom of Bass — 1 octave below Middle C."
    },
    {
      level: 5, title: "First C, F & G7 Chords", ks: "C", style: "chords_mix",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4"],
      lhIds: ["C3", "D3", "E3", "F3", "G3", "A3", "B3"],
      chords: ["C", "F", "G7"], milestone: "czerny_op599_12",
      cue: "Stack 3 skips bottom-to-top for clean C, F, and G7 chord shapes."
    },
    {
      level: 6, title: "Treble C5 Landmark (Upper Treble Space)", ks: "C", style: "flow",
      rhIds: ["E4", "F4", "G4", "A4", "B4", "C5", "D5"],
      lhIds: ["C3", "D3", "E3", "F3", "G3", "A3"],
      chords: ["C", "Am", "F", "G"], milestone: "gurlitt_op117_6",
      cue: "Treble C5 sits in the 3rd space up (mirroring Bass C3 in the 2nd space up)."
    },
    {
      level: 7, title: "Two-Hand Echo", ks: "C", style: "twohand",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5"],
      lhIds: ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "G", "Am", "F"], milestone: "kunz_canon_1",
      cue: "Set your Left Hand bass note first, then read upward to your Right Hand note."
    },
    {
      level: 8, title: "Full C Major Octave & Broken-Chord Flow", ks: "C", style: "flow",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5"],
      lhIds: ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "Am", "Dm", "G7"], milestone: "alfred_prelude",
      cue: "Connect all white keys cleanly across Middle C4, Bass F3, Bass C3, Treble G4, and Treble C5."
    },
    {
      level: 9, title: "First Sharp — G Major (F♯ Key Signature)", ks: "G", style: "flow",
      rhIds: ["D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5"],
      lhIds: ["G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3"],
      chords: ["G", "C", "D7", "Em"], milestone: "turk_carefree",
      cue: "In G Major, every F on both staffs is automatically F♯ (leftmost of 3 black keys)."
    },
    {
      level: 10, title: "Two-Hand G Major Dance (Minuet in G)", ks: "G", style: "twohand",
      rhIds: ["D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"],
      lhIds: ["G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3", "B3"],
      chords: ["G", "D", "Em", "C", "D7"], milestone: "minuet_g",
      cue: "Keep F♯ ready under RH Finger 4 / LH Finger 2 as both hands move together."
    },
    {
      level: 11, title: "First Flat — F Major (B♭ Key Signature)", ks: "F", style: "flow",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5"],
      lhIds: ["F2", "G2", "A2", "B2", "C3", "D3", "E3", "F3"],
      chords: ["F", "Bb", "C7", "Dm"], milestone: "gurlitt_morning_f",
      cue: "In F Major, every B on both staffs is automatically B♭ (rightmost of 3 black keys)."
    },
    {
      level: 12, title: "Expressive A Minor & Singing Melodies", ks: "Am", style: "flow",
      rhIds: ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"],
      lhIds: ["A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3"],
      chords: ["Am", "Dm", "E7", "C", "F"], milestone: "beethoven_russian",
      cue: "Anchor on A4 (1 step above Treble G4) and Bass A2 (bottom space of Bass)."
    },
    {
      level: 13, title: "Upper Ledger Lines & High C6 Landmark", ks: "C", style: "intervals",
      rhIds: ["G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"],
      lhIds: ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "G", "Am", "F", "Dm", "G7"], milestone: "mozart_twinkle",
      cue: "High C6 sits cleanly on 2 ledger lines above Treble (1 skip above A5)."
    },
    {
      level: 14, title: "Deep Bass Ledger Lines & Low C2 Landmark", ks: "C", style: "twohand",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"],
      lhIds: ["C2", "D2", "E2", "F2", "G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3"],
      chords: ["C", "F", "G7", "Am", "Dm", "E7"], milestone: "schumann_melody",
      cue: "Low C2 sits on 2 ledger lines below Bass — exact mirror of High C6!"
    },
    {
      level: 15, title: "All 7 Landmarks & Classical Grand Staff", ks: "C", style: "twohand",
      rhIds: ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5", "C6"],
      lhIds: ["C2", "E2", "G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4_LH"],
      chords: ["C", "Dm7", "G7", "Cmaj7", "Am7", "Fmaj7"], milestone: "bach_prelude_c",
      cue: "All 7 Landmarks (C2, C3, F3, C4, G4, C5, C6) unlocked across the Grand Staff."
    },
    {
      level: 16, title: "Across Middle C (Ledger Lines Between the Staves)", ks: "C", style: "flow",
      rhIds: ["F3_treble", "G3_treble", "A3_treble", "B3_treble", "C4_RH", "D4", "E4"],
      lhIds: ["A3", "B3", "C4_LH", "D4_bass", "E4_bass", "F4_bass", "G4_bass"],
      chords: ["C", "G7", "Am", "F"], milestone: "pdmx_04_x",
      cue: "Notes near middle C often sit in the other clef. Below the treble staff, count down from middle C; above the bass staff, count up from it."
    },
    {
      level: 17, title: "Outer Ledger Lines (Below Low C2, Above High C6)", ks: "C", style: "intervals",
      rhIds: ["A5", "B5", "C6", "D6", "E6"],
      lhIds: ["G1_bass", "A1", "B1", "C2", "D2", "E2"],
      chords: ["C", "G", "Am", "Em"], milestone: "pdmx_w13_x",
      cue: "Count ledger lines from the outer landmarks: up from high C6, down from low C2."
    },
    {
      level: 18, title: "Two Sharps — D Major (F♯ and C♯)", ks: "D", style: "flow",
      rhIds: ["D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5"],
      lhIds: ["D2", "E2", "F2", "G2", "A2", "B2", "C3", "D3"],
      chords: ["D", "G", "A7", "Bm", "Em"], milestone: "pdmx_c124_x",
      cue: "Every F and every C is sharp in D major. Read the letter, then let the key signature raise it."
    },
    {
      level: 19, title: "Two Flats — B♭ Major and G Minor", ks: "Bb", style: "flow",
      rhIds: ["D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5"],
      lhIds: ["B2", "C3", "D3", "E3", "F3", "G3", "A3", "B3"],
      chords: ["Bb", "Eb", "F", "Gm", "Dm"], milestone: "pdmx_28_x",
      cue: "Every B and every E is flat. G minor shares this key signature and often adds F♯ as a written sharp."
    },
    {
      level: 20, title: "Three and Four Flats — E♭ and A♭ Major", ks: "Eb", style: "twohand",
      rhIds: ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"],
      lhIds: ["E2", "F2", "G2", "A2", "B2", "C3", "D3", "E3"],
      chords: ["Eb", "Bb", "Gm", "F"], milestone: "pdmx_w00_x",
      cue: "B, E and A are flat in E♭ major; A♭ major flats D as well. Read the letter first, then apply the key signature."
    }
  ];

  /* =====================================================================
     2B. PITCH SPELLING & CLEAN 1-OCTAVE KEYBOARD SVG BUILDER
     ===================================================================== */
  const SHARP_PCS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_PCS  = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

  function formatMidiNoteName(midi, preferFlats = false) {
    if (window.Tonal && window.Tonal.Midi && window.Tonal.Midi.midiToNoteName) {
      return window.Tonal.Midi.midiToNoteName(midi, { sharps: !preferFlats });
    }
    const pc = ((midi % 12) + 12) % 12;
    const oct = Math.floor(midi / 12) - 1;
    return `${preferFlats ? FLAT_PCS[pc] : SHARP_PCS[pc]}${oct}`;
  }

  function spellMidiForStaff(midi, ksId, preferredClef, preferFlats) {
    const ks = KEY_SIGS[ksId] || KEY_SIGS.C;
    const pc = ((midi % 12) + 12) % 12;

    let clef = (preferredClef === "treble" || preferredClef === "bass")
      ? preferredClef
      : (midi >= 60 ? "treble" : "bass");
    if (clef === "treble" && midi < 50) clef = "bass";
    else if (clef === "bass" && midi > 67) clef = "treble";

    for (let i = 0; i < LETTERS.length; i++) {
      const L = LETTERS[i];
      const ksAlt = ks.alter[L] || 0;
      if (((LETTER_SEMI[L] + ksAlt) % 12 + 12) % 12 === pc) {
        const natMidi = midi - ksAlt;
        const octave = Math.floor(natMidi / 12) - 1;
        const d = (octave - 4) * 7 + i;
        return { clef, d, key: `${L.toLowerCase()}/${octave}`, explicitAcc: null };
      }
    }

    if (!BLACK_CHROMA.has(pc)) {
      const lIdx = LETTERS.findIndex(L => LETTER_SEMI[L] === pc);
      const L = LETTERS[lIdx];
      const octave = Math.floor(midi / 12) - 1;
      const d = (octave - 4) * 7 + lIdx;
      return { clef, d, key: `${L.toLowerCase()}/${octave}`, explicitAcc: "n" };
    }

    const useFlats = ks.type === "flat" || (ks.type !== "sharp" && !!preferFlats);
    const refNatMidi = useFlats ? midi + 1 : midi - 1;
    const refPc = ((refNatMidi % 12) + 12) % 12;
    const lIdx = LETTERS.findIndex(L => LETTER_SEMI[L] === refPc);
    const L = LETTERS[Math.max(0, lIdx)];
    const octave = Math.floor(refNatMidi / 12) - 1;
    const d = (octave - 4) * 7 + Math.max(0, lIdx);
    return {
      clef,
      d,
      key: `${L.toLowerCase()}/${octave}`,
      explicitAcc: useFlats ? "b" : "#"
    };
  }

  function describeLandmarkNoteReveal(noteItem, preferFlats = false) {
    const midi = noteItem.midi;
    const pc = ((midi % 12) + 12) % 12;
    const name = formatMidiNoteName(midi, preferFlats);
    const kb = KEYBOARD_POSITIONS[pc];
    const staffMeta = (noteItem.pos && STAFF_CLUES[noteItem.pos.id]) || null;

    const semiDiff = midi - 60;
    let pianoZone = "Middle C octave (center of keyboard)";
    if (semiDiff !== 0) {
      const octDiff = Math.floor(midi / 12) - 5;
      if (octDiff === 0) pianoZone = "Middle C octave (C4–B4)";
      else if (octDiff > 0) pianoZone = `${octDiff} octave${octDiff > 1 ? "s" : ""} above Middle C`;
      else pianoZone = `${Math.abs(octDiff)} octave${Math.abs(octDiff) > 1 ? "s" : ""} below Middle C`;
    }

    return {
      title: !BLACK_CHROMA.has(pc) && staffMeta ? staffMeta.title : name,
      zone: staffMeta ? staffMeta.zone : kb.group,
      eyeText: staffMeta ? `Staff: ${staffMeta.eye}` : `Staff: Key signature or accidental shifts note to ${name}.`,
      handText: `Keyboard: ${kb.hand} · (${pianoZone}).`,
      activePcs: new Set([pc])
    };
  }

  function renderCleanOctaveDiagramSvg(activePitchClasses) {
    const wkW = 22;
    const wkH = 62;
    const totalW = wkW * 7;
    const whitePcs = [0, 2, 4, 5, 7, 9, 11];
    const whiteLabels = ["C", "D", "E", "F", "G", "A", "B"];
    const blackSpecs = [
      { pc: 1,  x: wkW * 0.92 },
      { pc: 3,  x: wkW * 2.08 },
      { pc: 6,  x: wkW * 3.88 },
      { pc: 8,  x: wkW * 5.00 },
      { pc: 10, x: wkW * 6.12 }
    ];

    let svg = `<svg width="${totalW + 4}" height="68" viewBox="-2 -3 ${totalW + 4} 68" xmlns="http://www.w3.org/2000/svg">`;
    for (let i = 0; i < 7; i++) {
      const pc = whitePcs[i];
      const hit = activePitchClasses.has(pc);
      const fill = hit ? "#1B684F" : "#FDFBF7";
      const txtCol = hit ? "#FFFFFF" : "#55514A";
      svg += `<rect x="${i * wkW}" y="0" width="${wkW}" height="${wkH}" rx="2.5" fill="${fill}" stroke="#BFB7A6" stroke-width="1"/>`;
      svg += `<text x="${i * wkW + wkW / 2}" y="${wkH - 7}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${txtCol}">${whiteLabels[i]}</text>`;
    }

    const bkW = 13;
    const bkH = 37;
    for (const bk of blackSpecs) {
      const hit = activePitchClasses.has(bk.pc);
      const fill = hit ? "#1B684F" : "#17151A";
      const stroke = hit ? "#0F4231" : "#0F0E0D";
      svg += `<rect x="${(bk.x - bkW / 2).toFixed(1)}" y="0" width="${bkW}" height="${bkH}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
      if (hit) {
        svg += `<circle cx="${bk.x.toFixed(1)}" cy="${bkH - 7}" r="2.5" fill="#FDFCF8"/>`;
      }
    }
    svg += `</svg>`;
    return svg;
  }

  /* =====================================================================
     3. OPEN-SOURCE FSRS-5 MEMORY ENGINE (ts-fsrs DSR) & PERSISTENT STATE
     ===================================================================== */
  // build.py --trial makes a copy to try beside the live page. It keeps its own record, begins it from whatever progress
  // this browser already has, and never writes to the live one.
  const RX_TRIAL = false, RX_LIVE_KEY = "reflex_vexflow_urtext_v1", RX_TRIAL_KEY = "reflex_trial_v11";
  const STORAGE_KEY = RX_TRIAL ? RX_TRIAL_KEY : RX_LIVE_KEY;

  // Published 19-parameter FSRS-5 default weights (open-spaced-repetition/ts-fsrs, MIT License)
  const FSRS5_W = [
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
    1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
    2.9898, 0.51655, 0.6621
  ];
  const FSRS_FACTOR = 19 / 81;
  const FSRS_DECAY = -0.5;
  // up here because the record is read just below: declared any later, reading it stopped at the first note, and what the practice pages knew of the rest was lost
  const RX_DAY_MS = 86400000;
  let rxFsrsInst = null;

  function fsrsClampD(d) {
    return Math.max(1, Math.min(10, d));
  }

  function fsrsRetrievabilityLegacy(st, nowMs = Date.now()) {
    if (!st || !st.attempts || !st.fsrsS || st.fsrsS <= 0 || !st.lastSeen) return 0;
    const elapsedDays = Math.max(0, (nowMs - st.lastSeen) / 86400000);
    return Math.pow(1 + FSRS_FACTOR * (elapsedDays / st.fsrsS), FSRS_DECAY);
  }

  function fsrsEnsureInitialized(st) {
    if (!st) return;
    if (typeof st.fsrsS !== "number" || st.fsrsS <= 0) {
      if (st.attempts > 0) {
        st.fsrsS = Math.max(0.25, (st.mastery / 100) * 6.5);
        st.fsrsD = fsrsClampD(8.2 - (st.mastery / 100) * 4.2);
        st.fsrsLapses = st.fsrsLapses || 0;
      } else {
        st.fsrsS = 0;
        st.fsrsD = 5.5;
        st.fsrsLapses = 0;
      }
    }
  }

  // Implicit FSRS-5 DSR update from actual playing speed & accuracy (1=Again, 2=Hard, 3=Good, 4=Easy)
  function fsrsReviewStatLegacy(st, grade, nowMs = Date.now()) {
    if (!st) return;
    fsrsEnsureInitialized(st);
    const g = Math.max(1, Math.min(4, grade));
    const w = FSRS5_W;

    if (!st.fsrsS || st.attempts <= 1) {
      st.fsrsS = w[g - 1];
      st.fsrsD = fsrsClampD(w[4] - Math.exp(w[5] * (g - 1)) + 1);
    } else {
      const elapsedDays = Math.max(0, (nowMs - (st.prevSeen || st.lastSeen || nowMs)) / 86400000);
      const r = Math.pow(1 + FSRS_FACTOR * (elapsedDays / Math.max(0.05, st.fsrsS)), FSRS_DECAY);
      const deltaD = -w[6] * (g - 3);
      const dPrime = st.fsrsD + deltaD * ((10 - st.fsrsD) / 9);
      const dInitGood = w[4] - Math.exp(w[5] * 2) + 1;
      const nextD = fsrsClampD(w[7] * dInitGood + (1 - w[7]) * dPrime);

      let nextS = st.fsrsS;
      if (elapsedDays < 0.35) {
        nextS = st.fsrsS * Math.exp(w[17] * (g - 3 + w[18]));
      } else if (g === 1) {
        st.fsrsLapses = (st.fsrsLapses || 0) + 1;
        const sFail = w[11] * Math.pow(nextD, -w[12]) * (Math.pow(st.fsrsS + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
        nextS = Math.max(0.12, Math.min(st.fsrsS, sFail));
      } else {
        const hardMod = g === 2 ? w[15] : 1;
        const easyMod = g === 4 ? w[16] : 1;
        const inc = Math.exp(w[8]) * (11 - nextD) * Math.pow(st.fsrsS, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hardMod * easyMod;
        nextS = st.fsrsS * (1 + inc);
      }
      st.fsrsD = nextD;
      st.fsrsS = Math.max(0.12, Math.min(365, nextS));
    }
    st.prevSeen = nowMs;
    st.lastSeen = nowMs;
    const rNow = fsrsRetrievability(st, nowMs);
    const stabScore = Math.min(1, Math.log1p(st.fsrsS) / Math.log1p(14));
    st.mastery = Math.round(Math.max(0, Math.min(100, (0.52 * rNow + 0.48 * stabScore) * 100)));
    st.rusted = rNow < 0.82 && st.attempts > 0;
  }

  function freshNoteStats() {
    const obj = {};
    POSITIONS.forEach(p => {
      obj[p.id] = { mastery: 0, attempts: 0, cleanAttempts: 0, avgMs: 1600, lastSeen: 0, prevSeen: 0, rusted: false, fsrsS: 0, fsrsD: 5.5, fsrsLapses: 0 };
    });
    return obj;
  }

  function freshScaleStats() {
    const obj = {};
    SCALE_ORDER.forEach(k => { obj[k] = { rh: 0, lh: 0, both: 0, contrary: 0, bestBpm: 0 }; });
    return obj;
  }

  function freshChordStats() {
    const obj = {};
    FAMILIAR_CHORDS.forEach(c => {
      obj[c.id] = { mastery: 0, attempts: 0, cleanAttempts: 0, avgMs: 1900, lastSeen: 0, prevSeen: 0, fsrsS: 0, fsrsD: 5.5, fsrsLapses: 0 };
    });
    return obj;
  }

  let state = {
    schemaV3Upgraded: true,
    dailyTrack: "guided",
    dailySessionMins: 0,
    readHands: "",   // reading on: the hands take turns, or only t, b or 2
    guidedLevel: 1,
    guidedCompleted: {},
    unlockedCount: 24,
    notesPreset: "core24",
    dailyNoteGoal: 50,
    notesSprintGoal: 50,
    dailyKey: "C",
    notesScope: "both",
    notesStyle: "single",
    keySig: "C",
    accidentals: false,
    showChordFirstCue: true,
    showTestStrip: false,
    rhythmOn: false,
    micProfile: "room",
    tuningA4: 440,
    scaleKey: "C",
    scaleHand: "both",
    scaleOctaves: 1,
    scaleDir: "updown",
    scaleFingerMode: "all",
    chordPack: "core12",
    chordDrill: "rep5",
    chordHand: "rh",
    pinnedChordId: "C",
    pingPongIdx: 0,
    pieceId: "ode_rh",
    pieceFlow: "through",
    importedPieces: {},
    lhLoop: "C",
    lhPattern: "root58",
    noteStats: freshNoteStats(),
    scaleStats: freshScaleStats(),
    chordStats: freshChordStats(),
    confusions: {},
    guidedHistory: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || (RX_TRIAL ? localStorage.getItem(RX_LIVE_KEY) : null);
      if (!raw) return;
      const p = JSON.parse(raw);
      state.sample = !!p.sample;
      // the record as version 7 left it is kept aside once, so that going back to it would lose nothing
      if (!RX_TRIAL && !p.rx8 && !localStorage.getItem("reflex_before_8")) try { localStorage.setItem("reflex_before_8", raw); } catch (_) {}

      if (p.schemaV3Upgraded) {
        state.unlockedCount = Math.max(3, Math.min(34, p.unlockedCount || 24));
      } else {
        state.unlockedCount = (p.unlockedCount && p.unlockedCount > 3) ? Math.min(34, p.unlockedCount) : 24;
      }

      if (p.notesPreset === "landmarks9") state.notesPreset = "landmarks7";
      else if (["middle12", "core24", "landmarks7", "full34", "ladder", "acrossC", "all"].includes(p.notesPreset)) state.notesPreset = p.notesPreset;

      if ([25, 50, 75, 100].includes(Number(p.dailyNoteGoal))) state.dailyNoteGoal = Number(p.dailyNoteGoal);
      if ([0, 25, 50, 75, 100].includes(Number(p.notesSprintGoal))) state.notesSprintGoal = Number(p.notesSprintGoal);
      if (["C", "G", "F", "D", "Am", "Dm"].includes(p.dailyKey)) state.dailyKey = p.dailyKey;
      if (["both", "treble", "bass"].includes(p.notesScope)) state.notesScope = p.notesScope;
      if (["single", "flow", "intervals", "twohand"].includes(p.notesStyle)) state.notesStyle = p.notesStyle;
      if (KEY_SIGS[p.keySig]) state.keySig = p.keySig;
      state.accidentals = !!p.accidentals;
      if (typeof p.showChordFirstCue === "boolean") state.showChordFirstCue = p.showChordFirstCue;
      state.showTestStrip = !!p.showTestStrip;
      state.rhythmOn = !!p.rhythmOn;
      if (["room", "digital", "quiet", "noisy"].includes(p.micProfile)) state.micProfile = p.micProfile;
      if ([438, 440, 442].includes(Number(p.tuningA4))) {
        state.tuningA4 = Number(p.tuningA4);
        tuningA4Hz = state.tuningA4;
      }

      if (SCALE_SPECS[p.scaleKey]) state.scaleKey = p.scaleKey;
      if (p.schemaV3Upgraded && ["both", "contrary", "rh", "lh"].includes(p.scaleHand)) state.scaleHand = p.scaleHand;
      if ([1, 2].includes(Number(p.scaleOctaves))) state.scaleOctaves = Number(p.scaleOctaves);
      if (["updown", "asc"].includes(p.scaleDir)) state.scaleDir = p.scaleDir;
      if (["all", "tucks", "off"].includes(p.scaleFingerMode)) state.scaleFingerMode = p.scaleFingerMode;

      if (p.chordPack) state.chordPack = p.chordPack;
      if (["rep5", "pin", "pingpong", "spaced"].includes(p.chordDrill)) state.chordDrill = p.chordDrill;
      if (["rh", "lh", "both"].includes(p.chordHand)) state.chordHand = p.chordHand;
      if (CHORD_BY_ID[p.pinnedChordId]) state.pinnedChordId = p.pinnedChordId;

      state.dailyTrack = "guided";
      // version 8 follows the week by default; before it, 15 was simply what the setting started at
      if ([0, 10, 15, 20, 30].includes(Number(p.dailySessionMins))) state.dailySessionMins = !p.rx8 && Number(p.dailySessionMins) === 15 ? 0 : Number(p.dailySessionMins);
      if (["", "t", "b", "2"].includes(p.readHands)) state.readHands = p.readHands;
      if (Number(p.guidedLevel) >= 1 && Number(p.guidedLevel) <= GUIDED_CURRICULUM_LEVELS.length) state.guidedLevel = Math.round(Number(p.guidedLevel));
      if (p.guidedCompleted && typeof p.guidedCompleted === "object") state.guidedCompleted = p.guidedCompleted;
      if (Array.isArray(p.guidedHistory)) {
        state.guidedHistory = p.guidedHistory
          .filter(e => e && typeof e === "object")
          .slice(-RX_HISTORY_KEEP);
      } else {
        state.guidedHistory = [];
      }

      if (p.importedPieces && typeof p.importedPieces === "object") {
        state.importedPieces = p.importedPieces;
        for (const [impId, impPiece] of Object.entries(state.importedPieces)) {
          if (impPiece && Array.isArray(impPiece.bars) && impPiece.bars.length > 0) {
            BEGINNER_PIECES[impId] = impPiece;
          }
        }
      }
      if (BEGINNER_PIECES[p.pieceId]) state.pieceId = p.pieceId;
      if (["through", "flow2", "loop1"].includes(p.pieceFlow)) state.pieceFlow = p.pieceFlow;

      if (LH_LOOPS[p.lhLoop]) state.lhLoop = p.lhLoop;
      if (["root58", "broken", "alberti"].includes(p.lhPattern)) state.lhPattern = p.lhPattern;
      if (p.confusions && typeof p.confusions === "object") state.confusions = p.confusions;
      if (p.teacher && typeof p.teacher === "object") state.teacher = p.teacher;

      const nowMs = Date.now();
      if (p.noteStats) {
        for (const id of Object.keys(state.noteStats)) {
          if (p.noteStats[id]) {
            const hasSavedClean = typeof p.noteStats[id].cleanAttempts === "number";
            Object.assign(state.noteStats[id], p.noteStats[id]);
            const st = state.noteStats[id];
            if (!hasSavedClean) {
              st.cleanAttempts = Math.max(0, (st.attempts || 0) - (st.fsrsLapses || 0));
            }
            fsrsEnsureInitialized(st);
            if (st.attempts > 0 && st.lastSeen > 0) {
              const rNow = fsrsRetrievability(st, nowMs);
              const stabScore = Math.min(1, Math.log1p(st.fsrsS) / Math.log1p(14));
              st.mastery = Math.round(Math.max(0, Math.min(100, (0.52 * rNow + 0.48 * stabScore) * 100)));
              st.rusted = rNow < 0.84;
            }
          }
        }
      }
      if (p.scaleStats) {
        for (const k of SCALE_ORDER) {
          if (p.scaleStats[k]) {
            state.scaleStats[k].rh = p.scaleStats[k].rh || 0;
            state.scaleStats[k].lh = p.scaleStats[k].lh || 0;
            state.scaleStats[k].both = p.scaleStats[k].both || 0;
            state.scaleStats[k].contrary = p.scaleStats[k].contrary || 0;
            state.scaleStats[k].bestBpm = p.scaleStats[k].bestBpm || 0;
          }
        }
      }
      if (p.chordStats) {
        for (const id of Object.keys(state.chordStats)) {
          if (p.chordStats[id]) {
            const hasSavedChordClean = typeof p.chordStats[id].cleanAttempts === "number";
            Object.assign(state.chordStats[id], p.chordStats[id]);
            const cst = state.chordStats[id];
            if (!hasSavedChordClean) {
              cst.cleanAttempts = Math.max(0, (cst.attempts || 0) - (cst.fsrsLapses || 0));
            }
            fsrsEnsureInitialized(cst);
            if (cst.attempts > 0 && cst.lastSeen > 0) {
              const rNow = fsrsRetrievability(cst, nowMs);
              const stabScore = Math.min(1, Math.log1p(cst.fsrsS) / Math.log1p(14));
              cst.mastery = Math.round(Math.max(0, Math.min(100, (0.52 * rNow + 0.48 * stabScore) * 100)));
            }
          }
        }
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      state.schemaV3Upgraded = true;
      state.rx8 = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  loadState();
  // once this version is the live one, whatever was practised in the trial copy joins it, and the copy's record goes
  if (!RX_TRIAL) try {
    ["reflex_trial_v1", "reflex_trial_v9", "reflex_trial_v10", RX_TRIAL_KEY].forEach(key => {
      const t = JSON.parse(localStorage.getItem(key) || "null"); localStorage.removeItem(key + "_open");
      // a check that was skipped there, or that found nothing, may only have been looked at, so this page offers its own
      const mem = ((t || {}).teacher || {}).mem2 || {}, c = mem.check; if (c && !((c.got != null ? c.got : (c.n || 0) - Object.keys(c.no || {}).length) > 0)) delete mem.check;
      if (t && !t.sample) { rxMergeInto(state, t); saveState(); loadState(); }
      if (t) localStorage.removeItem(key);
    });
  } catch (_) {}

  /* =====================================================================
     4. RUNTIME SPRINT, FAMILIAR CHORD LOOP & TWO-STAGE HINT STATE
     ===================================================================== */
  let activeMode = "daily";
  let dailyStep = 0;
  let dailyNotesSolved = 0;
  let dailyChordsSolved = 0;
  let dailyCompleted = [false, false, false];

  // Guided 15-Level Note-Recognition Path & Pause-Aware Daily Time Budget
  // 3 Focused Stages: 0 = Treble Notes (40%), 1 = Bass Notes (40%), 2 = Apply in Music (20%)
  let guidedStage = 0;
  let guidedStageStep = 0;
  let guidedPieceBarIdx = 0;
  let guidedPiecePass = 0;
  let guidedStageDone = [false, false, false, false, false, false, false, false];
  let guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
  let lastGuidedActivityTs = 0;
  const GUIDED_RH_GOAL = 16;
  const GUIDED_LH_GOAL = 16;
  const GUIDED_BOTH_WARMUP = 3;


  function formatClockMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function markGuidedActivity() {
    lastGuidedActivityTs = performance.now();
  }

  let notesSprintSolved = 0;
  let sprintCleanCount = 0;
  let sprintTotalCount = 0;
  let sprintBestStreak = 0;
  let sprintTimes = [];
  let guidedSingleNoteTimes = [];
  let sprintWeakMap = {};
  let customWeakPoolIds = null;

  let streak = 0;
  let recentTimes = [];
  let remediationQueue = [];
  let lastPickedPosId = null;

  let duelState = null;
  let hintStage = 0;
  let rxAns = null;        // the answer on view: what kind (study, miss, reveal, right, slow, missed), and what was heard instead
  let rxPlaying = "";      // "lesson" or "drill" while the staff is up, empty on the other pages
  let rxView = "today";
  let rxNextSay = "";      // a line to show with the next question
  let anchorGhost = null;
  let measureStepTimes = [];
  let promptAgainNoteIds = new Set();
  let promptAgainChordIds = new Set();

  let scaleMeasures = [];
  let scaleMeasureIdx = 0;
  let scaleCleanRun = true;
  let scaleRunStartTs = 0;
  let scaleRunNoteCount = 0;
  let lhBarIdx = 0;
  let pieceBarIdx = 0;
  let smoothChordStepIdx = 0;

  const PULSE_PRESETS = [
    { bpm: 0,  label: "Beat" },
    { bpm: 48, label: "48" },
    { bpm: 66, label: "66" },
    { bpm: 84, label: "84" }
  ];
  let pulsePresetIdx = 0;
  let pulseTimerId = null;
  let pulseBeatCounter = 0;
  let pulseCountInLeft = 0;
  let lastPulseTickTs = 0;

  let activeChordId = "C";
  let activeChordRep = 0;
  let activeChordInv = 0;
  let chordProgIdx = 0;
  let chordLockInQueue = null;
  let recentClickedChords = ["C", "G7"];

  let currentCols = [];
  let activeColIdx = 0;
  let promptStartTs = 0;
  let hadMissOnCol = false;
  let revealOpen = false;
  let ghostNote = null;
  let overlayState = null;
  let advancingTimer = null;

  function getCurrentGuidedSpec() {
    const idx = Math.max(0, Math.min(GUIDED_CURRICULUM_LEVELS.length - 1, (state.guidedLevel || 1) - 1));
    return GUIDED_CURRICULUM_LEVELS[idx];
  }

  // 1, 3, 7, and 14-day spaced skill refreshers across earlier completed Guided Levels
  function getDueGuidedRefresherPositions(clefFilter) {
    const nowMs = Date.now();
    const DAY_MS = 86400000;
    const checkpoints = [1, 3, 7, 14];
    const dueIds = [];
    for (const [lvlStr, meta] of Object.entries(state.guidedCompleted || {})) {
      const lvlNum = Number(lvlStr);
      if (!meta || !meta.doneAt || lvlNum >= state.guidedLevel) continue;
      const elapsedDays = (nowMs - meta.doneAt) / DAY_MS;
      const stageIdx = meta.refreshStage || 0;
      const targetDays = checkpoints[Math.min(checkpoints.length - 1, stageIdx)];
      if (elapsedDays >= targetDays) {
        const spec = GUIDED_CURRICULUM_LEVELS[lvlNum - 1];
        if (spec) {
          const src = clefFilter === "treble" ? spec.rhIds : (clefFilter === "bass" ? spec.lhIds : [...spec.rhIds, ...spec.lhIds]);
          src.forEach(id => { if (POS_BY_ID[id]) dueIds.push({ id, lvlNum }); });
        }
      }
    }
    return dueIds;
  }

  function getEffectiveSubmode() {
    if (duelState) return "duel";
    if (activeMode === "daily") {
      return guidedStage === 3 ? "daily_chords" : (guidedStage === 4 ? "daily_scale" : "daily_guided");
    }
    return activeMode;
  }


  function getCurrentKeySigId() {
    const sub = getEffectiveSubmode();
    if (sub === "daily_guided") {
      if (rxMemOn) return KEY_SIGS[rxMemKs] ? rxMemKs : "C";
      const gSpec = getCurrentGuidedSpec();
      if (guidedStage === 2 && guidedStageStep >= GUIDED_BOTH_WARMUP) {
        const mp = BEGINNER_PIECES[rxMusicPieceId(gSpec)];
        if (mp && KEY_SIGS[mp.ks]) return mp.ks;
      }
      return KEY_SIGS[gSpec.ks] ? gSpec.ks : "C";
    }
    if (sub === "daily_notes") return KEY_SIGS[state.dailyKey] ? state.dailyKey : "C";
    if (sub === "daily_scale") return SCALE_SPECS[rxScaleCfg().key].ks;
    if (sub === "daily_chords" || sub === "chords") return "C";
    if (sub === "scales") return SCALE_SPECS[state.scaleKey].ks;
    if (sub === "pieces") return (BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh).ks;
    if (sub === "lh") return LH_LOOPS[state.lhLoop].ks;
    return state.keySig;
  }

  /* =====================================================================
     LISTENING TO A PLAY-THROUGH
     Reflex records you playing a few bars straight through at your own speed, then checks the recording against the score. It
     knows which notes should sound and in what order, so it never has to transcribe the music blind. First it finds every attack
     and takes the sound just after each one apart into its peaks, keeping apart the ones that were not there just before. A key is
     as likely to have been struck as the share of its overtones that have a new peak within about a third of a half step, which
     tells it from the keys beside it. Then it follows the score through the attacks, trying every tempo, allowing for slow-downs,
     stops, notes left out and starting again, and keeps the reading that fits best. Then the report: right, wrong and missed notes,
     where the timing slipped against your own tempo, stops, steadiness, and whether the hands came in together.
     ===================================================================== */
  function rxLineListener(EAR) {
    function fft(re, im) {
      const n = re.length;
      for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
      }
      for (let len = 2; len <= n; len <<= 1) {
        const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (let i = 0; i < n; i += len) {
          let cr = 1, ci = 0;
          for (let k = 0; k < len / 2; k++) {
            const a = i + k, b = a + len / 2;
            const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
            re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
            const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
          }
        }
      }
    }
    function down2(x) {
      const y = new Float32Array(x.length >> 1);
      for (let i = 1; i < y.length; i++) y[i] = 0.25 * x[2 * i - 1] + 0.5 * x[2 * i] + 0.25 * x[2 * i + 1];
      return y;
    }
    // to 22,050 samples a second, whatever the microphone runs at, since that is what the judges below were trained on
    function even(x, sr) {
      while (sr > 40000) { x = down2(x); sr /= 2; }
      if (Math.abs(sr - 22050) < 1) return x;
      const r = sr / 22050, n = Math.floor((x.length - 3) / r), y = new Float32Array(Math.max(0, n));
      for (let i = 0; i < n; i++) { const p = i * r, k = Math.floor(p), f = p - k, a = x[k ? k - 1 : 0], b = x[k], c = x[k + 1], d = x[k + 2]; y[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
      return y;
    }
    function pct(arr, q) { const a = Array.from(arr).filter(v => v > 0).sort((p, r) => p - r); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0; }
    function fitLine(pts) {          // least squares t = a + p * beat
      const n = pts.length; if (n < 2) return null;
      let sb = 0, st = 0, sbb = 0, sbt = 0;
      pts.forEach(([b, t]) => { sb += b; st += t; sbb += b * b; sbt += b * t; });
      const den = n * sbb - sb * sb; if (Math.abs(den) < 1e-9) return null;
      const p = (n * sbt - sb * st) / den; return { p, a: (st - p * sb) / n };
    }

    /* ---- the attacks ----
       How much louder every band of the sound got in each hundredth of a second, on a log scale. A note's start stands out in it. */
    function attacks(x, sr, want) {
      const N = 2048, hop = Math.max(1, Math.round(sr * 0.01)), T = Math.floor((x.length - N) / hop) + 1; if (T < 20) return null;
      const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N), frames = [], energy = [];
      for (let t = 0; t < T; t++) {
        const s = t * hop; for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; }
        fft(re, im); const m = new Float32Array(N / 4); let sum = 0;
        for (let k = 2; k < N / 2; k += 2) { const v = Math.sqrt(re[k] * re[k] + im[k] * im[k]); m[k >> 1] = v; sum += v; }
        frames.push(m); energy.push(sum / (N / 4));
      }
      const floor = Math.max(1e-6, pct(energy, 0.1) * 4), F = new Float32Array(T); let last = null;
      for (let t = 0; t < T; t++) { const l = new Float32Array(N / 4); for (let k = 1; k < l.length; k++) l[k] = Math.log(1 + frames[t][k] / floor); if (last) { let s = 0; for (let k = 1; k < l.length; k++) { const d = l[k] - last[k]; if (d > 0) s += d; } F[t] = s; } last = l; }
      // even a still room rises a little in some band at every moment, so what is usual around a moment is taken off it
      { const raw = Float32Array.from(F), W = 45, l = Array.from(raw.subarray(0, Math.min(T, W))).sort((p, q) => p - q), at = (v) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] < v) a = m + 1; else b = m; } return a; };
        for (let t = 0; t < T; t++) { if (t + W < T) l.splice(at(raw[t + W]), 0, raw[t + W]); if (t - W - 1 >= 0) l.splice(at(raw[t - W - 1]), 1); F[t] = Math.max(0, raw[t] - 1.2 * l[l.length >> 1]); } }
      // how loud a note's start is here: the middle one of as many of the strongest rises as there are notes to hear, so that a slow line of few
      // notes is measured like a busy one and the room's own noise never passes for playing
      const top = []; for (let t = 1; t < T - 1; t++) if (F[t] > 0 && F[t] >= F[t - 1] && F[t] >= F[t + 1]) top.push([F[t], t]);
      top.sort((p, q) => q[0] - p[0]); const far = []; for (const [v, t] of top) { if (far.length >= want) break; if (!far.some(q => Math.abs(q[1] - t) < 6)) far.push([v, t]); }
      if (!far.length) return null;
      const scale = 0.9 * far[Math.min(far.length - 1, Math.floor((want - 1) / 2))][0], hits = [], weak = [];
      for (let t = 1; t < T - 1; t++) {
        const v = F[t] / scale; if (v < 0.05 || F[t] < F[t - 1] || F[t] < F[t + 1] || F[t] < (F[t - 2] || 0) || F[t] < (F[t + 2] || 0)) continue;
        const h = hits[hits.length - 1], at = (t * hop + N / 2) / sr; if (v < 0.2) { weak.push({ t: at, s: v }); continue; }
        if (h && t - h.f < 5) { if (v > h.s) { h.f = t; h.s = v; h.t = at; } } else hits.push({ f: t, t: at, s: Math.min(1.5, v) });
      }
      return { hits, weak, end: x.length / sr };
    }

    /* ---- which keys were struck ---- */
    const KN = 8192, kRe = new Float32Array(KN), kIm = new Float32Array(KN), kWin = {};
    function level(x, from, len) {
      const w = kWin[len] || (kWin[len] = Float32Array.from({ length: len }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / len)));
      kRe.fill(0); kIm.fill(0); for (let i = 0; i < len; i++) kRe[i] = (x[from + i] || 0) * w[i];
      fft(kRe, kIm); const m = new Float32Array(KN / 2), k = 2 / len; for (let i = 0; i < KN / 2; i++) m[i] = 20 * Math.log10(k * Math.sqrt(kRe[i] * kRe[i] + kIm[i] * kIm[i]) + 1e-9);
      return m;
    }
    // the peaks of the sound from t on, for as long as there is room before the next note, against the sound just before t
    function peaksAt(x, sr, t, room, from) {
      const len = Math.round(sr * Math.max(0.1, Math.min(0.34, room))), a = level(x, Math.max(0, Math.round((t + 0.02) * sr)), len), b = level(x, Math.max(0, Math.round(((from == null ? t : from) - 0.015) * sr) - len), len), hz = sr / KN, out = []; let top = -200;
      const lo = Math.round(60 / hz), hi = Math.min(KN / 2 - 3, Math.round(5200 / hz)); for (let i = lo; i < hi; i++) if (a[i] > top) top = a[i];
      const mid = Array.from(a.subarray(lo, hi)).sort((p, q) => p - q)[(hi - lo) >> 1], least = Math.max(top - 48, mid + 9);
      for (let i = lo; i < hi; i++) if (a[i] >= least && a[i] > a[i - 1] && a[i] >= a[i + 1]) {
        const d = 0.5 * (a[i - 1] - a[i + 1]) / (a[i - 1] - 2 * a[i] + a[i + 1] || 1e-9);
        out.push({ f: (i + d) * hz, e: Math.min(1, (a[i] - least + 4) / Math.max(12, top - least)), rise: a[i] - Math.max(b[i - 1], b[i], b[i + 1]) });
      }
      // the quiet between the peaks, in stretches of about 90 hertz
      const low = new Float32Array(KN / 64); for (let i = 0; i < low.length; i++) { const q = Array.from(a.subarray(i * 32, i * 32 + 32)).sort((p, r) => p - r); low[i] = q[9]; }
      return { out, a, b, top, low, hz, len: len / sr };
    }
    const stiff = (m) => 0.00022 * Math.pow(2, Math.max(0, m - 52) / 11);   // piano strings are stiff, so their overtones run a little sharp
    /* No key of a piano stands just where the rest does, least of all on one that nobody has tuned for years. OWN: how far each key stands from the others, in cents, as far as that
       is known from answers that were surely right. GIVE: how far it may well be from there. That is little where the key has been heard before or the keys agree with each other. */
    const OWN = new Float32Array(128), EACH = 9, GIVE = new Float32Array(128).fill(EACH), hears = (own, give) => { for (let m = 0; m < 128; m++) { OWN[m] = own ? own[m] || 0 : 0; GIVE[m] = give ? give[m] || EACH : EACH; } };
    const tone = (m, h, tune) => h * 440 * Math.pow(2, (m - 69 + (tune + OWN[m]) / 100) / 12) * Math.sqrt(1 + stiff(m) * h * h);
    /* The overtones of a key and how much of each is there. High keys have few that carry, so theirs count for less and less. A peak that rose only a
       little can be an old note swelling: that will do for the key that was asked for, and not for one that wasn't (strict). rung: the key was
       sounding already, so what is left of it counts for something. up to 16 overtones when they are only there to be set aside. */
    function parts(peaks, m, tune, rung, strict, up) {
      const out = [], fall = 0.5 + 0.9 * Math.max(0, Math.min(1, (m - 56) / 28));
      for (let h = 1; h <= (up || 8); h++) {
        const f = tone(m, h, tune); if (f > 4800) break; if (f < 70) continue;
        let got = 0; const tol = Math.max(f * 0.019, 2.4);
        if (!up) for (const p of peaks) { const d = Math.abs(p.f - f); if (d < tol) got = Math.max(got, p.e * (1 - 0.35 * d / tol) * (strict ? p.rise > 8 ? 1 : p.rise > 3 ? 0.15 + 0.17 * (p.rise - 3) : 0.05 : p.rise > 3 ? 1 : p.rise > 0 ? 0.55 : rung ? 0.45 : 0.12)); }
        out.push({ f, w: (f < 150 ? 0.45 : 1) / Math.pow(h, fall), got });
      }
      return out;
    }
    // how much of a key is there, leaving out the overtones it has in common with others: [share, how much that rests on]
    const share = (l, skip) => { let a = 0, w = 0; l.forEach(p => { if (skip && skip.some(q => Math.abs(q.f - p.f) < Math.max(p.f * 0.02, 3))) return; a += p.got * p.w; w += p.w; }); return [w > 0 ? a / w : 0, w]; };
    /* The key asked for against each it could be mistaken for, on the overtones the two don't share. An octave below has all of its overtones and
       more, an octave above has only some of them, so each of those is judged by what sets it apart. near: keys known to sound just after.
       ring: keys struck in the last few seconds. Their overtones swell and fade as they die away, which can look like an octave below. */
    function tell(peaks, m, others, tune, was, far, near, ring) {
      const all16 = (q) => parts(peaks, q, tune, false, false, 16), rest = others.flatMap(all16), mine = rest.concat(all16(m)), own = parts(peaks, m, tune, was.has(m)), [v, vw] = share(own, rest), full = own.reduce((a, p) => a + p.w, 0), low = mine.concat(ring.filter(q => q !== m).flatMap(all16)); let best = null;
      for (let k = m - 12; k <= m + 12; k++) {
        if (k === m || (Math.abs(k - m) > far && Math.abs(k - m) < 12) || others.includes(k) || near.includes(k) || (k === m - 12 && was.has(k)) || k < 21 || k > 108) continue;
        const its = parts(peaks, k, tune, false, true), [a, aw] = share(own, rest.concat(all16(k))), [b, bw] = share(its, mine), [all] = share(its, rest), [still, sw] = k === m - 12 ? share(its, low) : [0, 0];
        const alone = !others.length, off = k - m;     // inside a chord, its neighbours cover much of what would give an octave away, so be surer there
        const beats = off === -12 ? (alone ? b >= 0.36 && bw > 0.6 : b >= 0.6 && bw > 0.5) && (sw > 0.5 ? still >= 0.36 : b >= 0.7)   // still: without what may only be ringing on
          : off === 12 ? a < Math.min(0.2, 0.3 * all) && all >= 0.42 && (alone || aw > 0.9)
          : aw < 0.3 ? b >= 0.36 && bw > 0.6 : bw < 0.3 ? a < Math.min(0.2, 0.3 * all) && all >= 0.42 : b >= 0.3 && b > 1.45 * a + 0.06;
        if (beats && (!best || all > best.all)) best = { k, all, b };
      }
      // hidden: most of it, or the two lowest overtones, which carry most of the sound, belong to other notes of the moment as well
      return { v, best, hid: vw < 0.42 * full || (own.length > 2 && share(own.slice(0, 2), rest)[1] === 0) };
    }


    /* A closer look at one key: for each of its first eight overtones how loud it is, how much louder than just before, how far it stands out
       of what lies around it, and whether there is a real peak there. */
    function seen(h, m, tune) {
      if (!h.see || h.see.tune !== tune) h.see = { tune, by: new Map() };
      const id = m + 1000 * Math.round(OWN[m] * 4); let r = h.see.by.get(id); if (r) return r; r = [];
      for (let q = 1; q <= 10; q++) {
        const f = tone(m, q, tune); if (f > 4900) break;
        const tol = Math.max(f * 0.017, 2.4), c = f / h.hz, lo = Math.max(2, Math.floor((f - tol) / h.hz)), hi = Math.min(KN / 2 - 3, Math.ceil((f + tol) / h.hz)); let i = lo; for (let j = lo; j <= hi; j++) if (h.a[j] > h.a[i]) i = j;
        let pk = 0; if (h.a[i] > h.a[i - 1] && h.a[i] >= h.a[i + 1]) { const d = 0.5 * (h.a[i - 1] - h.a[i + 1]) / (h.a[i - 1] - 2 * h.a[i] + h.a[i + 1] || 1e-9); pk = Math.max(0, 1 - 0.6 * Math.abs(i + d - c) * h.hz / tol); }
        const z = i / 32 - 0.5, y = Math.max(0, Math.floor(z)), w = Math.max(0, Math.min(1, z - y)), low = h.low[y] * (1 - w) + h.low[Math.min(h.low.length - 1, y + 1)] * w;
        r.push({ f, l: h.a[i] - h.top, up: h.a[i] - Math.max(h.b[i - 1], h.b[i], h.b[i + 1]), out: h.a[i] - low, pk });
      }
      h.see.by.set(id, r); return r;
    }
    const lie = (f, l) => { let c = 0; for (const q of l) { const d = 1 - Math.abs(q - f) / Math.max(f * 0.02, 3); if (d > c) c = d; } return c; };   // 1: right on one of these, 0: clear of them all
    const tones16 = (m, tune) => { const l = []; for (let q = 1; q <= 16; q++) l.push(tone(m, q, tune)); return l; };
    /* Everything that bears on whether key k was struck rather than m, in numbers from about -1 to 1. others: the other keys of the moment.
       ring: keys struck in the last few seconds; was: keys of the moment just before. */
    function clues(h, m, k, others, tune, was, ring) {
      const T = (q) => tones16(q, tune), oth = others.map(T), all = oth.flat(), rg = ring.filter(q => q !== m && !others.includes(q)).flatMap(T), v = [];
      const one = (x, y) => {
        const s = seen(h, x, tune), yt = y == null ? [] : T(y);
        for (let q = 0; q < 8; q++) {
          const p = s[q]; if (!p) { v.push(0, 0, 0, 0, 1, 1, 1, 0); continue; }
          const so = lie(p.f, all); let ex = 0;
          // on an overtone of another key: how far it stands above that key's overtones on either side
          if (so > 0.3) { let near = 1e9; others.forEach((o, z) => { oth[z].forEach((f, n) => { const d = Math.abs(f - p.f); if (d < near) { near = d; const u = seen(h, o, tune), a = u[n - 1], b = u[n + 1]; ex = a && b ? p.l - (a.l + b.l) / 2 : a || b ? p.l - (a || b).l : 0; } }); }); }
          v.push(Math.max(0, Math.min(1.2, (p.l + 55) / 50)), Math.max(-0.6, Math.min(1.4, p.up / 20)), Math.max(0, Math.min(1.2, p.out / 40)), p.pk, so, yt.length ? lie(p.f, yt) : 0, lie(p.f, rg), Math.max(-1.2, Math.min(1.2, ex / 20)));
        }
      };
      one(m, k); if (k != null) one(k, m);
      v.push((m - 60) / 24, others.length / 4, h.len / 0.34, was.has(m) ? 1 : 0, ring.includes(m) ? 1 : 0, h.s);
      if (k != null) v.push((k - m) / 12, k === m + 12 ? 1 : 0, k === m - 12 ? 1 : 0, Math.abs(k - m) < 3 ? 1 : 0, was.has(k) ? 1 : 0, ring.includes(k) ? 1 : 0);
      return v;
    }

    // how far from 440 a piano stands, before anything is known of what was played: where the peaks lie between the keys
    function offGrid(hits) {
      let x = 0, y = 0, w = 0; hits.forEach(h => h.pk.forEach(p => { if (p.rise <= 3 || p.f < 95 || p.f > 1400) return; const a = 2 * Math.PI * 12 * Math.log2(p.f / 440); x += p.e * Math.cos(a); y += p.e * Math.sin(a); w += p.e; }));
      return w ? { cents: Math.atan2(y, x) * 50 / Math.PI, sure: Math.hypot(x, y) / w, w } : { cents: 0, sure: 0, w: 0 };
    }
    /* Two small networks weigh those clues. pair: was k struck rather than m? there: was this key struck at all? Both give odds, as a logarithm:
       above 0 is likelier than not. Each is the average of three, trained on recordings of twenty pianos played with known slips, in many rooms
       and through many microphones, with knocks, spoken words and the noises of a house among them. */
    const EARS = {}; Object.keys(EAR || {}).forEach(k => { EARS[k] = EAR[k].map(net => net.map(([n, m, s, w]) => { const by = (t) => { const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }, sc = new Float32Array(by(s)), q = new Int16Array(by(w)), W = new Float32Array(q.length); for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) W[i * m + j] = q[i * m + j] * sc[i]; return { n, m, W, y: new Float32Array(m) }; })); });
    // hopeless: below this the first of them is enough, and the others are spared the work
    function weighUp(nets, v, hopeless) {
      let sum = 0; for (const net of nets) {
        let x = v; for (let l = 0; l < net.length; l++) { const { n, m, W, y } = net[l]; for (let j = 0; j < m; j++) y[j] = W[n * m + j]; for (let i = 0; i < n; i++) { const a = x[i]; if (a) for (let j = 0, o = i * m; j < m; j++) y[j] += a * W[o + j]; } if (l < net.length - 1) for (let j = 0; j < m; j++) if (y[j] < 0) y[j] = 0; x = y; }
        if (net === nets[0] && x[0] < hopeless) return x[0]; sum += x[0];
      }
      return sum / nets.length;
    }
    /* How an attack goes on. A string starts at once, stays on its pitch and dies away slowly. A knock is gone in a moment, and a voice swells and
       slides. So besides the one long look at which overtones are there, each attack gets six short ones: one just before it, and the rest over the
       third of a second after it, as far as there is room before the next. */
    const SN = 2048, SAT = [-0.11, 0.005, 0.065, 0.125, 0.195, 0.265], sRe = new Float32Array(SN), sIm = new Float32Array(SN), sWin = Float32Array.from({ length: SN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / SN)), BANDS = [90, 300, 900, 2500, 6000];
    function looks(x, sr, t, room) {
      const hz = sr / SN;
      return SAT.map((s, n) => {
        const a = Math.round((t + s) * sr); if (n > 1 && (s + SN / sr > room + 0.03 || a + SN > x.length)) return null;
        for (let i = 0; i < SN; i++) { sRe[i] = (x[a + i] || 0) * sWin[i]; sIm[i] = 0; } fft(sRe, sIm);
        const m = new Float32Array(SN / 2), e = [0, 0, 0, 0], g = (4 / SN) * (4 / SN); let b = 0;
        for (let i = 1; i < SN / 2; i++) { const p = g * (sRe[i] * sRe[i] + sIm[i] * sIm[i]) + 1e-14; m[i] = 10 * Math.log10(p); while (b < 4 && i * hz >= BANDS[b + 1]) b++; if (b < 4 && i * hz >= BANDS[b]) e[b] += p; }
        const all = e[0] + e[1] + e[2] + e[3]; return { m, e: e.map(v => 10 * Math.log10(v + 1e-13)), all: 10 * Math.log10(all + 1e-13), hz };
      });
    }
    // the loudest point of a look near this pitch, and where exactly it lies
    function spot(k, f) { const c = f / k.hz, r = Math.max(0.7, c * 0.012), lo = Math.max(2, Math.floor(c - r)), hi = Math.min(k.m.length - 2, Math.ceil(c + r)), m = k.m; let i = lo; for (let j = lo; j <= hi; j++) if (m[j] > m[i]) i = j; const d = m[i - 1] - 2 * m[i] + m[i + 1]; return [m[i], i + (d < 0 ? Math.max(-0.6, Math.min(0.6, 0.5 * (m[i - 1] - m[i + 1]) / d)) : 0)]; }
    const cut = (v, a, b) => v < a ? a : v > b ? b : v;
    // of each of a key's first eight overtones: how fast it came, how it went on, and whether it stayed where it was
    function course(h, m, tune) {
      if (!h.crs || h.crs.tune !== tune) h.crs = { tune, by: new Map() }; const id = m + 1000 * Math.round(OWN[m] * 4); let r = h.crs.by.get(id); if (r) return r; r = [];
      const k = h.lk, mid = k[3] || k[2], last = k[5] || k[4] || (k[3] ? k[3] : k[2]);
      for (let q = 1; q <= 8; q++) {
        const f = tone(m, q, tune); if (f > 5200) { r.push(0, 0, 0, 0); continue; } const [l0] = spot(k[0], f), [l1, p1] = spot(k[1], f);
        if (!mid) { r.push(cut((l1 - l0) / 30, -0.4, 1.3), 0, 0, 0); continue; } const [l2, p2] = spot(mid, f), [l3, p3] = last === mid ? [l2, p2] : spot(last, f);
        r.push(cut((l1 - l0) / 30, -0.4, 1.3), cut((l2 - l1) / 20, -1.5, 0.7), cut((l3 - l2) / 20, -1.5, 0.7), cut(Math.abs((last === mid ? p2 : p3) - p1), 0, 1.5));
      }
      h.crs.by.set(id, r); return r;
    }
    /* Everything that bears on whether key m was struck at attack h, beside the others of the moment. still: how loud the room is when nobody plays; usual: how
       loud a key is as a rule here, or null while that isn't known. */
    function signs(h, m, others, tune, was, ring, still, usual) {
      const v = clues(h, m, null, others, tune, was, ring), k = h.lk, a = k[1], b = k[3] || k[2], c = k[5] || k[4], own = tones16(m, tune).concat(...others.map(o => tones16(o, tune))), old = ring.filter(q => q !== m && !others.includes(q)).flatMap(q => tones16(q, tune));
      for (const z of course(h, m, tune)) v.push(z);
      let all = 0, got = 0, rung = 0, left = 0; h.pk.forEach(p => { if (p.rise <= 3) return; all += p.e; if (lie(p.f, own) > 0) got += p.e; else if (lie(p.f, old) > 0) rung += p.e; else if (p.e > left) left = p.e; });
      v.push(cut((a.all - still) / 50, -0.2, 1.4), cut((a.all - k[0].all) / 30, -0.4, 1.4), usual == null ? 0 : cut((a.all - usual) / 20, -2, 1), usual == null ? 1 : 0, all ? got / all : 0, all ? rung / all : 0, left, b ? 1 : 0, c ? 1 : 0);
      for (let n = 0; n < 4; n++) v.push(cut((a.e[n] - k[0].e[n]) / 30, -0.4, 1.4), b ? cut((b.e[n] - a.e[n]) / 20, -2, 0.7) : 0, b && c ? cut((c.e[n] - b.e[n]) / 20, -2, 0.7) : 0);
      return v;
    }
    // was key k struck rather than m? both of them, side by side
    function rather(h, m, k, others, tune, was, ring, still, usual) {
      const v = clues(h, m, k, others, tune, was, ring), l = h.lk, a = l[1], b = l[3] || l[2], c = l[5] || l[4], om = tones16(m, tune), ok = tones16(k, tune), rest = others.flatMap(o => tones16(o, tune)); for (const z of course(h, m, tune)) v.push(z); for (const z of course(h, k, tune)) v.push(z);
      // of what is new, how much only the one explains, how much only the other, how much both, how much the rest of the chord, and what is left
      const w = [0, 0, 0, 0, 0]; let all = 0; h.pk.forEach(p => { if (p.rise <= 3) return; all += p.e; const x = lie(p.f, om) > 0, y = lie(p.f, ok) > 0; w[x && y ? 2 : x ? 0 : y ? 1 : lie(p.f, rest) > 0 ? 3 : 4] += p.e; }); for (const z of w) v.push(all ? z / all : 0);
      v.push(cut((a.all - still) / 50, -0.2, 1.4), cut((a.all - l[0].all) / 30, -0.4, 1.4), usual == null ? 0 : cut((a.all - usual) / 20, -2, 1), b ? 1 : 0, c ? 1 : 0); return v;
    }
    // the two questions, in odds: was m struck here beside the others, and was k struck rather than m
    const struck0 = (h, m, others, tune, was, ring) => weighUp(EARS.there, signs(h, m, others, tune, was, ring, h.still, h.usual), -12);
    /* Where a key's own overtones really lie at an attack, against where they ought to, in cents: the middle of what the first five of them say, leaving out those it shares with the
       other keys of the moment. 0 where they don't agree. */
    function lean(h, m, others, tune) {
      const all = others.length ? others.flatMap(q => tones16(q, tune)) : [], l = [], reach = Math.min(65, Math.max(m < 45 ? 30 : 48, 4 * GIVE[m])); let sum = 0;
      for (let q = 1; q <= 5; q++) {
        const f = tone(m, q, tune); if (f > 4800) break; if (f < 70 || (all.length && lie(f, all) > 0.2)) continue;
        let b = null; for (const p of h.pk) { if (p.rise <= 3) continue; const d = 1200 * Math.log2(p.f / f); if (Math.abs(d) <= reach && (!b || p.e > b.e)) b = { d, e: p.e }; }
        if (b) { const w = b.e / Math.sqrt(q); l.push([b.d, w]); sum += w; }
      }
      if (sum < 0.5) return 0; l.sort((a, b) => a[0] - b[0]); let run = 0, by = 0, same = 0; for (const [d, w] of l) { run += w; if (run >= sum / 2) { by = d; break; } }
      for (const [d, w] of l) if (Math.abs(d - by) < 9) same += w; return same > 0.6 * sum ? by : 0;
    }
    const standsBy = (h, m, others, tune) => { const d = lean(h, m, others, tune); if (d) return d; const f = tone(m, 1, tune), g = tone(m, 2, tune); return h.pk.some(p => p.rise > 3 && p.e > 0.4 && (Math.abs(1200 * Math.log2(p.f / f)) < 3 || Math.abs(1200 * Math.log2(p.f / g)) < 3)) ? 0 : null; };   // null where there is nothing to go by
    // the same with key m taken to stand d cents further off than is known
    const leaning = (m, d, f) => { const was = OWN[m]; OWN[m] = was + d; try { return f(); } finally { OWN[m] = was; } };
    // what leaning costs, in odds: the more, the less this key was to be expected there. Never more than five, since it may be another piano than the last time
    const cost = (m, d) => Math.min(5, d * d / (2 * GIVE[m] * GIVE[m]));
    const struck = (h, m, others, tune, was, ring) => { const y = struck0(h, m, others, tune, was, ring); if (y > 2) return y; const d = lean(h, m, others, tune); return Math.abs(d) < 6 ? y : Math.max(y, leaning(m, d, () => struck0(h, m, others, tune, was, ring)) - cost(m, d)); };
    const swapped = (h, m, k, others, tune, was, ring) => weighUp(EARS.pair, rather(h, m, k, others, tune, was, ring, h.still, h.usual), -9);
    const SURE = { wrong: 0.5, more: 5, none: -2.5, key: 1.5 };   // where a verdict is drawn, in the odds above. none: below this an attack was no key at all. key: above it, it surely was one
    /* The two odds together, for a key that was asked for: above 0 it was struck, and the higher the surer. A key can be faint in its chord and yet have
       no likelier one in its place, or clear and yet have a neighbour that is clearer, so neither odds alone says enough. Drawn so, on pianos the networks
       never heard, about one right note in a thousand is called wrong and one wrong one in a hundred is let by. A key left out has nothing in its place,
       and shows only by not being there: less surely when most of its sound would be the other keys' too. */
    const held = (d) => Math.min((2 - Math.max(d.z, -6) + 0.7 * cut(d.y, -8, 4)) / 2, d.y + (d.hid ? 6.5 : 5));
    const other = (d) => held(d) < 0 && d.z > -1;   // another key in its place
    /* One key of a chord may be faint. But where none of its keys was surely struck, or most of them weren't, it isn't that chord, however little else there is to take it for:
       it is a word or a knock, or the chord before it ringing on. l: what is known of its keys, without those that may only have been held down. Comes back with the most that can be said for it. */
    const whole = (l) => { if (!l.length) return 9; const y = l.map(d => cut(d.y, -6, 6)), top = Math.max(...y), mid = y.reduce((a, v) => a + v, 0) / y.length; return Math.min(top < 0 ? top : 9, l.length > 2 && mid < 0.5 ? mid - 0.5 : 9); };
    // the key asked for at this attack: how likely it was struck, and the likeliest other key in its place
    function doubt0(h, m, others, tune, was, ring, skip) {
      let best = null; for (let k = m - 12; k <= m + 12; k++) { if (k === m || k < 28 || k > 104 || others.includes(k) || (skip && skip(k))) continue; const z = swapped(h, m, k, others, tune, was, ring); if (!best || z > best.z) best = { k, z }; }
      return { m, z: best ? best.z : -20, k: best ? best.k : null, y: struck0(h, m, others, tune, was, ring), hid: hidden(m, others, tune) };
    }
    // where that leaves a doubt, the key is given the chance to stand a little off the rest
    function doubt(h, m, others, tune, was, ring, skip) {
      const a = doubt0(h, m, others, tune, was, ring, skip); if (held(a) > 1 && a.y > 0) return a; const d = lean(h, m, others, tune); if (Math.abs(d) < 6) return a;
      const b = leaning(m, d, () => doubt0(h, m, others, tune, was, ring, skip)); b.y -= cost(m, d); b.z += cost(m, d); return held(b) > held(a) || (b.y > 0 && held(b) > 1) ? b : a;
    }
    // hidden: most of what a key would sound like belongs to the other keys as well
    function hidden(m, others, tune) { const all = others.flatMap(q => tones16(q, tune)); let own = 0, sum = 0; for (let q = 1; q <= 6; q++) { const f = tone(m, q, tune), w = (f < 150 ? 0.4 : 1) / q; if (f > 4800) break; sum += w; if (lie(f, all) < 0.3) own += w; } return own < 0.42 * sum; }

    // everything there is to see around one attack
    function near(h, x, sr, room, still, usual) { Object.assign(h, { see: null, crs: null, still, usual }, peaksAt(x, sr, h.t, room)); h.pk = h.out; h.lk = looks(x, sr, h.t, room); return h; }
    // how loud it is here when nothing is played: the quietest tenth of the recording
    function quiet(x) { const l = []; for (let i = 0; i + 1024 <= x.length; i += 1024) { let s = 0; for (let j = i; j < i + 1024; j++) s += x[j] * x[j]; l.push(10 * Math.log10(s / 1024 + 1e-13)); } l.sort((p, q) => p - q); return l.length ? l[Math.floor(l.length * 0.1)] : -70; }

    /* A row: notes or chords one after another, at no set speed. cols: [{ notes, any, bass }]; any: in any octave and position, bass: with the
       first note at the bottom. Each column is given the attack that fits it best, or, for a chord found a key at a time, the few attacks it took.
       An attack left over is a try that was put right, a key struck twice, or a noise. Going on after a wrong key costs less than leaving a
       column out, and that less than leaving attacks unexplained, so one key alone never makes it jump ahead.
       A knock, a word or a chair is no key, and is set aside first. open: the first column is only the place to begin, and is on view, so whatever
       was touched before it counts for nothing. still, usual: how loud the room and the playing are, when that is known.
       Comes back with what was played at each column, and which column was reached. */
    function row(x, sr, cols, opt) {
      x = even(x, sr); sr = 22050; hears(opt && opt.own, opt && opt.give);
      const N = cols.length, want = Math.max(2, Math.min(N + 2, (opt && opt.count) || N)), hint = (opt && opt.on) || [], heard = attacks(x, sr, want) || (hint.length ? { hits: [], weak: [], end: x.length / sr } : null), none = { at: -1, cols: [], hits: 0, tune: (opt && opt.tune) || 0 };
      if (!heard) return none;
      hint.forEach(t => { if (heard.end - t < 0.41 || heard.hits.some(h => Math.abs(h.t - t) < 0.13)) return; const at = moment(x, sr, t - 0.12, t + 0.04); if (at == null || heard.hits.some(h => Math.abs(h.t - at) < 0.1)) return; heard.weak = heard.weak.filter(w => Math.abs(w.t - at) > 0.1); heard.weak.push({ t: at, s: 0.3, told: true }); });
      if (!heard.hits.length) { heard.hits = heard.weak.filter(w => w.told).sort((p, q) => p.t - q.t); heard.weak = []; }
      const all = heard.hits, hits = all.filter((h, j) => heard.end - h.t > 0.37 || (all[j + 1] && all[j + 1].t - h.t > 0.12)), room = (j) => { let k = j + 1; while (all[k] && all[k].t - all[j].t < 0.17) k++; return Math.min(all[k] ? all[k].t - all[j].t : 0.6, heard.end - all[j].t - 0.01) - 0.02; }, room2 = (h) => room(all.indexOf(h)), pc = (m) => ((m % 12) + 12) % 12, clip = (v, a, b) => Math.max(a, Math.min(b, v)), open = !!(opt && opt.open), bottom = Math.min(33, ...cols.flatMap(c => c.notes)); let H = hits.length; if (!H) return none;   // a key only just struck waits for the next look
      const still = opt && opt.still != null ? opt.still : quiet(x), usual = opt && opt.usual != null ? opt.usual : null; hits.forEach((h, j) => { near(h, x, sr, room(j), still, usual); });
      const loud = hits.map(h => Math.min(1, h.s / 0.55)), end = heard.end;
      // the ways a chord can lie under a hand
      const ways = cols.map(c => {
        const own = c.notes.slice().sort((p, q) => p - q); if (!c.any) return [own];
        const p = c.notes.map(pc), out = []; if (p.length === 1) { for (let m = 36 + p[0]; m <= 96; m += 12) out.push([m]); return out; }
        for (let r = 0; r < (c.bass ? 1 : p.length); r++) for (let lo = 36 + p[r]; lo <= 86; lo += 12) { let m = lo; const l = [m]; for (let q = 1; q < p.length; q++) { do m++; while (pc(m) !== p[(r + q) % p.length]); l.push(m); } out.push(l); }
        return out;
      });
      let tune = 0;
      const own = new Map();   // a key at a look: how much of it is there, and which of the new peaks it explains
      const key = (h, m) => {
        const id = h.id * 128 + m; let r = own.get(id); if (r) return r;
        const l = parts(h.pk, m, tune, true), mine = []; h.pk.forEach((p, i) => { if (p.rise <= 3) return; for (let q = 1; q <= 14; q++) { const f = tone(m, q, tune); if (f > p.f * 1.04) break; if (Math.abs(f - p.f) < Math.max(f * 0.02, 2.6)) { mine.push(i); break; } } });
        r = { v: share(l)[0], own: mine }; own.set(id, r); return r;
      };
      let ids = 0; hits.forEach(h => { h.id = ids++; });
      const fits = (h, keys) => { const l = keys.map(m => key(h, m)), rec = l.reduce((a, q) => a + q.v, 0) / l.length, set = new Set(l.flatMap(q => q.own)); let all = 0, got = 0; h.pk.forEach((p, i) => { if (p.rise <= 3) return; all += p.e; if (set.has(i)) got += p.e; }); return { f: 0.7 * rec + 0.3 * (all ? got / all : 0), pre: all ? got / all : 0 }; };
      const best = (i, h) => { let w = null; ways[i].forEach(k => { const q = fits(h, k); if (!w || q.f > w.f) w = Object.assign(q, { keys: k }); }); return w; };
      let before = []; const prevOf = (j) => { let k = j - 1; while (k >= 0 && hits[j].t - hits[k].t < 0.12) k--; return k; };
      // the keys most likely sounding at each attack, and how well they fit if the piano stands this far from 440
      const retune = (t) => { tune = t; own.clear(); let sum = 0; before = hits.map((h, j) => { let b = null; cols.forEach((c, i) => { const w = best(i, h); if (!b || w.f > b.f) b = w; }); sum += b.f * loud[j]; return b.keys; }); return sum; };
      {
        const told = opt && opt.tune != null;
        if (told) retune(opt.tune); else { const g = offGrid(hits), l = g.sure > 0.4 ? [0, g.cents] : [0]; if (hits.length > 3) l.push(24, -24, 42, -42); let top = null; l.forEach(t => { const f = retune(t) * (g.sure > 0.4 && Math.abs(t - g.cents) > 18 && Math.abs(t - g.cents) < 82 ? 0.75 : 1); if (!top || f > top.f * 1.02) top = { t, f }; }); retune(top.t);
}
        /* That goes by the notes that are asked for, and a wrong key or a word among them can make any tuning look right. So it is held against the likelier
           ones: the right one is that at which something here is most surely a key, whichever. */
        if (!told || !hits.some((h, j) => h.s > 0.4 && fits(h, before[j]).f > 0.62)) {
          const l = hits.slice().sort((p, q) => q.s - p.s).slice(0, 5), was = tune; let best = null;
          [was, 0, ...l.map(h => offGrid([h])).filter(q => q.sure > 0.4).map(q => q.cents)].filter((t, i, l) => l.findIndex(q => Math.abs(q - t) < 5) === i).forEach((t, i) => {
            const ys = l.map(h => { let y = -6; for (let m = bottom; m <= 98; m++) if (share(parts(h.pk, m, t, false))[0] >= 0.3) y = Math.max(y, struck(h, m, [], t, new Set(), [])); return Math.min(y, 8); }).sort((p, q) => q - p), s = ys[0] + 0.5 * (ys[1] || 0) - (told ? (i ? 2 : 0) : Math.abs(t) / 20); if (!best || s > best.s + 0.3) best = { t, s }; });
          if (best.t !== was) retune(best.t);
        }
        // then finely, by the overtones that are nearly where they should be; and what it was told is held against them too
        for (let pass = 0; pass < (told ? 1 : 2); pass++) {
          const off = []; hits.forEach((h, j) => { const b = before[j]; if (fits(h, b).f < 0.4) return; b.forEach(m => { for (let q = 1; q <= 3; q++) { const f = tone(m, q, tune); if (f < 150) continue; const p = h.pk.filter(p => p.rise > 3 && Math.abs(1200 * Math.log2(p.f / f)) < 40).sort((a, b) => b.e - a.e)[0]; if (p) off.push(1200 * Math.log2(p.f / f)); } }); });
          off.sort((a, b) => a - b); const by = off.length > 5 ? off[off.length >> 1] : 0; if (Math.abs(by) < (told ? 9 : 5)) break; retune(cut(tune + by, -OFF, OFF));
        }
      }
      // each attack as the likeliest key it could be. What is no key at all goes, and then the ones before it have more room to be heard in
      const rings = (j) => { const l = []; for (let k = j - 1; k >= 0 && hits[j].t - hits[k].t < 3; k--) if (hits[j].t - hits[k].t > 0.12) l.push(...before[k]); return [...new Set(l)]; };
      hits.forEach((h, j) => {
        const p = prevOf(j), was = new Set(p >= 0 ? before[p] : []), ring = rings(j), b = before[j]; let y = -12, top = null; const ask = (m, oth) => { const v = struck(h, m, oth, tune, was, ring); if (v > y) { y = v; top = m; } };
        for (let m = bottom; m <= 98; m++) if (b.includes(m) || key(h, m).v >= 0.3) ask(m, []);
        if (b.length > 1) b.forEach(m => ask(m, b.filter(q => q !== m))); h.key = y; h.top1 = top;
      });
      // nor is one that only runs into the next: a rustle just before a key goes down is judged by the sound of that key
      for (let j = H - 1; j >= 0; j--) if (hits[j].key < SURE.none || (hits[j + 1] && hits[j + 1].t - hits[j].t < 0.2 && hits[j].top1 === hits[j + 1].top1 && hits[j + 1].key > 0 && hits[j + 1].key > hits[j].key)) { all.splice(all.indexOf(hits[j]), 1); hits.splice(j, 1); before.splice(j, 1); loud.splice(j, 1); }
      H = hits.length;
      hits.forEach((h, j) => { const more = Math.min(room2(h), 0.6); if (h.len < 0.3 && more > h.len + 0.05) { near(h, x, sr, more, still, usual); h.id = ids++; } loud[j] *= clip((h.key + 2) / 3, 0.15, 1); });
      // a soft key pressed into the sound of the last hardly shows as an attack. Where one shows faintly, and keys of this row were surely struck there, it counts
      heard.weak.filter(w => w.s > 0.06 && heard.end - w.t > 0.37 && !all.some(h => Math.abs(h.t - w.t) < 0.13)).sort((p, q) => q.s - p.s).slice(0, 8).forEach(w => {
        const after = hits.find(h => h.t > w.t), last = hits.filter(h => h.t < w.t - 0.12).pop(), j = after ? hits.indexOf(after) : H; near(w, x, sr, Math.min(after ? after.t - w.t : 0.6, heard.end - w.t - 0.01) - 0.02, still, usual); w.id = ids++; if (w.len < 0.1) return;
        const was = new Set(last ? before[hits.indexOf(last)] : []), ring = [...new Set(hits.flatMap((h, k) => h.t < w.t - 0.12 && w.t - h.t < 3 ? before[k] : []))]; let top = null; cols.forEach((c, i) => { const b = best(i, w); if (!top || b.f > top.f) top = b; }); const own = top.f >= 0.4 && !top.keys.every(m => was.has(m)); let y = own ? Math.min(...top.keys.map(m => struck(w, m, top.keys.filter(q => q !== m), tune, was, ring))) : -9, top1 = top.keys[0];
        if (y < 2 && N < 3) for (let m = bottom; m <= 98; m++) if (!was.has(m) && key(w, m).v >= 0.3) { const v = struck(w, m, [], tune, was, ring) - 1; if (v > y) { y = v; top1 = m; } }   // on its own, a wrong key as well
        if (y < 2) return; Object.assign(w, { key: y, top1, s: Math.max(w.s, 0.4) }); hits.splice(j, 0, w); before.splice(j, 0, top.keys); loud.splice(j, 0, 0.7); all.push(w); all.sort((p, q) => p.t - q.t); H = hits.length;
      });
      if (!H) return Object.assign(none, { tune, noise: true });
      const sure = (h) => h.key > SURE.key && (usual == null || h.lk[1].all > usual - 18);   // a key, and one that was meant: a brushed one is far softer than the rest
      // the same key sounding again: a string swelling, or a key that bounced. Leaving it out costs little, and taking it for a slip costs more
      const echoes = hits.map((h, j) => j > 0 && h.t - hits[j - 1].t < 2.5 && before[j].join() === before[j - 1].join() && hits[j - 1].key > 0 && fits(h, before[j]).f > 0.45);
      const ringOf = (j) => { const l = []; for (let k = j - 1; k >= 0 && hits[j].t - hits[k].t < 3; k--) if (hits[j].t - hits[k].t > 0.12) l.push(...before[k]); return [...new Set(l)]; };
      // at an attack that brought part of a chord: which of its keys, and any other key, surely struck, that is none of them
      const strays = new Map(), stray = (j, keys, any) => {
        const id = j + "|" + keys.join(); let r = strays.get(id); if (r) return r;
        const h = hits[j], p = prevOf(j), was = new Set(p >= 0 ? before[p] : []), ring = ringOf(j), has = new Set(keys.map(pc)), on = keys.filter(m => struck(h, m, keys.filter(q => q !== m), tune, was, ring) > 0); let k = null;
        for (let q = Math.max(28, keys[0] - 5); q <= keys[keys.length - 1] + 5; q++) { if (keys.includes(q) || (any && has.has(pc(q))) || on.some(m => [12, 19, 24].includes(q - m))) continue; const y = struck(h, q, on, tune, was, ring); if (y > 3 && (!k || y > k.y)) k = { q, y }; }
        // or one that stands where one of its keys should
        if (!k) keys.forEach(m => { const oth = on.filter(o => o !== m), d = doubt(h, m, oth, tune, was, ring, (q) => keys.includes(q) || (any && has.has(pc(q))) || (Math.abs(q - m) > 4 && was.has(q)) || oth.some(o => [12, 19, 24].includes(q - o))); if (d.z > SURE.wrong + 0.5 && (!k || d.z > k.y)) { const y = struck(h, d.k, oth, tune, was, ring); if (y > 0) k = { q: d.k, y: d.z + 1 }; } });
        r = { on, k }; strays.set(id, r); return r;
      };
      // the surest key that sounds beside these, though it is none of theirs
      const besides = (j, keys, any, was, ring, least) => {
        const has = new Set(keys.map(pc)); let r = null;
        for (let k = Math.max(28, keys[0] - 12); k <= keys[keys.length - 1] + 12; k++) { if (keys.includes(k) || was.has(k) || (any && has.has(pc(k))) || keys.some(m => [12, 19, 24, 28, 31].includes(k - m))) continue; const y = struck(hits[j], k, keys, tune, was, ring); if (y > least && (!r || y > r.y)) r = { k, y }; }
        return r;
      };
      const there = (j, m, oth, was, ring) => struck(hits[j], m, oth, tune, was, ring);
      const cells = new Map(), cell = (i, a, b) => {
        const id = (i * 1024 + a) * 1024 + b; let c = cells.get(id); if (c) return c;
        const any = cols[i].any, k0 = prevOf(a), was = new Set(k0 >= 0 ? before[k0] : []), ring = ringOf(a), js = []; for (let j = a; j <= b; j++) js.push(j);
        // of the ways a chord can lie under the hand that fit nearly as well, the one whose keys are surest to have been struck
        const fit = (q) => a === b ? fits(hits[a], q).f : q.reduce((p, m) => p + Math.max(...js.map(j => key(hits[j], m).v)), 0) / q.length;
        const l = ways[i].map(q => ({ keys: q, f: fit(q) })).sort((p, q) => q.f - p.f), w0 = l[0]; let w = w0, odds = -6;
        const look = (q) => { const at = q.keys.map(() => a), y = q.keys.map((m, x) => { let top = -99; js.forEach(j => { const rest = a === b ? q.keys.filter((r, y) => y !== x) : []; let z = there(j, m, rest, was, ring); if (z > -3 && z < 0.5 && rest.length && hidden(m, rest, tune)) z = 0.5; if (z > top) { top = z; at[x] = j; } }); return top; });
          q.lean = false; if (y.length > 1 && y.some(v => v > 1)) q.keys.forEach((m, x) => { if (was.has(m) && y[x] < 0.5) { if (y[x] < 0) q.lean = true; y[x] = 0.5; } });   // a key the last chord had too may simply have been held, if another was struck
          q.at = at; q.ys = y; q.y = Math.min(...y); q.m = y.reduce((p, v) => p + clip(v, -3, 3), 0) / y.length; q.miss = y.filter(v => v < -1.5).length; return q; };
        if (w0.f >= 0.2) {
          let top = -99; (l.length > 1 ? l.filter(q => q.f > w0.f - 0.22).slice(0, 6) : l).forEach(q => { look(q); const z = q.m + 3 * q.f; if (z > top) { top = z; w = q; } });
          // what lies on the overtones of keys that were surely struck is no hand position of its own
          const low = l.find(q => q !== w && q.ys && q.keys[0] < w.keys[0] && q.ys.filter(v => v > 1.5).length > 1 && w.keys.every(m => q.keys.some((k, x) => q.ys[x] > 1.5 && [0, 12, 19, 24, 28, 31].includes(m - k)))); if (low) w = low;
          odds = w.y;
          // held keys and a new one that isn't in the chord: that one was meant for a key of it
          if (a === b && w.lean) { const r = besides(a, w.keys, any, was, ring, 3); if (r) { w.besides = r; odds = Math.min(odds, -2); } }
          // every attack of a chord found bit by bit brought something, or came with one that did, and nothing that isn't in it
          if (a !== b && js.some(j => (!w.at.includes(j) && !w.at.some(q => Math.abs(hits[q].t - hits[j].t) < 0.2)) || stray(j, w.keys, any).k)) odds = -9;
          const has = new Set(w.keys.map(pc)), skip = (q) => w.keys.includes(q) || (any && has.has(pc(q)));
          if (odds > -3) { const l = w.keys.map((m, x) => doubt(hits[w.at[x]], m, w.keys.filter((r, y) => y !== x && w.at[y] === w.at[x]), tune, was, ring, skip)), g = Math.min(...l.map(held), whole(l.filter((q, x) => !was.has(w.keys[x]) || q.y > 0))); odds = w.lean ? Math.min(odds, g) : g; }
        } else { w.at = w.keys.map(() => a); w.miss = w.keys.length; if (a !== b) odds = -9; }
        // another chord altogether costs more than one wrong key
        c = { i, a, b, w, odds, s: odds === -9 ? -9 : 0.15 + 0.55 * clip(odds / 2, -1, 1) - 0.06 * (b - a) - 0.35 * Math.max(0, w.miss - 1) - (echoes[a] && odds < 0 ? 0.3 : 0) }; cells.set(id, c); return c;
      };
      // the way through. ONE: strikes as close as this are one and the same, for the keys of a chord never go down quite together
      const PASS = -1.2, LEFT = -0.5, ONE = 0.12, overs = new Map(), over = (a, b) => { const id = a * 1024 + b; let s = overs.get(id); if (s != null) return s; s = 0; for (let j = a; j < b; j++) if (!(j > 0 && hits[j].t - hits[j - 1].t < 0.12) && !(hits[j + 1] && j + 1 === b && hits[b] && hits[b].t - hits[j].t < 0.12)) s += LEFT * loud[j] * (echoes[j] ? 0.3 : 1); overs.set(id, s); return s; };
      /* A close look at every note of a line at every strike takes longer than the line itself when both are many: 45 notes, 45 strikes, and half a minute of work, until January 1,
         2027. So first what each could come to at the very best (most): one that hardly fits is known for what it is, and any other may turn out perfect. From that, what is still to
         be had from each place on (rest). Then it looks only where the whole could come to goal. If it does, nothing left out could have been better, and it is the way it would have
         found by looking everywhere; if not, the goal is lowered to what was found. */
      const chord = cols.map(c => c.notes.length > 1), far = (i, a, b) => a < b && (hits[b].t - hits[a].t > 9 || hits[a + 1].t - hits[a].t > 4), mosts = new Map(), most = (i, a, b) => {
        const id = (i * 1024 + a) * 1024 + b, c = cells.get(id); if (c) return c.s; let s = mosts.get(id); if (s != null) return s;
        let f = 0; ways[i].forEach(q => { let v = 0; if (a === b) v = fits(hits[a], q).f; else { q.forEach(m => { let top = 0; for (let j = a; j <= b; j++) top = Math.max(top, key(hits[j], m).v); v += top; }); v /= q.length; } if (v > f) f = v; });
        s = f >= 0.2 ? 0.7 - 0.06 * (b - a) : a < b ? -9 : -0.4 - 0.35 * (cols[i].notes.length - 1) - (echoes[a] ? 0.3 : 0); mosts.set(id, s); return s;
      };
      const ahead = () => {   // rest[i][b + 1]: the best that columns i and later can add when the last strike used is b
        const rest = []; rest[N] = Array.from({ length: H + 1 }, (_, b) => over(b, H));
        for (let i = N - 1; i >= 0; i--) {
          const next = rest[i + 1], at = []; for (let a = 0; a < H; a++) { let top = -1e9; for (let b = a; b < H && b <= a + (chord[i] ? 4 : 0) && !far(i, a, b); b++) top = Math.max(top, most(i, a, b) + next[b + 1]); at.push(top); }
          rest[i] = next.map((v, k) => { let top = Math.max(over(k, H), PASS + v); for (let a = k; a < H; a++) if (!k || hits[a].t - hits[k - 1].t >= ONE) top = Math.max(top, (i ? over(k, a) : (open ? 0.15 : 0.5) * over(0, a)) + at[a]); return top; });
        }
        return rest;
      };
      const through = (goal, rest) => {
        const rows = [], g = goal - 1e-9;
        for (let i = 0; i < N; i++) {
          const r = [], back = i ? rows[i - 1] : [{ b: -1, s: 0, from: null }], skips = new Map(), next = rest[i + 1];
          back.forEach(p => { const s = p.s + PASS, q = skips.get(p.b); if (s + next[p.b + 1] >= g && (!q || s > q.s)) skips.set(p.b, { b: p.b, s, from: i ? p : null, cell: null, i }); });
          for (let b = 0; b < H; b++) { let top = null; for (let a = b; a >= Math.max(0, chord[i] ? b - 4 : b); a--) {
            if (far(i, a, b)) break;
            let from = null; back.forEach(p => { if (p.b >= a || (p.b >= 0 && hits[a].t - hits[p.b].t < ONE)) return; const s = p.s + (i ? over(p.b + 1, a) : (open ? 0.15 : 0.5) * over(0, a)); if (!from || s > from.s) from = { s, p }; }); if (!from || from.s + most(i, a, b) + next[b + 1] < g) continue;
            const c = cell(i, a, b), s = from.s + c.s; if (s + next[b + 1] >= g && (!top || s > top.s)) top = { b, s, from: i ? from.p : null, cell: c, i };
          } if (top) r.push(top); }
          r.push(...skips.values()); rows.push(r);
        }
        let last = null; rows.forEach(r => r.forEach(q => { if (!q.cell) return; const s = q.s + over(q.b + 1, H); if (!last || s > last.v) last = { q, v: s }; })); return last;
      };
      let last = null;
      for (let less = 1.5; ; less *= 2) {
        const rest = ahead(), top = rest[0][0], goal = less > 200 ? -1e9 : Math.max(top - less, last ? last.v : -1e9), got = through(goal, rest); if (got && (!last || got.v > last.v)) last = got;
        if (less > 200 || (last && last.v >= goal - 1e-9)) break;
      }
      const struckAt = () => hits.map(h => [+h.t.toFixed(2), h.top1, +h.key.toFixed(1)]);
      if (!last) return Object.assign(none, { struck: struckAt() });
      const path = []; for (let q = last.q; q; q = q.from) path[q.i] = q;
      // what was played at each column, judged in order, with what really sounded before it
      const judge = (keys, where, prev, ring, any) => {
        const has = new Set(keys.map(pc)), skip = (k) => keys.includes(k) || (any && has.has(pc(k))), got = keys.slice(), bad = keys.map(() => null); let told = [];
        for (let pass = 0; pass <= keys.length; pass++) {
          let x = -1; told = keys.map((m, y) => bad[y] != null ? told[y] : doubt(hits[where[y]], m, got.filter((z, w) => w !== y && where[w] === where[y]), tune, prev, ring, skip)); told.forEach((d, y) => { if (bad[y] == null && other(d) && (x < 0 || held(d) < held(told[x]))) x = y; });
          if (x < 0) break; const h = hits[where[x]], oth = got.filter((z, w) => w !== x && where[w] === where[x]); told[x].yk = struck(h, told[x].k, oth, tune, prev, ring); told[x].kept = prev.has(keys[x]);
          { const l = [], m = keys[x]; for (let k = m - 12; k <= m + 12; k++) if (k !== m && k >= 28 && k <= 100 && !oth.includes(k) && !skip(k) && (k === told[x].k || key(h, k).v >= 0.25)) l.push({ k, y: struck(h, k, oth, tune, prev, ring) }); l.sort((p, q) => q.y - p.y);
            let c = l[0]; l.slice(1, 5).forEach(q => { if (q.y > l[0].y - 5 && swapped(h, c.k, q.k, oth, tune, prev, ring) > 1) c = q; }); if (c && c.k !== told[x].k) { told[x].k = c.k; told[x].yk = c.y; } }
          bad[x] = got[x] = told[x].k;
        }
        return { got, bad, told };
      };
      let again = false; const rang = [], out = []; path.forEach((q, i) => {
        if (!q || !q.cell) { out[i] = { st: "left out" }; return; }
        const c = q.cell, col = cols[i], keys = c.w.keys.slice(), where = c.w.at, t = hits[c.a].t, prev = rang.length ? new Set(rang[rang.length - 1].keys) : new Set(), ring = [...new Set(rang.filter(z => t - z.t < 3).flatMap(z => z.keys))], has = new Set(col.notes.map(pc)), { got, bad, told } = judge(keys, where, prev, ring, col.any);
        // a key the last chord had too may simply have been held, and then there is little new to hear of it
        const kept = (m) => keys.length > 1 && prev.has(m), gone = keys.map((m, y) => bad[y] == null && held(told[y]) < 0 && !kept(m)), low = Math.min(...told.map((d, y) => bad[y] == null && kept(keys[y]) ? Math.max(held(d), 0.5) : held(d)), bad.some(b => b != null) ? 9 : whole(told.filter((d, y) => !kept(keys[y]) || d.y > 0)));
        if (col.any) keys.forEach((m, y) => { if (gone[y] && [12, -12].some(o => struck(hits[where[y]], m + o, got.filter((z, w) => w !== y && where[w] === where[y]), tune, prev, ring) > -0.5)) gone[y] = false; });
        if (c.w.besides && !bad.some(b => b != null)) { const x = keys.reduce((p, m, y) => kept(m) && (p < 0 || told[y].y < told[p].y) ? y : p, -1); if (x >= 0) { bad[x] = got[x] = c.w.besides.k; told[x] = Object.assign({}, told[x], { k: got[x], z: c.w.besides.y }); } }
        if (gone.some(Boolean) && !gone.every(Boolean) && c.a === c.b && !bad.some(b => b != null)) { const r = besides(c.b, got.filter((m, y) => !gone[y]), col.any, prev, ring, 2.5); if (r) { const x = gone.indexOf(true); bad[x] = got[x] = r.k; gone[x] = false; told[x] = Object.assign({}, told[x], { k: r.k, z: Math.max(told[x].z, r.y), yk: r.y }); } }
        // a key more than was asked for, by itself no proof of a slip
        const more = keys.length > 1 && c.a === c.b && !bad.some(b => b != null) ? besides(c.b, got, true, prev, ring, SURE.more) : null;
        const played = got.filter((m, y) => !gone[y]).concat(more ? more.k : []).sort((p, z) => p - z); rang.push({ t, keys: played });
        const wrong = bad.some(b => b != null), st = wrong ? "wrong" : gone.some(Boolean) ? (gone.every(Boolean) ? "none" : "part") : "ok";
        // tries before it that were put right: a definite key that belongs neither to this column nor to the one before
        let tried = null, extra = 0; const from = q.from ? q.from.b + 1 : 0, old = i && path[i - 1] && path[i - 1].cell ? path[i - 1].cell.w.keys : [], last = i ? out[i - 1] : null;
        for (let j = !i && open ? c.a : from; j < c.a; j++) {
          if (t - hits[j].t < 0.14 || (q.from && q.from.b >= 0 && hits[j].t - hits[q.from.b].t < 0.16) || loud[j] < 0.35 || !sure(hits[j]) || (old.length && fits(hits[j], old).f > 0.6)) continue;
          const w = best(i, hits[j]), h2 = hits[j], was = new Set(old);
          if (!i && w.f > 0.62 && !judge(w.keys, w.keys.map(() => j), was, old, col.any).bad.some(b => b != null)) { tried = null; extra = 0; again = true; break; }   // the row was started over
          extra++;
          if (w.keys.length === 1) { const k = doubt(h2, w.keys[0], [], tune, was, old, null); if (!tried && k.z > SURE.wrong + 0.5 && !old.includes(k.k) && (i || struck(h2, k.k, [], tune, was, old) > 3)) tried = { k: k.k, z: k.z, keys: [k.k], t: h2.t }; continue; }   // the last key over again is no try
          // judged as the chord it was meant to be, and, where it came a key at a time, by what stands out
          let on = [], k = null;
          [keys, w.keys].forEach(v => { const r = judge(v, v.map(() => j), was, old, col.any), have = v.filter((m, y) => r.bad[y] == null && r.told[y].y > 0); if (!have.length) return; r.bad.forEach((b, y) => { if (b != null && r.told[y].z > SURE.wrong + 0.5 && (!old.includes(b) || (r.told[y].z > 4 && have.some(m => !old.includes(m)))) && (!k || r.told[y].z > k.y)) { k = { q: b, y: r.told[y].z }; on = have; } }); });
          if (!k) { const r = stray(j, w.keys, col.any); if (r.k && !old.includes(r.k.q) && (r.on.length || (i && r.k.y > 5))) { k = r.k; on = r.on; } }
          if (!k) continue;
          // the last key of the chord before it, found a key at a time
          if (last && last.st === "wrong" && last.bad.includes(k.q) && on.every(m => last.keys.includes(m))) continue;
          if (last && !on.length && last.n > 1 && (last.st === "part" || last.st === "wrong") && (last.bad.includes(k.q) || (last.st === "part" && last.want.some(m => !last.keys.includes(m) && Math.abs(m - k.q) <= 12)))) { if (last.st === "part") { last.st = "wrong"; last.bad = [k.q]; last.keys = last.keys.concat(k.q).sort((p, z) => p - z); } continue; }
          if (!tried) tried = { k: k.q, z: k.y, keys: on.concat(k.q).sort((p, z) => p - z), t: h2.t };
        }
        out[i] = { told: told.map(d => [d.m, +d.y.toFixed(1), +d.z.toFixed(1), d.k]), st, t, till: hits[c.b].t, keys: played, want: keys, bad: bad.filter(b => b != null), clear: Math.min(...told.map((d, y) => bad[y] != null && d.yk != null ? d.yk : 99)), more: more ? more.k : null, low, tried, extra, n: c.b - c.a + 1, key: +Math.min(...where.map(j => hits[j].key)).toFixed(1), meant: where.every(j => sure(hits[j])), loud: +hits[c.a].lk[1].all.toFixed(1), top: hits[c.a].top1 };
      });
      // a note that seems left out may only have gone down without showing. So it is listened for once more, between the ones on either side of it
      out.forEach((q, i) => {
        if (!q || q.st !== "left out" || cols[i].any) return; let a = i - 1, b = i + 1; while (a >= 0 && out[a].t == null) a--; while (b < out.length && out[b].t == null) b++; if (a < 0 || b >= out.length) return;
        const step = (out[b].t - (out[a].till || out[a].t)) / (b - a), mid = (out[a].till || out[a].t) + step * (i - a), l = ways[i][0], was = new Set(out[a].keys || []), ring = [...was]; if (step < 0.13) return; let top = null;
        for (let t = mid - 0.42 * step; t <= mid + 0.42 * step; t += 0.03) { if (hits.some(h => Math.abs(h.t - t) < 0.09)) continue; const next = hits.reduce((m, h) => h.t > t ? Math.min(m, h.t) : m, t + 0.6); if (next - t < 0.13) continue; const h = near({ t, s: 0.3 }, x, sr, next - t - 0.02, still, usual), y = l.map(m => struck(h, m, l.filter(z => z !== m), tune, was, ring)), v = Math.min(...y); if (!top || v > top.v) top = { h, y, v, t }; }
        if (top && top.v > 1) out[i] = { told: l.map((m, x) => [m, +top.y[x].toFixed(1), -6, null]), st: "ok", t: top.t, till: top.t, keys: l.slice(), want: l.slice(), bad: [], clear: 99, more: null, low: Math.min(1.5, top.v / 2), tried: null, extra: 0, n: 1, key: +top.v.toFixed(1), meant: true, loud: null };
      });
      // the last thing heard, if it was neither the note nor any key it could name, is a noise
      // and so, until you have gone on from it, is the last key over again: a string swelling, or the same key struck twice
      let at = out.length - 1; while (at >= 0 && (out[at].st === "none" || out[at].st === "left out" || (out[at].st === "wrong" && out[at].key < 0) || (at && out[at].st === "wrong" && out[at - 1].keys && out[at].keys.every(k => out[at - 1].keys.includes(k))))) at--;
      const found = []; path.forEach((q, i) => { const o = out[i]; if (!q || !q.cell || !o || i > at || o.st !== "ok" || o.low < 1 || o.key < 1.5) return; const w = q.cell.w; w.keys.forEach((m, y) => { const h = hits[w.at[y]], oth = w.keys.filter((k, z) => z !== y && w.at[z] === w.at[y]); if (o.told[y] && o.told[y][1] < 1) return; const d = standsBy(h, m, oth, tune); if (d != null) found.push([m, +(tune + OWN[m] + d).toFixed(1)]); }); });
      return { at, cols: out.slice(0, at + 1), hits: H, again, last: hits[H - 1].t, end, tune, score: last.v, struck: struckAt(), own: found };
    }
    // where between two moments the sound rises most: the start of something struck there
    function moment(x, sr, from, to) {
      const N = 2048, l = []; let least = 1e9, top = -1, t = null;
      for (let c = Math.max(N / 2 / sr, from); c <= to && Math.round(c * sr) + N / 2 <= x.length; c += 0.01) { const a = Math.round(c * sr) - N / 2; for (let i = 0; i < N; i++) { sRe[i] = x[a + i] * sWin[i]; sIm[i] = 0; } fft(sRe, sIm); const m = new Float32Array(N / 4); let e = 0; for (let k = 2; k < N / 2; k += 2) { const v = Math.sqrt(sRe[k] * sRe[k] + sIm[k] * sIm[k]); m[k >> 1] = v; e += v; } l.push([c, m]); least = Math.min(least, e / (N / 4)); }
      const fl = Math.max(1e-6, least * 4); for (let j = 1; j < l.length; j++) { let s = 0; for (let k = 1; k < N / 4; k++) { const d = Math.log((1 + l[j][1][k] / fl) / (1 + l[j - 1][1][k] / fl)); if (d > 0) s += d; } if (s > top) { top = s; t = l[j][0]; } }
      return t;
    }
    /* The moment itself, for the quick listener: x ends now, and a key went down between `from` and `to` seconds before that. Were these keys struck?
       asks: [{ m, others }]. at: where the attack was found the last time, in seconds before the end. Comes back with the odds of each, less where a key
       right beside it is the likelier, or null while it is too soon to tell. */
    function instant(x, sr, from, to, asks, opt) {
      x = even(x, sr); sr = 22050; const end = x.length / sr; let t = opt.at != null ? end - opt.at : -1;
      if (t < 0) { t = moment(x, sr, end - from - 0.02, end - to); if (t == null) return null; }
      const room = Math.min(0.6, end - t - 0.01) - 0.02; if (room < 0.1) return { at: end - t, y: null };
      const h = near({ t, s: 1 }, x, sr, room, opt.still == null ? quiet(x) : opt.still, opt.usual == null ? null : opt.usual), was = new Set(opt.was || []), ring = opt.ring || [];
      hears(opt.own, opt.give); return { at: end - t, y: asks.map(q => {
        const oth = q.others || [], T = opt.tune || 0, one = () => { const y = struck0(h, q.m, oth, T, was, ring); if (y < 0) return y; let z = -9; for (const d of [-1, 1, -2, 2]) if (!oth.includes(q.m + d)) z = Math.max(z, swapped(h, q.m, q.m + d, oth, T, was, ring)); return z > 0 ? -z : y; };
        const y = one(); if (y > 2.5) return y; const d = lean(h, q.m, oth, T); return Math.abs(d) < 6 ? y : Math.max(y, leaning(q.m, d, one) - cost(q.m, d));
      }) };
    }
    /* How far from 440 does this piano stand? A lesson begins with middle C, so that is the one key whose name is known before anything is known of the piano. It is
       looked for from more than a half step flat to as much sharp, and where it sounds most like a key that was struck, there the piano stands. x, from, to and at as
       above. Comes back with that, in cents, with the odds that it was this key (y), that it was an octave of it instead (oct), and that it was this key if the piano stands
       where it was thought to (had). */
    const OFF = 130;   // the furthest from 440 a piano may stand, in cents
    function stand(x, sr, from, to, m, opt) {
      x = even(x, sr); sr = 22050; const end = x.length / sr; let t = opt.at != null ? end - opt.at : -1;
      if (t < 0) { t = moment(x, sr, end - from - 0.02, end - to); if (t == null) return null; }
      const room = Math.min(0.6, end - t - 0.01) - 0.02; if (room < 0.1) return { at: end - t, y: null };
      const h = near({ t, s: 1 }, x, sr, room, opt.still == null ? quiet(x) : opt.still, opt.usual == null ? null : opt.usual), none = new Set(), odds = (c) => struck0(h, m, [], c, none, []), all = []; hears(null);
      for (let c = -OFF; c <= OFF; c += 10) all.push({ c, y: odds(c) });
      // the odds are even over some twenty cents, so the middle of the best of them is a fair first guess, and the overtones themselves say the rest
      let top = null; all.forEach((q, i) => { const s = q.y + 0.5 * ((all[i - 1] || q).y + (all[i + 1] || q).y); if (!top || s > top.s) top = { c: q.c, y: q.y, s }; });
      const off = []; for (let q = 1; q <= 5; q++) { const f = tone(m, q, top.c); h.pk.forEach(p => { const d = 1200 * Math.log2(p.f / f); if (p.rise > 3 && Math.abs(d) < 35) off.push([d, p.e / Math.sqrt(q)]); }); }
      off.sort((a, b) => a[0] - b[0]); const sum = off.reduce((a, q) => a + q[1], 0); let run = 0, by = 0; for (const [d, w] of off) { run += w; if (run >= sum / 2) { by = d; break; } }
      const c = cut(top.c + by, -OFF, OFF); return { at: end - t, cents: c, y: Math.max(top.y, odds(c)), oct: Math.max(...[-12, 12].map(d => swapped(h, m, m + d, [], c, none, []))), had: opt.tune == null ? null : odds(opt.tune), all: opt.all ? all.map(q => +q.y.toFixed(1)) : undefined };
    }
    /* events: [{beat, notes: [{midi, hand: "t"|"b"}], bar, beatInBar}] in score order. x: mono samples. */
    function analyze(x, sr, events, count, not) {
      if (!events.length) return null; const again = [x, sr, events, count], known = count && typeof count === "object" ? count.tune : null; hears(count && typeof count === "object" ? count.own : null, count && typeof count === "object" ? count.give : null); if (count && typeof count === "object") count = count.n;   // or { n, tune, own, give }: how many strikes the page counted, and where the piano and its keys were last found to stand
      if (events[0].beat) { const b0 = events[0].beat; events = events.map(e => Object.assign({}, e, { beat: e.beat - b0 })); }   // a line can begin with a rest
      x = even(x, sr); sr = 22050;
      const heard = attacks(x, sr, count ? Math.max(2, Math.min(events.length, Math.round(1.2 * count))) : events.length); if (!heard) return { error: x.length / sr < 0.5 ? "The recording was too short." : "Reflex did not hear any playing." };
      const hits = not ? heard.hits.filter(h => !not.includes(h.t)) : heard.hits, N = events.length, H = hits.length; if (!H) return { error: "Reflex did not hear any playing." };
      const still = quiet(x); hits.forEach((h, j) => { let k = j + 1; while (hits[k] && hits[k].t - h.t < 0.17) k++; near(h, x, sr, Math.min(hits[k] ? hits[k].t - h.t : 0.6, heard.end - h.t - 0.01) - 0.02, still, null); h.new = h.pk.filter(p => p.rise > 3).reduce((a, p) => a + p.e, 0); });
      const was = events.map((e, i) => new Set(i ? events[i - 1].notes.map(n => n.midi) : [])), keys = [...new Set(events.flatMap(e => e.notes.map(n => n.midi)))];

      /* How well each moment of the score fits each attack: how much of its notes is there, and how much of what is new they account for. */
      let tune = 0, fit = null;
      const weigh = () => {
        const by = {};
        keys.forEach(m => { by[m] = hits.map(h => {
          const l = parts(h.pk, m, tune, false), r = parts(h.pk, m, tune, true), own = []; h.pk.forEach((p, i) => { if (p.rise <= 3) return; for (let q = 1; q <= 14; q++) { const f = tone(m, q, tune); if (f > p.f * 1.04) break; if (Math.abs(f - p.f) < Math.max(f * 0.02, 2.6)) { own.push(i); break; } } });
          return { v: share(l)[0], r: share(r)[0], own };
        }); });
        fit = events.map((e, i) => hits.map((h, j) => {
          const rec = e.notes.reduce((a, n) => a + (was[i].has(n.midi) ? by[n.midi][j].r : by[n.midi][j].v), 0) / e.notes.length, own = new Set(e.notes.flatMap(n => by[n.midi][j].own)), pre = h.new > 0 ? [...own].reduce((a, q) => a + h.pk[q].e, 0) / h.new : 0;
          return 1.3 * Math.min(1, (0.7 * rec + 0.3 * pre) / 0.72);
        }));
      };
      /* The best way through: each moment is given an attack, or passed over. It costs something to pass one over, to leave an attack in the middle
         without a note, and to come early or late for the tempo P; a stop costs no more however long it is. */
      const loud = hits.map(h => Math.min(1, h.s / 0.6)), MISS = -0.3, after = new Array(H).fill(0); for (let j = H - 2; j >= 0; j--) after[j] = after[j + 1] + loud[j + 1];
      const follow = (P) => {
        const rows = [];
        for (let i = 0; i < N; i++) {
          const row = [];
          if (!i) {
            let before = 0; for (let j = 0; j < H; j++) { row.push({ j, t: hits[j].t, at: j, s: fit[0][j] - 0.25 * before, from: null }); before += loud[j]; }
            row.push({ j: -1, t: hits[0].t, at: -1, s: MISS, from: null });
          } else {
            const db = Math.max(1e-3, events[i].beat - events[i - 1].beat), best = new Array(H).fill(null); let miss = null;
            for (const p of rows[i - 1]) {
              if (!miss || p.s + MISS > miss.s) miss = { j: -1, t: p.t + db * P, at: p.at, s: p.s + MISS, from: p };
              let skipped = 0;
              for (let j = p.at + 1; j < H; j++) {
                const gap = hits[j].t - p.t; if (gap > db * P * 3 + 5) break;
                if (gap > 0.03) { const r = Math.log(gap / (db * P)), s = p.s + fit[i][j] - (r > 0 ? Math.min(1.1 * r, 0.9) : -1.1 * r) - skipped; if (!best[j] || s > best[j].s) best[j] = { j, t: hits[j].t, at: j, s, from: p }; }
                if (p.at < 0 || hits[j].t - hits[p.at].t > 0.16) skipped += 0.45 * loud[j];
                if (skipped > 6) break;
              }
            }
            best.forEach(q => { if (q) row.push(q); }); if (miss) row.push(miss);
          }
          rows.push(row);
        }
        // where it ends: at the last note, or earlier, since stopping partway is likelier than leaving out as many notes in the middle
        let end = null, at = 0; for (let i = N - 1; i >= 0; i--) for (const q of rows[i]) if (q.j >= 0) { const v = q.s - 0.15 * (N - 1 - i) - 0.2 * after[q.j]; if (!end || v > end.v) { end = { q, v }; at = i; } }
        if (!end) return { s: -1e9, path: rows.map(r => r[r.length - 1]), P };
        const path = new Array(N); for (let i = at, q = end.q; i >= 0; i--) { path[i] = q; q = q.from; }
        for (let i = at + 1; i < N; i++) path[i] = { j: -1, t: path[i - 1].t + (events[i].beat - events[i - 1].beat) * P, at: end.q.at };
        return { s: end.v, path, P };
      };
      const gaps = (path) => { const l = []; for (let i = 1; i < N; i++) { const a = path[i - 1], b = path[i], db = events[i].beat - events[i - 1].beat; if (a.j >= 0 && b.j >= 0 && db >= 0.25) l.push((b.t - a.t) / db); } return l.sort((p, q) => p - q); };
      const search = () => {
        let best = null; for (let P = 0.22; P < 2.9; P *= 1.045) { const r = follow(P); if (!best || r.s > best.s) best = r; }
        // then with the tempo you actually kept: the middle of the gaps between notes, so one stop cannot skew it
        for (let k = 0; k < 2; k++) { const g = gaps(best.path); if (!g.length) break; const r = follow(g[g.length >> 1]); if (r.s >= best.s - 0.05) best = r; else break; }
        return best;
      };
      // first how far the piano stands from 440, as near as it takes to follow it
      { const g = offGrid(hits); let top = null; (known == null ? [] : [known]).concat([0, g.cents, 24, -24, 42, -42]).forEach(t => { tune = t; weigh(); let f = 0; hits.forEach((h, j) => { let m = 0; fit.forEach(l => { if (l[j] > m) m = l[j]; }); f += m * loud[j]; }); if (g.sure > 0.4 && Math.abs(t - g.cents) > 18 && Math.abs(t - g.cents) < 82) f *= 0.85; if (!top || f > top.f * 1.02) top = { t, f }; }); tune = top.t; }
      weigh(); let way = search();
      // then finely, by the overtones that are nearly where they should be; and once more through if that changed much
      const off = []; way.path.forEach((q, i) => { if (q.j >= 0) events[i].notes.forEach(n => { for (let h = 1; h <= 3; h++) { const f = tone(n.midi, h, tune); if (f < 150) continue; const p = hits[q.j].pk.filter(p => p.rise > 3 && Math.abs(1200 * Math.log2(p.f / f)) < 40).sort((a, b) => b.e - a.e)[0]; if (p) off.push(1200 * Math.log2(p.f / f)); } }); });
      off.sort((a, b) => a - b); if (off.length > 5 && Math.abs(off[off.length >> 1]) > 4) { tune = cut(tune + off[off.length >> 1], -OFF, OFF); weigh(); way = search(); }

      if (!not) {
        const at = new Map(way.path.map((q, i) => [q.j, i])), noise = hits.filter((h, j) => {
          const i = at.get(j), l = i == null ? [] : events[i].notes.map(n => n.midi), before = i ? was[i] : new Set(); if (l.some(m => struck(h, m, l.filter(q => q !== m), tune, before, []) > SURE.none)) return false;
          for (let m = Math.min(33, ...keys); m <= 98; m++) if (share(parts(h.pk, m, tune, false))[0] >= 0.3 && struck(h, m, [], tune, before, []) > SURE.none) return false; return true;
        }).map(h => h.t); if (noise.length && noise.length < H) return analyze(...again, noise);
      }
      const own = gaps(way.path), P = own.length ? own[own.length >> 1] : way.P, used = new Set(way.path.map(q => q.j));
      const res = events.map((e, i) => ({ i, bar: e.bar, beatInBar: e.beatInBar, beat: e.beat, found: way.path[i].j >= 0, j: way.path[i].j, t: way.path[i].t, notes: [] }));
      // a moment passed over, with an attack nothing else has claimed right where it should be: it was played, whatever it was
      res.forEach((r, i) => {
        if (r.found) return;
        const a = res.slice(0, i).reverse().find(q => q.found), b = res.slice(i + 1).find(q => q.found); if (!a) return;
        const want = b ? a.t + (r.beat - a.beat) * (b.t - a.t) / Math.max(1e-3, b.beat - a.beat) : a.t + (r.beat - a.beat) * P;
        let on = -1; hits.forEach((h, j) => { if (!used.has(j) && h.s > 0.35 && Math.abs(h.t - want) < 0.12 && (on < 0 || Math.abs(h.t - want) < Math.abs(hits[on].t - want))) on = j; });
        if (on >= 0) { r.found = true; r.inferred = true; r.j = on; r.t = hits[on].t; used.add(on); return; }
        // or a soft note under a chord still ringing: too faint a start to count by itself, but there, where it should be, when it is listened for
        const c = heard.weak.filter(w => Math.abs(w.t - want) < 0.16 && !hits.some(h => Math.abs(h.t - w.t) < 0.09)).sort((p, q) => q.s - p.s)[0]; if (!c) { listen(); return; }
        // or nothing stood out at all, as when the same key goes down again into its own sound. Then its notes are listened for around where they should be
        function listen() {
          const l = events[i].notes.map(n => n.midi), old = new Set(events[a.i].notes.map(n => n.midi)); let top = null;
          for (let t = want - 0.15; t <= want + 0.16; t += 0.03) { if (t < 0 || hits.some((h, j) => used.has(j) && Math.abs(h.t - t) < 0.1)) continue; const next = hits.reduce((m, h, j) => used.has(j) && h.t > t + 0.05 ? Math.min(m, h.t) : m, Math.min(t + 0.6, heard.end)); if (next - t < 0.13) continue;
            const h = near({ t, s: 0.3 }, x, sr, next - t - 0.02, still, null), y = Math.min(...l.map(m => struck(h, m, l.filter(q => q !== m), tune, old, [...old]))); if (!top || y > top.y) top = { h, y }; }
          if (top && top.y > (l.every(m => old.has(m)) ? -4 : 1)) { hits.push(top.h); r.found = true; r.inferred = true; r.j = hits.length - 1; r.t = top.h.t; used.add(r.j); }
        }
        const next = hits.reduce((m, h) => h.t > c.t + 0.05 ? Math.min(m, h.t) : m, c.t + 0.6), l = events[i].notes.map(n => n.midi), was = new Set(events[a.i].notes.map(n => n.midi)); near(c, x, sr, next - c.t - 0.02, still, null);
        if (l.every(m => held(doubt(c, m, l.filter(q => q !== m), tune, was, [...was], null)) > 0.5)) { hits.push(c); r.found = true; r.inferred = true; r.j = hits.length - 1; r.t = c.t; used.add(r.j); }
      });
      /* The notes, one by one. Hands and fingers are not quite together, so a note may start with an attack close by that has no note of its own.
         One wrong key can make the right ones beside it look wrong, since its overtones fall where theirs would. So when several look wrong the
         surest is taken first, and the rest are judged again with that key sounding. What was really played is what rings on into the next moment. */
      const rang = [];
      res.forEach((r, i) => {
        const e = events[i], at = r.found ? hits.map((h, j) => j).filter(j => j === r.j || (!used.has(j) && Math.abs(hits[j].t - r.t) < 0.16)) : [];
        const near = [i - 1, i + 1].flatMap(j => res[j] && res[j].found && r.found && Math.abs(res[j].t - r.t) < 0.19 ? events[j].notes.map(n => n.midi) : []);
        e.notes.forEach(n => r.notes.push({ midi: n.midi, hand: n.hand, ok: false, at: r.t, v: 0, masked: false }));
        if (!r.found) return;
        const prev = rang.length && r.t - rang[rang.length - 1].t < 4 ? new Set(rang[rang.length - 1].keys) : new Set(), ring = [...new Set(rang.filter(q => r.t - q.t < 3).flatMap(q => q.keys))], sounds = e.notes.map(n => n.midi), told = [];
        const ask = (x) => { let k = null; at.forEach(j => { const q = doubt(hits[j], e.notes[x].midi, sounds.filter((m, y) => y !== x), tune, prev, ring, (c) => near.includes(c)); q.j = j; q.bad = -held(q); if (!k || q.bad < k.bad) k = q; }); return k; };
        for (let pass = 0; pass <= e.notes.length; pass++) {
          let x = -1; e.notes.forEach((n, y) => { if (r.notes[y].wrong != null) return; told[y] = ask(y); if (other(told[y]) && (x < 0 || held(told[y]) < held(told[x]))) x = y; });
          if (x < 0) break;
          r.notes[x].wrong = sounds[x] = told[x].k;
        }
        r.notes.forEach((nt, x) => {
          const k = told[x]; nt.at = hits[k.j].t; nt.v = k.y; nt.z = k.z; if (nt.wrong != null) return;
          if (held(k) < 0) return;                              // left out
          nt.ok = true; if (held(k) < 1) nt.unsure = nt.masked = true;   // too close to call
        });
        rang.push({ t: r.t, keys: r.notes.filter(n => n.ok || n.wrong != null).map(n => n.wrong != null ? n.wrong : n.midi) });
      });
      return Object.assign(timed(res, P, 1), { duration: heard.end, tune, fits: way.s / N });
    }
    // timing, judged against your own tempo: a late or early note shows as one long gap then one short one;
    // a pause shows as one long gap and then the tempo carries on. give: how much more is let pass, for a finger that hops from key to key
    function timed(res, P, give) {
      const found = res.filter(r => r.found);
      const line = fitLine(found.map(r => [r.beat, r.t])) || { p: P, a: res[0].t };
      for (let k = 0; k < found.length; k++) {
        const r = found[k], a = found[k - 1], b = found[k + 1];
        r.localP = P;
        const thr = give * Math.max(0.075, 0.17 * P);
        const ga = a ? (r.t - a.t) - (r.beat - a.beat) * P : 0;
        const gb = b ? (b.t - r.t) - (b.beat - r.beat) * P : 0;
        r.dev = 0;
        if (a && ga > thr && (!b || gb < -0.6 * thr)) { r.dev = Math.min(ga, b ? -gb : ga); r.timingOff = true; }
        else if (a && ga < -thr && (!b || gb > 0.6 * thr)) { r.dev = Math.max(ga, b ? -gb : ga); r.timingOff = true; }
        else if (a && ga > give * Math.max(0.22, 0.5 * (r.beat - a.beat) * P)) r.pause = ga;
        const tl = r.notes.filter(n => n.ok && !n.masked && n.hand === "t"), bl = r.notes.filter(n => n.ok && !n.masked && n.hand === "b");
        if (tl.length && bl.length) r.sync = bl[0].at - tl[0].at;
      }
      // tempo bar by bar
      const bars = {};
      found.forEach(r => { (bars[r.bar] = bars[r.bar] || []).push([r.beat, r.t]); });
      const barBpm = Object.keys(bars).map(b => { const f = fitLine(bars[b]); return f && f.p > 0.15 && f.p < 2.9 ? { bar: Number(b), bpm: 60 / f.p } : null; }).filter(Boolean);
      const total = res.reduce((s, r) => s + r.notes.length, 0);
      const right = res.reduce((s, r) => s + r.notes.filter(n => n.ok).length, 0);
      const inTime = found.filter(r => !r.timingOff && !r.pause).length;
      const syncs = found.filter(r => r.sync != null);
      const syncOk = syncs.filter(r => Math.abs(r.sync) <= 0.06).length;
      const bpm = 60 / P;
      const bpms = barBpm.map(b => b.bpm);
      const spread = bpms.length >= 2 ? (Math.max(...bpms) - Math.min(...bpms)) / bpm : 0;
      const score = Math.round(100 * (0.6 * right / Math.max(1, total) + 0.3 * inTime / Math.max(1, found.length) + 0.1 * (syncs.length ? syncOk / syncs.length : 1)));
      const unsure = res.reduce((s, r) => s + r.notes.filter(n => n.unsure).length, 0);
      return { res, bpm, barBpm, spread, right, total, unsure, timed: inTime, found: found.length, syncs: syncs.length, syncOk, score, fitP: line.p };
    }
    /* The same line from keys that are certain: the ones on the screen, or a piano on a cable. keys: [{ m, t }] in the order they came, t in
       seconds. Each moment of the line takes the keys that go with it. A wrong key costs less than a note left out, and stopping partway less
       than leaving out as many notes in the middle. */
    function keys(l, sr, events, give) {
      const N = events.length, H = l.length, S = [new Array(H + 1).fill(null)];
      for (let j = 0; j <= H; j++) S[0][j] = { s: -0.6 * j, k: -1 };          // keys before the line begins
      const take = (e, j, k) => {                                               // moment e takes keys j to j + k - 1
        const left = e.notes.map((n, i) => i), odd = [], at = [];
        for (let q = j; q < j + k; q++) { const x = left.findIndex(i => e.notes[i].midi === l[q].m); if (x >= 0) at[left.splice(x, 1)[0]] = { q, ok: true }; else odd.push(q); }
        const right = k - odd.length, sub = Math.min(odd.length, left.length); if (!right && !sub) return null;
        for (let y = 0; y < sub; y++) { const q = odd[y]; left.sort((a, b) => Math.abs(e.notes[a].midi - l[q].m) - Math.abs(e.notes[b].midi - l[q].m)); at[left.shift()] = { q, ok: false }; }
        return { s: right - 0.35 * sub - 0.9 * left.length - 0.6 * (odd.length - sub), at };
      };
      for (let i = 0; i < N; i++) {
        const n = events[i].notes.length, row = [];
        for (let j = 0; j <= H; j++) {
          let b = { s: S[i][j].s - 1.4 * n, k: 0 };
          for (let k = 1; k <= Math.min(j, n > 1 ? n + 2 : 1); k++) { const q = take(events[i], j - k, k); if (q && S[i][j - k].s + q.s > b.s) b = { s: S[i][j - k].s + q.s, k, at: q.at }; }
          if (j && row[j - 1].s - 0.6 > b.s) b = { s: row[j - 1].s - 0.6, k: -1 };   // a key that belongs to nothing
          row.push(b);
        }
        S.push(row);
      }
      let i = 0, j = H; S.forEach((row, x) => { if (row[H].s - 0.15 * (N - x) > S[i][H].s - 0.15 * (N - i)) i = x; });
      const got = [];
      while (i > 0 || j > 0) { const q = S[i][j]; if (q.k < 0) j--; else { if (q.k) got[i - 1] = q.at; j -= q.k; i--; } }
      const res = events.map((e, x) => {
        const at = got[x], hit = at ? at.filter(Boolean) : [], t = hit.length ? Math.min(...hit.map(q => l[q.q].t)) : 0;
        return { i: x, bar: e.bar, beatInBar: e.beatInBar, beat: e.beat, found: hit.length > 0, j: hit.length ? hit[0].q : -1, t, notes: e.notes.map((n, y) => { const q = at && at[y], o = { midi: n.midi, hand: n.hand, ok: !!(q && q.ok), at: q ? l[q.q].t : t, v: 1, masked: false, q: q ? q.q : -1 }; if (q && !q.ok) o.wrong = l[q.q].m; return o; }) };
      });
      // tapped, the first try at a note is the one that counts, as in a question; the note before pressed twice is no try at this one
      if (give > 1) res.forEach((r, x) => {
        const used = new Set(res.flatMap(q => q.notes.map(n => n.q))), from = x ? Math.max(-1, ...res.slice(0, x).flatMap(q => q.notes.map(n => n.q))) : -1, was = x ? events[x - 1].notes.map(n => n.midi) : [];
        for (let q = from + 1; r.found && q < H; q++) {
          if (used.has(q)) { if (r.notes.every(n => n.q <= q)) break; continue; }
          if (q > Math.max(...r.notes.map(n => n.q))) break;
          if (was.includes(l[q].m) || r.notes.some(n => n.midi === l[q].m)) continue;
          const n = r.notes.filter(n => n.ok && n.q > q).sort((a, b) => Math.abs(a.midi - l[q].m) - Math.abs(b.midi - l[q].m))[0]; if (n) { n.ok = false; n.wrong = l[q].m; n.late = true; }
        }
      });
      const gap = []; res.forEach((r, x) => { const a = res[x - 1]; if (a && a.found && r.found && r.beat - a.beat >= 0.25) gap.push((r.t - a.t) / (r.beat - a.beat)); }); gap.sort((a, b) => a - b);
      const P = Math.max(0.2, Math.min(3, gap.length ? gap[gap.length >> 1] : 0.8));
      res.forEach((r, x) => { if (!r.found) r.t = x ? res[x - 1].t + (r.beat - res[x - 1].beat) * P : H ? l[0].t : 0; });
      return Object.assign(timed(res, P, give || 1), { sure: true, duration: H ? l[H - 1].t - l[0].t : 0 });
    }
    /* A line of a song, the way somebody learning it plays it: with stops to find the next note, and keys put right or gone over again. So it is followed by its
       keys, as a row is, and not by its tempo. Until December 31, 2026 it was followed by its tempo (analyze), which holds only when it is played straight through.
       The speed and the stops are worked out afterwards, from when each note came. opt: as for a row, and cut, the silence that was taken out: [where, how long]. */
    function line(x, sr, events, opt) {
      if (!events.length) return null; const r = row(x, sr, events.map(e => ({ notes: e.notes.map(n => n.midi) })), opt); if (!r.hits) return { error: x.length / sr < 0.5 ? "The recording was too short." : "Reflex did not hear any playing." };
      const whole = (t) => ((opt && opt.cut) || []).reduce((a, [at, sec]) => a + (at < t ? sec : 0), t);   // the time it was, with the silence put back
      const res = events.map((e, i) => {
        const q = r.cols[i], found = !!q && /^(ok|wrong|part)$/.test(q.st), t = found ? q.t : 0, sure = found && q.meant && q.low < -0.5;
        return { i, bar: e.bar, beatInBar: e.beatInBar, beat: e.beat, found, j: found ? i : -1, at: t, t: whole(t), notes: e.notes.map(n => {
          const d = found && q.told.find(d => d[0] === n.midi), o = { midi: n.midi, hand: n.hand, ok: false, at: whole(t), v: d ? d[1] : 0, masked: false }; if (!found) return o;
          if (q.st === "ok" || q.keys.includes(n.midi)) { o.ok = true; if (q.tried && q.tried.z > 1.2) o.first = q.tried.k; }   // first: what was played before it was put right
          else if (q.st === "wrong" && !sure) o.ok = o.unsure = o.masked = true;   // too close to call
          else if (q.st === "wrong" && d && q.bad.includes(d[3])) o.wrong = d[3];
          return o;
        }) };
      });
      const gap = []; res.forEach((q, i) => { const a = res[i - 1]; if (a && a.found && q.found && q.beat - a.beat >= 0.25) gap.push((q.t - a.t) / (q.beat - a.beat)); }); gap.sort((a, b) => a - b);
      const P = Math.max(0.2, Math.min(3, gap.length ? gap[gap.length >> 1] : 0.8)), first = res.find(q => q.found); res.forEach((q, i) => { if (q.found) return; q.t = i ? res[i - 1].t + (q.beat - res[i - 1].beat) * P : first ? first.t : 0; q.at = i ? res[i - 1].at : 0; });
      return Object.assign(timed(res, P, 1), { duration: r.end, tune: r.tune });
    }
    return { analyze, line, keys, row, instant, stand, fft };
  }
  /*@@EAR@@*/
  const RXL = rxLineListener(RX_EAR);
  /* It runs beside the page, so that working out where you are in a line never holds up the recording. Where a browser won't have that, it runs
     here. Comes back with the result, or { error }. */
  let rxlBeside = null, rxlLast = 0; const rxlAsked = new Map();
  function rxlSend(kind, x, sr, what, opt) {
    const FAIL = { error: "Reflex could not check this take." }, here = () => { try { return RXL[kind](x, sr, what, opt); } catch (_) { return FAIL; } };
    if (rxlBeside === null) try {
      const code = `const L = (${rxLineListener})(${JSON.stringify(RX_EAR)}); onmessage = (e) => { const d = e.data; let r; try { r = L[d.kind](d.x, d.sr, d.what, d.opt); } catch (_) { r = ${JSON.stringify(FAIL)}; } postMessage({ id: d.id, r }); };`;
      rxlBeside = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
      rxlBeside.onmessage = (e) => { const f = rxlAsked.get(e.data.id); if (f) f(e.data.r); };
      rxlBeside.onerror = () => { rxlBeside = false; [...rxlAsked.values()].forEach(f => f()); };
    } catch (_) { rxlBeside = false; }
    return new Promise(done => {
      if (!rxlBeside) { setTimeout(() => done(here()), 20); return; }
      const id = ++rxlLast; rxlAsked.set(id, (r) => { rxlAsked.delete(id); done(r || here()); });
      setTimeout(() => { const f = rxlAsked.get(id); if (f) f(); }, kind === "line" ? 15000 : 6000);   // doing it here would hold up the page, so only when it seems to have died
      rxlBeside.postMessage({ id, kind, x, sr, what, opt });
    });
  }
  // rec: what the page noticed while it was recording: where it heard keys go down (pos), and the silence it took out (cut)
  const rxlAsk = (x, sr, events, rec) => rxlSend("line", x, sr, events.map(e => ({ beat: e.beat, bar: e.bar, beatInBar: e.beatInBar, notes: e.notes.map(n => ({ midi: n.midi, hand: n.hand })) })), { count: rec.pos.length, on: rec.pos, cut: rec.cut, tune: rxTuneNow(), own: rxOwnT, give: rxGiveT, still: rxRoomNow(), usual: rxLoudAsRule() });
  const rxlRow = (x, sr, cols, opt) => rxlSend("row", x, sr, cols, opt);


  /* =====================================================================
     REFLEX 7 · THE TEACHER
     Three ladders (notes, chords, scales), one daily lesson, spaced review.
     Scheduling is ts-fsrs (FSRS-6); the ladders and promotion rules are below.
     ===================================================================== */
  const RX_PARTS = [0, 1, 3, 4, 5, 6, 2];   // every part, in lesson order, as guidedStage values
  const RX_PART_NAME = { 0: "Treble notes", 1: "Bass notes", 3: "Chords", 4: "Scales", 5: "Rhythm", 6: "Ear", 2: "In music" };
  /* THE LESSON PLAN. Reading is the spine: every lesson opens with notes (treble, then bass) and closes with a
     piece, which is reading in context and ends with a few bars played straight through while Reflex listens.
     Between them comes one skill, and the skill changes from lesson to lesson: rhythm, a scale, chords, or ear.
     The one practised longest ago goes next, so each comes round about every fourth lesson, except that a
     shaky play-through brings rhythm forward. Ties go in the order below, which puts the beat first. */
  const RX_SKILLS = [5, 4, 3, 6];
  function rxSkillOrder(exclude) {
    const t = rxTeacher(), last = t.lastPart || {};
    const when = (k) => (typeof last[k] === "number" ? last[k] : 0);
    const order = RX_SKILLS.filter(k => k !== exclude).sort((a, b) => when(a) - when(b));
    const lt = t.lastTakeTiming;
    if (lt && lt.shaky && lt.at > when(5) && exclude !== 5) return [5].concat(order.filter(k => k !== 5));
    const latest = RX_SKILLS.slice().sort((a, b) => when(b) - when(a))[0];
    let need = 1;
    try { need = rxPieceRhythmNeed(rxMusicBaseId(getCurrentGuidedSpec())); } catch (_) {}
    if (exclude !== 5 && latest !== 5 && need > ((t.rhythm && t.rhythm.level) || 1)) return [5].concat(order.filter(k => k !== 5));
    return order;
  }
  function rxLessonPlan() {
    if (rxMemOn) return [7];
    const t = rxTeacher();
    const today = formatLocalISODate(new Date());
    if (t.plan && t.plan.date === today && Array.isArray(t.plan.parts) && t.plan.parts.length === 4) return t.plan.parts;
    t.plan = { date: today, parts: [0, 1, rxSkillOrder()[0], 2] };
    return t.plan.parts;
  }

  /* ---------- scheduling: ts-fsrs, with Gemini's formula as the fallback before the library loads ---------- */
  function rxFsrs() {
    if (rxFsrsInst) return rxFsrsInst;
    const L = window.FSRS;
    if (!L || typeof L.fsrs !== "function") return null;
    try {
      rxFsrsInst = L.fsrs(L.generatorParameters({ enable_fuzz: false, enable_short_term: true, request_retention: 0.9, maximum_interval: 365 }));
    } catch (_) { rxFsrsInst = null; }
    return rxFsrsInst;
  }

  function rxCardOf(st, nowMs) {
    const L = window.FSRS;
    if (st.card && st.card.due) {
      const c = Object.assign({}, st.card);
      c.due = new Date(c.due);
      c.last_review = c.last_review ? new Date(c.last_review) : undefined;
      return c;
    }
    const c = L.createEmptyCard(new Date(nowMs));
    if (st.attempts > 0 && st.fsrsS > 0 && st.lastSeen) {
      // carry over what the old scheduler knew about this item
      const days = Math.max(1, Math.round(st.fsrsS));
      c.state = L.State.Review;
      c.stability = Math.max(0.1, st.fsrsS);
      c.difficulty = Math.max(1, Math.min(10, st.fsrsD || 5.5));
      c.reps = st.attempts;
      c.lapses = st.fsrsLapses || 0;
      c.scheduled_days = days;
      c.last_review = new Date(st.lastSeen);
      c.due = new Date(st.lastSeen + days * RX_DAY_MS);
    }
    return c;
  }

  function fsrsRetrievability(st, nowMs = Date.now()) {
    if (!st || !st.attempts || !st.fsrsS || st.fsrsS <= 0 || !st.lastSeen) return 0;
    const f = rxFsrs();
    if (!f) return fsrsRetrievabilityLegacy(st, nowMs);
    try {
      const r = f.get_retrievability(rxCardOf(st, nowMs), new Date(nowMs), false);
      return Number.isFinite(r) ? r : fsrsRetrievabilityLegacy(st, nowMs);
    } catch (_) { return fsrsRetrievabilityLegacy(st, nowMs); }
  }

  // grade: 1 = missed, 2 = right but slow, 3 = right, 4 = right and fast
  function fsrsReviewStat(st, grade, nowMs = Date.now()) {
    if (!st) return;
    const f = rxFsrs();
    if (!f) { fsrsReviewStatLegacy(st, grade, nowMs); return; }
    try {
      const g = Math.max(1, Math.min(4, grade));
      const next = f.next(rxCardOf(st, nowMs), new Date(nowMs), g).card;
      st.card = {
        due: +new Date(next.due), stability: next.stability, difficulty: next.difficulty,
        elapsed_days: next.elapsed_days, scheduled_days: next.scheduled_days, learning_steps: next.learning_steps || 0,
        reps: next.reps, lapses: next.lapses, state: next.state, last_review: nowMs
      };
      st.due = st.card.due;
      st.fsrsS = next.stability;
      st.fsrsD = next.difficulty;
      st.fsrsLapses = next.lapses;
      st.prevSeen = nowMs;
      st.lastSeen = nowMs;
      const stabScore = Math.min(1, Math.log1p(st.fsrsS) / Math.log1p(14));
      st.mastery = Math.round(Math.max(0, Math.min(100, (0.52 + 0.48 * stabScore) * 100)));
      st.rusted = false;
    } catch (_) { fsrsReviewStatLegacy(st, grade, nowMs); }
  }

  /* ---------- second opinion on pitch: pitchy (McLeod pitch method) ----------
     The main detector is YIN. When a clear McLeod reading sits exactly one or two octaves away from it,
     the reading is held for up to 140 ms so a passing octave slip is not counted as a wrong note. */
  let rxPitchy = null;
  let rxSplitSince = 0;
  let rxSplitCount = 0;

  /* ---------- lesson clock: minutes per part, indexed by guidedStage ---------- */
  // minutes per part, indexed by guidedStage (0 treble, 1 bass, 2 music, 3 chords, 4 scale, 5 rhythm, 6 ear).
  // About three quarters of a lesson is reading: the notes blocks plus the piece.
  function getGuidedStageMinsSplit(totalMins) {
    if (rxMemOn) { const out = [0, 0, 0, 0, 0, 0, 0, 0]; out[7] = Math.max(6, (totalMins || 15) - 2.5); return out; }
    const plan = (typeof rxLessonPlan === "function") ? rxLessonPlan() : [0, 1, 5, 2];
    const m = totalMins === 10 ? { n: 2, s: 3, mu: 3 } : totalMins === 20 ? { n: 4, s: 5, mu: 7 }
      : totalMins === 30 ? { n: 6, s: 8, mu: 10 } : { n: 3, s: 4, mu: 5 };
    const out = [m.n, m.n, m.mu, 0, 0, 0, 0];
    out[plan[2]] = m.s;
    return out;
  }

  /* ---------- the chord ladder ----------
     Item = "<chord>|<form>". Forms: rh / lh / both = read it on the staff;
     recall = only the name is shown; inv = root, first and second inversion in turn;
     prog = four chords in a row from their names. */
  const RX_CHORD_LEVELS = [
    { title: "C, F and G in the right hand", items: ["C|rh", "F|rh", "G|rh"],
      teach: "A triad skips a key between fingers: thumb, middle finger, little finger. C, F and G use only white keys, so the hand keeps one shape and just moves." },
    { title: "C, F and G in the left hand", items: ["C|lh", "F|lh", "G|lh"],
      teach: "The same three shapes mirrored: little finger on the bottom note, thumb on top." },
    { title: "C, F and G from memory", items: ["C|recall", "F|recall", "G|recall"],
      teach: "Only the chord name is shown. Picture the shape on the keys before you move, then play it." },
    { title: "A minor, D minor and E minor", items: ["Am|rh", "Dm|rh", "Em|rh", "Am|lh", "Dm|lh", "Em|lh"],
      teach: "Three minor triads on white keys. The hand shape is the same as C; the darker sound comes from where the triad starts." },
    { title: "The minor chords from memory", items: ["Am|recall", "Dm|recall", "Em|recall"],
      teach: "Name only. With C, F and G coming back as review, these six chords cover most songs in C." },
    { title: "G7, C7 and D7", items: ["G7|rh", "C7|rh", "D7|rh"],
      teach: "A seventh chord stacks one more skip on top of the triad. G7 leans toward C, C7 toward F, D7 toward G." },
    { title: "The sevenths from memory", items: ["G7|recall", "C7|recall", "D7|recall"],
      teach: "Name only. Find the plain triad first, then add the seventh on top." },
    { title: "D, A and E", items: ["D|rh", "A|rh", "E|rh", "D|lh", "A|lh", "E|lh"],
      teach: "These three have a black key in the middle: white, black, white. Let the middle finger sit a little further in." },
    { title: "D, A and E from memory", items: ["D|recall", "A|recall", "E|recall"],
      teach: "Name only. Remember white, black, white." },
    { title: "Both hands together", items: ["C|both", "F|both", "G|both", "Am|both"],
      teach: "The left hand plays the chord's name note low, and the right hand plays the chord above it. Land both at once." },
    { title: "Inversions of C, F and G", items: ["C|inv", "F|inv", "G|inv"],
      teach: "The same three notes with a different one on the bottom. Each chord comes in root position, first inversion and second inversion in turn." },
    { title: "B flat, E flat and G minor", items: ["Bb|rh", "Eb|rh", "Gm|rh"],
      teach: "The first chords that start on or lean on black keys. Read the flats in front of the notes before you place the hand." },
    { title: "B flat, E flat and G minor from memory", items: ["Bb|recall", "Eb|recall", "Gm|recall"],
      teach: "Name only." },
    { title: "B minor, F sharp minor, A7 and E7", items: ["Bm|rh", "F#m|rh", "A7|rh", "E7|rh"],
      teach: "Two minor triads with sharps, and the two sevenths that lead to D and A." },
    { title: "Those four from memory", items: ["Bm|recall", "F#m|recall", "A7|recall", "E7|recall"],
      teach: "Name only." },
    { title: "Four-note colours", items: ["Cmaj7|rh", "Fmaj7|rh", "Am7|rh", "Dm7|rh", "Csus4|rh"],
      teach: "Major sevenths and minor sevenths: the soft four-note chords of pop and jazz, plus the suspended fourth." },
    { title: "The four-note chords from memory", items: ["Cmaj7|recall", "Fmaj7|recall", "Am7|recall", "Dm7|recall", "Csus4|recall"],
      teach: "Name only." },
    { title: "Chord changes", items: ["prog_alfred|prog", "prog_pop|prog", "prog_indie|prog", "prog_g|prog", "prog_arctic|prog", "prog_jazz|prog"],
      teach: "Four chords in a row from their names. Keep going through the change; a steady slow pace beats a fast stumble." }
  ];

  /* ---------- the scale ladder: one scale per level, learned in steps ---------- */
  const RX_SCALE_LADDER = ["C", "G", "D", "Am_nat", "Am_harm", "F", "ARP_C", "A", "E", "Dm_harm", "Em_harm",
    "ARP_G", "ARP_F", "Bb", "Eb", "B", "ARP_Am", "Ab", "Db", "F#", "Cm_harm", "CHR"];

  function rxScaleSteps(key) {
    const spec = SCALE_SPECS[key] || SCALE_SPECS.C;
    const two = !!(spec.rhF2 || spec.steps2);
    return [
      { id: "rh", hand: "rh", oct: 1, fingers: "all", label: "Right hand", need: 2, npm: 0, days: 1,
        tip: "Every finger is numbered. Say the crossings out loud as you play them." },
      { id: "lh", hand: "lh", oct: 1, fingers: "all", label: "Left hand", need: 2, npm: 0, days: 1,
        tip: "Every finger is numbered. The left hand crosses over on the way up and tucks under on the way down." },
      { id: "both", hand: "both", oct: 1, fingers: "tucks", label: "Hands together", need: 2, npm: 50, days: 2,
        tip: "Only the first finger and the crossings are numbered now. The hands cross at different notes, so go slowly enough to stay together." },
      two ? { id: "both2", hand: "both", oct: 2, fingers: "tucks", label: "Hands together, two octaves", need: 2, npm: 66, days: 2,
        tip: "Two octaves. The fingering repeats; the only new moment is the join between the octaves." } : null,
      { id: "mem", hand: "both", oct: two ? 2 : 1, fingers: "off", hide: true, label: "From memory", need: 2, npm: 80, days: 2,
        tip: "No notes and no numbers. Play it up and down, hands together, from memory. Press Hint if you need to see it." }
    ].filter(Boolean);
  }

  /* ---------- saved teacher state ---------- */
  function rxFreshItem(avg) {
    return { mastery: 0, attempts: 0, cleanAttempts: 0, avgMs: avg, lastSeen: 0, prevSeen: 0, fsrsS: 0, fsrsD: 5.5, fsrsLapses: 0, days: 0, lastDay: "" };
  }
  function rxTeacher() {
    if (!state.teacher || typeof state.teacher !== "object") state.teacher = {};
    const t = state.teacher;
    if (!t.chords || typeof t.chords !== "object") t.chords = { level: 1 };
    if (!t.scales || typeof t.scales !== "object") t.scales = { level: 1, step: 0 };
    if (!t.chordItems) t.chordItems = {};
    if (!t.scaleItems) t.scaleItems = {};
    if (!t.scaleCards) t.scaleCards = {};
    if (!t.noteWork) t.noteWork = {};
    if (!t.rhythm || typeof t.rhythm !== "object") t.rhythm = { level: 1 };
    if (!t.rhythmItems) t.rhythmItems = {};
    if ((t.rhythmV || 1) < 2) {
      // three-four time went in as level 5, so saved levels from 5 up move one place
      if ((Number(t.rhythm.level) || 1) >= 5) t.rhythm.level = Number(t.rhythm.level) + 1;
      const moved = {};
      Object.keys(t.rhythmItems).forEach(k => { const bar = k.indexOf("|"), lv = Number(k.slice(0, bar)); moved[(lv >= 5 ? lv + 1 : lv) + k.slice(bar)] = t.rhythmItems[k]; });
      t.rhythmItems = moved; t.rhythmV = 2;
    }
    if (!t.ear || typeof t.ear !== "object") t.ear = { level: 1 };
    if (!t.earItems) t.earItems = {};
    if (!t.lastPart) t.lastPart = {};
    t.ear.level = Math.max(1, Math.min(RX_EAR_LEVELS.length, Number(t.ear.level) || 1));
    t.rhythm.level = Math.max(1, Math.min(RX_RHYTHM_LEVELS.length, Number(t.rhythm.level) || 1));
    t.chords.level = Math.max(1, Math.min(RX_CHORD_LEVELS.length, Number(t.chords.level) || 1));
    t.scales.level = Math.max(1, Math.min(RX_SCALE_LADDER.length, Number(t.scales.level) || 1));
    t.scales.step = Math.max(0, Number(t.scales.step) || 0);
    return t;
  }
  function rxMarkClean(st) {
    const d = formatLocalISODate(new Date());
    if (st.lastDay !== d) { st.lastDay = d; st.days = (st.days || 0) + 1; }
  }
  /* "Solid" = known, by one of two routes: right three times and already fast (you knew it),
     or right three times, on two different days, at the goal speed (you learned it). */
  function rxSolid(st, goalMs, fastMs) {
    if (!st || (st.cleanAttempts || 0) < 3) return false;
    if ((st.avgMs || 9999) <= fastMs) return true;
    const days = st.days || ((st.fsrsS || 0) >= 2 ? 2 : 1);
    return days >= 2 && (st.avgMs || 9999) <= goalMs;
  }
  function rxRecord(st, clean, ms, easyMs, goodMs) {
    st.attempts = (st.attempts || 0) + 1;
    if (clean) {
      st.cleanAttempts = (st.cleanAttempts || 0) + 1;
      st.avgMs = Math.round((st.avgMs || goodMs) * 0.7 + Math.min(4500, ms) * 0.3);
      rxMarkClean(st);
      fsrsReviewStat(st, ms <= easyMs ? 4 : (ms <= goodMs ? 3 : 2));
    } else {
      fsrsReviewStat(st, 1);
    }
  }

  const RX_SERIF = "Reflex Score, Georgia";
  // a hidden column shows only when it is the one being answered and its answer is on view
  function rxColHidden(col) { return !!(col && col.rxHide) && !(rxAns && (rxAns.all || currentCols[activeColIdx] === col)); }

  /* ---------- per-lesson runtime ---------- */
  let rxDealMark = [0, 0];
  let rxCurChord = null;
  let rxLastChordItem = "";
  let rxScaleRun = null;
  let rxRunMark = [0, 0];
  let rxScaleReviewsLeft = 1;
  let rxLessonEvents = [];
  let rxCaps = { notes: 40, chords: 24, scales: 6, rhythm: 12 };

  function rxPromptClean() {
    const dc = sprintCleanCount - rxDealMark[0], dt = sprintTotalCount - rxDealMark[1];
    return dt > 0 && dc === dt;
  }
  function rxResetLessonRuntime() {
    rxCurChord = null;
    rxLastChordItem = "";
    rxScaleRun = null;
    rxScaleReviewsLeft = rxLessonMins() >= 20 ? 2 : 1;
    rxLessonEvents = [];
    rxLessonPiece = "";
    rxLessonTakeDone = false;
    rxHandsPass = 0;
  }
  function rxPartFinished() {
    const target = (getGuidedStageMinsSplit(rxLessonMins())[guidedStage] || 3) * 60;
    const sec = guidedStageSec[guidedStage] || 0;
    const n = guidedStageStep;
    if (guidedStage <= 1) return (sec >= target && n >= 10) || n >= rxCaps.notes;
    if (guidedStage === 3) return (sec >= target && n >= 8) || n >= rxCaps.chords;
    if (guidedStage === 4) return (sec >= target && n >= 2) || n >= rxCaps.scales;
    if (guidedStage === 5) return (sec >= target && n >= 4) || n >= rxCaps.rhythm;
    if (guidedStage === 6) return (sec >= target && n >= 6) || n >= (rxCaps.ear || 14);
    if (guidedStage === 7) return false;   // the memory stream decides its own end
    return false;
  }
  function rxNextPart() {
    const prev = guidedStage;
    guidedStageDone[prev] = true;
    const t0 = rxTeacher(); if (!t0.lastPart) t0.lastPart = {};
    t0.lastPart[prev] = Date.now();
    // the last note of the old part may still be ringing; it must not count against the first prompt of the new one
    if (micActive) ignoreMicUntilTs = Math.max(ignoreMicUntilTs, performance.now() + 700);
    const plan = rxLessonPlan();
    const next = plan.includes(prev) ? plan[plan.indexOf(prev) + 1] : (RX_PARTS.slice(RX_PARTS.indexOf(prev) + 1).find(k => plan.includes(k)) || 2);
    guidedStage = next;
    guidedStageStep = 0;
    remediationQueue = [];
    if (next === 2) { guidedPieceBarIdx = 0; guidedPiecePass = 0; }
    if (next === 3) { rxCurChord = null; }
    if (next === 4) { rxScaleRun = null; scaleMeasures = []; }
    if (prev === 5) rxRhythmBeat(false);
    if (next === 5) { rxCurRhythm = null; rxRhythmBeat(true); }
    if (next === 6) { rxCurEar = null; }
    let intro = RX_PART_NAME[next];
    if (next === 3) intro = `chords, level ${rxTeacher().chords.level}: ${rxChordLevel().title}`;
    if (next === 4) { const c = rxScaleCfg(); intro = `${SCALE_SPECS[c.key].name}, ${c.label.toLowerCase()}`; }
    if (next === 2) intro = `${(BEGINNER_PIECES[rxMusicPieceId(getCurrentGuidedSpec())] || BEGINNER_PIECES.ode_rh).name}`;
    if (next === 1) intro = "bass notes";
    if (next === 5) intro = `rhythm, level ${rxTeacher().rhythm.level}: ${rxRhythmLevel().title.toLowerCase()}`;
    if (next === 6) intro = `ear, level ${rxTeacher().ear.level}: ${rxEarLevel().title.toLowerCase()}`;
    dealPrompt();
    setVerdict("hit", `${RX_PART_NAME[prev]} done. Next: ${intro}.`, "");
  }

  /* ---------- notes ---------- */
  function rxNotePool(spec, isRH) {
    const prev = rxPreviewPositions(spec, isRH ? "treble" : "bass").map(q => q.id);
    const cur = prev.concat((isRH ? spec.rhIds : spec.lhIds).filter(id => POS_BY_ID[id] && !prev.includes(id)));
    const seen = new Set(cur);
    const due = [];
    const now = Date.now();
    for (const lv of GUIDED_CURRICULUM_LEVELS) {
      if (lv.level >= spec.level) break;
      for (const id of (isRH ? lv.rhIds : lv.lhIds)) {
        if (seen.has(id) || !POS_BY_ID[id]) continue;
        seen.add(id);
        const st = state.noteStats[id];
        if (!st || !st.attempts || (st.due ? st.due <= now : fsrsRetrievability(st, now) < 0.9)) due.push(id);
      }
    }
    due.sort((a, b) => ((state.noteStats[a] || {}).due || 0) - ((state.noteStats[b] || {}).due || 0));
    const ids = cur.concat(due.slice(0, Math.max(2, cur.length)));
    return (ids.length ? ids : [isRH ? "C4_RH" : "C4_LH"]).map(id => POS_BY_ID[id]);
  }
  function rxNoteWork(kind) {
    const t = rxTeacher();
    const lvl = getCurrentGuidedSpec().level;
    if (!t.noteWork[lvl]) t.noteWork[lvl] = {};
    t.noteWork[lvl][kind] = (t.noteWork[lvl][kind] || 0) + 1;
  }
  function rxNoteLevelStatus(spec) {
    const ids = [...new Set([...spec.rhIds, ...spec.lhIds])].filter(id => POS_BY_ID[id]);
    const solid = ids.filter(id => rxSolid(state.noteStats[id], 1500, 1150));
    const work = rxTeacher().noteWork[spec.level] || {};
    const needPhr = (spec.style === "flow" || spec.style === "intervals") ? 6 : 0;
    const needDuo = (spec.style === "twohand" || spec.style === "chords_mix") ? 4 : 0;
    const needs = [];
    if (solid.length < ids.length) needs.push(`${ids.length - solid.length} more ${ids.length - solid.length === 1 ? "note" : "notes"} to make solid`);
    if ((work.phr || 0) < needPhr) needs.push(`${needPhr - (work.phr || 0)} more clean phrases`);
    if ((work.duo || 0) < needDuo) needs.push(`${needDuo - (work.duo || 0)} more clean two-hand reads`);
    if ((work.piece || 0) < 1) needs.push("the piece read through once");
    return { ids, solid, needs, done: needs.length === 0 };
  }
  function rxNotesPromptDone() {
    const multi = currentCols.length > 1 || (currentCols[0] && currentCols[0].notes.length > 1);
    if (multi && rxPromptClean()) rxNoteWork("phr");
  }

  /* ---------- chords ---------- */
  function rxChordLevel() { return RX_CHORD_LEVELS[rxTeacher().chords.level - 1]; }
  function rxChordStat(id) {
    const t = rxTeacher();
    if (!t.chordItems[id]) t.chordItems[id] = rxFreshItem(/\|(recall|prog|inv)$/.test(id) ? 2500 : 1900);
    return t.chordItems[id];
  }
  function rxChordSolid(id) {
    const slow = /\|(recall|prog|inv)$/.test(id);
    return rxSolid(rxChordStat(id), slow ? 3000 : 2600, slow ? 1900 : 1700);
  }
  function rxChordHand() {
    const f = rxCurChord ? rxCurChord.form : "rh";
    return f === "lh" ? "lh" : (f === "both" ? "both" : "rh");
  }
  function rxPickChordItem() {
    const t = rxTeacher();
    const now = Date.now();
    const cands = [];
    let gateUsed = false;
    rxChordLevel().items.forEach(id => {
      const st = rxChordStat(id);
      if (rxChordSolid(id)) { cands.push([id, 22]); return; }
      if ((st.cleanAttempts || 0) < 2) {
        if (gateUsed) return;          // one new chord at a time
        gateUsed = true;
        cands.push([id, st.attempts ? 150 : 190]);
        return;
      }
      cands.push([id, 110]);
    });
    for (let i = 0; i < t.chords.level - 1; i++) {
      RX_CHORD_LEVELS[i].items.forEach(id => {
        const st = rxChordStat(id);
        cands.push([id, !st.attempts ? 26 : ((st.due || 0) <= now ? 70 : 2)]);
      });
    }
    if (cands.length > 1) cands.forEach(c => { if (c[0] === rxLastChordItem) c[1] *= 0.08; });
    let r = Math.random() * cands.reduce((a, c) => a + c[1], 0);
    for (const c of cands) { r -= c[1]; if (r <= 0) return c[0]; }
    return cands[0][0];
  }
  function rxChordTarget() {
    let it = rxCurChord;
    if (!it || it.done) {
      const id = rxPickChordItem();
      const cut = id.lastIndexOf("|");
      it = rxCurChord = { id, cid: id.slice(0, cut), form: id.slice(cut + 1), step: 0, clean: true, ms: 0, done: false };
      rxLastChordItem = id;
    }
    const st = rxChordStat(it.id);
    const lvlNo = rxTeacher().chords.level;
    let chord, inv = 0, badge;
    if (it.form === "prog") {
      const prog = CHORD_PROGRESSIONS[it.cid];
      chord = CHORD_BY_ID[prog.seq[it.step % prog.seq.length]] || CHORD_BY_ID.C;
      badge = `Chords ${lvlNo} · ${prog.seq.join(" – ")} · chord ${(it.step % prog.seq.length) + 1} of ${prog.seq.length}`;
    } else {
      chord = CHORD_BY_ID[it.cid] || CHORD_BY_ID.C;
      if (it.form === "inv" && !chord.is7th) inv = (st.attempts || 0) % 3;
      const how = it.form === "recall" ? "from memory" : (it.form === "lh" ? "left hand" : (it.form === "both" ? "both hands" : (it.form === "inv" ? ["root position", "first inversion", "second inversion"][inv] : "right hand")));
      badge = `Chords ${lvlNo} · ${chord.name}, ${how}`;
    }
    activeChordId = chord.id;
    activeChordInv = inv;
    const isNew = it.form !== "prog" && (st.cleanAttempts || 0) < 2;
    return { chord, badge, showFirstRepCue: isNew && it.form !== "recall" };
  }
  function buildFamiliarChordPrompt(isDailyChords = false) {
    const cols = buildFamiliarChordPromptInner(isDailyChords);
    if (isDailyChords && rxCurChord && cols[0]) {
      const it = rxCurChord;
      const chord = CHORD_BY_ID[activeChordId] || CHORD_BY_ID.C;
      const st = rxChordStat(it.id);
      if (it.form === "recall" || it.form === "prog") {
        cols[0].rxHide = true;
        cols[0].shapeHeader = chord.symbol;
        cols[0].notes.forEach(n => { n.finger = null; });
        cols[0].chordRuleCue = (st.cleanAttempts || 0) < 2
          ? `${chord.name} from its name. Picture the shape, then play it. Hint shows the notes.`
          : "";
      } else if ((st.cleanAttempts || 0) < 2 && !cols[0].chordRuleCue) {
        cols[0].chordRuleCue = chord.shapeCue || "";
      }
      if (guidedStageStep === 0 && !st.attempts) cols[0].chordRuleCue = rxChordLevel().teach;
    }
    return cols;
  }
  function rxChordAnswered(col, clean, ms) {
    if (getEffectiveSubmode() !== "daily_chords" || !rxCurChord || !col.chordId) return;
    const it = rxCurChord;
    if (it.form === "prog") { it.clean = it.clean && clean; it.ms += ms; return; }
    rxRecord(rxChordStat(it.id), clean, ms, 1150, 2650);
  }
  function rxCheckChordLevelUp() {
    const t = rxTeacher();
    const lvl = rxChordLevel();
    if (!lvl.items.every(rxChordSolid) || t.chords.level >= RX_CHORD_LEVELS.length) return false;
    t.chords.level++;
    rxLessonEvents.push(`Chords: level ${t.chords.level - 1} learned (${lvl.title})`);
    return true;
  }

  /* ---------- scales ---------- */
  function rxScaleStat(id) {
    const t = rxTeacher();
    if (!t.scaleItems[id]) t.scaleItems[id] = { attempts: 0, clean: 0, best: 0, days: 0, lastDay: "" };
    return t.scaleItems[id];
  }
  function rxScaleCard(key) {
    const t = rxTeacher();
    if (!t.scaleCards[key]) t.scaleCards[key] = rxFreshItem(0);
    return t.scaleCards[key];
  }
  function rxPlanScaleRun() {
    const t = rxTeacher();
    const now = Date.now();
    rxRunMark = [sprintCleanCount, sprintTotalCount];
    if (rxScaleReviewsLeft > 0) {
      let best = null;
      for (let i = 0; i < t.scales.level - 1; i++) {
        const k = RX_SCALE_LADDER[i];
        const card = t.scaleCards[k];
        const due = card && card.attempts ? (card.due || 0) : 0;
        if (due <= now && (!best || due < best.due)) best = { key: k, due };
      }
      if (best) {
        rxScaleReviewsLeft--;
        const steps = rxScaleSteps(best.key);
        return Object.assign({ key: best.key, review: true, stepIdx: steps.length - 1, stepCount: steps.length }, steps[steps.length - 1], { label: "Review, from memory" });
      }
    }
    const key = RX_SCALE_LADDER[t.scales.level - 1];
    const steps = rxScaleSteps(key);
    const idx = Math.min(t.scales.step, steps.length - 1);
    return Object.assign({ key, review: false, stepIdx: idx, stepCount: steps.length }, steps[idx]);
  }
  function rxScaleCfg() {
    if (!rxScaleRun) rxScaleRun = rxPlanScaleRun();
    return rxScaleRun;
  }
  function rxFingerMode() {
    return getEffectiveSubmode() === "daily_scale" ? rxScaleCfg().fingers : state.scaleFingerMode;
  }
  function rxTagScaleCols(cols) {
    if (getEffectiveSubmode() !== "daily_scale" || !cols) return;
    const hide = !!rxScaleCfg().hide;
    cols.forEach(c => { c.rxHide = hide; });
  }
  function rxScaleRunDone() {
    const t = rxTeacher();
    const run = rxScaleCfg();
    const dc = sprintCleanCount - rxRunMark[0], dt = sprintTotalCount - rxRunMark[1];
    const clean = scaleCleanRun && dt > 0 && dc === dt;
    let npm = 0;
    if (scaleRunNoteCount >= 5 && scaleRunStartTs > 0) {
      const span = (performance.now() - scaleRunStartTs) / 1000;
      if (span > 0.8) npm = Math.max(20, Math.min(240, Math.round(((scaleRunNoteCount - 1) / span) * 60)));
    }
    const name = SCALE_SPECS[run.key].name;
    const st = rxScaleStat(`${run.key}|${run.id}`);
    st.attempts++;
    if (clean) {
      st.clean++;
      rxMarkClean(st);
      if (npm > (st.best || 0)) st.best = npm;
      const legacy = state.scaleStats[run.key];
      if (legacy) {
        legacy[run.hand] = Math.min(100, (legacy[run.hand] || 0) + 35);
        if (npm > (legacy.bestBpm || 0)) legacy.bestBpm = npm;
      }
    }
    let msg;
    if (run.review) {
      const card = rxScaleCard(run.key);
      card.attempts = (card.attempts || 0) + 1;
      fsrsReviewStat(card, clean ? (npm >= run.npm * 1.2 ? 4 : 3) : 1);
      msg = clean ? `${name} is still in your hands. It comes back in ${Math.max(1, Math.round(card.fsrsS || 1))} days.` : `${name} needed a look. It comes back tomorrow.`;
    } else {
      const fastEnough = !run.npm || (st.best || 0) >= run.npm;
      const settled = (st.days || 0) >= run.days || (run.npm > 0 && (st.best || 0) >= run.npm * 1.3);
      if (st.clean >= run.need && fastEnough && settled) {
        t.scales.step = run.stepIdx + 1;
        if (t.scales.step >= run.stepCount) {
          const card = rxScaleCard(run.key);
          card.attempts = (card.attempts || 0) + 1;
          fsrsReviewStat(card, 3);
          rxLessonEvents.push(`Scales: ${name} learned`);
          if (t.scales.level < RX_SCALE_LADDER.length) {
            t.scales.level++;
            t.scales.step = 0;
            msg = `${name} learned. Next scale: ${SCALE_SPECS[RX_SCALE_LADDER[t.scales.level - 1]].name}.`;
          } else {
            t.scales.step = run.stepCount - 1;
            msg = `${name} learned. That was the last scale on the ladder.`;
          }
        } else {
          const nx = rxScaleSteps(run.key)[t.scales.step];
          rxLessonEvents.push(`Scales: ${name}, ${run.label.toLowerCase()} passed`);
          msg = `${name}, ${run.label.toLowerCase()}: passed. Next: ${nx.label.toLowerCase()}.`;
        }
      } else if (!clean) {
        msg = `${name}: a wrong note or a hint in that run. Slow down and take it again.`;
      } else if (st.clean < run.need) {
        msg = `Clean run${npm ? ` at ${npm} notes a minute` : ""}. One more like that.`;
      } else if (!fastEnough) {
        msg = `Clean at ${npm || st.best} notes a minute. The goal for this step is ${run.npm}.`;
      } else {
        msg = `Clean and at speed. Play it once more tomorrow and this step is done.`;
      }
    }
    saveState();
    return msg;
  }

  /* ---------- the lesson: what happens after each chord or scale run ---------- */
  function rxAdvanceDailyPart() {
    const sub = getEffectiveSubmode();
    if (sub === "daily_chords") {
      const it = rxCurChord;
      const clean = rxPromptClean();
      let levelUp = false;
      if (it) {
        if (it.form === "prog") {
          it.step++;
          const seq = CHORD_PROGRESSIONS[it.cid].seq;
          if (it.step >= seq.length) {
            rxRecord(rxChordStat(it.id), it.clean && clean, it.ms / seq.length, 1300, 2900);
            it.done = true;
          }
        } else {
          it.done = true;
        }
      }
      guidedStageStep++;
      levelUp = rxCheckChordLevelUp();
      saveState();
      if (rxPartFinished()) { rxNextPart(); return; }
      dealPrompt();
      if (levelUp) setVerdict("hit", `Chord level ${rxTeacher().chords.level - 1} learned. New: ${rxChordLevel().title}.`, "");
      return;
    }
    if (sub === "daily_scale") {
      if (scaleMeasureIdx < scaleMeasures.length - 1) {
        scaleMeasureIdx++;
        dealPrompt(true);
        return;
      }
      const msg = rxScaleRunDone();
      guidedStageStep++;
      rxScaleRun = null;
      if (rxPartFinished()) { rxNextPart(); return; }
      startScaleSession();
      setVerdict("hit", msg, "");
      return;
    }
    dealPrompt();
  }

  function rxSyncPlanChips() {
    try {
      const plan = rxLessonPlan();
      document.querySelectorAll("[data-gstage]").forEach(b => { b.style.display = plan.includes(Number(b.dataset.gstage)) && !rxMemOn ? "" : "none"; });
    } catch (_) {}
  }
  function rxResetLesson(noteLevel) {
    if (noteLevel) state.guidedLevel = noteLevel;
    guidedStage = rxMemOn ? 7 : 0;
    guidedStageStep = 0;
    guidedPieceBarIdx = 0;
    guidedPiecePass = 0;
    guidedStageDone = [false, false, false, false, false, false, false, false];
    guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
    rxRhythmBeat(false);
    if (rxMemOn) rxMemReset();
    rxCurEar = null;
    rxSyncPlanChips();
    scaleMeasures = [];
    rxResetLessonRuntime();
    resetSprintMetrics();
    saveState();
    if (typeof window.__syncGuidedLevelDropdown === "function") window.__syncGuidedLevelDropdown();
    dealPrompt();
  }

  function rxTrackLines() {
    const t = rxTeacher();
    const gSpec = getCurrentGuidedSpec();
    const ns = rxNoteLevelStatus(gSpec);
    const cl = rxChordLevel();
    const cSolid = cl.items.filter(rxChordSolid).length;
    const sKey = RX_SCALE_LADDER[t.scales.level - 1];
    const steps = rxScaleSteps(sKey);
    const sStep = steps[Math.min(t.scales.step, steps.length - 1)];
    return {
      notes: `Level ${gSpec.level} of ${GUIDED_CURRICULUM_LEVELS.length}: ${ns.solid.length} of ${ns.ids.length} notes solid`,
      notesNeeds: ns.needs,
      chords: `Level ${t.chords.level} of ${RX_CHORD_LEVELS.length}: ${cSolid} of ${cl.items.length} solid`,
      scales: `${SCALE_SPECS[sKey].name}: step ${Math.min(t.scales.step, steps.length - 1) + 1} of ${steps.length}, ${sStep.label.toLowerCase()}`,
      rhythm: `Level ${t.rhythm.level} of ${RX_RHYTHM_LEVELS.length}: ${rxRhythmLevel().items.filter(rxRhythmSolid).length} of ${rxRhythmLevel().items.length} patterns solid`,
      ear: `Level ${t.ear.level} of ${RX_EAR_LEVELS.length}: ${rxEarLevel().items.filter(x => rxEarSolidId(`${t.ear.level}|${x}`)).length} of ${rxEarLevel().items.length} solid`
    };
  }

  function rxFinishLesson() {
    // the last step of a lesson with a piece: play its first bars straight through, at your own speed
    if (!rxLessonTakeDone && rxLessonPiece && BEGINNER_PIECES[rxLessonPiece] && !rxTakeOn) {
      rxLessonTakeDone = true;
      rxOpenTake({ pieceId: rxLessonPiece, from: 0, bars: 4, lesson: true, onClose: () => rxFinishLesson() });
      return;
    }
    guidedStageDone[2] = true;
    const t = rxTeacher();
    t.plan = null;   // the next lesson, even later today, gives the resting blocks their turn
    const gSpec = getCurrentGuidedSpec();
    rxNoteWork("piece");
    rxCountPiecePlay();
    updateHudAndStrips();
    const stats = formatDebriefBadges();
    const totalActiveSec = guidedStageSec.reduce((a, b) => a + b, 0);
    const medMs = computeMedianMs(guidedSingleNoteTimes);
    const medSec = medMs !== null ? Number((medMs / 1000).toFixed(2)) : null;
    const ns = rxNoteLevelStatus(gSpec);
    const prevMeta = state.guidedCompleted[gSpec.level] || {};
    const sessionsOnLevel = (prevMeta.sessions || 0) + 1;
    state.guidedCompleted[gSpec.level] = {
      doneAt: ns.done ? Date.now() : (prevMeta.doneAt || 0),
      bestAcc: Math.max(stats.acc, prevMeta.bestAcc || 0),
      refreshStage: prevMeta.refreshStage || 0,
      sessions: sessionsOnLevel
    };
    if (!Array.isArray(state.guidedHistory)) state.guidedHistory = [];
    state.guidedHistory.push({
      date: formatLocalISODate(new Date()), level: gSpec.level, notesAnswered: sprintTotalCount,
      cleanPct: stats.acc, medianSec: medSec, chordLevel: t.chords.level, scaleLevel: t.scales.level
    });
    if (state.guidedHistory.length > RX_HISTORY_KEEP) state.guidedHistory = state.guidedHistory.slice(-RX_HISTORY_KEEP);

    let headline = `Day ${sessionsOnLevel} on note level ${gSpec.level}`;
    const lastLevel = gSpec.level >= GUIDED_CURRICULUM_LEVELS.length;
    if (ns.done && !lastLevel) {
      state.guidedLevel = gSpec.level + 1;
      const nextSpec = GUIDED_CURRICULUM_LEVELS[gSpec.level];
      rxLessonEvents.unshift(`Notes: level ${gSpec.level} learned. Next: ${nextSpec.title}`);
      headline = `Note level ${gSpec.level + 1} unlocked`;
    } else if (ns.done) {
      headline = "Every note level is learned";
    }
    saveState();
    refreshPracticePlanProgress();
    if (typeof window.__syncGuidedLevelDropdown === "function") window.__syncGuidedLevelDropdown();

    const lines = rxTrackLines();
    const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const rows = [
      ["Notes", lines.notes + (ns.done ? "" : (ns.needs.length ? ". Still needed: " + ns.needs.join(", ") : ""))],
      ["Chords", lines.chords],
      ["Scales", lines.scales],
      ["Rhythm", lines.rhythm],
      ["Ear", lines.ear]
    ].map(r => `<div class="rx-sum-row"><b>${r[0]}</b><span>${esc(r[1])}</span></div>`).join("");
    const events = rxLessonEvents.length
      ? `<div class="rx-sum-events">${rxLessonEvents.map(e => `<div>${esc(e)}</div>`).join("")}</div>`
      : "";
    const body = ns.done
      ? "The new material starts with your next lesson. Everything you have learned comes back on a schedule so it stays."
      : "Notes move up when every note on the level is right three times, on two different days, in about a second and a half. Notes you already know fast move up the same day.";
    const badges = [
      totalActiveSec >= 45 ? `${formatClockMMSS(totalActiveSec)} played` : `${rxLessonMins()} minute plan`,
      `${stats.acc}% clean`,
      medSec !== null ? `${formatGuidedMedianSec(medMs)} per note` : null
    ].filter(Boolean);
    showStageOverlay("Lesson complete", headline, body,
      () => rxResetLesson(state.guidedLevel),
      "One more lesson with a beat",
      () => { rxResetLesson(state.guidedLevel); if (pulsePresetIdx === 0) cycleTempoPulse(); },
      badges, `<div class="rx-sum">${events}${rows}</div>` + renderGuidedProgressHtml(true));
    document.getElementById("ovPrimaryBtn").textContent = "Done";
  }

  /* ---------- the Program page: all three ladders, where you are, and a way to start higher ---------- */
  function rxRenderProgram() {}

  /* ---------- desk layout: the lesson steps live in the page head ---------- */
  function rxMountDesk() { rxAddPieceOptions(); }

  /* ---------- "today": what this lesson holds, shown when the app opens ---------- */
  function rxShowToday() { rxRenderPage(rxView); }

  /* ---------- stay current: a restored window can hold an old copy of the page, so ask the site which build is live ---------- */
  (function rxWatchBuild() {
    const mine = "20261211-224500";
    const check = () => {
      try {
        fetch("sw.js", { cache: "no-store" }).then(r => (r.ok ? r.text() : "")).then(txt => {
          const m = /const BUILD = "([^"]+)"/.exec(txt);
          if (!m || m[1] === mine || rxPlaying) return;   // never in the middle of playing; it looks again the next time the page is opened
          let seen = "";
          try { seen = sessionStorage.getItem("rx-build-reload") || ""; } catch (_) {}
          if (seen === m[1]) return;
          try { sessionStorage.setItem("rx-build-reload", m[1]); } catch (_) {}
          location.reload();
        }).catch(() => {});
      } catch (_) {}
    };
    setTimeout(check, 1500);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  })();

  /* =====================================================================
     RHYTHM: one note, played in time. Each prompt is one bar of a pattern and a landing note.
     Grading uses the gaps between your notes against your own average beat for the bar,
     so microphone delay cancels out; with the beat on, the bar must also stay near it.
     ===================================================================== */
  const RX_BEATS = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, "8": 0.5, "16": 0.25, "3": 1 / 3, wr: 4, hr: 2, qr: 1, "8r": 0.5 };
  const RX_DUR_NAME = { w: "whole note", hd: "dotted half note", h: "half note", qd: "dotted quarter note", q: "quarter note", "8": "eighth note", "16": "sixteenth note", "3": "triplet eighth" };
  // a bar that needs a word of its own when it is new
  const RX_RHYTHM_TIP = { "2|q h q": "The half note starts on count 2 and lasts through count 3.", "5|hd": "In three-four a dotted half note fills the bar.", "6|8 8 8 8 h": "Two eighth notes share one count. Keep all four even." };
  const RX_RHYTHM_LEVELS = [
    { title: "Quarter and half notes", items: ["q q q q", "h h", "q q h", "h q q"],
      teach: "A quarter note takes one count, a half note two. The last note starts the next bar." },
    { title: "Whole notes", items: ["w", "q h q", "h q q", "q q q q"],
      teach: "A whole note fills the bar. Hold it for all four counts." },
    { title: "Rests", items: ["q qr q q", "q q qr q", "h qr q", "q qr h"],
      teach: "In a rest you lift your hand and keep counting, then come back in." },
    { title: "Dotted half notes", items: ["hd q", "q hd", "hd q"],
      teach: "A dot adds half the note’s length again, so a dotted half note takes three counts." },
    { title: "Three-four time", items: ["q q q", "h q", "q h", "hd"], landing: "hd", meter: 3,
      teach: "Three beats in a bar, as in a waltz. Count 1 2 3 and lean on the 1." },
    { title: "Eighth notes", items: ["q 8 8 q q", "8 8 8 8 h", "q q 8 8 q", "8 8 q h"],
      teach: "Two eighth notes share one count. Say “and” on the second one." },
    { title: "Dotted quarter and eighth", items: ["qd 8 h", "qd 8 q q", "h qd 8"],
      teach: "The dotted quarter lasts a count and a half, so the eighth lands on an “and.”" },
    { title: "Off the beat", items: ["8 q 8 h", "8 q q q 8", "q 8 q 8 q"],
      teach: "Some notes start on the “and,” between two clicks. Keep counting through them." },
    { title: "Triplets", items: ["q 3 3 3 h", "3 3 3 q h", "q q 3 3 3 q", "3 3 3 3 3 3 h"],
      teach: "Three triplet notes share one count, evenly. Start each group on the click." },
    { title: "Sixteenth notes", items: ["q 16 16 16 16 h", "16 16 16 16 q h", "q 8 16 16 q q", "8 16 16 8 16 16 h"],
      teach: "Four sixteenth notes share one count. Say 1 e & a, with the click on the number." },
    { title: "Six-eight time", items: ["8 8 8 8 8 8", "qd qd", "q 8 q 8", "qd q 8"], landing: "hd", compound: true,
      teach: "Two big beats in a bar, each split into three eighths. Lean on 1 and 4." }
  ];
  let rxCurRhythm = null;
  let rxLastRhythmId = "";
  let rxBeatByRhythm = false;

  function rxRhythmLevel() { return RX_RHYTHM_LEVELS[rxTeacher().rhythm.level - 1]; }
  function rxRhythmId(lvlIdx, pat) { return `${lvlIdx + 1}|${pat}`; }
  function rxRhythmStat(id) {
    const t = rxTeacher();
    if (!t.rhythmItems[id]) t.rhythmItems[id] = rxFreshItem(1000);
    return t.rhythmItems[id];
  }
  function rxRhythmSolidId(id) {
    const st = rxRhythmStat(id);
    return (st.cleanAttempts || 0) >= 3 && ((st.days || 0) >= 2 || (st.cleanAttempts || 0) >= 5);
  }
  function rxRhythmSolid(pat) { return rxRhythmSolidId(rxRhythmId(rxTeacher().rhythm.level - 1, pat)); }
  function rxRhythmTitle() {
    return `Rhythm ${rxTeacher().rhythm.level} · ${rxRhythmLevel().title}`;
  }
  /* Six-eight: the click ticks every eighth note and accents 1 and 4, so you feel two big beats split in three.
     The quarter-note tempo stays the same, so the grader's arithmetic does not change. */
  let rxCompound = false, rxMeter = 4;   // rxMeter: beats in the bar for the click's accent (3 or 4); six-eight sets rxCompound
  function rxSetMeter(meter, compound) {
    if (meter === rxMeter && compound === rxCompound) return;
    rxMeter = meter; rxCompound = compound;
    if (pulsePresetIdx > 0) { pulsePresetIdx = (pulsePresetIdx - 1 + PULSE_PRESETS.length) % PULSE_PRESETS.length; cycleTempoPulse(); }
  }
  function rxAccentEvery() { return rxCompound ? 3 : rxMeter; }
  function rxCountIn() { return rxCompound ? 6 : rxMeter < 3 ? 4 : rxMeter; }
  // on a practice page the click counts in the piece's own time; everything else is in four
  function rxPageMeter() {
    if (rxPlaying === "lesson") return;
    const m = activeMode === "pieces" ? rxMeterOf(BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh) : null;
    rxSetMeter(m ? m.count : 4, !!(m && m.three));
  }
  // the rhythm stand shows its time signature: 6/8 for six-eight items, 4/4 when the pattern fills four beats
  function rxRhythmTimeSig() {
    if ((guidedStage !== 5 && !rxMemRhythm) || !rxCurRhythm) return null;
    if (rxCompound) return "6/8";
    const beats = rxCurRhythm.pattern.reduce((a, d) => a + (RX_BEATS[d] || 1), 0);
    if (rxMeter === 3 && Math.abs(beats - 3) < 1e-6) return "3/4";
    return Math.abs(beats - 4) < 1e-6 ? "4/4" : null;
  }
  // beams for the rhythm stand: eighths and sixteenths joined within each beat (each dotted-quarter beat in six-eight)
  function rxMakeBeams(VF, cols, notes) {
    const out = [];
    if ((guidedStage !== 5 && !rxMemRhythm) || !VF.Beam) return out;
    const unit = rxCompound ? 1.5 : 1;
    let pos = 0, run = [], own = [], runG = -1;
    const flush = () => { if (run.length >= 2) { try { out.push({ beam: new VF.Beam(run, true), cols: own, notes: run }); } catch (_) {} } run = []; own = []; };
    cols.forEach((c, i) => {
      const code = String(c.duration || "q");
      let len = RX_DUR_BEATS[code.replace(/r$/, "")] || 1;
      if (c.rxTup) len *= c.rxTup[1] / c.rxTup[0];
      const g = Math.floor(pos / unit + 1e-6);
      const beamable = !c.rxRest && !/r$/.test(code) && /^(8|8d|16|16d|32)$/.test(code) && notes[i] && !(notes[i] instanceof VF.GhostNote);
      if (!beamable || g !== runG) flush();
      if (beamable) { run.push(notes[i]); own.push(i); runG = g; }
      pos += len;
    });
    flush();
    return out;
  }
  function rxRhythmBeat(on) {
    if (!on) rxSetMeter(4, false);
    try {
      if (on) {
        if (pulsePresetIdx === 0) { rxBeatByRhythm = true; let guard = 0; while (pulsePresetIdx !== 2 && guard++ < 4) cycleTempoPulse(); }
      } else if (rxBeatByRhythm) {
        rxBeatByRhythm = false;
        let guard = 0;
        while (pulsePresetIdx !== 0 && guard++ < 4) cycleTempoPulse();
      }
    } catch (_) {}
  }
  function rxPickRhythm() {
    const t = rxTeacher();
    const now = Date.now();
    const lvlIdx = t.rhythm.level - 1;
    const cands = [];
    let gate = false;
    [...new Set(rxRhythmLevel().items)].forEach(pat => {
      const id = rxRhythmId(lvlIdx, pat);
      const st = rxRhythmStat(id);
      if (rxRhythmSolidId(id)) { cands.push([id, 20]); return; }
      if ((st.cleanAttempts || 0) < 2) { if (gate) return; gate = true; cands.push([id, 180]); return; }
      cands.push([id, 110]);
    });
    for (let i = 0; i < lvlIdx; i++) {
      [...new Set(RX_RHYTHM_LEVELS[i].items)].forEach(pat => {
        const id = rxRhythmId(i, pat);
        const st = rxRhythmStat(id);
        cands.push([id, !st.attempts ? 14 : ((st.due || 0) <= now ? 50 : 2)]);
      });
    }
    if (cands.length > 1) cands.forEach(c => { if (c[0] === rxLastRhythmId) c[1] *= 0.25; });
    let r = Math.random() * cands.reduce((a, c) => a + c[1], 0);
    for (const c of cands) { r -= c[1]; if (r <= 0) return c[0]; }
    return cands[0][0];
  }
  function rxRhythmPrompt() {
    if (!rxCurRhythm || rxCurRhythm.done) {
      const id = rxPickRhythm();
      rxCurRhythm = { id, pattern: id.slice(id.indexOf("|") + 1).split(" "), done: false };
      rxLastRhythmId = id;
    }
    const pat = rxCurRhythm.pattern;
    const st = rxRhythmStat(rxCurRhythm.id);
    const note = ["treble", "G", 4, null, 67, null];
    const lvl = RX_RHYTHM_LEVELS[Number(rxCurRhythm.id.split("|")[0]) - 1] || rxRhythmLevel();
    rxSetMeter(lvl.meter || 4, !!lvl.compound);
    const tip = (st.cleanAttempts || 0) < 2 ? lvl.teach : (lvl.compound ? "Count 1-2-3 4-5-6 with the click, lean on 1 and 4, and land on the long note." : "Play it on G with the beat, and land on the long note.");
    let rxRun = 0;
    const specs = pat.map(d => {
      if (d === "3") return { dur: "8", tup: [3, 2], tg: Math.floor(rxRun++ / 3), notes: [note] };
      return /r$/.test(d) ? { dur: d, rest: true } : { dur: d, notes: [note] };
    });
    const cols = buildSinglePieceBarCols({ row: true, cols: specs.concat([{ dur: lvl.landing || "w", notes: [note] }]), tip, label: "" }, false);
    cols.forEach(c => {
      c.guidedSubCue = tip;
      if (!c.rxRest) c.notes.forEach(n => { n.pos = Object.assign({}, n.pos, { id: "rx_rhythm", ext: true }); });
    });
    cols[pat.length - 1].barBreakAfter = true;
    return cols;
  }
  function rxGradeRhythm(pattern, times) {
    const played = [];
    pattern.forEach(d => { if (/r$/.test(d)) { if (played.length) played[played.length - 1].beats += RX_BEATS[d] || 1; } else played.push({ dur: d, beats: RX_BEATS[d] || 1 }); });
    if (!times || times.length < played.length + 1) return { ok: false, msg: "Play every note, through to the long one." };
    const full = pattern;
    pattern = played.map(x => x.dur);
    const exp = played.map(x => x.beats);
    const act = exp.map((_, i) => times[i + 1] - times[i]);
    const own = act.reduce((a, b) => a + b, 0) / exp.reduce((a, b) => a + b, 0);
    const bpm = Math.round(60000 / own);
    const click = PULSE_PRESETS[pulsePresetIdx] && PULSE_PRESETS[pulsePresetIdx].bpm > 0 ? 60000 / PULSE_PRESETS[pulsePresetIdx].bpm : 0;
    // with the beat on and the bar near it, each note is measured against the click; otherwise against your own average
    const beat = click && Math.abs(own - click) / click <= 0.16 ? click : own;
    let worst = -1, worstRatio = 1, worstMs = 0;
    exp.forEach((b, i) => {
      const err = act[i] - b * beat;
      const ratio = Math.abs(err) / Math.max(b < 0.5 ? 80 : 110, Math.min(0.18 * b, 0.22) * beat);   // however long the note, a fifth of a beat off is off
      if (ratio > worstRatio) { worst = i; worstRatio = ratio; worstMs = err; }
    });
    // a triplet also has to be even inside itself: three equal notes, not two short and one long
    for (let i = 0; i + 2 < pattern.length; i++) {
      if (pattern[i] !== "3" || pattern[i + 1] !== "3" || pattern[i + 2] !== "3") continue;
      const g = act.slice(i, i + 3);
      if (Math.max(...g) / Math.max(1, Math.min(...g)) > 1.45 && Math.max(...g) - Math.min(...g) > 70)
        return { ok: false, bpm, msg: "The triplet was uneven: three equal notes to one beat." };
      i += 2;
    }
    if (worst >= 0) {
      const part = Math.abs(worstMs) / beat;
      const size = part >= 0.75 ? "a whole beat" : (part >= 0.38 ? "half a beat" : "a quarter of a beat");
      return { ok: false, bpm, msg: `Note ${worst + 1} was ${worstMs > 0 ? "long" : "short"} by about ${size}.` };
    }
    const preset = PULSE_PRESETS[pulsePresetIdx];
    if (preset && preset.bpm > 0 && Math.abs(bpm - preset.bpm) / preset.bpm > 0.16) {
      return { ok: false, bpm, msg: `Even, but ${bpm > preset.bpm ? "faster" : "slower"} than the beat.` };
    }
    if (bpm < 34 || bpm > 138) return { ok: false, bpm, msg: `Even, but ${bpm < 34 ? "very slow" : "very fast"}.` };
    return { ok: true, bpm, msg: "Every note on its beat." };
  }
  function rxRhythmBarDone() {
    const t = rxTeacher();
    const cur = rxCurRhythm;
    let msg = "";
    if (cur) {
      const g = rxGradeRhythm(cur.pattern, measureStepTimes.slice());
      const clean = g.ok && rxPromptClean();
      rxRecord(rxRhythmStat(cur.id), clean, 1000, 900, 2000);
      msg = g.ok && !clean ? "The timing was right, but a wrong note or a hint got in. Once more." : g.msg;
      cur.done = true;
    }
    guidedStageStep++;
    const lvl = rxRhythmLevel();
    let levelUp = false;
    if (lvl.items.every(rxRhythmSolid) && t.rhythm.level < RX_RHYTHM_LEVELS.length) {
      t.rhythm.level++;
      levelUp = true;
      rxLessonEvents.push(`Rhythm: level ${t.rhythm.level - 1} learned (${lvl.title})`);
    }
    saveState();
    if (rxPartFinished()) { rxNextPart(); return; }
    dealPrompt();
    setVerdict(msg.indexOf("In time") === 0 ? "hit" : "octave", levelUp ? `${msg} Rhythm level ${t.rhythm.level - 1} learned. New: ${rxRhythmLevel().title}.` : msg, "");
  }

  /* =====================================================================
     EAR. Reflex plays two notes (or a note and then a chord); you see the first and find the rest on the
     keys. The answer is drawn once you have played it, so hearing and reading train together.
     ===================================================================== */
  const RX_EAR_LEVELS = [
    { title: "A step or a skip up", items: ["+2", "+4"], teach: "The second note is a step (the next key name) or a skip (one name missed) above the first. Sing it before you look for it." },
    { title: "Fourths and fifths", items: ["+5", "+7", "+2", "+4"], teach: "A fifth sounds open and settled, like the start of Twinkle; a fourth sounds like the start of Here Comes the Bride." },
    { title: "Sixths and the octave", items: ["+9", "+12", "+7", "+5"], teach: "The octave is the same note higher. A major sixth opens wide and warm, like the start of My Bonnie." },
    { title: "Small steps and minor thirds", items: ["+1", "+3", "+2", "+4"], teach: "A half step is the very next key. A minor third is three half steps and sounds darker than the major third." },
    { title: "Going down", items: ["-2", "-4", "-5", "-7"], teach: "Now the second note is lower. Listen for how far it falls before you look." },
    { title: "Major or minor chord", items: ["maj", "min"], teach: "Reflex plays the root, then a chord on it. Play the whole chord: major sounds bright, minor sounds darker because its middle note is a half step lower." },
    { title: "Every interval up to the octave", items: ["+1", "+3", "+6", "+8", "+10", "+11", "+12", "+7"], teach: "Mixed intervals. Hear the size first, then name it, then find it." }
  ];
  const RX_SPELL = [["C", null], ["C", "#"], ["D", null], ["E", "b"], ["E", null], ["F", null], ["F", "#"], ["G", null], ["A", "b"], ["A", null], ["B", "b"], ["B", null]];
  let rxCurEar = null, rxLastEarId = "";
  function rxEarLevel() { return RX_EAR_LEVELS[rxTeacher().ear.level - 1]; }
  function rxEarTitle() { return `Ear ${rxTeacher().ear.level} · ${rxEarLevel().title}`; }
  function rxEarStat(id) { const t = rxTeacher(); if (!t.earItems[id]) t.earItems[id] = rxFreshItem(2500); return t.earItems[id]; }
  function rxEarSolidId(id) { const st = rxEarStat(id); return (st.cleanAttempts || 0) >= 3 && ((st.days || 0) >= 2 || (st.cleanAttempts || 0) >= 6); }
  function rxEarItem(midi) {
    const sp = RX_SPELL[((midi % 12) + 12) % 12], oct = Math.floor(midi / 12) - 1;
    const it = tupleToStaveNoteItem("treble", [sp[0], oct, sp[1], midi], null);
    return it;
  }
  function rxEarPrompt() {
    const t = rxTeacher();
    if (!rxCurEar || rxCurEar.done) {
      const lv = rxEarLevel(), lvl = t.ear.level;
      // least-practised item first, never the same one twice running
      const cands = lv.items.map(x => `${lvl}|${x}`).filter(id => id !== rxLastEarId || lv.items.length === 1);
      cands.sort((a, b) => (rxEarSolidId(a) - rxEarSolidId(b)) || ((rxEarStat(a).attempts || 0) - (rxEarStat(b).attempts || 0)) || (Math.random() - 0.5));
      const id = cands[0]; rxLastEarId = id;
      const kind = id.split("|")[1];
      const whites = [60, 62, 64, 65, 67, 69];
      let base, target;
      if (kind === "maj" || kind === "min") { base = whites[Math.floor(Math.random() * 5)]; target = [base, base + (kind === "maj" ? 4 : 3), base + 7]; }
      else {
        const iv = Number(kind);
        base = iv > 0 ? whites[Math.floor(Math.random() * whites.length)] : whites[Math.floor(Math.random() * whites.length)] + 7;
        target = [base + iv];
      }
      rxCurEar = { id, base, target, done: false };
    }
    const lvl = RX_EAR_LEVELS[Number(rxCurEar.id.split("|")[0]) - 1] || rxEarLevel();
    const st = rxEarStat(rxCurEar.id);
    const tip = (st.cleanAttempts || 0) < 2 ? lvl.teach : "Listen (P plays it again), then play what you heard.";
    const given = rxEarItem(rxCurEar.base); given.solved = true;
    const g = { clef: "treble", duration: "h", rxRest: true, rxGiven: true, guidedSubCue: tip, notes: [given] };
    const tgt = { clef: "treble", duration: "h", rxHide: true, guidedSubCue: tip, notes: rxCurEar.target.map(rxEarItem).sort((a, b) => a.midi - b.midi) };
    // a note still ringing from the last part must not count as an answer before the interval has even sounded
    if (micActive) ignoreMicUntilTs = Math.max(ignoreMicUntilTs, performance.now() + 700);
    setTimeout(() => { try { if (guidedStage === 6 && currentCols && currentCols[1] === tgt) hearCurrentPrompt(); } catch (_) {} }, 350);
    return [g, tgt];
  }
  function rxEarDone() {
    const t = rxTeacher();
    const cur = rxCurEar;
    let msg = "";
    if (cur) {
      const clean = rxPromptClean();
      const ms = performance.now() - (promptStartTs || performance.now());
      rxRecord(rxEarStat(cur.id), clean, ms, 2500, 5000);
      const kind = cur.id.split("|")[1];
      const names = { "1": "a half step", "2": "a whole step", "3": "a minor third", "4": "a major third", "5": "a fourth", "6": "a tritone", "7": "a fifth", "8": "a minor sixth", "9": "a major sixth", "10": "a minor seventh", "11": "a major seventh", "12": "an octave" };
      const what = kind === "maj" ? "a major chord" : kind === "min" ? "a minor chord" : `${names[String(Math.abs(Number(kind)))]} ${Number(kind) > 0 ? "up" : "down"}`;
      msg = clean ? `Right: ${what}.` : `That was ${what}. It comes back soon.`;
      cur.done = true;
    }
    guidedStageStep++;
    const lvl = rxEarLevel();
    let up = false;
    if (lvl.items.every(x => rxEarSolidId(`${t.ear.level}|${x}`)) && t.ear.level < RX_EAR_LEVELS.length) {
      t.ear.level++; up = true;
      rxLessonEvents.push(`Ear: level ${t.ear.level - 1} learned (${lvl.title})`);
    }
    saveState();
    if (rxPartFinished()) { rxNextPart(); return; }
    dealPrompt();
    setVerdict("hit", up ? `${msg} Ear level ${t.ear.level - 1} learned. New: ${rxEarLevel().title}.` : msg, "");
  }

  /* =====================================================================
     RESTS AND EXTRA PIECES
     A rest is a column that is drawn but never asked for. The extra pieces are right-hand tunes
     converted from PDMX (public-domain MusicXML collected from MuseScore), public-domain compositions only.
     ===================================================================== */
  function rxRestCol(dur, bar, isLookahead) {
    const item = tupleToStaveNoteItem("treble", ["B", 4, null, 71], null);
    item.solved = true;
    item.midi = 0;
    item.pos = Object.assign({}, item.pos, { id: "rx_rest", ext: true });
    return { clef: "treble", duration: dur, rxRest: true, slurFromPrev: false, isLookaheadCol: !!isLookahead, pieceTip: bar.tip, pieceBarLabel: bar.label, notes: [item] };
  }
  /* A tied note: drawn as a note joined to the one before it, held and never struck again.
     The engine passes over it the way it passes over a rest. */
  function rxTieCol(cSpec, bar, isLookahead) {
    const t = cSpec.notes[0];
    const item = tupleToStaveNoteItem("treble", [t[1], t[2], null, t[4]], null);
    item.solved = true;
    item.midi = 0;
    item.pos = Object.assign({}, item.pos, { id: "rx_rest", ext: true });
    return { clef: "treble", duration: cSpec.dur, rxRest: true, rxTie: true, rxTieOut: !!cSpec.tieOut, slurFromPrev: false, isLookaheadCol: !!isLookahead, pieceTip: bar.tip, pieceBarLabel: bar.label, notes: [item] };
  }
  /* TWO-HAND BARS. A two-hand bar carries each hand as its own line of notes and rests with real lengths
     (bar.t for the right hand, bar.b for the left), so the left hand can hold a half note while the right hand
     plays quarters. The columns Reflex asks for are the moments a new note starts in either hand (bar.cols, each
     with its onset "at" in quarter notes). A line item is {d, c} for a note that starts at column c, {d, r: 1} for
     a rest, or {d, h: 1, p: [tuples]} for a note held on from the one before (drawn tied). tup/tg mark tuplets,
     and o: 1 marks a note tied on into the next bar. */
  function rxQ(x) { if (typeof x === "number") return x; const m = String(x).split("/"); return m.length > 1 ? Number(m[0]) / Number(m[1]) : Number(m[0]); }
  const RX_LEN_CODE = [[4, "w"], [3, "hd"], [2, "h"], [1.5, "qd"], [1, "q"], [0.75, "8d"], [0.5, "8"], [0.375, "16d"], [0.25, "16"], [0.125, "32"]];
  function rxLenCode(q) { const hit = RX_LEN_CODE.find(([v]) => Math.abs(v - q) < 1e-6); return hit ? hit[1] : "q"; }
  function rxBarLen(bar) {
    let tot = 0; (bar.t || []).forEach(ev => { tot += (RX_DUR_BEATS[ev.d] || 1) * (ev.tup ? ev.tup[1] / ev.tup[0] : 1); });
    return tot;
  }
  /* Bars written as a plain row of columns (the short studies, tunes brought in as MIDI) become the same two lines:
     each note lasts until the same hand plays again, and what is left over is rests. */
  const rxLinesMade = new WeakMap();
  function rxLined(bar) {
    if (bar.row || (bar.t && bar.b) || bar.cols.some(c => c.tie || c.tup)) return bar;   // row: a rhythm, which stays one line
    const old = rxLinesMade.get(bar); if (old) return old;
    let at = 0;
    const on = bar.cols.map(c => { const code = String(c.dur || "q").replace(/r$/, ""), q = RX_DUR_BEATS[code] || 1, o = { at, q, code, c }; at += q; return o; });
    const len = at, played = on.filter(o => !o.c.rest), made = Object.assign({}, bar, { cols: played.map(o => ({ at: o.at, notes: o.c.notes })) });
    const rests = (out, from, to) => { while (to - from > 1e-6) { const q = [4, 2, 1, 0.5, 0.25, 0.125].find(v => v <= to - from + 1e-6 && Math.abs(from / v - Math.round(from / v)) < 1e-6) || 0.125; out.push({ d: rxLenCode(q), r: 1 }); from += q; } };
    [["t", "treble"], ["b", "bass"]].forEach(([s, clef]) => {
      const mine = played.map((o, i) => ({ o, i })).filter(x => x.o.c.notes.some(n => n[0] === clef)), out = []; let pos = 0;
      mine.forEach(({ o, i }, k) => {
        rests(out, pos, o.at);
        const cut = s === "t" ? on.filter(r => r.c.rest && r.at > o.at).map(r => r.at) : [];
        const end = Math.min(k + 1 < mine.length ? mine[k + 1].o.at : len, ...cut, len), gap = end - o.at, whole = RX_LEN_CODE.find(([v]) => Math.abs(v - gap) < 1e-6);
        out.push({ d: whole ? whole[1] : o.code, c: i }); pos = o.at + (whole ? gap : o.q);
      });
      rests(out, pos, len);
      made[s] = out;
    });
    rxLinesMade.set(bar, made);
    return made;
  }
  /* The metre of a piece: its time signature, how its eighth notes are joined, and how the click counts it. Greensleeves
     and four others are in six-eight, where three eighths make a beat; Für Elise is in three-eight, Clair de lune in nine-eight. */
  const RX_METERS = new WeakMap(), RX_SIX = ["pdmx_f18", "pdmx_c56", "pdmx_c101", "pdmx_w81", "pdmx_c84"];
  function rxMeterOf(p) {
    let m = RX_METERS.get(p); if (m) return m;
    const seen = {}; p.bars.forEach(b => { const l = Math.round(rxBarLen(rxLined(b)) * 8) / 8; seen[l] = (seen[l] || 0) + 1; });
    const len = Number(Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0]) || p.beats || 4, three = p.six || len === 1.5 || len === 4.5;
    m = { len, ts: p.ts || (p.six ? "6/8" : { 1.5: "3/8", 2: "2/4", 3: "3/4", 4: "4/4", 4.5: "9/8", 6: "6/4" }[len]) || null, cell: three ? 1.5 : 1, span: three ? 1 : p.ts === "3/2" ? 2 : len === 6 || len === 3 ? 3 : 2, three, count: three ? 6 : len === 2 ? 2 : [3, 4, 6].includes(len) ? len : 4 };
    RX_METERS.set(p, m);
    return m;
  }
  /* Which notes a beam joins: those inside one beat; and where whole beats are plain pairs of eighths, those beats run on
     together, two at a time in four-four, the whole bar in three-four. evs: [{ sn, d, q, r }], one staff, one bar. */
  function rxBeamRuns(VF, evs, m, start) {
    let at = start || 0; const beats = {};
    evs.forEach(e => { e.at = at; at += e.q; e.cell = Math.floor(e.at / m.cell + 1e-6); (beats[e.cell] = beats[e.cell] || []).push(e); });
    const can = e => /^(8|16|32)/.test(e.d) && !e.r && e.sn instanceof VF.StaveNote;
    const plain = c => m.cell === 1 && beats[c] && beats[c].length === 2 && beats[c].every(e => e.d === "8" && can(e) && !e.tup);
    const home = c => { while (c % m.span && plain(c) && plain(c - 1)) c--; return c; };
    const runs = []; let run = [], g = null;
    const flush = () => { if (run.length > 1) runs.push(run); run = []; };
    evs.forEach(e => { const h = home(e.cell); if (!can(e) || h !== g) flush(); g = h; if (can(e)) run.push(e); });
    flush();
    return runs;
  }
  function rxStaffBarCols(bar, isLookahead) {
    const len = rxBarLen(bar);
    const ats = bar.cols.map(c => rxQ(c.at));
    // how long each column's notes sound, including any held continuation, so playback can hold them
    const holdOf = {};
    ["t", "b"].forEach(s => {
      let t = 0, lastC = -1;
      (bar[s] || []).forEach(ev => {
        const q = (RX_DUR_BEATS[ev.d] || 1) * (ev.tup ? ev.tup[1] / ev.tup[0] : 1);
        if (ev.c != null && !ev.r && !ev.h) { lastC = ev.c; holdOf[ev.c] = Math.max(holdOf[ev.c] || 0, q); }
        else if (ev.h && lastC >= 0) holdOf[lastC] = (holdOf[lastC] || 0) + q;
        else if (ev.r) lastC = -1;
        t += q;
      });
    });
    if (!bar.cols.length) {
      const item = tupleToStaveNoteItem("treble", ["B", 4, null, 71], null);
      item.solved = true; item.midi = 0;
      return [{ clef: "treble", duration: rxLenCode(len), rxRest: true, rxHold: true, rxBar: bar, rxCi: 0, rxAt: 0, rxLen: len, slurFromPrev: false, isLookaheadCol: !!isLookahead, pieceTip: bar.tip, pieceBarLabel: bar.label, notes: [item] }];
    }
    return bar.cols.map((cs, ci) => {
      const items = cs.notes.map(tp => tupleToStaveNoteItem(tp[0], [tp[1], tp[2], tp[3], tp[4]], tp[5] || null)).sort((a, b) => a.midi - b.midi);
      const hasT = items.some(n => n.pos.clef === "treble"), hasB = items.some(n => n.pos.clef === "bass");
      const nextAt = ci + 1 < ats.length ? ats[ci + 1] : len;
      return {
        clef: hasT && hasB ? "both" : (hasT ? "treble" : "bass"),
        duration: rxLenCode(nextAt - ats[ci]),
        rxBar: bar, rxCi: ci, rxAt: ats[ci], rxLen: nextAt - ats[ci], rxHoldLen: holdOf[ci] || (nextAt - ats[ci]),
        slurFromPrev: false, isLookaheadCol: !!isLookahead, pieceTip: bar.tip, pieceBarLabel: bar.label, notes: items
      };
    });
  }
  // Every note, rest and held note of the bars on screen, as VexFlow notes for each staff, plus what ties and
  // tuplet brackets join them. build() makes the note for a column so it gets the column's colouring.
  function rxStaffTickables(VF, cols, build) {
    const out = { t: [], b: [], byCol: cols.map(() => ({})), ties: [], tups: [], segs: [], beams: [] };
    let i = 0;
    while (i < cols.length) {
      const bar = cols[i].rxBar, la = !!cols[i].isLookaheadCol;
      let j = i;
      while (j < cols.length && cols[j].rxBar === bar && !!cols[j].isLookaheadCol === la) j++;
      const seg = { start: i, end: j, first: {}, all: [], hush: [] }, m = cols[i].rxMeter || { cell: 1, span: 1 };
      ["t", "b"].forEach(s => {
        const clef = s === "t" ? "treble" : "bass";
        const evs = (bar && bar[s] && bar[s].length) ? bar[s] : [{ d: "w", r: 1 }];
        let prev = null; const groups = {}, line = [];
        evs.forEach((ev, k) => {
          let sn = null, own = null;
          try {
            if (ev.r && evs.length === 1 && m.len && RX_DUR_BEATS[ev.d] >= m.len - 1e-6) {
              sn = new VF.GhostNote(ev.d); seg.hush.push(s); prev = null;   // a hand that is silent all bar gets one whole rest, in the middle
            } else if (ev.r) {
              sn = new VF.StaveNote({ clef, keys: [clef === "treble" ? "b/4" : "d/3"], duration: ev.d + "r" });
              rxDots(VF, sn, ev.d);
              sn.setStyle({ fillStyle: RX_REST, strokeStyle: RX_REST });
              prev = null;
            } else if (ev.h) {
              const its = (ev.p || []).map(tp => tupleToStaveNoteItem(clef, [tp[1], tp[2], null, tp[4]], null));
              sn = new VF.StaveNote({ clef, keys: its.length ? its.map(n => n.key) : [clef === "treble" ? "b/4" : "d/3"], duration: ev.d, auto_stem: true });
              rxDots(VF, sn, ev.d);
              const st = prev && prev.getStyle ? prev.getStyle() : null;
              sn.setStyle(st || { fillStyle: RX_REST, strokeStyle: RX_REST });
              out.ties.push([prev, sn]);
              prev = sn;
            } else {
              const cIdx = i + ev.c, col = cols[cIdx];
              const notes = col ? col.notes.filter(n => n.pos.clef === clef) : [];
              sn = notes.length ? build(clef, notes, col, cIdx, ev.d) : new VF.GhostNote(ev.d);
              if (notes.length) { out.byCol[cIdx][s] = sn; own = cIdx; }
              prev = sn;
            }
          } catch (e) { sn = new VF.GhostNote(ev.d || "q"); prev = null; }
          if (ev.o && !ev.r) out.ties.push([sn, null]);
          if (ev.tup) (groups[ev.tg] = groups[ev.tg] || { tup: ev.tup, notes: [] }).notes.push(sn);
          if (k === 0) seg.first[s] = sn;
          out[s].push(sn); seg.all.push(sn);
          line.push({ sn, d: ev.d, r: ev.r, tup: ev.tup, col: own, q: (RX_DUR_BEATS[ev.d] || 1) * (ev.tup ? ev.tup[1] / ev.tup[0] : 1) });
        });
        // an upbeat counts from the end of its bar, not from beat one
        const full = line.reduce((a, e) => a + e.q, 0), start = cols[i].rxFirst && m.len > full ? m.len - full : 0;
        rxBeamRuns(VF, line, m, start).forEach(run => { try { out.beams.push({ beam: new VF.Beam(run.map(e => e.sn), true), cols: run.map(e => e.col).filter(c => c != null), notes: run.map(e => e.sn) }); } catch (_) {} });
        Object.values(groups).forEach(g => { try {
          const joined = out.beams.find(b => g.notes.every(n => b.notes.includes(n))), t = new VF.Tuplet(g.notes, { num_notes: g.tup[0], notes_occupied: g.tup[1], bracketed: !joined });
          if (joined && g.notes[0].getStemDirection() < 0) t.setTupletLocation(VF.Tuplet.LOCATION_BOTTOM);
          out.tups.push(t);
        } catch (_) {} });
      });
      out.segs.push(seg);
      i = j;
    }
    return out;
  }
  function rxStaffCount(cols) {
    const seen = new Set(); let n = 0;
    cols.forEach(c => { const k = c.rxBar; if (k && !seen.has(k)) { seen.add(k); n += Math.max((k.t || []).length, (k.b || []).length, 1); } });
    return Math.max(n, cols.length);
  }
  /* Fingering, written once stems and beams are where they will stay: over the right hand, under the left, past the stem
     when the stem points that way. list: [{ sn, clef, finger, color }] */
  function rxDrawFingers(ctx, list, size) {
    list.forEach(({ sn, clef, finger, color }) => { try {
      const ys = sn.getYs(), up = sn.getStemDirection() > 0, stem = sn.hasStem() ? sn.getStemExtents() : null, x = sn.getAbsoluteX() + sn.getGlyphWidth() / 2;
      const tip = stem ? (up ? Math.min(stem.topY, stem.baseY) : Math.max(stem.topY, stem.baseY)) : 0;
      const y = clef === "treble" ? (up && stem ? tip - size * 0.45 : Math.min(...ys) - size * 0.85) : (!up && stem ? tip + size * 1.12 : Math.max(...ys) + size * 1.5);
      const stave = sn.getStave(), edge = clef === "treble" ? stave.getYForLine(0) - size * 0.35 : stave.getYForLine(4) + size * 1.0;
      ctx.save(); ctx.setFont("Reflex Score", size, "bold"); ctx.setFillStyle(color);
      const t = String(finger), w = ctx.measureText(t).width;
      ctx.fillText(t, x - w / 2, clef === "treble" ? Math.min(y, edge) : Math.max(y, edge)); ctx.restore();
    } catch (_) {} });
  }
  // room for the barline between two bars on one staff: everything from the second bar on moves over
  const RX_BAR_GAP = 24;
  function rxPartBars(rs) {
    rs.segs.forEach((seg, k) => { if (!k) return; const moved = new Set(); seg.all.forEach(sn => { try { moved.add(sn.getTickContext()); } catch (_) {} }); moved.forEach(tc => tc.setX(tc.getX() + k * RX_BAR_GAP)); });
  }
  // a note held on: one curve from head to head, for every note of a chord that is held, in the note's own colour. Without a or b it runs off the line.
  function rxDrawTie(VF, ctx, a, b) {
    try {
      const own = a || b, ka = a ? a.getKeys() : [], kb = b ? b.getKeys() : [], st = own.getStyle && own.getStyle(), c = st && st.fillStyle || RX_INK, pairs = a && b ? ka.map((k, i) => [i, kb.indexOf(k)]).filter(([, j]) => j >= 0) : own.getKeys().map((_, i) => [i, i]);
      if (!pairs.length) pairs.push([0, 0]);
      ctx.save(); ctx.setStrokeStyle(c); ctx.setFillStyle(c);
      new VF.StaveTie({ first_note: a, last_note: b, first_indices: pairs.map(p => p[0]), last_indices: pairs.map(p => p[1]) }).setContext(ctx).draw();
      ctx.restore();
    } catch (_) {}
  }
  function rxDrawStaffExtras(VF, ctx, rs, trebleStave, bassStave, tint) {
    rs.beams.forEach(b => { try { const c = tint ? tint(b.cols) : RX_INK; b.beam.setStyle({ fillStyle: c, strokeStyle: c }); b.beam.setContext(ctx).draw(); } catch (_) {} });
    rs.ties.forEach(([a, b]) => rxDrawTie(VF, ctx, a, b));
    rxDrawTuplets(ctx, rs.tups);
    // a barline before each later bar on screen (the two-bar view)
    const edge = [trebleStave.getNoteStartX()];
    rs.segs.slice(1).forEach(seg => {
      try {
        const xs = [seg.first.t, seg.first.b].filter(Boolean).map(n => n.getAbsoluteX() - ((n.getMetrics && n.getMetrics().modLeftPx) || 0));
        if (!xs.length || !trebleStave || !bassStave) return;
        const x = Math.round(Math.min(...xs) - 12);
        ctx.save(); ctx.setStrokeStyle(RX_INK); ctx.setLineWidth(1.1); ctx.beginPath();
        ctx.moveTo(x, trebleStave.getYForLine(0)); ctx.lineTo(x, bassStave.getYForLine(4)); ctx.stroke(); ctx.restore();
        edge.push(x);
      } catch (_) {}
    });
    edge.push(trebleStave.getX() + trebleStave.getWidth());
    rs.segs.forEach((seg, k) => seg.hush.forEach(s => { try {
      if (edge[k + 1] == null) return;
      ctx.save(); ctx.setFillStyle(RX_REST); VF.Glyph.renderGlyph(ctx, (edge[k] + edge[k + 1]) / 2 - 7, (s === "t" ? trebleStave : bassStave).getYForLine(1), 39, "restWhole"); ctx.restore();
    } catch (_) {} }));
  }

  /* TUPLETS. Columns that carry the same rxTg form one group (three in the time of two, and so on). The group
     is drawn with a bracket and its number, and each note in it counts for its share of the beat when played back. */
  function rxDots(VF, sn, dur) {
    if (/^(?:[whq]|8|16|32)d/.test(dur || "") && VF.Dot && VF.Dot.buildAndAttach) { try { VF.Dot.buildAndAttach([sn], { all: true }); } catch (_) {} }
  }
  function rxWithTup(col, spec, bar) {
    if (spec && spec.tup) { col.rxTup = spec.tup; col.rxTg = (bar && bar.label || "") + ":" + spec.tg; }
    return col;
  }
  function rxTupletGroups(cols) {
    const groups = []; let cur = null;
    cols.forEach((c, i) => {
      if (c && c.rxTup && c.rxTg != null) {
        if (cur && cur.tg === c.rxTg && cur.idx[cur.idx.length - 1] === i - 1) cur.idx.push(i);
        else { cur = { tg: c.rxTg, tup: c.rxTup, idx: [i] }; groups.push(cur); }
      } else cur = null;
    });
    return groups;
  }
  // Build the tuplet objects before the notes go into a voice, so their shortened lengths count when the bar is spaced.
  function rxMakeTuplets(VF, cols, ticks, others) {
    const out = [];
    if (!VF.Tuplet) return out;
    rxTupletGroups(cols).forEach(g => {
      try {
        const notes = g.idx.map(i => ticks[i]).filter(Boolean);
        if (!notes.length) return;
        out.push(new VF.Tuplet(notes, { num_notes: g.tup[0], notes_occupied: g.tup[1], bracketed: true }));
        (others || []).forEach(arr => g.idx.forEach(i => { try { if (arr[i]) arr[i].applyTickMultiplier(g.tup[1], g.tup[0]); } catch (_) {} }));
      } catch (_) {}
    });
    return out;
  }
  function rxDrawTuplets(ctx, tups) {
    tups.forEach(t => { try { ctx.save(); ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK); t.setContext(ctx).draw(); ctx.restore(); } catch (_) {} });
  }
  // Seconds a column lasts when Reflex plays it back. Pieces play in proportion at 100 beats a minute; other prompts keep their own pacing.
  const RX_DUR_BEATS = { w: 4, wd: 6, hd: 3, h: 2, qd: 1.5, q: 1, "8d": 0.75, "8": 0.5, "16d": 0.375, "16": 0.25, "32": 0.125 };
  function rxStepSec(c) {
    const code = String(c.duration || "q").replace(/r$/, "");
    if (c.rxLen != null) return c.rxLen * 0.6;
    if (c.rxRow) return c.notes.length > 1 ? 1.25 : 0.6;   // a row is heard about as fast as it is played
    let sec = c.pieceBarLabel !== undefined ? (RX_DUR_BEATS[code] || 1) * 0.6 : colDurationToSeconds(code, true);
    if (c.rxTup) sec *= c.rxTup[1] / c.rxTup[0];
    return sec;
  }
  function rxTieHold(cols, idx) {
    if (cols[idx] && cols[idx].rxHoldLen != null) return Math.max(0, cols[idx].rxHoldLen * 0.6 - rxStepSec(cols[idx]));
    let extra = 0;
    for (let k = idx + 1; k < cols.length && cols[k].rxTie; k++) extra += rxStepSec(cols[k]);
    return extra;
  }
  /* A bar that is nothing but a held note (or rests) has nothing to play: show it briefly, then move on. */
  function rxSkipHeldBar() {
    try {
      const own = currentCols.filter(c => !c.isLookaheadCol);
      if (!own.length || !own.every(c => c.rxRest) || !own.some(c => c.rxTie || c.rxHold)) return;
      const sub = getEffectiveSubmode(), ref = currentCols;
      if (sub !== "pieces" && !(sub === "daily_guided" && guidedStage === 2)) return;
      setTimeout(() => {
        if (currentCols !== ref || advancingTimer) return;
        if (sub === "pieces") pieceBarIdx++; else guidedPieceBarIdx++;
        dealPrompt();
      }, 900);
    } catch (_) {}
  }
  function rxDrawTies(VF, ctx, cols, staveNotes) {
    cols.forEach((col, i) => {
      try {
        const sn = staveNotes[i];
        if (!sn || !(col.rxTie || col.rxTieOut)) return;
        const draw = (a, b) => {
          ctx.save(); ctx.setStrokeStyle(RX_INK); ctx.setFillStyle(RX_INK);
          new VF.StaveTie({ first_note: a, last_note: b, first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
          ctx.restore();
        };
        if (col.rxTie) {
          const prev = cols[i - 1];
          draw(prev && staveNotes[i - 1] && (prev.rxTie || !prev.rxRest) ? staveNotes[i - 1] : null, sn);
        }
        if (col.rxTieOut && i === cols.length - 1) draw(sn, null);
      } catch (_) {}
    });
  }
  /*@@PIECES@@*/
  const RX_PDMX_IDS = Object.keys(RX_PDMX);
  RX_PDMX_IDS.forEach(id => {
    const p = RX_PDMX[id];
    p.keys = [...new Set(p.bars.flatMap(b => b.cols.filter(c => !c.rest).flatMap(c => c.notes.map(tp => tp[0] + ":" + tp[1] + tp[2]))))];
    // what a lesson needs to know before it can hand this tune out
    const pc = p.bars.flatMap(b => b.cols);
    const lines = p.bars.flatMap(b => (b.t || []).concat(b.b || []));
    p.diff = {
      acc: pc.some(c => !c.rest && c.notes.some(tp => tp[3])),
      tup: pc.some(c => c.tup) || lines.some(ev => ev.tup),
      fine: pc.some(c => /^(16|32|8d)/.test(c.dur || "")) || lines.some(ev => /^(16|32|8d)/.test(ev.d)),
      busy: p.bars.some(b => b.cols.length > 8)
    };
    if (RX_SIX.includes(id)) p.six = true;
    if (id === "pdmx_c66") p.ts = "3/2";
    BEGINNER_PIECES[id] = p;
    BEGINNER_PIECES[id + "_x"] = Object.assign({}, p, { bars: p.bars.slice(0, p.beats === 4 ? 8 : 12) });   // the stretch used inside a lesson
  });
  let rxLessonPiece = "";
  function rxKnownTrebleKeys(level) {
    const known = new Set();
    GUIDED_CURRICULUM_LEVELS.forEach(lv => {
      if (lv.level > level) return;
      lv.rhIds.concat(lv.lhIds).forEach(id => { const p = POS_BY_ID[id]; if (p) known.add(p.clef + ":" + p.letter + p.octave); });
    });
    return known;
  }
  /* The piece for this lesson: the level's own piece until it has been read once, then a tune in a key you
     have been taught whose notes you can already read, allowing up to two new ones. Those new notes join the
     notes part of the same lesson, so you meet them on their own before you meet them in the music. */
  const RX_KEY_LEVEL = { C: 1, G: 9, F: 11, D: 18, Bb: 19, Eb: 20, Ab: 20 };
  function rxPosForKey(k) {
    const [clef, lo] = k.split(":"); const letter = lo[0], octave = Number(lo.slice(1));
    if (letter === "C" && octave === 4) return POS_BY_ID[clef === "treble" ? "C4_RH" : "C4_LH"];
    return POSITIONS.find(q => q.clef === clef && q.letter === letter && q.octave === octave) || null;
  }
  function rxPieceKeys(id) {
    const p = BEGINNER_PIECES[id]; const out = new Set();
    if (!p) return out;
    (p.bars || []).forEach(b => (b.cols || []).forEach(c => (c.notes || []).forEach(n => { if (Array.isArray(n)) out.add(n[0] + ":" + n[1] + n[2]); })));
    return out;
  }
  function rxNewNotesIn(id, level) {
    const known = rxKnownTrebleKeys(level);
    return [...rxPieceKeys(id)].filter(k => !known.has(k));
  }
  function rxMusicBaseId(spec) {
    if (rxLessonPiece && BEGINNER_PIECES[rxLessonPiece]) return rxLessonPiece;
    const t = rxTeacher();
    let pick = spec.milestone;
    try {
      const readOnce = ((t.noteWork[spec.level] || {}).piece || 0) >= 1;
      if (readOnce) {
        if (!t.piecePlays) t.piecePlays = {};
        const rhythmLv = (t.rhythm && t.rhythm.level) || 1;
        const ready = d => (!d.acc || spec.level >= 9) && (!d.tup || rhythmLv >= 9) && (!d.fine || spec.level >= 13) && (!d.busy || spec.level >= 13);
        const fresh = {};
        const fits = RX_PDMX_IDS.filter(id => {
          if ((RX_KEY_LEVEL[RX_PDMX[id].ks] || 99) > spec.level || !ready(RX_PDMX[id].diff)) return false;
          const nw = rxNewNotesIn(id, spec.level);
          fresh[id] = nw.length;
          return nw.length <= 2 && nw.every(k => rxPosForKey(k));
        });
        fits.sort((a, b) => ((t.piecePlays[a] || 0) - (t.piecePlays[b] || 0)) || (fresh[a] - fresh[b]));
        const plays = t.piecePlays[String(spec.milestone).replace(/_x$/, "")] || 1;
        if (fits.length && (t.piecePlays[fits[0]] || 0) < plays) pick = fits[0] + "_x";
      }
    } catch (_) {}
    rxLessonPiece = pick;
    return pick;
  }
  function rxMusicPieceId(spec) { return rxHandsId(rxMusicBaseId(spec)); }
  // the notes of today's piece that your level has not taught yet, as positions for one clef's notes part
  function rxPreviewPositions(spec, clef) {
    try {
      return rxNewNotesIn(rxMusicBaseId(spec), spec.level).filter(k => k.startsWith(clef + ":")).map(rxPosForKey).filter(Boolean).slice(0, 3);
    } catch (_) { return []; }
  }
  function rxPreviewCue(pos) {
    const spec = getCurrentGuidedSpec();
    if (!pos || !rxPreviewPositions(spec, pos.clef).some(q => q.id === pos.id)) return "";
    const name = `${pos.letter}${pos.octave}`;
    if (pos.clef === "treble" && pos.d < 0) return `New in today's piece: ${name}, written below the treble staff on ledger lines. Count down from middle C.`;
    if (pos.clef === "bass" && pos.d > 0) return `New in today's piece: ${name}, written above the bass staff on ledger lines. Count up from middle C.`;
    if (pos.d > 14) return `New in today's piece: ${name}, above high C. Count up from C6.`;
    if (pos.d < -14) return `New in today's piece: ${name}, below low C. Count down from C2.`;
    return `New in today's piece: ${name}. Find the nearest landmark and count from there.`;
  }

  /* HANDS SEPARATELY. The first two lessons with a two-hand tune read its opening bars with the right hand
     alone, then the left hand alone, and only then hands together, the way a teacher would set it. */
  let rxHandsPass = 0;   // 0 right hand, 1 left hand, 2 together
  function rxHandsApplies(base) {
    const p = BEGINNER_PIECES[base];
    if (!p || !p.bars || !p.bars.length || !p.bars[0].t || !p.bars[0].b) return false;
    return ((rxTeacher().piecePlays || {})[String(base).replace(/_x$/, "")] || 0) < 2;
  }
  function rxOneHand(p, keep) {
    const drop = keep === "t" ? "b" : "t", clef = keep === "t" ? "treble" : "bass";
    const bars = p.bars.slice(0, 4).map(bar => {
      const len = rxBarLen(bar), map = {}, cols = [];
      bar.cols.forEach((c, i) => {
        const ns = c.notes.filter(n => n[0] === clef);
        if (ns.length) { map[i] = cols.length; cols.push(Object.assign({}, c, { notes: ns })); }
      });
      const evs = (bar[keep] || []).map(ev => (ev.c != null ? Object.assign({}, ev, { c: map[ev.c] }) : Object.assign({}, ev)));
      return Object.assign({}, bar, { cols, [keep]: evs, [drop]: [{ d: rxLenCode(len), r: 1 }] });
    });
    return Object.assign({}, p, { bars, name: `${p.name}, ${keep === "t" ? "right hand" : "left hand"} alone` });
  }
  function rxHandsId(base) {
    if (rxHandsPass >= 2 || !rxHandsApplies(base)) return base;
    const keep = rxHandsPass === 0 ? "t" : "b", vid = `${base}~${keep}`;
    if (!BEGINNER_PIECES[vid]) BEGINNER_PIECES[vid] = rxOneHand(BEGINNER_PIECES[base], keep);
    return vid;
  }
  // called when the bars on the stand are done; returns what to say if another pass follows
  function rxHandsAdvance() {
    if (rxHandsPass >= 2 || !rxHandsApplies(rxLessonPiece)) return "";
    rxHandsPass++;
    return rxHandsPass === 1 ? "Right hand done. Now the same bars with the left hand alone." : "Each hand on its own is done. Now both hands together.";
  }
  // the rhythm-ladder level a piece needs (3/4 is level 5, eighths 6, dotted quarter 7, triplets 9, sixteenths 10, 6/8 11)
  function rxPieceRhythmNeed(id) {
    const p = BEGINNER_PIECES[id]; if (!p) return 1;
    let lv = 1;
    const see = (d, ev) => {
      d = String(d || "q").replace(/r$/, "");
      if (ev && ev.r) lv = Math.max(lv, 3);
      if (d === "w") lv = Math.max(lv, 2);
      if (d === "hd") lv = Math.max(lv, 4);
      if (d === "8") lv = Math.max(lv, 6);
      if (d === "qd") lv = Math.max(lv, 7);
      if (ev && ev.tup) lv = Math.max(lv, 9);
      if (/^(16|32|8d|16d)/.test(d)) lv = Math.max(lv, 10);
    };
    (p.bars || []).forEach(b => {
      (b.t || []).concat(b.b || []).forEach(ev => see(ev.d, ev));
      (b.cols || []).forEach(c => { if (c.dur) see(c.dur, { r: /r$/.test(c.dur), tup: c.tup }); });
    });
    if (p.beats === 3) lv = Math.max(lv, 5);
    if (p.beats === 6) lv = Math.max(lv, 11);
    return lv;
  }
  function rxCountPiecePlay() {
    const t = rxTeacher();
    if (!t.piecePlays) t.piecePlays = {};
    const id = (rxLessonPiece || getCurrentGuidedSpec().milestone).replace(/_x$/, "");
    t.piecePlays[id] = (t.piecePlays[id] || 0) + 1;
  }
  function rxAddPieceOptions() {
    const sel = document.getElementById("pieceSelect");
    if (!sel || sel.querySelector('option[value^="pdmx_"]')) return;
    [["classical", "Classical (public domain, from PDMX)"], ["folk", "Folk and traditional (public domain, from PDMX)"]].forEach(([kind, label]) => {
      const group = document.createElement("optgroup");
      group.label = label;
      RX_PDMX_IDS.filter(id => (RX_PDMX[id].kind || "classical") === kind)
        .sort((x, y) => RX_PDMX[x].name.localeCompare(RX_PDMX[y].name))
        .forEach(id => { const o = document.createElement("option"); o.value = id; o.textContent = RX_PDMX[id].name; group.appendChild(o); });
      if (group.children.length) sel.appendChild(group);
    });
  }

  /* =====================================================================
     PLAY IT THROUGH: the screen. You see a few bars, play them straight through at your own speed (the step
     checks are paused), and Reflex listens, then marks every note on the page and says what to work on.
     ===================================================================== */
  let rxTakeOn = false, rxLessonTakeDone = false;
  let rxTake = null;
  // a note's name with the sharp or flat it is played with, printed at the note or in the key signature
  function rxTupName(tp) { const up = tp[4] - (tp[2] + 1) * 12 - LETTER_SEMI[tp[1]]; return tp[1] + (up === 1 ? "♯" : up === -1 ? "♭" : ""); }
  function rxTakeEvents(pieceId, from, n) {
    const piece = BEGINNER_PIECES[pieceId]; if (!piece) return null;
    const idxs = []; for (let i = from; i < Math.min(piece.bars.length, from + n); i++) idxs.push(i);
    const events = [], m = rxMeterOf(piece); let off = 0;
    const beatOf = (bi, at, len) => Math.floor(((bi === 0 && m.len > len ? m.len - len : 0) + at) / (m.three ? 0.5 : 1) + 1e-6) + 1;
    idxs.forEach((bi, k) => {
      const bar = rxLined(piece.bars[bi]);
      let len;
      if (bar.t && bar.b) {
        len = rxBarLen(bar);
        bar.cols.forEach((c, ci) => {
          const at = rxQ(c.at);
          events.push({ beat: off + at, bar: bi + 1, barK: k, ci, beatInBar: beatOf(bi, at, len),
            notes: c.notes.map(tp => ({ midi: tp[4], hand: tp[0] === "treble" ? "t" : "b", at: tp[1] + tp[2], name: rxTupName(tp) })) });
        });
      } else {
        let pos = 0;
        bar.cols.forEach((c, ci) => {
          const q = (RX_DUR_BEATS[String(c.dur || "q").replace(/r$/, "")] || 1) * (c.tup ? c.tup[1] / c.tup[0] : 1);
          if (!c.rest && !c.tie) events.push({ beat: off + pos, bar: bi + 1, barK: k, ci, beatInBar: Math.floor(pos + 1e-6) + 1,
            notes: c.notes.map(tp => ({ midi: tp[4], hand: tp[0] === "treble" ? "t" : "b", at: tp[1] + tp[2], name: rxTupName(tp) })) });
          pos += q;
        });
        len = pos;
      }
      off += len;
    });
    return { piece, idxs, events, beats: off };
  }
  function rxTakeModal() {
    let m = document.getElementById("rxTakeModal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "rxTakeModal";
    m.className = "take hidden";
    m.innerHTML = `<div class="take-in">
        <header class="sheet-head"><div><h2 id="rxTakeTitle">Play it through</h2><p id="rxTakeSub"></p></div>
          <button id="rxTakeSkip" type="button" class="btn-soft">Close</button></header>
        <div id="rxTakeReport" class="rx-take-report hidden"></div>
        <div id="rxTakeBars" class="rx-take-bars"></div>
        <div class="take-foot"><span id="rxTakeStatus" class="rx-take-status" role="status"></span>
          <div class="take-btns">
            <button id="rxTakeAgain" type="button" class="btn-soft hidden">Play it again</button>
            <button id="rxTakeNext" type="button" class="btn-soft hidden">Next bars</button>
            <button id="rxTakeGo" type="button" class="btn-main">Start</button>
          </div></div>
      </div>`;
    document.getElementById("stage").appendChild(m);
    const on = (id, f) => m.querySelector(id).addEventListener("click", f);
    on("#rxTakeSkip", () => rxCloseTake());
    on("#rxTakeGo", () => { if (!rxTake) return; if (rxTake.rec) rxStopTake(); else rxStartTake(); });
    on("#rxTakeAgain", () => { rxSoundStop(); rxShowTake(); });
    on("#rxTakeNext", () => { if (!rxTake) return; rxTake.from = Math.min(rxTake.piece.bars.length - 1, rxTake.from + rxTake.n); rxShowTake(); });
    return m;
  }
  function rxOpenTake(opts) {
    rxTake = { pieceId: opts.pieceId, from: opts.from || 0, n: opts.bars || 4, lesson: !!opts.lesson, line: opts.line || null, sub: opts.sub || "", onClose: opts.onClose || null };
    rxShowTake();
  }
  function rxShowTake() {
    if (rxTake.line) { rxShowLine(); return; }
    const m = rxTakeModal(), $ = (id) => m.querySelector(id), ev = rxTakeEvents(rxTake.pieceId, rxTake.from, rxTake.n);
    if (!ev || !ev.events.length) { rxCloseTake(); return; }
    rxTakeOn = true; markGuidedActivity();   // whatever is played from here on belongs to this page
    Object.assign(rxTake, ev, { result: null, rec: null, over: false });
    const first = ev.idxs[0] + 1, last = ev.idxs[ev.idxs.length - 1] + 1;
    $("#rxTakeTitle").textContent = rxTake.lesson ? "Last, read this" : "Play it through";
    $("#rxTakeSub").textContent = rxTake.sub || `${rxPieceName(rxTake.pieceId)}, ${first === last ? `bar ${first}` : `bars ${first} to ${last}`}. Keep going at a speed you can hold.`;
    ["#rxTakeReport", "#rxTakeAgain", "#rxTakeNext"].forEach(id => $(id).classList.add("hidden"));
    const go = $("#rxTakeGo"); go.textContent = "Start"; go.classList.remove("hidden", "is-quiet"); go.disabled = false;
    const skip = $("#rxTakeSkip"); skip.textContent = rxTake.lesson ? "Skip" : "Close"; skip.classList.remove("hidden");
    $("#rxTakeStatus").textContent = "";
    m.classList.remove("hidden"); m.scrollTop = 0;
    rxDrawTakeBars(null);
    // with the microphone on there is nothing to press: it waits for the first note
    if (rxTake.lesson && micActive) rxStartTake();
  }
  function rxCloseTake() {
    if (rxRead) clearTimeout(rxRead.next);
    if (rxTake && rxTake.rec) rxStopTake(true);
    if (rxReadEar) { clearInterval(rxReadEar); rxReadEar = null; }
    rxReadStay(); rxSoundStop(); rxReadPage(false);
    const m = document.getElementById("rxTakeModal");
    if (m) m.classList.add("hidden");
    rxTakeOn = false;
    const cb = rxTake && rxTake.onClose; rxTake = null;
    if (cb) cb(); else { try { dealPrompt(); } catch (_) {} }
  }
  // Reflex plays the bars on the page
  function rxHearTake(what) {
    if (!what) return;
    const p = what.piece, bars = Object.assign({}, p, { bars: what.idxs.map(i => p.bars[i]) }), own = what.bpm || (what.result && what.result.bpm);
    rxSoundStop();
    rxSoundPlay(rxLineSteps(bars, Math.max(56, Math.min(120, own || 76))), true);
  }
  // trim a drawn bar to its own notes, so four of them fit a phone without scrolling
  function rxCropSvg(svg, w, h) {
    if (!svg) return;
    let y = 0, hh = h;
    try {
      let top = Infinity, bot = -Infinity;
      svg.querySelectorAll("path,rect,text").forEach(el => { const b = el.getBBox(); if (b.width || b.height) { top = Math.min(top, b.y); bot = Math.max(bot, b.y + b.height); } });
      if (isFinite(top) && bot > top) { y = Math.floor(top - 5); hh = Math.ceil(bot - top + 10); }
    } catch (_) {}
    svg.setAttribute("viewBox", `0 ${y} ${w} ${hh}`);
    svg.removeAttribute("width"); svg.removeAttribute("height");
    svg.style.width = "100%"; svg.style.height = "auto";
  }
  /* ---------- a line read by keys that are certain ----------
     With no microphone a line is tapped, on keys drawn under it. A piano on a cable is followed in the same way, and needs no keys on the screen.
     Every key is known, so the line is worked out again at each one, its notes take their colours as you go, and it ends with its last note. */
  const rxCable = () => !!(midiAccess && midiAccess.inputs && midiAccess.inputs.size > 0);
  const rxByKeys = () => !!(rxTake && rxTake.line) && (!!state.showTestStrip || !micActive);
  function rxTakeKeysDraw(marks) {
    const box = document.getElementById("rdKeys"); if (!box || !rxTake || !rxTake.events || box.classList.contains("hidden")) return;
    rxKeysDraw(box, rxKeyRange(rxTake.events.flatMap(e => e.notes.map(n => n.midi))), marks || new Map(), true);
  }
  // the phone was turned, or the window changed its size: the line is drawn again for the room there is
  let rxTakeFitAt = 0;
  function rxTakeFit() {
    clearTimeout(rxTakeFitAt);
    rxTakeFitAt = setTimeout(() => {
      if (!rxTakeOn || !rxTake || !rxTake.line) return;
      const live = rxTake.rec && rxTake.rec.keys && rxTake.rec.r; rxTakeKeysDraw(); rxDrawTakeBars(rxTake.over ? rxTake.result : live || null, !rxTake.over && !!live);
    }, 120);
  }
  function rxStartKeys(why) { rxTake.rec = { keys: [], heard: false, t0: performance.now() }; rxReadSaid((typeof why === "string" && why) || rxReadHint()); }
  function rxTakeKey(midi, source) {
    const own = rxTake, rec = own && own.rec; if (own && own.over) rxReadPlayed(); if (!rec || !rec.keys) return;
    const now = performance.now(), tap = source !== "midi", N = own.events.length;
    if (tap && !micActive) playReferencePitches([midi], false, 0.9);
    rec.keys.push({ m: midi, t: now / 1000 });
    const r = rec.r = RXL.keys(rec.keys, 0, own.events, tap ? 2 : 1), at = rec.keys.length - 1;
    if (!rec.heard) { rec.heard = true; rxReadSaid(""); }
    if (tap) {   // the key says what it was, for a moment
      const flats = (KEY_SIGS[own.piece.ks] || KEY_SIGS.C).type === "flat", hit = r.res.flatMap((q, i) => q.notes.map((n, j) => ({ n, e: own.events[i].notes[j] }))).find(x => x.n.q === at), ok = !!hit && hit.n.midi === midi;
      rxTakeKeysDraw(new Map([[midi, { tone: ok ? "ok" : "no", name: ok ? hit.e.name.replace(/n$/, "").replace("#", "♯").replace("b", "♭") : hit ? rxWrongName(midi, hit.e.name, flats) : rxNice(formatMidiNoteName(midi, flats).replace(/-?\d+$/, "")) }]]));
      clearTimeout(rec.up); rec.up = setTimeout(() => { if (rxTake === own) rxTakeKeysDraw(); }, 420);
    }
    rxDrawTakeBars(r, true);
    let last = -1, n = 0; r.res.forEach((q, i) => { if (q.found) { last = i; n++; } });
    const z = last === N - 1 ? r.res[last].notes : [], whole = z.length && z.every(q => q.ok || q.wrong != null) && n >= Math.min(N - 1, 0.75 * N);
    clearTimeout(rec.end); rec.end = setTimeout(() => { if (rxTake === own && own.rec === rec && !rec.away) rxStopTake(); }, whole ? z.every(q => q.ok) ? tap ? 500 : 900 : 1600 : z.length ? 3500 : 14000);
  }
  /* While a line is being played each note takes its colour as soon as it has been heard: green, or red for a wrong key or one left out. Nothing is drawn again for
     that, so nothing can move: a note is drawn in a colour of its own that stands for ink until it is given another (--q and its number, and for the notes of a chord the key as well). */
  const RX_HUE = { at: null, beams: [], on: {} };   // where the line is drawn, its beams, and the colours that have been given
  function rxHueInk(own, box) {
    Object.keys(RX_HUE.on).forEach(n => RX_HUE.at.style.removeProperty(n)); RX_HUE.at = box; RX_HUE.beams = []; RX_HUE.on = own.hue = {}; own.red = {}; const at = {}; own.events.forEach((e, i) => { at[e.barK + ":" + e.ci] = i; });
    return { color: (k, ci) => { const i = at[k + ":" + ci]; return i == null ? null : { main: `var(--q${i}, ${RX_INK})`, of: (midi) => `var(--q${i}-${midi}, ${RX_INK})` }; },
      beam: (k, cis) => { const l = cis.map(ci => at[k + ":" + ci]).filter(i => i != null), name = `--qb${l.join("-")}`; if (!l.length) return RX_INK; RX_HUE.beams.push([name, l]); return `var(${name}, ${RX_INK})`; } };
  }
  // l: every note as far as it has got, in sec seconds of sound. Those before b were looked at earlier and keep what they have
  function rxTakeHue(own, l, sec, b) {
    const box = RX_HUE.at; let last = -1; l.forEach((q, i) => { if (q.found) last = i; }); if (!box || !own.hue || own.hue !== RX_HUE.on || last < 0) return;
    const upTo = l.slice(0, last + 1).flatMap(q => q.notes); if (upTo.length > 2 && upTo.filter(n => n.ok).length < 0.34 * upTo.length) return;   // something else is being played
    const put = (n, v) => { if ((own.hue[n] || "") === v) return; own.hue[n] = v; if (v) box.style.setProperty(n, v); else box.style.removeProperty(n); }, of = [], red = own.red;
    l.forEach((q, i) => {
      if (i < b) { of[i] = own.hue[`--q${i}`] || ""; return; }
      const since = sec - (q.found ? q.at : l[last].at);
      const cs = q.notes.map(n => {
        // red waits for a second look that says the same
        const id = `--q${i}-${n.midi}`, no = i <= last && !(q.found && n.ok), v = i > last ? "" : !no ? RX_OK : red[id] && since > (n.wrong != null ? 0.45 : 1) ? RX_NO : own.hue[id] === RX_NO ? RX_NO : "";
        red[id] = no; put(id, v); return v;
      });
      of[i] = cs.every(c => c === cs[0]) ? cs[0] : cs.includes(RX_OK) ? RX_OK : ""; put(`--q${i}`, of[i]);
    });
    RX_HUE.beams.forEach(([n, x]) => put(n, x.every(i => of[i] && of[i] === of[x[0]]) ? of[x[0]] : ""));
  }
  // the bars, drawn as they are printed; after a take each note is coloured by what Reflex heard. live: while it is still being tapped
  function rxDrawTakeBars(result, live) {
    if (!rxTake) return; const byCol = {}; let last = -1;
    if (result) result.res.forEach((r, i) => { const e = rxTake.events[i]; byCol[e.barK + ":" + e.ci] = r; if (r.found) last = i; });
    const GOOD = RX_OK, LATE = "var(--hm)", BAD = RX_NO, SOFT = RX_WAIT, color = !result ? null : (k, ci) => {
      const r = byCol[k + ":" + ci]; if (!r) return null;
      if (rxTake.line && r.i > last) return live ? null : { main: "var(--later)", of: () => null };   // not reached, which isn't the same as missed
      if (live && r.i === last && r.notes.length > 1) return { main: null, of: (midi) => { const hit = r.notes.find(x => x.midi === midi); return hit && (hit.ok ? GOOD : hit.wrong != null ? BAD : null); } };
      const main = !r.found ? BAD : state.rhythmOn && !live && (r.pause || r.timingOff) ? LATE : GOOD;
      return { main, of: (midi) => { const hit = r.notes.find(x => x.midi === midi); return hit && !hit.ok ? BAD : hit && hit.unsure ? SOFT : null; } };
    };
    if (rxTake.line) { const box = document.getElementById("rdMusic"), ink = result ? null : rxHueInk(rxTake, box); return rxEngrave(box, rxTake.piece, rxTake.idxs, { beam: ink && ink.beam, staff: rxTake.line.h !== "2" ? rxTake.line.h : "", fit: { H: box.clientHeight, most: box.clientWidth < 560 ? 1.3 : 1.7 }, color: ink ? ink.color : color }); }
    const box = rxTakeModal().querySelector("#rxTakeBars"), ink = result ? null : rxHueInk(rxTake, box); rxEngrave(box, rxTake.piece, rxTake.idxs, { size: 0.86, staff: "", beam: ink && ink.beam, color: ink ? ink.color : color });
  }
  /* Recording. It waits for the first note as long as it takes. A note is counted each time the loudness jumps, and when it goes quiet the
     line is listened to as far as it has got. If its last note is there, that is the end. If not, you have only stopped to find the next one, and it
     waits for that as long as it takes, as the rows do (RX_TAKE_WAIT: after that you have gone; for the very last note nine seconds, since it may have been played and not heard). Until December 31, 2026 it gave up after four and a
     half seconds: the line was marked as broken off or thrown out, and the rest of it ran into the next one. */
  const RX_TAKE_WAIT = 40000;
  /* A long think is cut down to a moment, so that there is never much to listen to: of a stretch in which nothing sounds, the first and the last half
     second stay. rec.cut keeps what was taken out, and where, so that a stop can still be told as long as it was. */
  function rxTakeTrim(rec, loud, now) {
    if (loud) { rec.still = 0; return; } if (!rec.still) rec.still = now;
    const last = rec.on[rec.on.length - 1]; if (rec.asking || now - Math.max(rec.still, last) < 2200) return;
    const k = Math.ceil(0.5 * rec.sr / 4096), since = Math.max(rec.still, last + 600), i = rec.when.findIndex(t => t > since), a = i + k, b = rec.chunks.length - k; if (i < 0 || b <= a) return;
    const len = (l) => l.reduce((s, c) => s + c.length, 0), t = len(rec.chunks.slice(0, a)) / rec.sr, gone = len(rec.chunks.splice(a, b - a)), was = rec.cut[rec.cut.length - 1]; rec.when.splice(a, b - a); rec.n -= gone;
    if (was && Math.abs(was[0] - t) < 0.3) was[1] += gone / rec.sr; else rec.cut.push([t, gone / rec.sr]);
  }
  // what has been recorded, all of it or from one place on
  function rxTakeSound(rec, from) { const x = new Float32Array(Math.max(0, rec.chunks.reduce((a, c) => a + c.length, 0) - (from || 0))); let o = -(from || 0); rec.chunks.forEach(c => { if (o >= 0) x.set(c, o); else if (o + c.length > 0) x.set(c.subarray(-o), 0); o += c.length; }); return x; }
  async function rxStartTake(why) {
    if (rxByKeys()) { if (!rxTake.rec) rxStartKeys(why); return; }
    const own = rxTake, line = !!own.line, m = line ? null : rxTakeModal(), go = line ? null : m.querySelector("#rxTakeGo"), say = (t) => { if (line) rxReadSaid(t); else m.querySelector("#rxTakeStatus").textContent = t; }, shown = performance.now();
    try { if (!micActive) await toggleMicrophone(); } catch (_) {}
    if (rxTake !== own || !own || own.rec) return;
    if (!micActive || !micSourceNode || !audioCtx) { say("Turn on the microphone first."); return; }
    const sp = audioCtx.createScriptProcessor(4096, 1, 1), sr = audioCtx.sampleRate, ev = own.events, N = ev.length, slice = 512, dt = slice / sr * 1000;
    const rec = { sp, chunks: [], when: [], n: 0, pos: [], cut: [], still: 0, sr, heard: false, lastLoud: 0, t0: performance.now(), on: [], db: [], room: null };
    const maxSec = own.beats * 4 + 24;                // of sound, with the long stops taken out of it: slower than this and something else is sounding
    // a line that ends on the keys it has just had: the step before can pass for the end
    const twin = N > 1 && ev[N - 1].notes.every(n => ev[N - 2].notes.some(m => m.midi === n.midi));
    const ask = () => {
      const c = rec.on.length, at = performance.now(), x = rxTakeSound(rec); rec.asking = true;
      rxlAsk(x, sr, ev, rec).then(r => {
        const l = (r && r.res) || [], n = l.filter(q => q.found).length; let last = -1; l.forEach((q, i) => { if (q.found) last = i; });
        const beat = last > 1 ? Math.min(2600, 60000 / r.bpm) : 1200, next = last < N - 1 ? ev[last + 1].beat : own.beats, z = last === N - 1 ? l[last].notes : [];
        // the end is the last note, right, with most of the others there too
        const end = z.length > 0 && 2 * z.filter(x => x.ok).length >= z.length && n >= Math.min(N - 1, 0.75 * N) && r.right >= 0.6 * r.total;
        // how far you have got, and whether it was this line: a third of it right so far is enough to go on waiting for the rest. Where as many
        // keys have gone down since as there were notes left, it has been played, however it went
        const upTo = l.slice(0, last + 1).flatMap(q => q.notes), since = last < 0 ? 0 : rec.pos.slice(0, c).filter(t => t > l[last].at + 0.25).length, mid = !end && last >= 0 && last < N - 1 && since < N - 1 - last && upTo.filter(x => x.ok).length >= Math.max(1, 0.34 * upTo.length);
        rec.asking = false; rec.shown = rec.twice = c; if (r && r.res) { rec.res = r.res; if (own.rec === rec) rxTakeHue(own, r.res, x.length / sr, 0); } rec.seen = { c, at, r, end, mid, near: last === N - 2, sure: n === N || (c >= N && !twin), slow: twin && r.right < r.total, age: last < 0 ? 0 : 1000 * (x.length / sr - r.res[last].at), ahead: last < 0 ? 0 : (next - ev[last].beat) * beat, gap: N > 1 ? Math.min(6000, (ev[N - 1].beat - ev[N - 2].beat) * beat) : 0 };
      });
    };
    /* A look only to give the notes their colours, as soon as a key has sounded for a third of a second, and a second one when that wasn't enough to tell. It
       begins a few notes back, at one that was surely right, so it takes no longer at the end of a line than at the start. */
    const look = (c, twice) => {
      const t0 = rec.looked = performance.now(), l = rec.res || [], sec = rec.n / sr; let b = 0; l.forEach((q, i) => { if (q.found && sec - q.at > 4.5 && q.notes.every(n => n.ok && !n.unsure) && l.slice(i + 1).filter(z => z.found).length > 2) b = i; });
      const from = b ? Math.max(0, Math.floor((l[b].at - 0.12) * sr)) : 0, x = rxTakeSound(rec, from), pos = rec.pos.slice(0, c).map(t => t - from / sr).filter(t => t > 0); rec.asking = true; rec.shown = c; if (twice) rec.twice = c;
      rxlAsk(x, sr, ev.slice(b), { pos, cut: [] }).then(r => {
        rec.asking = false; rec.next = performance.now() + Math.min(900, 0.35 * (performance.now() - t0)); if (!r || !r.res) return;
        const res = l.slice(0, b).concat(r.res.map(q => Object.assign(q, { at: q.at + from / sr }))); rec.res = res; if (own.rec === rec) rxTakeHue(own, res, sec, b);
        let last = -1; res.forEach((q, i) => { if (q.found) last = i; });
        /* A key that goes down while others still sound can be too soft a start for the count of strikes below, which is only how loud it gets. It was heard here, so it
           is counted now: what ends a line, and when the next look comes, go by that count. */
        if (last >= 0 && res[last].notes.every(n => n.ok && !n.unsure) && !rec.pos.some(p => p > res[last].at - 0.13)) { rec.pos.push(res[last].at); rec.on.push(t0 - 1000 * (sec - res[last].at)); rec.shown = ++c; rec.twice = c; }
        rec.told = last >= 0 && res[last].at > rec.pos[c - 1] - 0.15 && res.slice(b, last + 1).every(q => q.found && q.notes.every(n => n.ok));
      });
    };
    sp.onaudioprocess = (e) => {
      if (rec.away) return;
      const x = e.inputBuffer.getChannelData(0), now = performance.now(), n = Math.floor(x.length / slice);
      const from = rec.n; rec.chunks.push(new Float32Array(x)); rec.when.push(now); rec.n += x.length;
      let top = -120, min = 0;
      for (let k = 0; k < n; k++) {
        let s = 0; for (let i = k * slice; i < (k + 1) * slice; i += 2) s += x[i] * x[i];
        const v = 10 * Math.log10(s / (slice / 2) + 1e-12), past = rec.db.slice(-5), t = now - (n - 1 - k) * dt, room = rec.room == null ? v : rec.room;
        rec.db.push(v); if (rec.db.length > 8) rec.db.shift();
        top = Math.max(top, v); min = Math.min(min, v);
        if (past.length === 5 && v - Math.min(...past) > 5 && v > Math.max(room + 9, -52) && t - (rec.on[rec.on.length - 1] || -1e9) > 75) { rec.on.push(t); rec.pos.push((from + k * slice) / sr); markGuidedActivity(); }
      }
      rec.room = rec.room == null ? min : Math.min(rec.room + 0.03, min);   // how quiet it gets here: a note still ringing when the page opened dies away and lets it down
      const loud = top > Math.max(-50, rec.room + 8);
      if (loud || (rec.on.length && now - rec.on[rec.on.length - 1] < 200)) rec.lastLoud = now;
      if (!rec.heard) { if (rec.on.length) { rec.heard = true; if (line) say(""); else go.classList.remove("hidden"); rxWantAwake = true; rxKeepAwake(); } else { rec.t0 = now; while (rec.chunks.length > 12) { rec.n -= rec.chunks.shift().length; rec.when.shift(); } if (now - shown > 6 * 60000 && rxWakeLock) rxAllowSleep(); return; } }
      rxTakeTrim(rec, loud, now);
      const c = rec.on.length, since = now - rec.on[c - 1], q = rec.seen;
      if (!rec.asking && !(q && q.c === c) && (since > 2500 || (since > 1000 && c >= N * 0.5) || (q && now - q.at > 6000 && since > 500))) ask();   // a key has to have sounded for most of half a second, or the look that counts it doesn't hear it
      if (!rec.asking && now > (rec.next || 0)) {
        const old = (ms) => { let k = c; while (k && now - rec.on[k - 1] < ms) k--; return k; }, k = old(310), z = old(540);
        if (k > (rec.shown || 0)) look(k, false); else if (z > (rec.twice || 0) && !rec.told) look(z, true);
        else if (loud && c && now - rec.looked > 400) look(c, false);   // something may have been played that wasn't counted
      }
      const near = q ? 9000 + q.gap : 0; let done = since > (q && q.mid ? q.near ? near : RX_TAKE_WAIT : 16000);   // the last note may just not have been heard, so it waits less long for that one
      if (q) {
        // the last note: until you let go of it, or for most of its length. A stop in the middle: for as long as you need. Anything else is no try at the line, or one that
        // got lost: long enough to go on, and longer when the next note was still a while off. Noises that pass for notes keep the count going, so it also ends when a fresh look finds the last note long past.
        const wait = q.end ? !q.sure ? twin ? near : 2800 : q.slow ? 4500 : now - rec.lastLoud > 500 ? 1300 : Math.max(1300, Math.min(3600, 0.9 * q.ahead)) : q.mid ? q.near ? near : RX_TAKE_WAIT : Math.max(4500, 1.8 * q.ahead + 3000);
        done = done || (q.c === c && since > wait) || (now - q.at < 1500 && q.age + now - q.at > wait + (q.end ? 2700 : 5000));
      }
      if (done || rec.chunks.length * 4096 / sr > maxSec || now - rec.t0 > 600000) setTimeout(() => { if (own.rec === rec) rxStopTake(); }, 0);
    };
    micSourceNode.connect(sp); sp.connect(micZeroGainNode || audioCtx.destination);
    own.rec = rec;
    if (line) { say((typeof why === "string" && why) || rxReadHint()); return; }
    go.textContent = "Stop"; go.classList.add("is-quiet", "hidden");   // while it waits there is nothing to press; this comes with the first note
    say("Play when you’re ready. It stops when you do."); m.querySelector("#rxTakeReport").classList.add("hidden");
  }
  // a call, another app or a microphone that had to start over: whatever was half played is dropped, and the line starts fresh
  function rxTakeAfresh() { if (rxTakeOn && rxTake && rxTake.rec) { rxStopTake(true); rxShowTake(); } }
  document.addEventListener("visibilitychange", () => { const rec = rxTakeOn && rxTake && rxTake.rec; if (rec && document.hidden) { rec.away = true; clearTimeout(rec.end); } else if (rec && rec.away) rxTakeAfresh(); });
  function rxStopTake(silent) {
    if (!rxTake || !rxTake.rec) return;
    const rec = rxTake.rec, own = rxTake; rxTake.rec = null;
    if (rec.keys) {
      clearTimeout(rec.end); if (silent) return;
      if (rec.r) rxReadOver(rec.r, { keys: rec.keys, n: rec.keys.length }); else rxStartKeys("");
      return;
    }
    own.hush = Math.max(-50, (rec.room == null ? -62 : rec.room) + 12);
    try { micSourceNode.disconnect(rec.sp); } catch (_) {}
    try { rec.sp.disconnect(); } catch (_) {}
    rec.sp.onaudioprocess = null;
    if (silent) return;
    if (own.line) {
      if (!rec.heard) { rxStartTake(); return; }
      const over = (r) => { clearTimeout(slow); if (rxTake !== own || own.rec) return; rxReadOver(r, { x: rxTakeSound(rec), sr: rec.sr, n: rec.on.length, rec }); }, slow = setTimeout(() => { if (rxTake === own && !own.over && !own.rec) rxReadSaid("Checking…"); }, 900);
      if (rec.seen && rec.seen.c === rec.on.length) over(rec.seen.r); else rxlAsk(rxTakeSound(rec), rec.sr, own.events, rec).then(over);   // mostly it was worked out while it was going quiet
      return;
    }
    const m = rxTakeModal(), stat = m.querySelector("#rxTakeStatus"), go = m.querySelector("#rxTakeGo"); go.classList.add("hidden");
    if (!rec.heard) { go.classList.remove("is-quiet"); stat.textContent = "Reflex did not hear any playing."; m.querySelector("#rxTakeAgain").classList.remove("hidden"); return; }
    const show = (r) => { if (rxTake === own && !own.rec) rxShowTakeResult(r); };
    if (rec.seen && rec.seen.c === rec.on.length) { show(rec.seen.r); return; }   // it was worked out while it was going quiet
    stat.textContent = "Checking your take…";
    rxlAsk(rxTakeSound(rec), rec.sr, own.events, rec).then(show);
  }
  function rxTakeLines(result) {
    const ev = rxTake.events, esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const preferFlats = ((KEY_SIGS[rxTake.piece && rxTake.piece.ks] || KEY_SIGS.C).type === "flat");
    const at = r => `bar ${r.bar}, beat ${r.beatInBar}`;
    const nm = n => n.name.replace(/^([A-G])/, "$1");
    const lines = [];
    const heard = result.right, total = result.total;
    lines.push(`<p class="rx-take-head"><b>${result.score}</b> out of 100. ${heard} of ${total} notes heard, at about ${Math.round(result.bpm)} beats a minute.</p>`);
    const issues = [];
    if (result.barBpm.length >= 2) {
      const sorted = result.barBpm.slice().sort((a, b) => a.bpm - b.bpm), lo = sorted[0], hi = sorted[sorted.length - 1];
      if (result.spread > 0.12) issues.push(`Your tempo moved from about ${Math.round(hi.bpm)} beats a minute in bar ${hi.bar} to ${Math.round(lo.bpm)} in bar ${lo.bar}. Pick the speed of your slowest bar and keep it from the start.`);
      else lines.push(`<p>Your tempo held steady from bar to bar.</p>`);
    }
    result.res.forEach((r, i) => { if (r.pause) issues.push(`You stopped for about ${(r.pause).toFixed(1)} seconds before ${at(r)}.`); });
    result.res.forEach((r, i) => { if (r.timingOff) issues.push(`The note at ${at(r)} came ${r.dev > 0 ? "late" : "early"}, by about ${Math.round(Math.abs(r.dev) * 1000)} milliseconds.`); });
    result.res.forEach((r, i) => r.notes.forEach((n, j) => {
      const e = ev[i].notes[j], hand = e.hand === "t" ? "right-hand" : "left-hand";
      if (n.wrong != null) issues.push(`At ${at(r)} Reflex heard ${formatMidiNoteName(n.wrong, preferFlats)} where the ${hand} note is ${formatMidiNoteName(n.midi, preferFlats)}.`);
      else if (!n.ok) issues.push(`Reflex did not hear the ${hand} ${formatMidiNoteName(n.midi, preferFlats)} at ${at(r)}.`);
    }));
    result.res.forEach(r => { if (r.sync != null && Math.abs(r.sync) > 0.06) issues.push(`At ${at(r)} the left hand came in ${Math.round(Math.abs(r.sync) * 1000)} milliseconds ${r.sync > 0 ? "after" : "before"} the right.`); });
    if (issues.length) lines.push(`<ul>${issues.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` + (issues.length > 5 ? `<p class="rx-take-more">and ${issues.length - 5} more, marked on the bars.</p>` : ""));
    if (result.unsure) lines.push(`<p class="rx-take-note">${result.unsure} note${result.unsure > 1 ? "s" : ""} rang together with the same note in another octave, so Reflex counted ${result.unsure > 1 ? "them" : "it"} without being able to check ${result.unsure > 1 ? "them" : "it"} one by one. Gray marks them on the bars.</p>`);
    const pauses = result.res.filter(r => r.pause).length;
    let next;
    if (pauses) next = `Next: play these bars slowly with the beat on, slow enough that you never stop, then speed up a little each time.`;
    else if (result.score >= 90) next = `Next: play the next bars, or this passage a little faster.`;
    else if (heard < total * 0.85) next = `Next: go through these bars one at a time in the step view until the notes come without searching, then play them through again.`;
    else next = `Next: play it through again, aiming for an even beat.`;
    lines.push(`<p class="rx-take-next">${esc(next)}</p>`);
    lines.push(`<p class="rx-take-key"><span style="color:var(--ok)">■</span> on time <span style="color:var(--hm)">■</span> late, early or after a stop <span style="color:var(--no)">■</span> not heard <span style="color:var(--wait)">■</span> not checked</p>`);
    return lines.join("");
  }
  function rxShowTakeResult(result) {
    const m = rxTakeModal(), $ = (id) => m.querySelector(id), stat = $("#rxTakeStatus"), rep = $("#rxTakeReport"), bad = !result || !!result.error;
    $("#rxTakeAgain").classList.remove("hidden");
    m.scrollTop = 0;
    if (rxTake.idxs[rxTake.idxs.length - 1] < rxTake.piece.bars.length - 1) $("#rxTakeNext").classList.remove("hidden");
    $("#rxTakeSkip").textContent = rxTake.lesson ? "Finish" : "Close";
    if (bad) { stat.textContent = (result && result.error) || "Reflex could not check this take."; return; }
    stat.textContent = "";
    rxTake.result = result;
    rep.innerHTML = rxTakeLines(result); rep.classList.remove("hidden");
    rxDrawTakeBars(result);
    // keep a short history for the piece, and tell the lesson summary
    const t = rxTeacher();
    if (!t.takes) t.takes = {};
    const key = rxTake.pieceId.replace(/_x$/, "");
    const pauses = (result.res || []).filter(r => r.pause).length, offs = (result.res || []).filter(r => r.timingOff).length;
    t.lastTakeTiming = { at: Date.now(), shaky: (result.spread || 0) > 0.12 || pauses >= 2 || (result.found > 3 && offs / result.found > 0.25) };
    (t.takes[key] = t.takes[key] || []).push({ d: formatLocalISODate(new Date()), from: rxTake.from + 1, n: rxTake.idxs.length, score: result.score, bpm: Math.round(result.bpm) });
    if (t.takes[key].length > 30) t.takes[key] = t.takes[key].slice(-30);
    saveState();
    if (rxTake.lesson) rxLessonEvents.push(`Play-through: ${rxTake.piece.name.replace(/ \(.*\)$/, "")}, bars ${rxTake.from + 1}–${rxTake.from + rxTake.idxs.length}: ${result.score} out of 100 at ${Math.round(result.bpm)} beats a minute`);
    window.__rxLastTake = result;
  }
  function rxMountTakeButton() {
    const fp = document.getElementById("openFullSheetBtn");
    if (!fp || document.getElementById("rxTakeBtn")) return;
    const b = document.createElement("button");
    b.id = "rxTakeBtn"; b.type = "button"; b.className = "btn-soft";
    b.title = "Play a few bars straight through; Reflex listens and marks each note";
    b.innerHTML = "<span>Play it through</span>";
    b.addEventListener("click", () => rxOpenTake({ pieceId: state.pieceId, from: pieceBarIdx % ((BEGINNER_PIECES[state.pieceId] || { bars: [1] }).bars.length), bars: 4 }));
    fp.parentNode.insertBefore(b, fp.nextSibling);
  }


  /* =====================================================================
     MEMORY (version 2). Reflex as a memorization trainer for the fundamentals.

     When an item is asked is up to FSRS (fsrs.js): on the day its chance of being right is down to nine in ten. How far along it is
     shows in four stages, and only a test after a real gap moves it up:
       1 learning      introduced, not yet recalled on a later day
       2 next day      right after a night without it, or known before it was taught
       3 one week      right and fast after at least 6 more days; what builds on it can open
       4 memorized     right and fast, asked on its own, four weeks after the last time
     A miss sends the item back to stage 1. A right answer that is too slow leaves it where it is.

     Three later days, widely spaced, are what Rawson and Dunlosky (2011) advise after the day something is learned, and a month
     between sessions was remembered best eight years on (Bahrick and Phelps 1987). His Anki dashboard counts a note the same way.

     "Fast" is measured against your own baseline: how fast you play notes you know cold, kept separately for
     low, middle and high notes and for chords, so the microphone and the reach to the key are not held
     against you, while counting from a landmark (most of a second extra) still shows.

     A lesson has three parts, reading, playing and rhythm, and ends with a line to read in time. Each part asks what is due, then
     goes over what slipped, then brings in something new, and gives the time that is left to rows of what is known (rows.js). A new
     thing is asked before it is shown whenever it can be worked out from one already met; the ones you turn out to know cost
     nothing, so the six or eight new things a day are things you really have to learn. They come once what they build on has passed
     its next-day check.
     ===================================================================== */
  const rxMemOn = true;
  let rxMemKs = "C", rxMemRhythm = false;
  const RX_TRACKS = ["notes", "rhythm", "chords", "scales", "accidentals", "intervals", "keys"];
  const RX_TRACK_NAME = { notes: "Notes", rhythm: "Rhythm", chords: "Chords", scales: "Scales", accidentals: "Sharps and flats", intervals: "Intervals", keys: "Key signatures" };
  const RX_HAND = { r: "right hand", l: "left hand", b: "hands together" };
  // the times on file have always included the 0.28 s the page used to wait after an answer, so new ones add it too
  const RX_RT_PAD = 280, RX_HOP = 350;
  const RX_STAGE_NAME = { 0: "not met yet", 1: "learning", 2: "held overnight", 3: "held a week", 4: "memorized" };
  // how far above your baseline an answer may be and still count as known on sight (ms); scales are per note
  const RX_MARGIN = { acc: 600, note: 500, rd: 700, chs: 900, chy: 1100, inv: 1500, ivs: 1300, inm: 1300, ear: 1600, ks: 900, ksm: 1200, ksr: 700, sc: 450 };
  const RX_FLOOR_DEFAULT = { lo: 900, mid: 750, hi: 800, multi: 1300 };
  const RX_FLOOR_CAP = { lo: 1100, mid: 1000, hi: 1050, multi: 1700 };
  function rxAn(name) { return `${/^[aeiou]/i.test(name || "") ? "an" : "a"} ${name}`; }
  /* The 24 notes on the two staves also have to come at a sight-reader's speed before they count as memorized. The middle group of
     pianists in Waters, Townsend and Underwood (1998) named a note in about 0.7 s; finding the key adds about 0.3 (an estimate). */
  const RX_SIGHT = { lo: 1100, mid: 1000, hi: 1000 };
  const RX_INT = {
    m2: [1, 2, "minor second"], M2: [2, 2, "major second"], m3: [3, 3, "minor third"], M3: [4, 3, "major third"],
    P4: [5, 4, "perfect fourth"], TT: [6, 4, "tritone"], P5: [7, 5, "perfect fifth"],
    m6: [8, 6, "minor sixth"], M6: [9, 6, "major sixth"], m7: [10, 7, "minor seventh"], M7: [11, 7, "major seventh"], P8: [12, 8, "octave"]
  };
  const RX_SIZE_NAME = { 2: "second", 3: "third", 4: "fourth", 5: "fifth", 6: "sixth", 7: "seventh", 8: "octave" };
  const RX_EAR_NAME = { "1": "a half step", "2": "a whole step", "3": "a minor third", "4": "a major third", "5": "a fourth", "6": "a tritone", "7": "a fifth", "8": "a minor sixth", "9": "a major sixth", "10": "a minor seventh", "11": "a major seventh", "12": "an octave" };
  const RX_LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
  // the relative minor of every major key signature, spelled from the signature itself
  const RX_MAJ_SIGS = ["G", "F", "D", "Bb", "A", "Eb", "E", "Ab", "B", "Db", "F#"];
  const RX_MINOR_OF = { Am: "C" };
  RX_MAJ_SIGS.forEach(k => {
    const ks = KEY_SIGS[k]; if (!ks) return;
    const p = diatonicToPitch(ks.tonicD - 2), a = ks.alter[p.letter] || 0;
    RX_MINOR_OF[p.letter + (a === 1 ? "#" : a === -1 ? "b" : "") + "m"] = k;
  });
  /* The kinds of chord: the name, the notes as [letter, half steps] above the root, and how it is built. The third is what lets you
     work out any other chord of its kind, so it is told once, with the first. */
  const RX_KIND = {
    "": ["major", [[3, 4], [5, 7]], "Major is up 4 half steps, then 3."],
    m: ["minor", [[3, 3], [5, 7]], "Minor is up 3 half steps, then 4."],
    "7": ["dominant seventh", [[3, 4], [5, 7], [7, 10]], "The major chord, then up 3 half steps."],
    m7: ["minor seventh", [[3, 3], [5, 7], [7, 10]], "The minor chord, then up 3 half steps."],
    maj7: ["major seventh", [[3, 4], [5, 7], [7, 11]], "The major chord, then up 4 half steps."],
    dim: ["diminished", [[3, 3], [5, 6]], "Diminished is up 3 half steps, then 3 more."],
    dim7: ["diminished seventh", [[3, 3], [5, 6], [7, 9]], "Each note is 3 half steps above the last."]
  };
  function rxChordKind(k) { return String(k).replace(/^[A-G][#b]?/, ""); }
  // every chord Reflex teaches, spelled by letter, built up from the root
  const RX_CHORD = {};
  (function buildChords() {
    const roots = { C: ["C", 0], "C#": ["C", 1], Db: ["D", -1], D: ["D", 0], Eb: ["E", -1], E: ["E", 0], F: ["F", 0], "F#": ["F", 1], G: ["G", 0], "G#": ["G", 1], Ab: ["A", -1], A: ["A", 0], Bb: ["B", -1], B: ["B", 0] };
    const kinds = RX_KIND;
    const nice = (x) => x.replace("b", "♭").replace("#", "♯");
    Object.keys(roots).forEach(r => Object.keys(kinds).forEach(q => {
      const [L, a] = roots[r];
      const midi = 60 + LETTER_SEMI[L] + a;
      const tones = [[L, 4, a, midi]];
      kinds[q][1].forEach(([num, semis]) => {
        const li = RX_LETTERS.indexOf(L) + num - 1, L2 = RX_LETTERS[li % 7], o2 = 4 + Math.floor(li / 7);
        const m2 = midi + semis, a2 = m2 - ((o2 + 1) * 12 + LETTER_SEMI[L2]);
        tones.push([L2, o2, a2, m2]);
      });
      if (tones.some(t => Math.abs(t[2]) > 1)) return;
      RX_CHORD[r + q] = { id: r + q, symbol: nice(r) + q, name: `${nice(r)} ${kinds[q][0]}`, tones };
    }));
  })();

  /* ---------- the curriculum ---------- */
  const RX_GROUPS = [], RX_STAVES = ["N1", "N2", "N3", "N4", "N5", "N6"];   // the sets that make up the two staves
  const rxOnStaves = (id) => RX_STAVES.includes((RX_GROUP_OF[id] || {}).id);
  (function buildCurriculum() {
    const add = (track, id, title, items, needs, say, tip) => RX_GROUPS.push({ track, id, title, items, needs: needs || [], say: say || "", tip: tip || "" });
    /* One set a day, each with the one thing that places it. The first is five keys side by side, so there are tunes to read on the first day.
       The treble staff up to D comes next, since that is where the chords stand, and then the two staves take turns. */
    const notes = [
      ["N1", "Middle C up to G", ["C4_RH", "D4", "E4", "F4", "G4"], "Middle C has a short line of its own under the treble staff. From there each step up, line to space, is the next white key.", "Each step up, line to space, is the next white key."],
      ["N2", "A up to D, treble staff", ["A4", "B4", "C5", "D5"], "On up from G: space, line, space, line. B is the middle line.", "Space, line, space, line. B is the middle line."],
      ["N3", "C up to G, bass staff", ["C3", "D3", "E3", "F3", "G3"], "The bass clef’s two dots sit on either side of the F line. The rest are counted from there.", "The bass clef’s two dots sit around F."],
      ["N4", "The top of the treble staff", ["E5", "F5", "G5"], "F is the top line. E is in the space under it, and G sits on top.", "F is the top line, and G sits on it."],
      ["N5", "The bass staff up to middle C", ["A3", "B3", "C4_LH"], "A is the top line of the bass staff, B sits on it, and middle C has the short line above.", "A is the top line. Middle C has its own short line."],
      ["N6", "The bottom of the bass staff", ["F2", "G2", "A2", "B2"], "G is the bottom line, and F hangs just under it.", "G is the bottom line, and F hangs under it."],
      ["N7", "Just above the treble staff", ["A5", "B5", "C6"], "A is on the first short line above the staff and C is on the second, with B between them.", "A has one short line, and C has two."],
      ["N8", "Just below the bass staff", ["E2", "D2", "C2"], "E is on the first short line below the staff and C is on the second, with D between them.", "E has one short line, and C has two."],
      ["N9", "Across middle C", ["B3_treble", "A3_treble", "G3_treble", "D4_bass", "E4_bass", "F4_bass"], "Keys you know already, written on the other hand’s staff.", "Keys you know, on the other hand’s staff."],
      ["N10", "Far above and below", ["D6", "E6", "B1", "A1", "G1_bass", "F3_treble", "E3_treble", "G4_bass"], "Each short line is two letters on from the last, so read them from the C or the G you know.", "Each short line is two letters from the last."]
    ];
    notes.forEach(([id, title, ks, say, tip]) => add("notes", id, title, ks.map(k => "note:" + k), [], say, tip));
    const seen = new Set();
    RX_RHYTHM_LEVELS.forEach((lv, i) => {
      const items = [];
      lv.items.forEach(p => { if (!seen.has(p)) { seen.add(p); items.push(`rh:${i + 1}|${p}`); } });
      if (items.length) add("rhythm", "R" + (i + 1), lv.title, items);
    });
    add("intervals", "I1", "Reading thirds, fifths and octaves", ["rd:3", "rd:5", "rd:8"]);
    add("intervals", "I2", "Reading seconds, fourths, sixths and sevenths", ["rd:2", "rd:4", "rd:6", "rd:7"]);
    add("intervals", "I3", "Building a major second, major third, fifth and octave", ["inm:M2", "inm:M3", "inm:P5", "inm:P8"]);
    add("intervals", "I4", "Building a fourth, major sixth, minor third and minor second", ["inm:P4", "inm:M6", "inm:m3", "inm:m2"]);
    add("intervals", "I5", "Building a minor sixth, the sevenths and the tritone", ["inm:m6", "inm:m7", "inm:M7", "inm:TT"]);
    add("intervals", "I6", "Hearing a third, fifth, octave and second", ["ear:+4", "ear:+7", "ear:+12", "ear:+2"]);
    add("intervals", "I7", "Hearing a fourth, sixth, minor third and half step", ["ear:+5", "ear:+9", "ear:+3", "ear:+1"]);
    add("intervals", "I8", "Hearing the sevenths, minor sixth and tritone", ["ear:+8", "ear:+10", "ear:+11", "ear:+6"]);
    add("intervals", "I9", "Hearing intervals going down", ["ear:-2", "ear:-4", "ear:-5", "ear:-7"]);
    /* Chords come in the order they are met in music, songs and piano pieces counted alike. The counts are every chord in 890 hit
       songs (the McGill Billboard set, in the keys they were recorded in and moved to the easy ones) and in 607 piano pieces from Bach
       to Debussy (the DCML scores, all of them and those with at most one sharp or flat): the average of the four. Groups of three
       keep near that order without breaking up what belongs together.
       A chord is learned from its name and on the page on the same day, and each set has one idea that holds for all of it. On the page a
       chord is a shape, a stack of notes named by its bottom one, so nobody has to read three notes to know it. */
    const title = (l) => { const n = l.map(k => RX_CHORD[k].symbol); return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`; };
    const chords = (k, l, say) => { const c = l.split(" "); add("chords", "CS" + k, `Playing ${title(c)} from the symbol`, c.map(x => "chy:" + x), [], say); add("chords", "CR" + k, `Reading ${title(c)} on the staff`, c.map(x => "chs:" + x), [], say); };
    // turned upside down, both ways again: by name (C/E) and on the page
    const turned = (id, l, n, say) => { const c = l.split(" "), name = `${n === "12" ? "Inversions" : n === "1" ? "First inversions" : "Second inversions"} of ${title(c)}`, all = (f) => c.flatMap(x => n.split("").map(i => `${f}:${x}|${i}`)); add("chords", id, name, all("inv"), [], say); add("chords", id + "s", `${name}, on the staff`, all("ivs"), [], say); };
    chords(1, "C F G", "Three notes stacked, all on lines or all in spaces. The bottom one names the chord.");
    chords(2, "Am Dm Em", "The same stacks. On the white keys, the ones on A, D and E are minor.");
    add("chords", "C2e", "Hearing major and minor chords", ["ear:maj", "ear:min"], [["CS2", 2]]);
    turned("C2i", "C F G", "12", "When the stack has a gap in it, the note just above the gap names the chord.");
    chords(3, "D A E", "A sharp on the middle note turns Dm, Am and Em into D, A and E major.");
    chords(4, "Bb G7 D7", "A fourth note on top of the stack makes it a seventh.");
    chords(5, "C7 A7 E7", "The top note of a seventh is always two half steps below the note that names it.");
    chords(6, "Gm Bm B", "Lower the middle note of a major chord a half step and it is minor.");
    turned("C8i", "Am Dm Em", "12", "The same gap in a minor chord. The note just above it names the chord.");
    chords(7, "Eb Ab Cm", "E♭ and A♭ are one shape under the hand: black, white, black.");
    chords(8, "B7 F7 F#", "F♯ is all on black keys. The other two are sevenths, with the fourth note on top.");
    turned("C11i", "D A E Bb Eb Ab", "1", "First inversion: the gap is at the top, so the top note names the chord.");
    chords(9, "Am7 Em7 Dm7", "Minor sevenths. These three are four white keys, stacked.");
    chords(10, "Db F#m Fm", "D♭ and F♯m are black, white, black, like E♭ and A♭.");
    turned("C11j", "D A E Bb Eb Ab", "2", "Second inversion: the gap is at the bottom, so the middle note names the chord.");
    chords(11, "Bdim F#dim C#m", "Diminished is the smallest stack: three half steps, then three more.");
    chords(12, "Bdim7 F#dim7 C#dim7", "Every note is three half steps above the last.");
    chords(13, "Bb7 Gm7 Bm7", "Three chords you know, with a fourth note on top.");
    chords(14, "Edim C#dim G#dim", "The smallest stack again, in three more places.");
    chords(15, "F#7 Eb7 Ab7", "The last of the common sevenths: major, with a fourth note on top.");
    chords(16, "Cmaj7 Fmaj7 Gmaj7", "Here the top note is only one half step below the note that names it.");
    chords(17, "Bbm Ebm G#m Db7", "The last minor chords. E♭m is all on black keys.");
    // written sharps and flats: the black keys as they appear on the page
    const accs = [
      ["A1", "Sharps in the treble staff", ["F4:#", "C5:#", "G4:#", "D5:#", "A4:#"], "A sharp is the very next key up."],
      ["A2", "Flats in the treble staff", ["B4:b", "E5:b", "A4:b", "D5:b", "G4:b"], "A flat is the very next key down."],
      ["A3", "Sharps in the bass staff", ["F3:#", "C3:#", "G2:#", "D3:#", "A2:#"], "A sharp is the very next key up."],
      ["A4", "Flats in the bass staff", ["B2:b", "E3:b", "A2:b", "D3:b", "G2:b"], "A flat is the very next key down."],
      ["A5", "Sharps and flats around middle C", ["C4_RH:#", "E4:b", "B3:b", "G3:#", "D4:b", "A3:b"], "A sharp is the next key up, a flat the next key down."],
      ["A6", "Sharps and flats on ledger lines", ["A5:b", "C6:#", "F5:#", "E2:b", "C2:#", "F2:#"], "A sharp is the next key up, a flat the next key down."]
    ];
    accs.forEach(([id, title, ks, say]) => add("accidentals", id, title, ks.map(k => "acc:" + k), [], say, say));
    const nk = (k) => k.replace("b", "♭").replace("#", "♯");
    const keys = (n, ks) => {
      const nm = ks.map(nk).join(" and ");
      add("keys", `K${n}a`, `Key signatures of ${nm} major`, ks.map(k => "ks:" + k), n === 1 ? RX_STAVES.concat(["A1", "A2"]).map(g => [g, 3]) : []);
      add("keys", `K${n}b`, `Reading notes in ${nm} major`, ks.map(k => "ksr:" + k), ks.map(k => ["ks:" + k, 2]));
    };
    /* Scales have a track of their own. Each key starts with the hands apart and joins them once both have held
       overnight. The five that share one fingering come first, then the flat keys, then B and F sharp. */
    ["C", "G", "D", "A", "E", "F", "Bb", "Eb", "Ab", "Db", "B", "F#"].forEach(k => {
      add("scales", "S" + k, `${nk(k)} major, hands apart`, ["sc:" + k, `sc:${k}|l`]);
      add("scales", "S" + k + "b", `${nk(k)} major, hands together`, [`sc:${k}|b`]);
    });
    ["Am_harm", "Em_harm", "Dm_harm", "Cm_harm"].forEach(k => {
      add("scales", "S" + k, `${k[0]} harmonic minor, hands apart`, ["sc:" + k, `sc:${k}|l`]);
      add("scales", "S" + k + "b", `${k[0]} harmonic minor, hands together`, [`sc:${k}|b`]);
    });
    keys(1, ["G", "F"]); keys(2, ["D", "Bb"]); keys(3, ["A", "Eb"]); keys(4, ["E", "Ab"]); keys(5, ["B", "Db"]); keys(6, ["F#"]);
    const mins = Object.keys(RX_MINOR_OF);
    const minorGroups = [["Am", "Em", "Dm"], ["Bm", "Gm"], ["F#m", "Cm"], ["C#m", "Fm"], ["G#m", "Bbm", "D#m"]];
    minorGroups.forEach((ms, k) => add("keys", `KM${k + 1}`, `Minor key signatures: ${ms.map(x => nk(x.replace("m", ""))).join(", ")} minor`, ms.filter(x => mins.includes(x)).map(x => "ksm:" + x), k === 0 ? [["K6b", 2]] : []));
  })();
  const RX_GROUP_OF = {};
  RX_GROUPS.forEach(g => g.items.forEach(id => { RX_GROUP_OF[id] = g; }));
  // a track opens once the notes it reads have held a week
  const RX_TRACK_OPENS = { notes: [], rhythm: [], chords: [], scales: [], accidentals: RX_STAVES, intervals: ["N1", "N2", "N3", "N4"], keys: RX_STAVES.concat(["A1", "A2"]) };
  const RX_BLOCKS = ["read", "play", "rhythm"];
  /* Rhythm is a subject of its own that a teacher does better, so it is off until it is switched on in Settings. Off, it is nowhere: not in the
     lesson or the check, not under Memorize, and not counted in Stats. What was learned of it is kept for the day it comes back. */
  const RX_BEAT_GROUPS = RX_GROUPS.filter(g => g.track === "rhythm"), RX_BEAT_AT = RX_GROUPS.indexOf(RX_BEAT_GROUPS[0]);
  const rxHasRhythm = () => RX_GROUPS.includes(RX_BEAT_GROUPS[0]);
  function rxRhythmSync() {
    const on = !!state.rhythmOn; if (on === rxHasRhythm()) return;
    if (on) RX_GROUPS.splice(RX_BEAT_AT, 0, ...RX_BEAT_GROUPS); else RX_GROUPS.splice(RX_BEAT_AT, RX_BEAT_GROUPS.length);
    RX_BEAT_GROUPS.forEach(g => g.items.forEach(id => { if (on) RX_GROUP_OF[id] = g; else delete RX_GROUP_OF[id]; }));
    [RX_TRACKS, RX_TOPICS].forEach(l => { const i = l.indexOf("rhythm"); if (on && i < 0) l.splice(1, 0, "rhythm"); else if (!on && i >= 0) l.splice(i, 1); });
  }

  function rxM() {
    const t = rxTeacher();
    if (!t.mem2 || typeof t.mem2 !== "object") t.mem2 = { items: {}, daily: { date: "", newCount: 0 }, rts: { lo: [], mid: [], hi: [], multi: [] }, conf: {}, focus2: "" };
    const m = t.mem2;
    ["items", "conf", "rts"].forEach(k => { if (!m[k]) m[k] = k === "rts" ? { lo: [], mid: [], hi: [], multi: [] } : {}; });
    if (!m.daily) m.daily = { date: "", newCount: 0 };
    if (!m.exams) m.exams = {};
    if (!m.cert) m.cert = {};
    // a record from before FSRS, or one that another has just been joined to, gets its days worked out once
    if (m.sched !== RX_PLANNED) { rxKeepBefore(m); rxReplan(m); }
    m.rule = 2;   // the last test comes after four weeks, not three (Dec 23, 2026)
    return m;
  }
  // the record as it was before FSRS planned it is kept aside once, so that going back would lose nothing
  function rxKeepBefore(m) { if (RX_TRIAL || m.sched != null || !Object.keys(m.items).length) return; try { if (!localStorage.getItem("reflex_before_fsrs")) localStorage.setItem("reflex_before_fsrs", localStorage.getItem(STORAGE_KEY) || ""); } catch (_) {} }
  function rxMemToday() { return formatLocalISODate(new Date()); }
  function rxSt(id) { return rxM().items[id] || null; }
  function rxStage(id) { const st = rxSt(id); return st ? (st.stage || 1) : 0; }
  // the stage a thing is shown at: what you knew before Reflex asked has held longer than a week, and isn't being learned
  function rxShown(id) { const st = rxSt(id), k = rxStage(id); return k === 2 && st.knew ? 3 : k; }
  function rxFacet(id) { return id.split(":")[0]; }
  function rxKey(id) { return id.slice(id.indexOf(":") + 1); }
  function lc(x) { return x ? x.charAt(0).toLowerCase() + x.slice(1) : x; }
  function rxPct(a, p) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; }

  /* ---------- your baseline ---------- */
  function rxBand(id, midis) {
    const f = rxFacet(id);
    if (["rd", "chs", "chy", "inv", "ivs"].includes(f) || (midis && midis.length > 1)) return "multi";
    if (f === "acc") { const p = POS_BY_ID[rxKey(id).split(":")[0]]; const mm = p ? p.naturalMidi : 64; return mm < 48 ? "lo" : mm >= 72 ? "hi" : "mid"; }
    const m = midis && midis.length ? midis[0] : 64;
    return m < 48 ? "lo" : m >= 72 ? "hi" : "mid";
  }
  /* Your baseline for a band is the typical speed of your quicker items: each item contributes the median of its
     recent right answers, once, so drilling a slow note many times cannot drag the baseline down to its pace. */
  function rxItemMid(id) { const p = rxFacet(id) === "note" ? POS_BY_ID[rxKey(id)] : null; return p ? p.naturalMidi : 64; }
  let rxFloors = { at: "" };   // worked out once for each answer, not once for each thing that is looked at
  function rxFloor(band) {
    const at = [rxMem.s ? rxMem.s.log.length : -1, rxMem.s ? rxMem.s.startedAt : 0, Math.floor(Date.now() / 4000)].join();
    if (rxFloors.at !== at) rxFloors = { at };
    return rxFloors[band] || (rxFloors[band] = rxFloorOf(band));
  }
  function rxFloorOf(band) {
    const m = rxM(), meds = [];
    Object.keys(m.items).forEach(id => {
      const st = m.items[id], f = rxFacet(id);
      if (!st.rts || !st.rts.length || !["note", "rd", "chs"].includes(f)) return;
      if (rxBand(id, [rxItemMid(id)]) !== band) return;
      meds.push(rxPct(st.rts, 0.5));
    });
    if (meds.length < 6) return RX_FLOOR_DEFAULT[band];
    return Math.min(RX_FLOOR_CAP[band], rxPct(meds, 0.3));
  }
  /* The aim tightens as an item ages. The day after meeting a note, answering it without counting is enough, which a
     little extra time allows; by the four-week test it has to come at once. */
  const RX_EASE = { 1: 450, 2: 200 };
  function rxTestLimit(id, midis, stage) { return rxFastLimit(id, midis) + (RX_EASE[stage] || 0) * (rxFacet(id) === "sc" ? 4 : 1); }
  function rxFastLimit(id, midis) {
    const f = rxFacet(id);
    if (f === "rh") return Infinity;
    // a scale is eight notes, with a moment first to find the starting key; two hands get a little longer
    if (f === "sc") return 1500 + 8 * (rxFloor("mid") + RX_MARGIN.sc + (/\|b$/.test(id) ? 250 : 0));
    if (f === "ear" || f === "ks" || f === "ksm" || f === "inm") return rxFloor("mid") + RX_MARGIN[f];
    return rxFloor(rxBand(id, midis)) + (RX_MARGIN[f] || 600);
  }

  /* ---------- what is open ---------- */
  function rxGroupAll(g, minStage) { return g.items.every(id => rxGotTo(id, minStage)); }
  function rxTrackOpen(track) {
    // once a track has opened it stays open, so one slipped note does not shut the tracks built on it
    const m = rxM();
    if (!m.openedTracks) m.openedTracks = {};
    if (m.openedTracks[track] && rxTrackItems(track).some(id => rxSt(id))) return true;
    const open = RX_TRACK_OPENS[track].every(gid => rxGroupAll(RX_GROUPS.find(g => g.id === gid), 3));
    if (open) m.openedTracks[track] = true;
    return open;
  }
  function rxItemNeeds(id) {
    const f = rxFacet(id);
    if (f === "acc") return [["note:" + rxKey(id).split(":")[0], 3]];
    if (f === "inv") return [["chy:" + rxKey(id).split("|")[0], 3]];
    if (f === "ivs") return [["chs:" + rxKey(id).split("|")[0], 3]];
    return [];
  }
  function rxNeedMet(id, s) { const g = RX_GROUPS.find(x => x.id === id); return g ? rxGroupAll(g, s) : rxGotTo(id, s); }
  function rxGroupOpen(g) {
    const m = rxM();
    if (!m.opened) m.opened = {};
    if (m.opened[g.id]) return true;
    if (!rxTrackOpen(g.track)) return false;
    const inTrack = RX_GROUPS.filter(x => x.track === g.track && rxFacet(x.items[0]) === rxFacet(g.items[0]));
    const k = inTrack.indexOf(g);
    if (k > 0 && !rxGroupAll(inTrack[k - 1], 2)) return false;
    const needs = g.needs.concat(...g.items.map(rxItemNeeds));
    if (!needs.every(([id, s]) => rxNeedMet(id, s))) return false;
    m.opened[g.id] = true;
    return true;
  }
  function rxWhyClosed(g) {
    if (!rxTrackOpen(g.track)) {
      const gs = RX_TRACK_OPENS[g.track].map(gid => RX_GROUPS.find(x => x.id === gid));
      return `opens once ${gs.map(x => lc(x.title)).join(", ")} pass the one-week test`;
    }
    const inTrack = RX_GROUPS.filter(x => x.track === g.track && rxFacet(x.items[0]) === rxFacet(g.items[0]));
    const k = inTrack.indexOf(g);
    if (k > 0 && !rxGroupAll(inTrack[k - 1], 2)) return `opens once ${lc(inTrack[k - 1].title)} all pass the next-day check`;
    const needs = g.needs.concat(...g.items.map(rxItemNeeds)).filter(([id, s]) => !rxNeedMet(id, s));
    if (needs.length) return `waits for ${[...new Set(needs.map(([id, s]) => { const gg = RX_GROUPS.find(x => x.id === id); return `${gg ? lc(gg.title) : rxLabel(id)} (${RX_STAGE_NAME[s]})`; }))].slice(0, 4).join(", ")}`;
    return "";
  }
  // the group a track is working on now: the first with something not yet introduced
  function rxCurrentGroup(track) {
    return RX_GROUPS.find(g => g.track === track && g.items.some(id => !rxSt(id))) || null;
  }

  /* A track's exam opens once everything in it has been memorized: any sooner, and the exam itself would break into the four weeks
     that show a thing is memorized. It is certified once the exam has passed twice, at least a week apart. The whole
     program is complete when every track is certified and the final exam (sixty mixed items plus a reading
     run at 60 beats a minute) has passed twice, a week apart. */
  const RX_EXAM_PASS = 0.95, RX_EXAM_GAP_D = 7, RX_FINAL_N = 60, RX_FINAL_BPM = 60;
  function rxTrackItems(tr) { return RX_GROUPS.filter(g => g.track === tr).flatMap(g => g.items); }
  function rxExam(tr) { const m = rxM(); return m.exams[tr] || (m.exams[tr] = { attempts: [], passes: [] }); }
  function rxDaysApart(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
  function rxPeak(id) { const st = rxSt(id); return st ? Math.max(st.peak || 0, st.stage || 1) : 0; }
  function rxTrackDone(tr) { return rxExam(tr).passes.length >= 1 || !!rxM().cert[tr]; }
  function rxExamWaitDays(tr) {
    const e = rxExam(tr);
    if (e.passes.length !== 1) return 0;
    return Math.max(0, RX_EXAM_GAP_D - rxDaysApart(e.passes[0], rxMemToday()));
  }
  function rxExamReady(tr) {
    const m = rxM();
    if (tr === "final" ? m.grad : m.cert[tr]) return false;
    const e = rxExam(tr), today = rxMemToday();
    if (e.passes.length >= 2 || e.attempts.some(a => a.d === today) || rxExamWaitDays(tr) > 0) return false;
    if (tr === "final") return RX_TRACKS.every(t => m.cert[t]) && Object.keys(m.items).every(id => !RX_GROUP_OF[id] || (m.items[id].stage || 1) >= 2);
    return rxTrackReady(tr);
  }
  // one that has slipped since it was memorized only has to have held a week again
  function rxTrackReady(tr) { return rxTrackItems(tr).every(id => rxPeak(id) >= 4 && rxStage(id) >= 3); }
  function rxTrackHeld(tr) { return rxTrackItems(tr).every(id => rxPeak(id) >= 3); }
  function rxExamToday() { for (const tr of RX_TRACKS.concat(["final"])) if (rxExamReady(tr)) return tr; return null; }
  function rxExamItems(tr) {
    const shuffle = (a) => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
    if (tr !== "final") return shuffle(rxTrackItems(tr));
    // the final draws from every track but rhythm, in proportion to its size
    const pools = RX_TRACKS.filter(t => t !== "rhythm").map(t => shuffle(rxTrackItems(t)));
    const total = pools.reduce((a, p) => a + p.length, 0), out = [];
    pools.forEach(p => out.push(...p.slice(0, Math.max(4, Math.round(RX_FINAL_N * p.length / total)))));
    return shuffle(out).slice(0, RX_FINAL_N);
  }
  function rxCheckCerts() {
    const m = rxM(), today = rxMemToday(), fresh = [];
    RX_TRACKS.forEach(tr => {
      if (m.cert[tr] || rxExam(tr).passes.length < 2) return;
      if (rxTrackItems(tr).every(id => rxPeak(id) >= 4 && rxStage(id) >= 2)) { m.cert[tr] = today; fresh.push(tr); }
    });
    return fresh;
  }
  // ahead: before the lesson, taking it that yesterday's new things will pass their check today
  function rxLoad(ahead) {
    const m = rxM(), today = rxMemToday(), now = Date.now();
    const ids = Object.keys(m.items).filter(id => RX_GROUP_OF[id]);
    const learning = ids.filter(id => (m.items[id].stage || 1) === 1 && m.items[id].introDay !== today && !(ahead && !m.items[id].fails && rxIsDue(m.items[id], now))).length;
    const struggling = ids.filter(id => (m.items[id].fails || 0) >= 2 && (m.items[id].stage || 1) === 1).length;
    return { learning, struggling, ok: learning <= 12 && struggling <= 4 };
  }
  function rxDueIds(now) {
    const m = rxM();
    return Object.keys(m.items).filter(id => RX_GROUP_OF[id] && rxIsDue(m.items[id], now));
  }
  function rxAllowance() {
    const m = rxM(), today = rxMemToday();
    if (m.daily.date !== today) m.daily = { date: today, newCount: 0, due: rxDueIds(Date.now()).length };
  }
  /* ---------- asked before it is shown ----------
     If you can play C, G and A major you can work out the other nine, because every major chord is built the same way. So only the
     first of a family is shown first. The rest are asked cold. Right and quick means you knew it: it counts as held, uses up none of
     the day's new things, and is asked again in a week or so. Right but slow is practised until it is quick. Anything else is shown
     and learned like any new thing, and having tried it first is no loss (Richland, Kornell and Kao 2009). Two of a family known in a
     row, and the rest of that family is taken to be known too, and asked a few at a time to be sure (lesson.js). */
  function rxFamily(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (f === "note") return "note " + (POS_BY_ID[key] || {}).clef;
    if (f === "acc") return "acc " + key.split(":")[1];
    if (f === "chy") return "chy " + rxChordKind(key);
    if (f === "inv" || f === "ivs") return `${f} ${key.split("|")[1]}`;
    if (f === "chs") return "chs " + rxChordKind(key);
    if (f === "inm") return "inm " + RX_INT[key][1];   // a minor third once you have the major one
    if (f === "ear") return "ear " + (/^[+-]/.test(key) ? key[0] : key);
    if (f === "ks" || f === "ksm") return `${f} ${(KEY_SIGS[f === "ksm" ? RX_MINOR_OF[key] : key] || {}).type}`;
    if (f === "sc") { const p = rxScaleParts(key), fg = (l) => l.slice(0, 8).join(""); return `sc ${p.h}${/_harm$/.test(p.k) ? " minor" : ""} ${p.h === "l" ? "" : fg(p.sp.rhF)} ${p.h === "r" ? "" : fg(p.sp.lhF)}`; }   // the scales that share their fingers
    if (f === "rh") return "rh " + parseInt(key, 10);
    return f;
  }
  function rxKin(id) { const fam = rxFamily(id); return Object.keys(rxM().items).filter(x => x !== id && RX_GROUP_OF[x] && rxFamily(x) === fam); }
  function rxCanTry(id) {
    const s = rxMem.s, g = RX_GROUP_OF[id];
    return rxKin(id).length >= (rxFacet(id) === "note" ? 2 : 1) || !!(s && s.sure && g && s.sure[g.track] >= 3);   // or everything new in this topic has been known so far
  }
  const RX_TRY_TOLD = { note: "Now you play it.", acc: "Now you play it.", chs: "Now you play it.", inv: "Now you play it.", ivs: "Now you play it." };
  // the line under "New chord" when it is asked first
  function rxTryCue(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (rxAns) return f === "chy" ? RX_KIND[rxChordKind(key)][2] : f === "ks" || f === "ksm" || f === "ksr" ? "" : RX_TRY_TOLD[f] || "";   // it wasn't known, so now it is told
    const by = (a, b) => rxStage(b) - rxStage(a) || (rxSt(a).intro || 0) - (rxSt(b).intro || 0), best = rxKin(id).sort(by)[0];
    // the hand knows a chord by its white and black keys: D, A and E are one shape in three places
    const shape = (c) => c.tones.map(t => rxIsWhite(t[3]) ? "w" : "b").join(""), like = f === "chy" && rxKin(id).filter(x => shape(RX_CHORD[rxKey(x)]) === shape(RX_CHORD[key])).sort(by)[0];
    if (f === "chy") return like ? `The same shape as ${RX_CHORD[rxKey(like)].symbol}. Do you know it?` : best ? `Built like ${RX_CHORD[rxKey(best)].symbol}. Do you know it?` : "Do you know it?";
    if (f === "sc") return best ? `The same fingers as ${rxNice(rxScaleParts(rxKey(best)).k.replace(/_harm$/, ""))}. Do you know it?` : "Do you know it?";
    return { note: "Do you know it?", acc: "Do you know it?", rd: "Both notes together", chs: "Do you know it?", inv: "Do you know it?", ivs: "Do you know it?", ks: "Which major key is it?", ksm: "Which minor key is it?", ksr: "The signature changes some notes.",
      inm: `Play ${rxAn((RX_INT[key] || [])[2])} above this note`, ear: "Play the note you hear next", rh: "Play it on G, with the beat" }[f] || "";
  }

  // the note on the same line or space in the other clef, the classic mix-up
  function rxPartner(id) {
    if (rxFacet(id) !== "note") return null;
    const p = POS_BY_ID[rxKey(id)]; if (!p) return null;
    const d2 = p.clef === "treble" ? p.d - 12 : p.d + 12, clef2 = p.clef === "treble" ? "bass" : "treble";
    const q = POSITIONS.find(x => x.clef === clef2 && x.d === d2);
    return q ? "note:" + q.id : null;
  }

  /* ---------- labels ---------- */
  function rxLabel(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (f === "row") return "a row";
    if (f === "note") {
      if (key === "C4_RH") return "middle C, treble staff";
      if (key === "C4_LH") return "middle C, bass staff";
      const p = POS_BY_ID[key]; if (!p) return key;
      return `${p.letter}${p.octave}${(p.clef === "bass" && p.d > 0) ? ", bass staff" : (p.clef === "treble" && p.d < 0) ? ", treble staff" : ""}`;
    }
    if (f === "rd") return `${key === "8" ? "an" : "a"} ${RX_SIZE_NAME[key]} on the staff`;
    if (f === "inm") return `${rxAn(RX_INT[key][2])} above a note`;
    if (f === "ear") return key === "maj" ? "a major chord by ear" : key === "min" ? "a minor chord by ear" : `${RX_EAR_NAME[String(Math.abs(Number(key)))]} ${Number(key) > 0 ? "up" : "down"}, by ear`;
    if (f === "acc") { const [pid, a] = key.split(":"); const p = POS_BY_ID[pid]; return p ? `${p.letter}${a === "#" ? "♯" : "♭"}${p.octave}` : key; }
    if (f === "chs") return `${(RX_CHORD[key] || {}).name || key} on the staff`;
    if (f === "chy") return `${(RX_CHORD[key] || {}).name || key} from its name`;
    if (f === "inv" || f === "ivs") return `${rxShortLabel(id)}, ${key.split("|")[1] === "1" ? "first" : "second"} inversion${f === "ivs" ? ", on the staff" : ""}`;
    if (f === "ks") return `the ${rxNice(key)} major key signature`;
    if (f === "ksm") return `the ${rxNice(key.replace("m", ""))} minor key signature`;
    if (f === "ksr") return `reading in ${rxNice(key)} major`;
    if (f === "sc") { const p = rxScaleParts(key); return `${p.name} scale, ${RX_HAND[p.h]}`; }
    if (f === "rh") return `the rhythm ${key.split("|")[1].split(" ").map(d => rxDurWord(d)).join(", ")}`;
    return id;
  }
  function rxShortLabel(id) {
    const f = rxFacet(id), key = rxKey(id);
    if (f === "note") return key === "C4_RH" ? "C4, treble" : key === "C4_LH" ? "C4, bass" : rxLabel(id).replace(" staff", "");
    if (f === "rd") return RX_SIZE_NAME[key] + "s";
    if (f === "inm") return RX_INT[key][2] + " up";
    if (f === "ear") return rxLabel(id).replace(/^an? /, "").replace(", by ear", " by ear");
    if (f === "acc") return rxLabel(id);
    if (f === "chs") return `${(RX_CHORD[key] || {}).symbol || key} on the staff`;
    if (f === "chy") return `${(RX_CHORD[key] || {}).symbol || key} chord`;
    if (f === "inv" || f === "ivs") { const [c, n] = key.split("|"); const ch = RX_CHORD[c]; const t = ch ? ch.tones[n === "1" ? 1 : 2] : null; return `${ch ? ch.symbol : c}/${t ? t[0] + rxAccName(t[2]) : ""}`; }
    if (f === "sc") { const p = rxScaleParts(key); return `${rxNice(p.k.replace(/m_harm$/, ""))}${/_harm$/.test(p.k) ? " minor" : " major"} scale, ${p.h === "b" ? "together" : p.h === "l" ? "left" : "right"}`; }
    if (f === "ks") return `${rxNice(key)} signature`;
    if (f === "ksr") return `reading in ${rxNice(key)}`;
    if (f === "ksm") return `${rxNice(key.replace("m", ""))} minor signature`;
    if (f === "rh") return key.split("|")[1];
    return key;
  }
  function rxNice(k) { return String(k).replace(/([A-G])b/g, "$1♭").replace(/([A-G])#/g, "$1♯"); }
  function rxDurWord(d) { return ({ w: "whole", hd: "dotted half", h: "half", qd: "dotted quarter", q: "quarter", "8": "eighth", "16": "sixteenth", "3": "triplet", hr: "half rest", qr: "quarter rest", "8r": "eighth rest" })[d] || d; }
  function rxScaleParts(key) {
    const [k, h] = key.split("|"), sp = SCALE_SPECS[k] || SCALE_SPECS.C;
    return { k, h: h || "r", sp, name: rxNice(sp.name).replace("Major", "major").replace("Harmonic Minor", "harmonic minor").replace("Natural Minor", "natural minor") };
  }
  // the usual fingers for a chord in one hand, bottom note first
  function rxChordFingers(n, inv, hand) {
    if (n === 4) return hand === "l" ? [5, 3, 2, 1] : [1, 2, 3, 5];
    if (hand === "l") return inv === 2 ? [5, 2, 1] : [5, 3, 1];
    return inv === 1 ? [1, 2, 5] : [1, 3, 5];
  }
  /* ---------- how long today's lesson is ----------
     Following the week means ten minutes on a weekday and twenty at the weekend or on a listed break, the same as the
     practice plan. A link can ask for a length of its own with ?min=. */
  const RX_LONG_SPANS = [["2026-12-21", "2027-01-02"]];
  function rxWeekMins(d) {
    const iso = formatLocalISODate(d), wd = d.getDay();
    return wd === 0 || wd === 6 || RX_LONG_SPANS.some(([a, b]) => iso >= a && iso <= b) ? 20 : 10;
  }
  const rxLinkMins = (() => { try { const n = Math.round(Number(new URLSearchParams(location.search).get("min"))); return n >= 5 && n <= 60 ? n : 0; } catch (_) { return 0; } })();
  function rxLessonMins() { return rxLinkMins || Number(state.dailySessionMins) || rxWeekMins(new Date()); }
  function rxExamName(tr) { return tr === "final" ? "final exam" : `${RX_TRACK_NAME[tr].toLowerCase()} exam`; }
  // the question, in words, wherever the staff alone cannot ask it; a single note on the staff needs none
  function rxMemTitle() {
    const s = rxMem.s, c = s && s.cur;
    if (!c) return "";
    if (c.kind === "warm") return "Play middle C to begin";
    const f = rxFacet(c.id), key = rxKey(c.id), study = c.kind === "study";
    if (study && f === "row" && key[0] === "s") { const l = rxAndList(currentCols.map(q => q.rxTell)); return c.pick.twice ? `${l}, left hand` : !/\//.test(key) ? key.split("|")[2].split(",").every(x => rxM().items["chy:" + x] && !(s.introduced || []).includes("chy:" + x)) ? `${l} on the page` : `New chords: ${l}` : /\|[^,/]+,/.test(key) ? `${currentCols[0].rxTell}, three ways` : `Turned over: ${l}`; }
    if (study && f === "row") { const l = rxRowIds(c.id).map(x => x[0]), acc = rxFacet(l[0]) === "acc"; return `New ${acc ? rxKey(l[0]).endsWith("#") ? "sharps" : "flats" : "notes"}: ${rxAndList(l.map(id => acc ? rxAccSay(id) : rxPosName(id).replace(/\d$/, "")))}`; }
    if (study && (f === "chy" || f === "chs")) return (RX_CHORD[key] || {}).name + (f === "chs" ? " on the page" : "");
    if (study && (f === "inv" || f === "ivs")) return `${(RX_CHORD[key.split("|")[0]] || {}).symbol} with ${rxShortLabel(c.id).split("/")[1]} at the bottom`;
    if (study || (c.kind === "try" && !c.pick.sure)) return ({ note: "New note", acc: "New note", rd: "New interval", inm: "New interval", ear: "New sound", chs: "New chord on the staff", chy: `New chord, ${RX_HAND[c.pick.hand || "r"]}`, inv: "New inversion, right hand", ivs: "New inversion on the staff", ks: "New key signature", ksm: "New key signature", ksr: "New key", rh: `New rhythm: ${((RX_RHYTHM_LEVELS[parseInt(key, 10) - 1] || {}).title || "").toLowerCase()}`, sc: f === "sc" ? `New scale: ${rxScaleParts(key).name}` : "" })[f] || "New";
    if (f === "chy" || f === "inv") return rxUp(RX_HAND[f === "inv" ? "r" : c.pick.hand || "r"]) + (c.kind !== "step" ? "" : c.pick.step && c.pick.step.again ? ", once more" : c.pick.from === "learn" ? ", from memory" : "");   // the chord's name stands over the staff
    if (f === "chs" || f === "ivs") return "";   // and a chord on the staff asks for itself
    if (f === "row" && c.pick.hit) return `“${c.pick.hit[0]}”`;
    if (f === "row") return c.pick.again ? "Once more" : c.pick.learn ? "From memory" : key[0] === "n" ? "Play these notes" : "Play these chords";   // which hand is said under it, where a scale says it
    return ({ ks: "Which major key is this?", ksm: "Which minor key is this?", inm: `Play ${rxAn((RX_INT[key] || [])[2])} above this note`,
      sc: f === "sc" ? `${rxScaleParts(key).name} scale` : "", ear: key === "maj" || key === "min" ? "Play the chord you hear" : "Play the note you hear next",
      rd: "Both notes together", rh: "Play it on G, with the beat" })[f] || "";
  }
  // the letter names of a prompt's notes, with their sharps and flats as written
  function rxNoteName(n, oct) { const p = n.pos; return p ? p.letter + rxAccName(n.midi - p.naturalMidi) + (oct ? p.octave : "") : formatMidiNoteName(n.midi, false); }
  /* What the panel says when it shows an answer: the answer first, then the one fact worth keeping. */
  function rxAnswerText(id, cols, colIdx, pick) {
    if (rxFacet(id) === "row") { const k = Math.min(colIdx, cols.length - 1); return rxAnswerText(rxRowIds(id)[k].slice(-1)[0], [cols[k]], 0, pick); }   // in a key, by its name there
    const f = rxFacet(id), key = rxKey(id), col = cols[colIdx] || cols[0], names = col.notes.map(n => rxNoteName(n));
    if (f === "note") { const p = POS_BY_ID[key]; return [/^C4_/.test(key) ? "Middle C" : `${p.letter}${p.octave}`, rxPosWhere(p)]; }
    if (f === "acc") { const p = POS_BY_ID[key.split(":")[0]], up = key.endsWith("#"); return [rxLabel(id), `one key ${up ? "above" : "below"} ${p.letter}`]; }
    if (f === "rd") return [names.join(" and "), Number(key) % 2 ? "line to line, or space to space" : "line to space, or space to line"];
    if (f === "inm") return [names[0], `${rxAn(RX_INT[key][2])} up is ${RX_INT[key][0]} half step${RX_INT[key][0] > 1 ? "s" : ""}`];
    if (f === "ear") return [names.join(" "), rxLabel(id).replace(", by ear", "").replace(" by ear", "")];
    if (f === "chs" || f === "chy" || f === "inv" || f === "ivs") {
      const c = RX_CHORD[key.split("|")[0]], fg = col.notes.map(n => n.fg).filter(Boolean).join(" ");
      // on the page it is what gives it away that is worth keeping, and by name the fingers
      const spot = /^(chs|ivs)$/.test(f) && !(pick && pick.kind === "study") ? f === "ivs" ? rxGapSay(key.split("|")[0]) : rxSpotSay(key) : "";
      return [`${f === "inv" || f === "ivs" ? rxShortLabel(id) : c.name}: ${names.join(" ")}`, spot || (fg ? `${col.clef === "bass" ? "left" : "right"} hand, fingers ${fg}` : "")];
    }
    if (f === "ks" || f === "ksm") {
      const ks = KEY_SIGS[f === "ksm" ? RX_MINOR_OF[key] : key] || KEY_SIGS.C, marks = Object.entries(ks.alter).map(([l, a]) => l + rxAccName(a));
      return [`${names[0]} ${f === "ksm" ? "minor" : "major"}`, marks.length ? `${marks.length} ${ks.type === "sharp" ? "sharp" : "flat"}${marks.length > 1 ? "s" : ""}: ${marks.join(", ")}` : "no sharps or flats"];
    }
    if (f === "ksr") return [rxNoteName(col.notes[0], true), `${rxNice(key)} major has ${Object.entries(KEY_SIGS[key].alter).map(([l, a]) => l + rxAccName(a)).join(", ")}`];
    if (f === "sc") {
      const fg = col.notes.map(n => n.fg).filter(Boolean);
      if (pick && pick.kind === "study") return [rxScaleParts(key).name, `${cols.map(c => rxNoteName(c.notes[c.notes.length - 1])).join(" ")}`];
      return [names[names.length - 1], fg.length === 2 ? `left ${fg[0]}, right ${fg[1]}` : fg.length ? `finger ${fg[0]}` : ""];
    }
    if (f === "rh") return [rxCountWords(key.split("|")[1].split(" "), !!(RX_RHYTHM_LEVELS[parseInt(key, 10) - 1] || {}).compound).filter((w, i, all) => w && !(w === all[i - 1])).join(" "), "Listen, then play it on G with the beat."];
    return [names.join(" "), ""];
  }

  // what to say on each note of a bar: 1 2 & 3 4; tri pl et; 1 e & a; and 1 to 6 in six-eight. Rests are counted in brackets.
  function rxCountWords(pattern, compound) {
    let at = 0;
    return pattern.map(d => {
      const b = RX_BEATS[d] || 1, n = Math.floor(at + 1e-6), part = at - n, rest = /r$/.test(d);
      let w = compound ? String(Math.round(at / 0.5) + 1) : d === "3" ? ["tri", "pl", "et"][Math.round(part * 3) % 3] : part < 0.01 ? String(n + 1) : Math.abs(part - 0.5) < 0.01 ? "&" : part < 0.5 ? "e" : "a";
      at += b;
      return rest ? `(${w})` : w;
    });
  }

  /* ---------- prompts ---------- */
  function rxPosWhere(pos) {
    const d = pos.d, tre = pos.clef === "treble", staff = tre ? "treble" : "bass";
    const lo = tre ? 2 : -10, hi = tre ? 10 : -2;
    const line = ["bottom", "second", "middle", "fourth", "top"], space = ["first", "second", "third", "top"], nth = ["first", "second", "third", "fourth"];
    if (d >= lo && d <= hi) { const k = d - lo; return k % 2 === 0 ? `on the ${line[k / 2]} line of the ${staff} staff` : `in the ${space[(k - 1) / 2]} space of the ${staff} staff`; }
    if (d < lo) { const k = lo - d; if (k === 1) return `just below the ${staff} staff`; return k % 2 === 0 ? `on the ${nth[k / 2 - 1]} ledger line below the ${staff} staff` : `just under the ${nth[(k - 1) / 2 - 1]} ledger line below the ${staff} staff`; }
    const k = d - hi; if (k === 1) return `just above the ${staff} staff`;
    return k % 2 === 0 ? `on the ${nth[k / 2 - 1]} ledger line above the ${staff} staff` : `just over the ${nth[(k - 1) / 2 - 1]} ledger line above the ${staff} staff`;
  }
  function rxAccName(a) { return a === 1 ? "♯" : a === -1 ? "♭" : ""; }
  function rxNoteTuple(letter, octave, acc, midi) { return [letter, octave, acc === 1 ? "#" : acc === -1 ? "b" : null, midi]; }
  function rxSpellAbove(base, num, semis) {
    const li = RX_LETTERS.indexOf(base.letter) + (num - 1);
    const letter = RX_LETTERS[li % 7], octave = base.octave + Math.floor(li / 7);
    const natural = (octave + 1) * 12 + LETTER_SEMI[letter];
    const midi = base.midi + semis, acc = midi - natural;
    if (Math.abs(acc) > 1) return null;
    return { letter, octave, acc, midi };
  }
  function rxKnownPositions(minStage, filt) {
    const m = rxM();
    return Object.keys(m.items).filter(id => rxFacet(id) === "note" && (m.items[id].stage || 1) >= minStage)
      .map(id => POS_BY_ID[rxKey(id)]).filter(p => p && (!filt || filt(p)));
  }
  function rxPickBase(filt) {
    const pool = rxKnownPositions(3, filt);
    const use = pool.length ? pool : POSITIONS.filter(p => !p.extra && filt(p));
    return use[Math.floor(Math.random() * use.length)];
  }
  function rxChordNotes(c, down) {
    return c.tones.map(tp => tupleToStaveNoteItem(down ? "bass" : "treble", rxNoteTuple(tp[0], tp[1] - (down ? 1 : 0), tp[2], tp[3] - (down ? 12 : 0)), null)).sort((a, b) => a.midi - b.midi);
  }
  /* How to know a chord when you see it: by the one you know that it is built from, or by its bottom note. */
  const RX_BUILT = { "": ["m", "with the middle note a half step higher"], m: ["", "with the middle note a half step lower"], "7": ["", "with a fourth note on top"], m7: ["m", "with a fourth note on top"], maj7: ["", "with a fourth note, just under the next ROOT"], dim: ["m", "with the top note a half step lower"], dim7: ["dim", "with a fourth note on top"] };
  function rxSpotSay(key) {
    const [, root, kind] = String(key).match(/^([A-G][#b]?)(.*)$/), [from, how] = RX_BUILT[kind] || ["", ""], base = root + from, met = (n) => !!RX_CHORD[n] && ["chy:", "chs:"].some(f => !!rxSt(f + n) || rxSure(f + n));
    if (how && met(base)) return `${RX_CHORD[base].symbol} ${how.replace("ROOT", rxNice(root))}.`;
    return `The bottom note is ${rxNice(root)}, so it’s ${RX_CHORD[key].symbol}.`;
  }
  const rxGapSay = (cid) => `The note above the gap names the chord: ${rxNice(cid.replace(/^([A-G][#b]?).*/, "$1"))}.`;
  // which staff a chord is read from: the two take turns, once its bottom note has been met on the bass staff
  function rxOtherStaff(id, low) {
    const p = rxPosForKey("bass:" + low), st = rxSt(id); if (!p || !rxSt("note:" + p.id)) return "treble";
    return st && st.c ? st.c === "treble" ? "bass" : "treble" : Math.random() < 0.5 ? "bass" : "treble";
  }
  function rxBuild(id, study, pick) {
    const f = rxFacet(id), key = rxKey(id), pk = pick || {};
    const finger = (notes, fg) => { notes.forEach((n, i) => { n.fg = fg[i] || null; }); return notes; };
    // no key signature and no rhythm unless this question brings one: the last question's must not stay on the page
    rxMemKs = "C"; rxMemRhythm = false;
    if (f === "row") return rxRowCols(id, pk);
    if (f === "note") {
      const pos = POS_BY_ID[key];
      return [{ clef: pos.clef, duration: "w", guidedSubCue: "", notes: [buildSingleNoteItem(pos, "C", false, null)] }];
    }
    if (f === "acc") {
      const [pid, a] = key.split(":"); const pos = POS_BY_ID[pid]; const acc = a === "#" ? 1 : -1;
      return [{ clef: pos.clef, duration: "w", guidedSubCue: "", notes: [tupleToStaveNoteItem(pos.clef, rxNoteTuple(pos.letter, pos.octave, acc, pos.naturalMidi + acc), null)] }];
    }
    if (f === "rd") {
      // read in the bass staff too, once enough bass notes are known by heart
      const size = Number(key);
      const okTreble = p => p.clef === "treble" && p.d >= 0 && p.d + size - 1 <= 9, okBass = p => p.clef === "bass" && p.d >= -10 && p.d + size - 1 <= 0;
      if (pk.clef == null) pk.clef = !study && rxKnownPositions(3, okBass).length >= 4 && Math.random() < 0.4 ? "bass" : "treble";
      const base = rxPickBase(pk.clef === "bass" ? okBass : okTreble);
      const top = getStaffPos(base.clef, base.d + size - 1);
      return [{ clef: base.clef, duration: "w", guidedSubCue: "", notes: [buildSingleNoteItem(base, "C", false, null), buildSingleNoteItem(top, "C", false, null)] }];
    }
    if (f === "inm") {
      const [semis, num] = RX_INT[key];
      let base = null, tg = null;
      for (let k = 0; k < 14 && !tg; k++) {
        const bp = rxPickBase(p => p.clef === "treble" && p.d >= 0 && p.d <= 6);
        base = buildSingleNoteItem(bp, "C", false, null);
        tg = rxSpellAbove({ letter: bp.letter, octave: bp.octave, midi: base.midi }, num, semis);
      }
      if (!tg) { base = buildSingleNoteItem(POS_BY_ID.C4_RH, "C", false, null); tg = rxSpellAbove({ letter: "C", octave: 4, midi: 60 }, num, semis); }
      base.solved = true;
      const target = tupleToStaveNoteItem("treble", rxNoteTuple(tg.letter, tg.octave, tg.acc, tg.midi), null);
      return [{ clef: "treble", duration: "h", rxRest: true, rxGiven: true, guidedSubCue: "", notes: [base] },
              { clef: "treble", duration: "h", rxHide: !study, guidedSubCue: "", notes: [target] }];
    }
    if (f === "ear") {
      const whites = [60, 62, 64, 65, 67, 69];
      let base, target;
      if (key === "maj" || key === "min") { base = whites[Math.floor(Math.random() * 5)]; target = [base, base + (key === "maj" ? 4 : 3), base + 7]; }
      else { const iv = Number(key); base = whites[Math.floor(Math.random() * whites.length)] + (iv < 0 ? 7 : 0); target = [base + iv]; }
      const given = rxEarItem(base); given.solved = true;
      return [{ clef: "treble", duration: "h", rxRest: true, rxGiven: true, guidedSubCue: "", notes: [given] },
              { clef: "treble", duration: "h", rxHide: !study, guidedSubCue: "", notes: target.map(rxEarItem).sort((a, b) => a.midi - b.midi) }];
    }
    if (f === "chs" || f === "chy") {
      const c = RX_CHORD[key], n = c.tones.length;
      const rh = () => finger(rxChordNotes(c), rxChordFingers(n, 0, "r")), lh = () => finger(rxChordNotes(c, true), rxChordFingers(n, 0, "l"));
      // a new chord is learned in both hands, right and then left, written out on both staves; after that the hands and the staves take turns
      if (study) { const cue = rxSpotSay(key); return [{ clef: "treble", duration: "w", rxAnyOctave: true, guidedSubCue: cue, notes: rh() }, { clef: "bass", duration: "w", rxAnyOctave: true, guidedSubCue: cue, notes: lh() }]; }
      if (f === "chs") {
        if (pk.clef == null) pk.clef = rxOtherStaff(id, `${c.tones[0][0]}3`);
        return [{ clef: pk.clef, duration: "w", guidedSubCue: "", notes: pk.clef === "bass" ? lh() : rh() }];
      }
      return [{ clef: pk.hand === "l" ? "bass" : "treble", duration: "w", rxHide: true, rxAnyOctave: true, guidedSubCue: "", notes: pk.hand === "l" ? lh() : rh() }];
    }
    if (f === "inv" || f === "ivs") {
      const [cid, n] = key.split("|"); const c = RX_CHORD[cid], page = f === "ivs";
      const t = c.tones.slice(0, 3);
      const up = (tp) => [tp[0], tp[1] + 1, tp[2], tp[3] + 12];
      let order = n === "1" ? [t[1], t[2], up(t[0])] : [t[2], up(t[0]), up(t[1])];
      // the bottom note always sits in the octave starting at middle C
      const oct = Math.round((60 + (((order[0][3] - 60) % 12) + 12) % 12 - order[0][3]) / 12);
      order = order.map(tp => [tp[0], tp[1] + oct, tp[2], tp[3] + 12 * oct]);
      if (page && !study && pk.clef == null) pk.clef = rxOtherStaff(id, `${order[0][0]}3`);
      const low = page && pk.clef === "bass", notes = finger(order.map(tp => tupleToStaveNoteItem(low ? "bass" : "treble", rxNoteTuple(tp[0], tp[1] - (low ? 1 : 0), tp[2], tp[3] - (low ? 12 : 0)), null)), rxChordFingers(3, Number(n), low ? "l" : "r"));
      if (page && !study) return [{ clef: low ? "bass" : "treble", duration: "w", guidedSubCue: "", notes }];
      return [{ clef: "treble", duration: "w", rxHide: !study, rxAnyOctave: true, rxBass: true, guidedSubCue: study ? rxGapSay(cid) : "", notes }];
    }
    if (f === "ks" || f === "ksm") {
      const minor = f === "ksm", sig = minor ? RX_MINOR_OF[key] : key, ks = KEY_SIGS[sig];
      rxMemKs = sig;
      const pos = getStaffPos("treble", ks.tonicD - (minor ? 2 : 0));
      return [{ clef: "treble", duration: "w", rxHide: !study, rxAnyOctave: true, guidedSubCue: study ? "" : "Play its first note, any octave.", notes: [buildSingleNoteItem(pos, sig, false, null)] }];
    }
    if (f === "ksr") {
      const ks = KEY_SIGS[key]; rxMemKs = key;
      const letters = Object.keys(ks.alter);
      const near = p => letters.includes(p.letter) && Math.abs(p.d) <= 14, cands = rxKnownPositions(3, near);
      const use = cands.length ? cands : POSITIONS.filter(p => !p.extra && near(p));
      const pos = use[Math.floor(Math.random() * use.length)];
      return [{ clef: pos.clef, duration: "w", guidedSubCue: "", notes: [buildSingleNoteItem(pos, key, false, null)] }];
    }
    if (f === "sc") {
      // the first note is on view, since it only says where to start; the rest appear as they are played
      const { k: sk, h, sp } = rxScaleParts(key), cols = [], [upR, upL] = (h === "b" && RX_TOGETHER[sk]) || [0, 0];
      const make = (clef, d, k, fg) => {
        const pos = getStaffPos(clef, d + k), ref = buildSingleNoteItem(pos, sp.ks, false, null);
        const raise = /_harm$/.test(sk) && k === 6 ? 1 : 0;   // harmonic minor raises the seventh
        const it = tupleToStaveNoteItem(clef, rxNoteTuple(pos.letter, pos.octave, ref.midi + raise - pos.naturalMidi, ref.midi + raise), null);
        it.fg = fg; if (study) it.finger = fg;
        return it;
      };
      for (let k = 0; k <= 7; k++) {
        const notes = [];
        if (h !== "r") notes.push(make("bass", sp.lhD + upL, k, sp.lhF[k]));
        if (h !== "l") notes.push(make("treble", sp.rhD + upR, k, sp.rhF[k]));
        cols.push({ clef: h === "b" ? "both" : h === "l" ? "bass" : "treble", duration: "q", rxHide: !study && k > 0, rxHands: h === "b", guidedSubCue: study ? `Listen, then play it, ${RX_HAND[h]}` : rxUp(RX_HAND[h]), notes });
      }
      return cols;
    }
    if (f === "rh") {
      rxMemRhythm = true;
      const bar = key.indexOf("|");
      rxCurRhythm = { id: key, pattern: key.slice(bar + 1).split(" "), done: false };
      const cols = rxRhythmPrompt();
      // while it is new, the tip for its kind stands above it and each note carries its count
      const lvl = RX_RHYTHM_LEVELS[parseInt(key, 10) - 1] || {}, words = rxCountWords(rxCurRhythm.pattern, !!lvl.compound);
      cols.forEach((c, i) => { c.guidedSubCue = study ? RX_RHYTHM_TIP[key] || lvl.teach || "" : ""; c.rxCount = study ? (i < words.length ? words[i] : "1") : ""; });
      return cols;
    }
    return [{ clef: "treble", duration: "w", notes: [buildSingleNoteItem(POS_BY_ID.C4_RH, "C", false, null)] }];
  }

  /* ---------- the session ---------- */
  const rxMem = { s: null };
  // only: a session on what was picked on a topic page, to learn it or be tested on it (memorize.js)
  function rxMemReset(more, only) {
    const s = rxMem.s = {
      phase: "warm", n: 0, cur: null, log: [], steps: [], drill: [], introduced: [], block: "",
      knew: [], hot: {}, sure: {}, rows: {}, rowSeen: {}, rowHas: {}, halt: {}, slips: {},   // known before they were taught, families and topics going well, rows so far and what has been in them, what was stumbled over, and slips in rows
      back: [], rhythm: [], learn: [], spot: [], songs: [], freshRh: [], times: {}, told: [0, 0], part: "", shown: "",   // times: how often each thing has been asked; told: tests, and how many of them were right
      lastId: "", lastNote: null, results: { pass: [], fail: [], slow: [] }, runDone: false, date: rxMemToday(), practice: !!more, startedAt: Date.now()
    };
    rxMemKs = "C"; rxMemRhythm = false;
    if (only) { s.only = only; s.phase = "only"; return; }
    const plan = rxMakePlan(!!more);
    if (plan.ex) { const items = rxExamItems(plan.ex), r = rxAskRows(items.map(id => ({ id, as: "exam" })), { s }); s.exam = { track: plan.ex, items, queue: rxWeave([r.n, r.c, r.s, r.one]), n: items.length, done: 0, fast: 0, miss: [] }; }
    rxDaySet(s, plan);
    if (s.exam) { const inExam = new Set(s.exam.items); s.rhythm = s.rhythm.filter(id => !inExam.has(id)); }
  }
  function rxMemSessionSec() { return guidedStageSec.reduce((a, b) => a + (b || 0), 0); }
  /* ---------- a lesson left partway ----------
     A phone often drops a page once you have been in another app for a while. So where the lesson stands is written down after every
     answer and every line read, and when you come back the same day it goes on from there. One left around midnight goes on for three
     hours more, and still counts for the day it was begun. */
  const RX_OPEN_KEY = STORAGE_KEY + "_open", RX_OPEN_FROM = [APP_BUILD_VERSION, "12.0", "11.9", "11.8", "11.7", "11.6", "11.5", "11.4", "11.3", "11.2", "11.1"];   // versions whose lessons have the same parts, so one begun in any of them goes on here
  function rxLessonKeep() {
    const s = rxMem.s; if (!s || s.only || s.practice || !(s.n > 0) || (s.ending && !(s.reading && !s.reading.over))) return;
    s.touched = Date.now();
    try { localStorage.setItem(RX_OPEN_KEY, JSON.stringify({ v: APP_BUILD_VERSION, sec: rxMemSessionSec(), step: guidedStageStep, s: Object.assign({}, s, { cur: null, undo: null, askedAt: 0, ending: false }) })); } catch (_) {}
  }
  const rxLessonOld = (s) => s.date !== rxMemToday() && !(Date.now() - (s.touched || s.startedAt || 0) < 3 * 3600000);
  function rxLessonDrop() { try { localStorage.removeItem(RX_OPEN_KEY); } catch (_) {} }
  function rxLessonBack() {
    let o = null; try { o = JSON.parse(localStorage.getItem(RX_OPEN_KEY) || "null"); } catch (_) {}
    const s = o && o.s, items = rxM().items;
    if (!s || !RX_OPEN_FROM.includes(o.v) || rxLessonOld(s) || rxMem.s) { if (o) rxLessonDrop(); return; }   // yesterday's is over
    rxDayTidy(s);
    if (!s.plan && !s.quiz) { rxLessonDrop(); return; }
    if (s.exam) s.exam.queue = s.exam.queue.filter(e => e.k === "line" || items[e.id]);
    if (s.runSeq && !s.runRead) { s.runDone = false; s.runSeq = null; }   // the page that ends the final exam is read again from the top
    rxMem.s = s; guidedStage = 7; guidedStageStep = o.step || 0; guidedStageSec = [0, 0, 0, 0, 0, 0, 0, o.sec || 0];
  }
  /* ---------- speed ---------- */
  // the typical time of the last five right answers, this one included, so that one lucky or slow answer decides nothing
  function rxTypical(st, rt) { return rxPct((st.rts || []).concat(rt ? [rt] : []).slice(-5), 0.5) - RX_RT_PAD; }
  function rxSightAim(id) { return rxOnStaves(id) ? RX_SIGHT[rxBand(id, [rxItemMid(id)])] : Infinity; }
  // up: how many stages a right answer moved it
  function rxPassWords(up, id, st, rt) {
    if (st.lasted) return `Held four weeks, but usually ${(Math.ceil(rxTypical(st, rt) / 100) / 10).toFixed(1)} s. Aim for ${(rxSightAim(id) / 1000).toFixed(1)} s`;
    return !up ? "Still there" : ["", "", "Held overnight", "Held a week", "Memorized"][st.stage];
  }
  function rxNoteOk(id) {
    // the note just asked never comes straight back; the last few, and close neighbours on the same staff, only rarely,
    // so the next note can neither be counted from the last one nor ruled out by a fixed rule
    const s = rxMem.s;
    if (id === s.lastId) return false;
    if (s.recent && s.recent.slice(rxFacet(id) === "rh" ? -2 : -5).includes(id) && Math.random() > 0.1) return false;   // a bar of rhythm is long, and two others are enough between
    if (rxFacet(id) !== "note" || !s.lastNote) return true;
    const p = POS_BY_ID[rxKey(id)];
    return !(p && p.clef === s.lastNote.clef && Math.abs(p.d - s.lastNote.d) <= 2 && Math.random() > 0.3);
  }
  function rxMemPick() {
    const s = rxMem.s;
    if (s.only) return rxOnlyPick(s);
    if (s.phase === "warm") {
      // middle C first, to be sure it can hear you; not again if it heard you a moment ago
      s.phase = s.quiz ? "quiz" : s.exam ? "exam" : "day";
      if (!((rxHearing() || state.showTestStrip) && Date.now() - (rxMem.heard || 0) < 120000)) return { id: "note:C4_RH", kind: "warm" };
    }
    if (s.quiz) return rxQuizPick(s);
    if (s.phase === "exam") {
      // an exam runs to the end, whatever the clock says
      while (s.exam.queue.length) { const e = s.exam.queue.shift(); if (e.k !== "line") return { id: e.id, kind: "exam", e }; const as = rxRoles(e); if (as) return Object.assign(rxRowDeal(e, as), { e }); }
      rxRhythmBeat(false);
      s.phase = "day";
    }
    const pk = s.phase === "day" ? rxDayPick(s) : null;
    if (!pk) s.phase = "done";
    return pk;
  }
  // which of the three paces a thing goes by: read off the page, played from its name or by ear, or in rhythm
  function rxBlockOf(id) { const f = rxFacet(id); return f === "row" ? (rxKey(id)[0] === "n" ? "read" : "play") : f === "rh" ? "rhythm" : (f === "note" || f === "acc" || f === "rd" || f === "ksr") ? "read" : "play"; }
  // seconds a question takes in each part, from your own last lessons once there are some
  function rxPace() { return Object.assign({ read: 3.4, play: 6, rhythm: 10 }, rxTeacher().pace || {}); }
  function rxMemPrompt() {
    guidedStage = 7;
    if (rxMemStale()) rxMemReset();
    const s = rxMem.s;
    const held = !!(s.cur && !s.cur.done);
    let pk = s.runDone ? null : held ? s.cur.pick : rxMemPick();   // the questions are over once the reading has begun
    if (!pk) { setTimeout(() => rxMemFinish(), 0); pk = { id: "note:C4_RH", kind: "warm" }; s.ending = true; }
    const study = pk.kind === "study", f = rxFacet(pk.id);
    // a chord from its name is asked of one hand at a time, and the hands take turns
    if (f === "chy" && !study && !pk.hand) { const st = rxSt(pk.id); pk.hand = st && st.h === "r" ? "l" : "r"; }
    if (f === "rh" && pulsePresetIdx === 0) rxRhythmBeat(true);
    const cols = rxBuild(pk.id, study, pk), wait = rxStepCard(s, pk);
    s.lastKind = pk.kind;
    s.cur = { pick: pk, id: pk.id, kind: pk.kind, phase: s.phase, t0: 0, dealt: performance.now(), wrong: [], done: false, midis: (cols[cols.length - 1].notes || []).map(n => n.midi) };
    if (pk.kind === "row") {
      s.lastRow = pk.id; s.rowSeen[rxKey(pk.id).replace(/\|.*\|/, "|")] = 1; if (rxKey(pk.id)[0] === "c") s.rowHand = pk.hand;
      if (!held) rxRowIds(pk.id).flat().forEach(id => { s.rowHas[id] = (s.rowHas[id] || 0) + 1; if (pk.as && pk.as[id]) s.times[id] = (s.times[id] || 0) + 1; });
    } else if (!held) {
      s.times[pk.id] = (s.times[pk.id] || 0) + 1;
    }
    if (pk.kind === "quiz") rxQuizClock();
    s.lastId = pk.id;
    s.recent = (s.recent || []).concat([pk.id]).slice(-5);
    if (f === "note") s.lastNote = POS_BY_ID[rxKey(pk.id)];
    if (micActive || wait) ignoreMicUntilTs = Math.max(ignoreMicUntilTs, performance.now() + 350 + wait);
    if (wait) s.cur.t0 = performance.now() + wait;
    if (study) rxAns = { kind: "study", all: true };
    if ((study && f !== "row") || f === "ear") {
      // a scale or a rhythm is heard before it is played, and an interval by ear has to sound before it can be answered. New notes and chords can be played at once
      const ref = cols[cols.length - 1];
      rxAfterCard(() => setTimeout(() => {
        try {
          if (!(rxMem.s && rxMem.s.cur && !rxMem.s.cur.done && currentCols && currentCols[currentCols.length - 1] === ref) || rxPlaying !== "lesson") return;
          if (currentCols.length === 1) playReferencePitches(ref.notes.map(n => n.midi), true, 0.9, 0.7); else hearCurrentPrompt();
          rxMem.s.cur.t0 = Math.max(performance.now(), ignoreMicUntilTs);
        } catch (_) {}
      }, 350));
    }
    return cols;
  }
  function rxMemWrong(midi, said) { const c = rxMem.s && rxMem.s.cur; if (!c) return; rxSaw("told wrong", { key: midi, step: activeColIdx, said }); if (rxRow) rxRow.saidAt = performance.now(); if (c.kind === "row" && c.slip == null) c.slip = midi; if (c.wrong.length < 6) { c.wrong.push(midi); if (said && !c.said) c.said = said; } }

  /* ---------- every cold test goes on the item's own record ----------
     The day, whether it was right, how long it took, and how many days it had had to last. The Progress page is worked out
     from these. A long record is folded up: the oldest tests are replaced by the memory they add up to. */
  const RX_TESTS_KEPT = 24;
  function rxLogTest(st, t) {
    const seen = Math.max(st.lastSeen || 0, st.intro || 0), e = { d: rxMemToday(), ok: !!t.ok, rt: Math.round(t.rt), stage: st.stage || 1 };
    if (seen) e.g = Math.max(0, Math.round((Date.now() - seen) / 8640000) / 10);
    if (t.ok && !t.fast) e.slow = 1;
    ["exam", "from"].forEach(k => { if (t[k]) e[k] = t[k]; });
    st.tests = (st.tests || []).concat([e]);
    while (st.tests.length > RX_TESTS_KEPT) rxFoldTest(st);
  }
  // what gets mistaken for what: the thing asked for, and what was played instead
  function rxLogMix(id, heard) {
    if (heard == null || heard === "") return;
    const m = rxM(), key = `${id}>${heard}`; if (!m.mix) m.mix = {};
    const x = m.mix[key] || (m.mix[key] = { n: 0 });
    x.n++; x.d = rxMemToday();
    const keys = Object.keys(m.mix);
    if (keys.length > 80) keys.sort((p, q) => m.mix[p].d < m.mix[q].d ? -1 : 1).slice(0, keys.length - 80).forEach(k => { delete m.mix[k]; });
  }

  /* ---------- recording ---------- */
  function rxMemRecordRt(id, midis, rt) {
    const st = rxM().items[id];
    if (st && rxFacet(id) !== "rh") st.rts = (st.rts || []).concat([Math.round(rt)]).slice(-5);
  }
  /* ---------- what an answer changes ----------
     The same whether a thing was asked by itself or had a place in a row. how: what it was asked as. x: which thing it was, whether it was right and
     quick enough, the time it took, and the keys played before the right ones. */
  function rxCountNew(s, id) { const d = rxM().daily, b = rxBlockOf(id); d.newCount++; d.byBlock = d.byBlock || {}; d.byBlock[b] = (d.byBlock[b] || 0) + 1; s.introduced.push(id); if (s.only) s.only.fresh.push(id); }
  // asked again a little later, unless it is waiting for that already or has had its five for one lesson
  function rxSoon(s, id, gap) { if (!s.steps.some(x => x.id === id) && (s.times[id] || 0) < 5) s.steps.push({ id, at: s.n + gap + Math.floor(Math.random() * 3), again: true, misses: 0 }); }
  /* Missed: asked again until it is right once, and tomorrow. The note on the same line or space in the other clef is asked as well, if that is what was
     played. */
  function rxMissed(s, x) {
    rxSoon(s, x.id, s.only ? 3 : 4); if (s.only) return;
    const pt = rxPartner(x.id), q = pt && POS_BY_ID[rxKey(pt)];
    if (q && rxSt(pt) && !rxWaiting(pt) && x.wrong.some(w => rxMod(w - q.naturalMidi, 12) === 0)) rxSoon(s, pt, 7);
  }
  function rxMark(s, how, x) {
    const m = rxM(), st = m.items[x.id], sort = () => (x.fast ? s.results.pass : x.ok ? s.results.slow : s.results.fail).push(x.id), mine = () => { if (s.only) s.only[x.fast ? "got" : x.ok ? "slow" : "miss"].push(x.id); };
    if (how === "test") {
      rxAnswered(st, x.id, x); s.told[0]++; if (x.ok) s.told[1]++; else rxMissed(s, x);
      sort(); mine();
    } else if (how === "exam") {
      // an exam answer is a cold answer like any other
      const ex = s.exam, due = rxIsDue(st); ex.done++;
      rxAnswered(st, x.id, Object.assign({ exam: ex.track }, x)); if (!x.ok) rxMissed(s, x);
      if (x.fast) { ex.fast++; if (due) s.results.pass.push(x.id); } else { ex.miss.push(x.id); sort(); }
    } else if (how === "own") {
      // a test you asked for before its time. The first answer of the day is a true recall: it goes on the record, and FSRS allows for how early it came.
      // Later ones the same day are practice, though a miss still brings it back tomorrow
      if (!rxAnsweredCold(st, x.id, x) && !x.ok) rxAskSoon(st);
      if (x.ok && st.fails) st.over = rxMemToday();   // gone over today, so Memorize stops calling it a trouble spot
      if (!x.fast) rxSoon(s, x.id, 3);
      sort(); mine();
    } else if (how === "sure") {
      // thought to be known. Right and quick, it counts as held and is asked again in a week to ten days
      const fam = rxFamily(x.id), tr = (RX_GROUP_OF[x.id] || {}).track;
      s.hot[fam] = x.fast ? (s.hot[fam] || 0) + 1 : 0; s.sure[tr] = x.fast ? (s.sure[tr] || 0) + 1 : 0;
      if (x.fast) rxKnewIt(s, x.id);
      else { rxMeet(x.id, 1, x.ok ? 2 : 1); rxCountNew(s, x.id); if (!x.ok) rxSoon(s, x.id, 4); }
      // two of the kind weren't known: then the rest of it is taught like anything new
      if (!x.ok) { s.not = s.not || {}; if ((s.not[fam] = (s.not[fam] || 0) + 1) >= 2) rxSureKin(x.id).forEach(k => { delete rxSureMap()[k]; }); }
    } else if (how === "step") {
      // right is enough here, quick or not: speed comes with the days, and going over it again now adds little. After the second miss it is left for
      // tomorrow, and five times in one lesson is the most anything is asked, however it goes
      const q = x.step; st.lastSeen = Date.now(); rxFirstTry(st, x.ok);
      if (!x.ok && (q.misses || 0) < 2 && (s.times[x.id] || 0) < 5) s.steps.push({ id: x.id, at: s.n + 4 + Math.floor(Math.random() * 2), last: q.last, again: x.again || q.again, misses: (q.misses || 0) + 1 });
      else if (!x.ok) { st.fails = (st.fails || 0) + 1; s.steps = s.steps.filter(y => y.id !== x.id); }
    }
  }
  function rxKnewIt(s, id) { const m = rxM(); rxMeet(id, 2); m.daily.knew = (m.daily.knew || 0) + 1; s.knew.push(id); if (s.only) s.only.knew.push(id); }
  // whatever goes wrong in keeping the books, the next question still comes
  function rxMemClose() { const c = rxMem.s && rxMem.s.cur, was = !c || c.done; try { return rxMemDone(); } catch (e) { console.error(e); return 900; } finally { if (!was && c.done) rxSawAnswer(c); } }
  function rxMemDone() {
    const s = rxMem.s; if (!s || !s.cur) return 0;
    if (s.ending || s.cur.done) return 0;
    const c = s.cur, now = c.at || performance.now(), m = rxM(), f = rxFacet(c.id), row = c.kind === "row", sure = c.kind === "try" || (row && Object.values(c.pick.as || {}).includes("sure"));
    c.done = true;
    rxMem.heard = Date.now();
    // a chord is one move at a piano, and one for each key on the screen: those extra taps aren't counted as thinking
    const hops = c.tap && !row ? RX_HOP * currentCols.reduce((a, q) => a + (q.notes && !q.isLookaheadCol ? q.notes.length - 1 : 0), 0) : 0;
    const rt = Math.max(hops ? 300 : 0, now - Math.max(c.dealt || 0, c.t0 || 0) - hops) + RX_RT_PAD;
    if (row && c.free) { (c.marks || []).forEach((x, i) => { if (c.free[i]) { x.ok = false; x.skip = true; } }); c.clean = (c.marks || []).every(x => x.ok || x.skip); }
    let ok = c.clean != null ? c.clean : rxPromptClean() && c.wrong.length === 0, gradeMsg = "";
    if (f === "rh") { const g = rxGradeRhythm(rxCurRhythm.pattern, measureStepTimes.slice()); ok = ok && g.ok; gradeMsg = g.msg; if (rxCurRhythm) rxCurRhythm.done = true; }
    // something asked cold gets a moment more, to take in that it is new
    const limit = row ? Infinity : c.kind === "exam" ? rxFastLimit(c.id, c.midis) : rxTestLimit(c.id, c.midis, m.items[c.id] ? m.items[c.id].stage || 1 : 1) + (c.kind === "try" || c.kind === "quiz" ? 500 : 0);
    const fast = ok && rt <= limit;
    // what this answer is about to change, kept so a misheard answer can be thrown out (rxMemUndo)
    const copy = (x) => JSON.parse(JSON.stringify(x)), snap = ["test", "exam", "step", "drill", "own", "try", "row"].includes(c.kind) ? {
      id: c.id, kind: c.kind, at: Date.now(), item: m.items[c.id] ? copy(m.items[c.id]) : null, halt: copy(s.halt || {}),
      row: row ? [...new Set(rxRowIds(c.id).flat())].map(id => [id, m.items[id] ? copy(m.items[id]) : null]) : null, rows: copy(s.rows || {}), slips: copy(s.slips), mix: copy(m.mix || {}),
      first: sure ? { daily: copy(m.daily), intro: s.introduced.length, knew: s.knew.length, hot: copy(s.hot), sure: copy(s.sure), teach: s.teach || "", only: s.only ? { fresh: (s.only.fresh || []).length, knew: (s.only.knew || []).length } : null } : null,
      n: s.n, gss: guidedStageStep, logLen: s.log.length, pick: c.pick, part: s.part, marks: row ? c.marks : null, tap: !!c.tap, surely: sure ? copy(m.surely || {}) : null, not: copy(s.not || {}), times: copy(s.times), told: s.told.slice(),
      res: { pass: s.results.pass.length, fail: s.results.fail.length, slow: s.results.slow.length },
      steps: s.steps.slice(), drill: s.drill.slice(), only: s.only ? { got: s.only.got.slice(), slow: s.only.slow.slice(), miss: s.only.miss.slice() } : null,
      drillObj: c.kind === "drill" ? { x: c.pick.drill, run: c.pick.drill.run, reps: c.pick.drill.reps } : null,
      exam: c.kind === "exam" || (row && s.phase === "exam") ? { done: s.exam.done, fast: s.exam.fast, miss: s.exam.miss.slice(), rec: copy(rxExam(s.exam.track)), grad: m.grad || null } : null
    } : null;
    s.n += row ? 2 : 1; guidedStageStep++;
    s.log.push(Object.assign({ id: c.id, kind: c.kind, phase: c.phase, ok, fast, rt: Math.round(rt), sec: Math.min(90, (now - (s.askedAt || c.dealt || now)) / 1000) }, row ? { n: (c.marks || []).filter(x => !x.skip).length || 1, right: (c.marks || []).filter(x => x.ok).length, ask: !!c.pick.as } : null, c.pick.drill && c.pick.drill.spacer ? { fill: true } : null));
    s.askedAt = now; const entry = s.log[s.log.length - 1];
    let st = m.items[c.id]; const was = st ? st.stage || 1 : 0, x = { id: c.id, ok, fast, rt, wrong: c.wrong };
    // asked twice more, the second time after a longer gap; once for something you got right but slowly. This is for a new rhythm, and for whatever is learned
    // outside a script; in a script it is written down when a thing comes back
    const comeBack = (once) => {
      if (c.pick.e) return;
      const [gaps, loose] = f === "rh" ? [[3], 2] : s.only && f === "sc" ? [[2, 5], 2] : !s.only ? [RX_GAPS, 2] : [[3, 7], 2], l = once ? gaps.slice(1) : gaps;
      l.forEach((gap, k) => s.steps.push({ id: c.id, at: s.n + gap + Math.floor(Math.random() * loose), last: k === l.length - 1, misses: 0 }));
    };
    let missed = [];
    if (c.kind === "study") {
      (c.pick.meets || [c.id]).filter(id => !m.items[id]).forEach(id => { rxMeet(id, 1); rxCountNew(s, id); }); comeBack();
    } else if (c.kind === "try" && c.pick.sure) {
      rxMark(s, "sure", x);
    } else if (c.kind === "try") {
      const fam = rxFamily(c.id), tr = (RX_GROUP_OF[c.id] || {}).track;
      s.hot[fam] = fast ? (s.hot[fam] || 0) + 1 : 0; s.sure[tr] = fast ? (s.sure[tr] || 0) + 1 : 0;
      if (fast) {
        rxKnewIt(s, c.id);   // known before it was taught
        // two of a kind known in a row, or three notes: the rest of the kind is taken to be known too, and asked over the next lessons to be sure
        if (s.hot[fam] === (f === "note" ? 3 : 2)) rxMarkSure(rxSureKin(c.id));
      } else if (!ok && (f === "sc" || f === "rh")) s.teach = c.id;   // the fingers, or the count, have to be seen
      else { rxMeet(c.id, 1, ok ? 2 : 1); rxCountNew(s, c.id); comeBack(ok); }
    } else if (c.kind === "quiz") {
      rxQuizMark(s, c, ok, fast);
    } else if (row) {
      s.rows[rxBlockOf(c.id)] = (s.rows[rxBlockOf(c.id)] || 0) + 1; if (s.only) s.only.rowsDone = (s.only.rowsDone || 0) + 1;
      missed = rxRowDone(s, c); if (c.rts.length) entry.rts = c.rts;
    } else if (c.kind === "step") {
      const k = s.steps.indexOf(c.pick.step); if (k >= 0) s.steps.splice(k, 1);
      rxMark(s, "step", Object.assign(x, { step: c.pick.step }));
    } else if (c.kind === "drill") {
      const d = c.pick.drill;
      rxAnsweredCold(st, c.id, x);
      d.reps++; d.run = ok ? d.run + 1 : 0;
      if (d.spacer && !ok && !s.drill.some(y => y.id === c.id)) s.drill.push({ id: c.id, run: 0, reps: 0 });
      const di = s.drill.indexOf(d);
      if ((d.run >= 2 || d.reps >= 4) && di >= 0) s.drill.splice(di, 1);
    } else if (c.kind !== "warm") rxMark(s, c.kind, x);   // a test, one you asked for, or a question of an exam
    if (s.exam && s.phase === "exam" && !s.exam.queue.length && s.exam.track !== "final") rxExamClose(s.exam, null);
    st = m.items[c.id];
    if (st && c.pick.hand) st.h = c.pick.hand;
    if (st && c.pick.clef && /^(chs|ivs)$/.test(f)) st.c = c.pick.clef;
    if (!ok && c.wrong.length && !["warm", "study", "try", "row", "quiz"].includes(c.kind) && !["rh", "sc", "ear"].includes(f)) rxLogMix(c.id, c.said || c.wrong[0]);
    if (c.kind !== "warm" && !row && ok) rxMemRecordRt(c.id, c.midis, rt);
    if (c.pick.hit) rxHitPlayed(`${c.pick.hit[0]}|${c.pick.hit[1]}`);
    saveState();
    s.undo = snap; rxLessonKeep();
    /* What it says. Once it is right it says what it was and nothing more, and the next question comes after the same short beat every time: how fast it was
       and when it comes back are in Stats, and nobody can read them in half a second. Only something memorized for good is told on the spot. */
    const inRow = row ? rxRowSay(s, c, missed) : null, told = c.kind === "try" && s.teach === c.id, slips = f === "sc" && !ok && c.marks ? rxRowSlips(c) : "";
    const held = row ? c.gone || [] : c.kind === "test" && ok && st && (st.stage || 1) === 4 && was !== 4 ? [c.id] : [];
    const say = c.kind === "warm" ? "" : c.kind === "study" && f === "row" ? currentCols.map(q => q.rxTell || rxNoteName(q.notes[0])).join(" ") : inRow ? inRow[0] : f === "rh" ? (ok ? "In time" : "Not quite in time") : f === "sc" ? (fast ? "Clean" : ok ? "Clean, but slow" : ["", "One slip", "Two slips"][(c.marks || []).filter(x => !x.ok && !x.skip).length] || "Some slips") : rxAnswerText(c.id, currentCols, currentCols.length - 1, c.pick)[0];
    const tone = (inRow || f === "sc") && !ok ? "slow" : ok || c.kind === "warm" || f !== "rh" ? "hit" : "miss";
    let more = held.length ? row ? `Memorized: ${rxAndList(held.map(rxRowName))}` : "Memorized" : told ? "Here’s how it goes." : inRow && !ok ? inRow[1] : slips ? `${slips} It comes back in a moment.` : "";
    rxAns = { kind: c.kind === "warm" ? "warm" : fast ? "right" : ok ? "slow" : "missed", all: true };
    if (f === "rh") { const off = rxRhythmMark(rxCurRhythm.pattern, measureStepTimes.slice(), ok); if (!told) more = ok ? "" : off || gradeMsg; }
    setVerdict(tone, say, null, more);
    rxUndoSync();
    if (c.kind === "warm") return 380;
    if (c.kind === "quiz") return ok ? 420 : 1000;
    if (f === "rh") return ok ? 900 : 2300;
    if (held.length) return row ? 1500 : 1100;
    if (ok || c.kind === "study") return inRow ? 700 : 520;
    return inRow || told || slips ? 2000 : 700;
  }
  function rxMemNext() {
    if (!rxMem.s || rxMem.s.ending) return;
    dealPrompt();
    const s = rxMem.s;
    rxUndoSync();
    const u = s && s.undo;
    if (u) setTimeout(() => { if (rxMem.s && rxMem.s.undo === u) rxUndoSync(); }, RX_UNDO_MS + 50);
  }

  /* ---------- “the mic got that wrong”: throw out the last answer ----------
     The answer is undone, never turned into a pass. An exam item is asked again at the end of the exam; a
     delayed test stays due and comes back cold next lesson; a drill or learning step simply repeats. It works on the
     answer just given for ten seconds, or straight away on a wrong note you didn't play. Eight a lesson, three on
     the day of an exam, so the exams stay honest. */
  const RX_UNDO_MS = 900000;   // the last answer can be taken back until the next one is given
  function rxUndoLeft() { const s = rxMem.s; return s ? (s.exam ? 3 : 8) - (s.undos || 0) : 0; }
  function rxUndoSync() {
    const s = rxMem.s, c = s && s.cur, b = document.getElementById("rxMicUndoBtn"); if (!b) return;
    const missing = !!(c && !c.done && (c.wrong.length || rxUnheard())), recent = !!(s && s.undo && Date.now() - s.undo.at < RX_UNDO_MS);
    b.classList.toggle("hidden", !(rxPlaying === "lesson" && s && !s.ending && rxUndoLeft() > 0 && (missing || recent)));
  }
  /* In a row only the place it got wrong is forgotten: what was right in it stands, and in the middle of one you play on from where you are. That place
     is not turned into a pass either. A test in it stays due, and anything else is asked again. */
  function rxRowForgive() {
    const s = rxMem.s, c = s.cur, f = rxRow, cols = currentCols, stuck = !c.wrong.length; let i = activeColIdx;
    if (!stuck) while (i >= 0 && !cols[i].rxMiss && !(f && f.slip[i])) i--;
    if (i < 0) i = activeColIdx;
    s.undos = (s.undos || 0) + 1; (c.free = c.free || {})[i] = 1; c.wrong = []; c.slip = null; c.said = null; cols[i].rxMiss = false; hadMissOnCol = false; ghostNote = null; rxAns = null;
    if (f) { f.slip[i] = null; f.keys[i] = null; f.told = f.last && f.last.cols && f.last.cols[i] ? f.last.cols[i].till : f.told; }
    renderVexFlowScore(); updateHudAndStrips(); if (stuck) { rxRowStep(i, null); cols[i].rxMiss = false; if (c.done || rxMem.s.cur !== c) return; }   // it can't be heard, so the line goes on without it
    setVerdict("neutral", stuck && i >= cols.length - 1 ? "Dropped." : stuck || i < activeColIdx ? "Dropped. Go on from here." : "Dropped. Play it and go on.", null, ""); rxUndoSync();
  }
  // a wrong note that was never played: the question is dropped and nothing is recorded
  function rxMemSkip() {
    const s = rxMem.s, c = s.cur;
    if (c.kind === "warm") { c.done = true; dealPrompt(); setVerdict("neutral", "On to the first one.", null, ""); rxUndoSync(); return; }   // nothing had been asked yet
    if (c.kind === "row" && currentCols.length > 1) { rxRowForgive(); return; }
    s.undos = (s.undos || 0) + 1; c.done = true;
    if (s.exam && s.phase === "exam") s.exam.queue.push(c.pick.e);
    else if (s.only && s.only.mode === "test") s.only.queue.push(c.pick.e);
    else if (s.only && c.kind === "try") s.only.learn.splice(c.wrong.length ? 0 : 1, 0, c.id);
    else if (c.kind === "step" && s.steps.includes(c.pick.step)) c.pick.step.at = s.n + 5;
    else if (c.pick.again) s.steps.forEach(x => { if (c.pick.as[x.id]) x.at = s.n + 3; });
    else if (!rxTested(c.pick, c.kind)) rxPutBack(s, c.pick);   // a test stays due, and is asked cold another day
    dealPrompt();
    setVerdict("neutral", rxDropped(s, c), null, "");
    rxUndoSync();
  }
  // whether there was a test in it
  const rxTested = (pick, kind) => kind === "test" || Object.values(pick.as || {}).includes("test");
  const rxMisheardTip = (s) => s.undos === 2 ? "If that keeps happening, try “Piano and room” in Settings." : "";
  function rxDropped(s, c) { const row = c.kind === "row"; return (s.exam && s.phase === "exam") || (s.only && s.only.mode === "test") ? "Dropped. It comes back at the end." : rxTested(c.pick, c.kind) ? `Dropped. ${row ? "What was due stays due" : "It stays due"} for your next lesson.` : c.kind === "try" || (row && c.pick.from) ? "Dropped. You’ll be asked again." : c.kind === "study" ? "Dropped. You’ll see it again." : c.kind === "warm" ? "On to the first one." : "Dropped."; }
  function rxMemUndo() {
    const s = rxMem.s, u = s && s.undo;
    if (!s || s.ending || rxUndoLeft() <= 0) { rxUndoSync(); return ""; }
    if (s.cur && !s.cur.done && (s.cur.wrong.length || rxUnheard())) { const why = s.cur.wrong.length ? "a wrong note" : "not heard"; rxMemSkip(); return why; }
    if (!u || Date.now() - u.at > RX_UNDO_MS) { rxUndoSync(); return ""; }
    const held = !!(s.cur && s.cur.done);   // its answer is still on view, so the next question hasn't come yet
    const some = !!u.marks && u.marks.some(x => x.ok) && u.marks.some(x => !x.ok && !x.skip);   // a row in which only some of it is in doubt
    const m = rxM();
    (u.row || [[u.id, u.item]]).forEach(([id, was]) => { if (was) m.items[id] = was; else delete m.items[id]; });
    s.halt = u.halt; s.rows = u.rows; s.slips = u.slips; m.mix = u.mix; s.times = u.times; s.told = u.told;   // a note it only thought it heard is not a mix-up either
    if (u.first) {
      m.daily = u.first.daily; s.introduced.length = u.first.intro; s.knew.length = u.first.knew; s.hot = u.first.hot; s.sure = u.first.sure; s.teach = u.first.teach;
      if (u.first.only && s.only) { s.only.fresh.length = u.first.only.fresh; s.only.knew.length = u.first.only.knew; if (!u.row) s.only.learn.unshift(u.id); }
    }
    if (u.row && s.only) s.only.rowsDone = Math.max(0, (s.only.rowsDone || 0) - 1);
    // the lesson goes back to the part it was in, with the question among those still to come. If it is being shown now, because it was taken for
    // not known, it is asked again instead
    const shown = !held && s.cur && s.cur.id === u.id && !s.only;
    if (u.surely) { m.surely = u.surely; s.not = u.not; }
    if (!s.only && u.part && !some) s.part = u.part;
    if (u.pick.from && !some && !rxTested(u.pick, u.kind)) rxPutBack(s, u.pick, shown);
    s.n = u.n; guidedStageStep = u.gss;
    s.log.length = Math.min(s.log.length, u.logLen);
    ["pass", "fail", "slow"].forEach(k => { s.results[k].length = Math.min(s.results[k].length, u.res[k]); });
    s.steps = u.steps; s.drill = u.drill;
    if (u.only && s.only) { Object.assign(s.only, u.only); if (s.only.mode === "test" && u.pick.e && !some) s.only.queue.push(u.pick.e); }
    if (u.drillObj) { u.drillObj.x.run = u.drillObj.run; u.drillObj.x.reps = u.drillObj.reps; }
    const away = !held && !shown, msg = some ? away ? "Dropped from your last line. The rest of it counts." : "Dropped. The rest of the line counts." : away ? `Your last ${u.kind === "row" ? "line" : "answer"} is dropped.` : u.exam ? "Dropped. It comes back at the end." : rxDropped(s, u);   // when the question on the page stays, it says which one went
    if (u.exam && s.exam) {
      const ex = s.exam;
      ex.done = u.exam.done; ex.fast = u.exam.fast; ex.miss = u.exam.miss;
      if (ex.closed) { ex.closed = false; delete ex.pct; delete ex.pass; m.exams[ex.track] = u.exam.rec; m.grad = u.exam.grad || undefined; }
      if (!some) ex.queue.push(u.pick.e);
      if (s.phase !== "exam") s.phase = "exam";
    }
    if (some) {   // the row once more, without the places that were in doubt
      const c2 = { id: u.id, kind: "row", pick: u.pick, tap: u.tap, marks: u.marks.map(x => x.ok ? x : Object.assign({}, x, { skip: true })) }, right = u.marks.filter(x => x.ok).length;
      s.n += 2; guidedStageStep++; s.log.push({ id: u.id, kind: "row", phase: s.phase, ok: true, fast: true, rt: 0, sec: 0, n: right, right, ask: !!u.pick.as }); rxRowDone(s, c2);
      if (s.exam && s.phase === "exam" && !s.exam.queue.length && s.exam.track !== "final") rxExamClose(s.exam, null);
    }
    s.undos = (s.undos || 0) + 1; s.undo = null;
    saveState(); rxLessonKeep();
    if (held) rxMemNext(); else if (shown) { s.cur.done = true; dealPrompt(); } else updateHudAndStrips();
    setVerdict("neutral", msg, null, "");
    rxUndoSync();
    return "the answer before";
  }
  function rxExamClose(ex, run) {
    if (ex.closed) return;
    ex.closed = true;
    const e = rxExam(ex.track), today = rxMemToday();
    ex.pct = ex.n ? ex.fast / ex.n : 0;
    ex.pass = ex.pct >= RX_EXAM_PASS && (!run || (run.score >= 95 && run.bpm >= RX_FINAL_BPM - 3));
    e.attempts.push({ d: today, n: ex.n, fast: ex.fast, pass: ex.pass, run: run || undefined });
    if (e.attempts.length > 20) e.attempts = e.attempts.slice(-20);
    if (ex.pass) e.passes.push(today);
    const m = rxM();
    if (ex.track === "final" && ex.pass && e.passes.length >= 2) m.grad = today;
    saveState();
  }
  function rxMemNoteSeen(posId, clean, ms, how) { return rxMemFeed("note:" + posId, clean, ms, how || "cold"); }
  /* ---------- practice outside the lesson counts ----------
     A note read cold in the Notes tab, the first time that day, counts as its test when one is due; a note or a
     chord from its symbol that you get right and fast three times in other practice joins your lessons as a
     new item (at most six a day). Practice where the answer is in view (a chord with its notes on the staff)
     never passes a test; it only adds the item and keeps your speed up to date. */
  const RX_FEED_ADDS = 6;
  function rxMemFeed(id, clean, ms, how) {
    if (!RX_GROUP_OF[id]) return "";
    ms += RX_RT_PAD;
    const m = rxM(), today = rxMemToday(), now = Date.now();
    if (!m.feed || m.feed.date !== today) m.feed = { date: today, hits: {}, tested: {}, adds: 0, passed: 0, failed: 0 };
    const fd = m.feed;
    const pos = rxFacet(id) === "note" ? POS_BY_ID[rxKey(id)] : null;
    const fast = clean && ms <= rxFastLimit(id, pos ? [pos.naturalMidi] : [64, 67]);
    let st = m.items[id], msg = "";
    if (st) {
      const due = rxIsDue(st, now);
      if (how === "cold" && due && !fd.tested[id]) {
        fd.tested[id] = 1;
        const up = rxAnswered(st, id, { ok: clean, rt: ms, fast, from: "notes tab" });
        if (clean) { fd.passed++; msg = fast ? lc(rxPassWords(up, id, st, ms)).replace(". A", ", a") : "right, but slow"; }
        else { fd.failed++; msg = "back to learning"; }
      } else if (how === "cold" && !clean && (st.stage || 1) >= 2 && !due) {
        // a slip on a note you had passed brings its test forward to your next lesson
        rxAskSoon(st, 0);
        msg = "asked again in your next lesson";
      }
      if (fast && (rxFacet(id) === "note" || rxFacet(id) === "chs")) st.rts = (st.rts || []).concat([Math.round(ms)]).slice(-5);
      if (clean) st.lastSeen = now;
    } else if (fast) {
      fd.hits[id] = (fd.hits[id] || 0) + 1;
      if (fd.hits[id] >= 3 && fd.adds < RX_FEED_ADDS && rxLoad().ok) {
        st = rxMeet(id, 1); st.from = how;
        if (rxFacet(id) === "note") st.rts = [Math.round(ms)];
        fd.adds++;
        rxAllowance();
        m.daily.newCount++;
        const b = rxBlockOf(id);
        m.daily.byBlock = m.daily.byBlock || {};
        m.daily.byBlock[b] = (m.daily.byBlock[b] || 0) + 1;
        msg = "added to your lessons";
      }
    }
    return msg;
  }
  function rxFeedSummary() {
    const m = rxM(), fd = m.feed;
    if (!fd || fd.date !== rxMemToday()) return "";
    const parts = [];
    if (fd.passed) parts.push(`${fd.passed} passed`);
    if (fd.failed) parts.push(`${fd.failed} back to learning`);
    if (fd.adds) parts.push(`${fd.adds} added`);
    return parts.length ? `From your other practice today: ${parts.join(", ")}.` : "";
  }

  /* ---------- the reading run ----------
     Sixteen beats of reading at a steady tempo, both clefs. Each track that has held a week adds its material:
     written sharps and flats, then a key signature, then two-note intervals, then chords held as half notes in
     the right hand. The final exam's run uses all of it, over six bars. */
  function rxRunFeatures(final) {
    const m = rxM();
    const passed = (tr) => final || rxTrackHeld(tr) || rxExam(tr).passes.length >= 1 || !!m.cert[tr];
    const known = (prefix) => {
      const ids = Object.keys(m.items).filter(id => id.startsWith(prefix));
      const sure = ids.filter(id => rxStage(id) >= 3);
      return sure.length ? sure : (final ? ids.filter(id => rxStage(id) >= 2) : []);
    };
    return {
      acc: passed("accidentals") ? known("acc:") : [],
      keys: passed("keys") ? known("ks:").map(rxKey).filter(k => KEY_SIGS[k]) : [],
      dyads: passed("intervals") ? known("rd:").map(id => Number(rxKey(id))) : [],
      chords: passed("chords") ? known("chs:").map(rxKey).filter(k => RX_CHORD[k]) : []
    };
  }
  function rxMemRunPlan(final) {
    let pos = rxKnownPositions(3);
    if (pos.length < 8) pos = rxKnownPositions(2);
    if (pos.length < 8) return null;
    const mids = pos.map(p => (rxSt("note:" + p.id) || {}).rts).filter(a => a && a.length).map(a => rxPct(a, 0.5));
    const typical = rxPct(mids, 0.5) || 1100;
    const f = rxRunFeatures(final);
    const key = f.keys.length && (final || Math.random() < 0.6) ? f.keys[Math.floor(Math.random() * f.keys.length)] : "C";
    let bpm = 60000 / (typical + 350);
    if (key !== "C") bpm -= 4;
    if (f.chords.length) bpm -= 6;
    bpm = Math.max(40, Math.min(100, Math.round(bpm / 4) * 4));
    if (final) bpm = Math.max(bpm, RX_FINAL_BPM);
    return { pos, bpm, f, key, bars: final ? 6 : 4 };
  }
  function rxMemRunPiece(plan) {
    const ks = KEY_SIGS[plan.key] || KEY_SIGS.C, alt = ks.alter || {};
    const dispOf = (a) => a === 1 ? "#" : a === -1 ? "b" : null;
    // inside a key, written accidentals go the key's own way (sharps in sharp keys, flats in flat keys) and only on letters the signature leaves alone
    const accPool = plan.f.acc.filter(id => {
      const [pid, a] = rxKey(id).split(":"), p = POS_BY_ID[pid];
      return p && !alt[p.letter] && (plan.key === "C" || a === (ks.type === "sharp" ? "#" : "b"));
    });
    const chordPool = plan.f.chords.filter(k => plan.key === "C" || RX_CHORD[k].tones.every(t => t[2] === (alt[t[0]] || 0)));
    const altered = plan.pos.filter(p => alt[p.letter]);
    const bars = [], seq = [], used = { acc: 0, key: 0, dyad: 0, chord: 0 };
    let prev = null;
    // one beat in some bar is set aside for each kind of material that must show up at least once
    const slots = {};
    const want = [];
    if (accPool.length) want.push("acc");
    if (plan.f.dyads.length) want.push("dyad");
    want.forEach((w, i) => { slots[`${(i * 2) % plan.bars}:${2 + (i % 2)}`] = w; });
    for (let b = 0; b < plan.bars; b++) {
      const cols = [], t = [], bb = [], marked = new Set();
      const chordBar = chordPool.length && b % 2 === 1;
      const free = (p) => !marked.has(p.id) && (!prev || (p.id !== prev.id && !(p.clef === prev.clef && Math.abs(p.d - prev.d) <= 1)));
      const pickPos = (clef) => {
        let list = plan.pos.filter(p => (!clef || p.clef === clef) && free(p));
        if (plan.key !== "C" && altered.length && Math.random() < 0.4) { const a = list.filter(p => alt[p.letter]); if (a.length) list = a; }
        if (!list.length) list = plan.pos.filter(p => !clef || p.clef === clef);
        return list[Math.floor(Math.random() * list.length)];
      };
      const single = (clef, kind) => {
        if (kind === "acc" || (!kind && accPool.length && Math.random() < 0.2)) {
          const cands = accPool.filter(id => { const p = POS_BY_ID[rxKey(id).split(":")[0]]; return (!clef || p.clef === clef) && free(p); });
          if (cands.length) {
            const id = cands[Math.floor(Math.random() * cands.length)], [pid, a] = rxKey(id).split(":"), p = POS_BY_ID[pid], d = a === "#" ? 1 : -1;
            marked.add(p.id); prev = p; used.acc++;
            return { clef: p.clef, notes: [[p.clef, p.letter, p.octave, a, p.naturalMidi + d, null]], ids: [id, "note:" + p.id] };
          }
        }
        if (clef !== "bass" && (kind === "dyad" || (!kind && plan.f.dyads.length && Math.random() < 0.12))) {
          for (let tries = 0; tries < 10; tries++) {
            const size = plan.f.dyads[Math.floor(Math.random() * plan.f.dyads.length)];
            const p = pickPos("treble"), q = p && POSITIONS.find(x => x.clef === "treble" && !x.extra && x.d === p.d + size - 1);
            if (!p || !q || marked.has(q.id) || q.d > 13) continue;
            marked.add(p.id); marked.add(q.id); prev = q; used.dyad++;
            return { clef: "treble", notes: [p, q].map(x => ["treble", x.letter, x.octave, null, x.naturalMidi + (alt[x.letter] || 0), null]), ids: ["rd:" + size, "note:" + p.id] };
          }
        }
        const p = pickPos(clef);
        prev = p;
        if (alt[p.letter]) used.key++;
        return { clef: p.clef, notes: [[p.clef, p.letter, p.octave, null, p.naturalMidi + (alt[p.letter] || 0), null]], ids: ["note:" + p.id].concat(alt[p.letter] ? ["ksr:" + plan.key] : []) };
      };
      const put = (ev, beat) => {
        const c = cols.length;
        cols.push({ at: String(beat), notes: ev.notes });
        seq.push(ev.ids.filter(id => rxSt(id)));
        return c;
      };
      if (chordBar) {
        const cid = chordPool[Math.floor(Math.random() * chordPool.length)], ch = RX_CHORD[cid];
        const notes = ch.tones.map(tp => {
          const pos = rxPosForKey(`treble:${tp[0]}${tp[1]}`); if (pos) marked.add(pos.id);
          return ["treble", tp[0], tp[1], plan.key === "C" ? dispOf(tp[2]) : null, tp[3], null];
        });
        used.chord++;
        const c0 = put({ notes, ids: ["chs:" + cid] }, 0);
        t.push({ d: "h", c: c0 }); bb.push({ d: "q", r: 1 });
        const c1 = put(single("bass"), 1); bb.push({ d: "q", c: c1 });
        for (const beat of [2, 3]) {
          const ev = single(null, slots[`${b}:${beat}`]);
          const c = put(ev, beat);
          if (ev.clef === "treble") { t.push({ d: "q", c }); bb.push({ d: "q", r: 1 }); } else { bb.push({ d: "q", c }); t.push({ d: "q", r: 1 }); }
        }
      } else {
        for (let k = 0; k < 4; k++) {
          const ev = single(null, slots[`${b}:${k}`]);
          const c = put(ev, k);
          if (ev.clef === "treble") { t.push({ d: "q", c }); bb.push({ d: "q", r: 1 }); } else { bb.push({ d: "q", c }); t.push({ d: "q", r: 1 }); }
        }
      }
      bars.push({ cols, t, b: bb, label: "", tip: "" });
    }
    BEGINNER_PIECES.rx_run = { name: "Reading run", ks: KEY_SIGS[plan.key] ? plan.key : "C", beats: 4, hands: 2, bars };
    const parts = [];
    if (used.acc) parts.push("sharps and flats");
    if (used.dyad) parts.push("intervals");
    if (used.chord) parts.push("chords");
    return { seq, parts };
  }
  function rxRunSub(plan, parts, final) {
    const keyName = plan.key.replace("b", "♭").replace("#", "♯");
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
    return `${plan.bars} bars${plan.key !== "C" ? ` in ${keyName} major` : ""}${list ? `, with ${list}` : ""}, straight through${plan.bpm ? `, at about ${plan.bpm}` : ""}.${final ? " It’s part of the final: 95 or better." : ""}`;
  }
  // the day's record, written once, when the questions are over: the reading after them has a record of its own
  function rxLessonLog(s) {
    if (s.logged) return; s.logged = true;
    const log = s.log.filter(x => x.kind !== "warm"), notesRt = log.flatMap(x => x.rts || (x.ok && rxFacet(x.id) === "note" ? [x.rt] : [])), [n, right] = rxAnswers(log);
    if (!Array.isArray(state.guidedHistory)) state.guidedHistory = [];
    if (log.length) state.guidedHistory.push({ date: s.date || rxMemToday(), level: state.guidedLevel || 1, notesAnswered: n, cleanPct: Math.round(100 * right / n), medianSec: notesRt.length ? Number(((rxPct(notesRt, 0.5)) / 1000).toFixed(2)) : null, memory: 2 });
    if (state.guidedHistory.length > RX_HISTORY_KEEP) state.guidedHistory = state.guidedHistory.slice(-RX_HISTORY_KEEP);
    // how long a question really takes, so tomorrow's page can say how long the lesson will be
    const t = rxTeacher(), ease = (was, is) => Math.round(10 * (was ? 0.6 * was + 0.4 * is : is)) / 10, mean = (l) => l.reduce((a, x) => a + (x.sec || 0), 0) / l.length; t.pace = t.pace || {}; t.rowPace = t.rowPace || {}; t.linePace = t.linePace || {};
    RX_BLOCKS.forEach(b => {
      const own = log.filter(x => x.kind !== "exam" && x.kind !== "study" && rxBlockOf(x.id) === b), one = own.filter(x => x.kind !== "row"), rows = own.filter(x => x.kind === "row" && !x.ask);
      if (one.length >= 8) t.pace[b] = ease(t.pace[b], mean(one));
      if (rows.length >= 4) t.rowPace[b] = ease(t.rowPace[b], mean(rows));
    });
    // and each place in a row, by kind, and on the pages that teach
    ["n", "c", "s", "card"].forEach(k => {
      const l = log.filter(x => rxFacet(x.id) === "row" && (k === "card" ? x.kind === "study" : x.kind === "row" && x.ask && rxKey(x.id)[0] === k)), n = l.reduce((a, x) => a + rxRowIds(x.id).length, 0);
      if (n >= 6) t.linePace[k] = ease(t.linePace[k], l.reduce((a, x) => a + (x.sec || 0), 0) / n);
    });
    if (!s.practice && !s.exam && s.plan) rxKeepRoom(s.plan.late > 2);
    saveState();
  }
  // how many answers there were, a row having as many as it has places, and how many of them were right
  function rxAnswers(log) { return log.reduce((a, x) => [a[0] + (x.n || 1), a[1] + (x.n ? x.right : x.ok ? 1 : 0)], [0, 0]); }
  function rxMemFinish() {
    const s = rxMem.s; if (!s) return;
    if (rxTakeOn) return;
    rxRhythmBeat(false);
    if (s.only) { rxOnlyFinish(s); return; }
    if (s.quiz) { rxQuizFinish(s); return; }
    rxUndoSync();
    if (!s.runDone) {
      s.runDone = true;
      // the final exam reads a page made for it; every other day ends with lines of real music
      const final = !!(s.exam && s.exam.track === "final"), plan = final && state.rhythmOn ? rxMemRunPlan(true) : null;
      if (plan) {
        const built = rxMemRunPiece(plan);
        s.runSeq = built.seq; s.runBpm = plan.bpm; s.runKey = plan.key;
        window.__rxLastTake = null;
        rxOpenTake({ pieceId: "rx_run", from: 0, bars: plan.bars, lesson: true, sub: rxRunSub(plan, built.parts, final), onClose: () => rxMemFinish() });
        return;
      }
      // as many lines as there is time left for, and two whatever the time
      if ((!final || !state.rhythmOn) && rxReadReady()) s.reading = { n: s.practice ? 2 : Math.max(2, Math.min(Math.max(2, s.plan.lines), Math.round((s.plan.mins * 60 - rxMemSessionSec()) / rxReadSec()))), i: 0, songs: [], done: [], miss: {}, over: false };
      rxLessonLog(s); rxLessonKeep();
    }
    if (s.reading && !s.reading.over) {
      // the last step has its card as well
      if (!s.practice && s.plan.steps.length > 1 && s.shown !== "read" && !s.reading.i) { s.shown = "read"; rxLessonBar(); rxCardShow(rxStepSay(s, "read")); rxAfterCard(() => rxMemFinish()); return; }
      rxReadStart({ lesson: true, n: s.reading.n, from: s.reading, onClose: (L) => { s.reading.over = true; s.read = L.done; s.readMiss = rxReadLost(L); saveState(); rxMemFinish(); } });
      return;
    }
    if (s.runSeq && !s.runRead) {
      s.runRead = true;
      try {
        const r = window.__rxLastTake;
        if (r && r.res) {
          const m = rxM(); s.runMiss = [];
          // a beat missed in the run makes what it tested due again tomorrow; it does not lose its stage
          r.res.forEach((x, i) => {
            const bad = (x.notes || []).some(n => !n.ok && !n.unsure && !n.masked);
            if (!bad) return;
            (s.runSeq[i] || []).forEach(id => { const st = m.items[id]; if (st) { rxAskSoon(st); s.runMiss.push(id); } });
          });
          s.runScore = r.score; s.runGotBpm = r.bpm;
        }
      } catch (_) {}
    }
    if (s.exam && s.exam.track === "final" && !s.exam.closed) rxExamClose(s.exam, state.rhythmOn ? { score: s.runScore || 0, bpm: Math.round(s.runGotBpm || 0) } : null);
    const certs = rxCheckCerts();
    s.ending = true;
    rxUndoSync();
    guidedStageDone[7] = true;
    rxTeacher().plan = null;
    rxLessonLog(s); if (!s.practice) rxLessonDrop();
    const log = s.log.filter(x => x.kind !== "warm");
    const m = rxM(), ex = s.exam;
    const uniq = (list) => [...new Set(list)], back = uniq(s.results.fail), slow = uniq(s.results.slow).filter(id => !back.includes(id));
    const mem = uniq(s.results.pass.filter(id => rxStage(id) === 4)), week = uniq(s.results.pass.filter(id => rxStage(id) === 3)), night = uniq(s.results.pass.filter(id => rxStage(id) === 2));
    const mins = Math.max(1, Math.round(rxMemSessionSec() / 60));
    const stats = [[mins, mins === 1 ? "minute" : "minutes"]];
    if (ex) stats.push([`${Math.round((ex.pct || 0) * 100)}%`, "on the exam"]);
    if (s.told[0]) stats.push([`${s.told[1]} of ${s.told[0]}`, "remembered"]);
    if (s.runSeq && s.runScore != null) stats.push([s.runScore, "reading run"]);
    const readN = (s.read || []).reduce((a, x) => a + x.n, 0);
    const songs = rxHitCount(rxHitKnow().names); if (s.songs0 != null && songs > s.songs0 && !s.practice) stats.push([songs, "songs with your chords"]);
    if (readN) stats.push([`${Math.round(100 * s.read.reduce((a, x) => a + x.ok, 0) / readN)}%`, "read right"]);
    const lists = [];
    if (s.introduced.length) lists.push(["New today", s.introduced, "t1"]);
    if (s.knew.length) lists.push(["You knew already", s.knew, "t3"]);
    if (back.length) lists.push(["Missed, and back tomorrow", back, "is-no"]);
    if (mem.length) lists.push(["Memorized", mem, "t4"]);
    if (week.length) lists.push(["Held a week", week, "t3"]);
    if (night.length) lists.push(["Held overnight", night, "t2"]);
    if (slow.length) lists.push(["Right, but slow. Back in a few days", slow, "t1"]);
    if (s.runMiss && s.runMiss.length) lists.push(["Missed in the reading run", uniq(s.runMiss), "is-no"]);
    if (s.readMiss && s.readMiss.length) lists.push(["Missed while reading", s.readMiss, "is-no"]);
    let kicker = "", title = s.practice ? "Good practice" : "Done for today", sub = rxTomorrowSay();
    if (ex) {
      const e = rxExam(ex.track), name = ex.track === "final" ? "Final exam" : `${RX_TRACK_NAME[ex.track]} exam`;
      title = ex.pass ? `${name}: passed` : `${name}: not yet`;
      if (ex.track === "final" && !ex.pass && (ex.pct || 0) >= RX_EXAM_PASS && state.rhythmOn) sub = `The reading run needs 95 at ${RX_FINAL_BPM} beats a minute.`;
      else if (!ex.pass) sub = `It needs ${Math.round(RX_EXAM_PASS * 100)}%. It comes back once ${ex.miss.length === 1 ? "the one you missed has" : "the ones you missed have"} held for a week again.`;
      else if (e.passes.length === 1) sub = `The second one opens in ${RX_EXAM_GAP_D} days.`;
      else if (ex.track !== "final" && !m.cert[ex.track]) sub = "It’s certified once everything in it is memorized.";
    }
    certs.forEach(tr => { kicker = RX_TRACK_NAME[tr]; title = "Certified"; sub = "Two exams a week apart, and every item memorized."; });
    if (m.grad === rxMemToday() && ex && ex.track === "final" && ex.pass) { kicker = "Reflex"; title = "Program complete"; sub = "Every track certified, and the final exam passed twice, a week apart."; }
    // what comes next is reading, for as long as you like; more notes and chords are on Today
    const more = (readN ? `<p class="res-read">${rxEsc(rxReadSum(s.read))}</p>` : "") + rxTagLists(lists);
    if (rxReadReady()) { showStageOverlay(kicker, title, sub, () => rxOpenRead(), "Done", () => rxCloseStage(), stats, more); document.getElementById("ovPrimaryBtn").textContent = "Keep reading"; }
    else { showStageOverlay(kicker, title, sub, () => rxCloseStage(), "Practice more", () => rxMemPractice(), stats, more); document.getElementById("ovPrimaryBtn").textContent = "Done"; }
    rxFinishLine(rxOnce(uniq(mem.concat(week, night, s.introduced, s.knew))).map(id => ({ id, c: MU_K[rxShown(id)] })), true);
    rxDayOver = true;
  }
  function rxMemPractice() {
    rxOpenStage("lesson");
    rxResetLesson(state.guidedLevel);
    rxMemReset(true);
    markGuidedActivity();
    dealPrompt();
  }
  function rxMemIdle() { rxCloseStage(); }

  /* ---------- small pieces the screens share ---------- */
  function rxEsc(x) { return String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function rxTrackState(tr) {
    const m = rxM(), items = rxTrackItems(tr), tot = items.length;
    const n = [0, 1, 2, 3, 4].map(k => items.filter(id => rxStage(id) === k).length);
    const e = rxExam(tr), open = rxTrackOpen(tr), mem = n[4], held = n[3] + n[4];
    let label = open ? `${mem} of ${tot}` : "later";
    if (m.cert[tr]) label = "certified";
    else if (e.passes.length >= 2) label = "exams passed";
    else if (e.passes.length === 1) label = rxExamWaitDays(tr) ? `second exam in ${rxExamWaitDays(tr)} days` : "second exam ready";
    else if (open && rxTrackReady(tr)) label = "exam ready";
    return { tot, mem, held, met: tot - n[0], n, open, label, cert: !!m.cert[tr] };
  }

  /* ---------- the start screen ---------- */
  function rxMemShowToday() { rxRenderPage("today"); }

  /* ---------- the progress page ---------- */

  /* =====================================================================
     5. CHALLENGE BUILDERS
     ===================================================================== */
  function buildSingleNoteItem(pos, ksId, allowRandomAcc = false, finger = null) {
    const ks = KEY_SIGS[ksId] || KEY_SIGS.C;
    const ksAlt = ks.alter[pos.letter] || 0;
    let alt = ksAlt;
    let explicitAcc = null;

    if (allowRandomAcc && Math.random() < 0.25) {
      if (ksAlt !== 0 && Math.random() < 0.5) {
        alt = 0;
        explicitAcc = "n";
      } else {
        const preferFlat = ks.type === "flat" || (ks.type === "none" && Math.random() < 0.5);
        const dirs = preferFlat ? [-1, 1] : [1, -1];
        for (const delta of dirs) {
          const candMidi = pos.naturalMidi + delta;
          if (delta !== ksAlt && candMidi >= 33 && candMidi <= 88 && BLACK_CHROMA.has(candMidi % 12)) {
            alt = delta;
            explicitAcc = delta === 1 ? "#" : "b";
            break;
          }
        }
      }
    }

    return {
      pos,
      midi: pos.naturalMidi + alt,
      key: `${pos.letter.toLowerCase()}/${pos.octave}`,
      explicitAcc,
      finger,
      solved: false
    };
  }

  function getActiveNotesPoolIds() {
    if (customWeakPoolIds && customWeakPoolIds.length > 0) return customWeakPoolIds;
    if (state.notesPreset === "middle12") return MIDDLE_12_IDS;
    if (state.notesPreset === "landmarks7") return LANDMARK_7_IDS;
    if (state.notesPreset === "core24") return CORE_24_IDS;
    if (state.notesPreset === "full34") return UNLOCK_LADDER;
    if (state.notesPreset === "acrossC") return ACROSS_C_IDS;
    if (state.notesPreset === "all") return UNLOCK_LADDER.concat(POSITIONS.filter(p => p.extra).map(p => p.id));
    return UNLOCK_LADDER.slice(0, state.unlockedCount);
  }

  function getNotesPool(forceScope = null) {
    const scope = forceScope || state.notesScope;
    const ids = getActiveNotesPoolIds();
    let pool = ids.map(id => POS_BY_ID[id]).filter(Boolean);
    if (scope === "treble") pool = pool.filter(p => p.clef === "treble");
    if (scope === "bass") pool = pool.filter(p => p.clef === "bass");
    if (pool.length === 0) {
      pool = POSITIONS.filter(p => p.clef === (scope === "bass" ? "bass" : "treble")).slice(0, 6);
    }
    return pool;
  }

  let rxRecentPosIds = [];
  function pickNextAdaptivePos(pool) {
    const p0 = pickNextAdaptivePosInner(pool);
    if (p0) rxRecentPosIds = rxRecentPosIds.concat([p0.id]).slice(-3);
    return p0;
  }
  function pickNextAdaptivePosInner(pool) {
    const keepOut = pool.length > 4 ? rxRecentPosIds : pool.length > 1 ? rxRecentPosIds.slice(-1) : [];
    for (const item of remediationQueue) item.wait--;
    const dueIdx = remediationQueue.findIndex(item => item.wait <= 0 && pool.some(p => p.id === item.posId) && !keepOut.includes(item.posId));
    if (dueIdx !== -1) {
      const due = remediationQueue.splice(dueIdx, 1)[0];
      lastPickedPosId = due.posId;
      return POS_BY_ID[due.posId];
    }

    const nowMs = Date.now();
    const weights = pool.map(p => {
      const st = state.noteStats[p.id];
      if (!st || st.attempts === 0) {
        let wNew = 138;
        if (pool.length > 1 && p.id === lastPickedPosId) wNew *= 0.08;
        if (keepOut.includes(p.id)) wNew = 0;
        return wNew;
      }
      const r = fsrsRetrievability(st, nowMs);
      const dueUrgency = Math.max(0, 1 - r) * 165;
      const diffBoost = ((st.fsrsD || 5.5) - 1) * 5.5;
      const lowStabBoost = Math.max(0, 48 - Math.min(48, (st.fsrsS || 0.5) * 6));
      let w = 12 + dueUrgency + diffBoost + lowStabBoost;
      if (r < 0.90) w += 52;
      if (st.avgMs > 1750) w += 24;
      if (pool.length > 1 && p.id === lastPickedPosId) w *= 0.07;
      if (keepOut.includes(p.id)) w = 0;
      return w;
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        lastPickedPosId = pool[i].id;
        return pool[i];
      }
    }
    lastPickedPosId = pool[0].id;
    return pool[0];
  }

  // Stage-1 Non-Spoiler Hint anchored strictly to the 7 Landmark Notes (C2, C3, F3, C4, G4, C5, C6)
  function nearestLandmarkInfo(pos) {
    const anchors = pos.clef === "treble"
      ? [
          { d: 0,  name: "Middle C ledger line (C4)", pos: POS_BY_ID["C4_RH"] },
          { d: 4,  name: "Treble G-clef spiral line (G4)", pos: POS_BY_ID["G4"] },
          { d: 7,  name: "Treble C space (C5)", pos: POS_BY_ID["C5"] },
          { d: 14, name: "High C (2 ledger lines, C6)", pos: POS_BY_ID["C6"] }
        ]
      : [
          { d: 0,   name: "Middle C ledger line (C4)", pos: POS_BY_ID["C4_LH"] },
          { d: -4,  name: "Bass F-clef dots line (F3)", pos: POS_BY_ID["F3"] },
          { d: -7,  name: "Bass C space (C3)", pos: POS_BY_ID["C3"] },
          { d: -14, name: "Low C (2 ledger lines, C2)", pos: POS_BY_ID["C2"] }
        ];

    const exact = anchors.find(a => a.d === pos.d);
    if (exact) {
      return {
        isSelf: true,
        anchorPos: exact.pos,
        hintText: `Landmark note: sits directly on one of the 7 Landmarks (${exact.name.split("(")[0].trim()}).`
      };
    }

    let best = anchors[0];
    let bestDist = Infinity;
    for (const a of anchors) {
      const dist = Math.abs(pos.d - a.d);
      if (dist < bestDist) {
        bestDist = dist;
        best = a;
      }
    }
    const diff = pos.d - best.d;
    const absSteps = Math.abs(diff);
    const dirWord = diff > 0 ? "above" : "below";
    const distWord = absSteps === 1 ? "1 step" : (absSteps === 2 ? "1 skip (2 steps)" : `${absSteps} steps`);
    return {
      isSelf: false,
      anchorPos: best.pos,
      hintText: `Amber anchor shows ${best.name}: target sits ${distWord} ${dirWord} it.`
    };
  }

  function buildFlowPhrasePrompt(pool, ksId, allowAcc) {
    const chosenClef = state.notesScope === "both"
      ? (pool.some(p => p.clef === "treble") && pool.some(p => p.clef === "bass")
          ? (Math.random() < 0.55 ? "treble" : "bass")
          : pool[0].clef)
      : state.notesScope;
    let clefPool = pool.filter(p => p.clef === chosenClef).sort((a, b) => a.d - b.d);
    if (clefPool.length === 0) clefPool = [...pool].sort((a, b) => a.d - b.d);

    let cur = pickNextAdaptivePos(clefPool);
    const cols = [];
    for (let i = 0; i < 4; i++) {
      if (i > 0 && clefPool.length > 1) {
        const stepNeighbors = clefPool.filter(p => p.id !== cur.id && Math.abs(p.d - cur.d) <= 2);
        const leapNeighbors = clefPool.filter(p => p.id !== cur.id && Math.abs(p.d - cur.d) <= 4);
        const bag = (stepNeighbors.length > 0 && Math.random() < 0.78)
          ? stepNeighbors
          : (leapNeighbors.length > 0 ? leapNeighbors : clefPool.filter(p => p.id !== cur.id));
        cur = bag[Math.floor(Math.random() * bag.length)] || cur;
      }
      cols.push({
        clef: cur.clef,
        duration: "q",
        slurFromPrev: false,
        notes: [buildSingleNoteItem(cur, ksId, allowAcc, null)]
      });
    }
    return cols;
  }

  function buildIntervalPrompt(pool, ksId) {
    const prefClef = state.notesScope === "both" ? (Math.random() < 0.55 ? "treble" : "bass") : state.notesScope;
    let sameClef = pool.filter(p => p.clef === prefClef).sort((a, b) => a.d - b.d);
    if (sameClef.length < 2) {
      sameClef = POSITIONS.filter(p => p.clef === prefClef && Math.abs(p.d) <= 8).sort((a, b) => a.d - b.d);
    }
    const handTag = prefClef === "treble" ? "RH" : "LH";
    const specs = [
      { span: 1, label: "2nd (Step — Line to Space)", rh: "1-2", lh: "2-1" },
      { span: 2, label: "3rd (Skip — Line-to-Line or Space-to-Space)", rh: "1-3", lh: "3-1" },
      { span: 3, label: "4th (Line to Space + Gap)", rh: "1-4", lh: "4-1" },
      { span: 4, label: "5th (Double Skip)", rh: "1-5", lh: "5-1" },
      { span: 5, label: "6th", rh: "1-5", lh: "5-1" },
      { span: 7, label: "Octave (Same Letter)", rh: "1-5", lh: "5-1" }
    ].sort(() => Math.random() - 0.5);

    for (const sp of specs) {
      const bases = sameClef.filter(b => sameClef.some(t => t.d === b.d + sp.span));
      if (bases.length > 0) {
        const base = bases[Math.floor(Math.random() * bases.length)];
        const top = sameClef.find(t => t.d === base.d + sp.span);
        const fStr = prefClef === "treble" ? sp.rh : sp.lh;
        return [{
          clef: prefClef,
          duration: "w",
          slurFromPrev: false,
          chordMetaLabel: `Interval · ${sp.label.split("(")[0].trim()}`,
          chordFullTitle: sp.label,
          notes: [
            buildSingleNoteItem(base, ksId, false, null),
            buildSingleNoteItem(top, ksId, false, null)
          ].sort((a, b) => a.midi - b.midi)
        }];
      }
    }

    const n1 = buildSingleNoteItem(sameClef[0], ksId, false, null);
    const n2 = buildSingleNoteItem(sameClef[1], ksId, false, null);
    return [{
      clef: prefClef,
      duration: "w",
      slurFromPrev: false,
      chordMetaLabel: "Interval",
      chordFullTitle: "Interval",
      notes: [n1, n2].sort((a, b) => a.midi - b.midi)
    }];
  }

  // Beginner Two-Hand Sight-Reading: Steady Bass Landmark Anchor + Comfortable Right-Hand Melody Note
  function buildTwoHandEasyPrompt(ksId) {
    const bassAnchors = ["C3", "F3", "G2", "A2", "D3", "G3"].map(id => POS_BY_ID[id]).filter(Boolean);
    const treblePoolIds = getActiveNotesPoolIds().filter(id => POS_BY_ID[id] && POS_BY_ID[id].clef === "treble" && POS_BY_ID[id].d <= 9);
    const treblePool = treblePoolIds.length >= 3
      ? treblePoolIds.map(id => POS_BY_ID[id])
      : ["C4_RH", "D4", "E4", "F4", "G4", "A4", "B4", "C5"].map(id => POS_BY_ID[id]).filter(Boolean);

    const bPos = bassAnchors[Math.floor(Math.random() * bassAnchors.length)];
    let tPos = pickNextAdaptivePos(treblePool);
    // Avoid unison Middle C collision
    if (tPos.naturalMidi <= bPos.naturalMidi + 2 && POS_BY_ID["E4"]) {
      tPos = POS_BY_ID["E4"];
    }
    const bNote = buildSingleNoteItem(bPos, ksId, false, null);
    const tNote = buildSingleNoteItem(tPos, ksId, false, null);
    return [{
      clef: "both",
      duration: "w",
      slurFromPrev: false,
      chordMetaLabel: "2-Hand Easy · Read LH Bottom-to-Top",
      chordFullTitle: "Two-Hand Sight Note",
      notes: [bNote, tNote].sort((a, b) => a.midi - b.midi)
    }];
  }

  function buildScaleMeasures(scaleId, hand, dir, octaves = 1) {
    const spec = SCALE_SPECS[scaleId] || SCALE_SPECS.C;
    const useTwoOct = octaves === 2 && spec.kind !== "chromatic";

    const makeNoteForClef = (clef, dVal, ks, raisedSeventhStep, finger, preSolved) => {
      const pos = getStaffPos(clef, dVal);
      let alt = ks.alter[pos.letter] || 0;
      let explicitAcc = null;
      if (raisedSeventhStep) {
        alt += 1;
        explicitAcc = alt === 1 ? "#" : (alt === 0 ? "n" : "##");
      }
      return {
        pos,
        midi: pos.naturalMidi + alt,
        key: `${pos.letter.toLowerCase()}/${pos.octave}`,
        explicitAcc,
        finger,
        solved: preSolved
      };
    };

    if (spec.kind === "chromatic") {
      const ascSteps = [
        { d: 0, acc: null, alt: 0 }, { d: 0, acc: "#", alt: 1 },
        { d: 1, acc: null, alt: 0 }, { d: 1, acc: "#", alt: 1 },
        { d: 2, acc: null, alt: 0 }, { d: 3, acc: null, alt: 0 },
        { d: 3, acc: "#", alt: 1 }, { d: 4, acc: null, alt: 0 },
        { d: 4, acc: "#", alt: 1 }, { d: 5, acc: null, alt: 0 },
        { d: 5, acc: "#", alt: 1 }, { d: 6, acc: null, alt: 0 },
        { d: 7, acc: null, alt: 0 }
      ];
      const descSteps = [
        { d: 7, acc: null, alt: 0 }, { d: 6, acc: null, alt: 0 },
        { d: 6, acc: "b", alt: -1 }, { d: 5, acc: null, alt: 0 },
        { d: 5, acc: "b", alt: -1 }, { d: 4, acc: null, alt: 0 },
        { d: 4, acc: "b", alt: -1 }, { d: 3, acc: null, alt: 0 },
        { d: 2, acc: null, alt: 0 }, { d: 2, acc: "b", alt: -1 },
        { d: 1, acc: null, alt: 0 }, { d: 1, acc: "b", alt: -1 },
        { d: 0, acc: null, alt: 0 }
      ];

      const mkChrNote = (clef, baseD, st, fNum, preSolved) => {
        const pos = getStaffPos(clef, baseD + st.d);
        return {
          pos,
          midi: pos.naturalMidi + st.alt,
          key: `${pos.letter.toLowerCase()}/${pos.octave}`,
          explicitAcc: st.acc,
          finger: fNum,
          solved: preSolved
        };
      };

      const mkChrCol = (st, idx, isDesc) => {
        const pre = isDesc && idx === 0;
        const rf = isDesc ? [...spec.rhF].reverse()[idx] : spec.rhF[idx];
        const lf = isDesc ? [...spec.lhF].reverse()[idx] : spec.lhF[idx];
        if (hand === "both") {
          return {
            clef: "both",
            duration: "q",
            notes: [
              mkChrNote("bass", spec.lhD, st, lf, pre),
              mkChrNote("treble", spec.rhD, st, rf, pre)
            ]
          };
        }
        const cName = hand === "rh" ? "treble" : "bass";
        return {
          clef: cName,
          duration: "q",
          notes: [mkChrNote(cName, hand === "rh" ? spec.rhD : spec.lhD, st, hand === "rh" ? rf : lf, pre)]
        };
      };

      const ascCols = ascSteps.map((st, idx) => mkChrCol(st, idx, false));
      const measures = [ascCols.slice(0, 7), ascCols.slice(7, 13)];
      if (dir === "updown") {
        const descCols = descSteps.map((st, idx) => mkChrCol(st, idx, true));
        measures.push(descCols.slice(0, 7), descCols.slice(7, 13));
      }
      return measures;
    }

    const ks = KEY_SIGS[spec.ks] || KEY_SIGS.C;
    const isArp = spec.kind === "arpeggio";
    const stepOffsets = isArp
      ? (useTwoOct ? spec.steps2 : spec.steps1)
      : Array.from({ length: useTwoOct ? 15 : 8 }, (_, i) => i);

    const rhFingersAsc = useTwoOct ? (spec.rhF2 || spec.rhF) : spec.rhF;
    const lhFingersAsc = useTwoOct ? (spec.lhF2 || spec.lhF) : spec.lhF;
    const rxHighKey = useTwoOct && spec.rhD >= 3;
    const [upR, upL] = (hand === "both" && !useTwoOct && RX_TOGETHER[scaleId]) || [0, 0];
    const baseLhD = useTwoOct ? (spec.lhD > -8 ? spec.lhD - 7 : spec.lhD) : spec.lhD + upL;
    const baseRhD = rxHighKey ? spec.rhD - 7 : spec.rhD + upR;

    const buildDirectionalCols = (descending) => {
      const len = stepOffsets.length;
      const orderedOffsets = descending ? [...stepOffsets].reverse() : stepOffsets;
      const rF = descending ? [...rhFingersAsc].reverse() : rhFingersAsc;
      const lF = descending ? [...lhFingersAsc].reverse() : lhFingersAsc;

      const cols = [];
      for (let i = 0; i < len; i++) {
        const stepOff = orderedOffsets[i];
        const degInOct = ((stepOff % 7) + 7) % 7;
        const isRaised7 = !!spec.raised7 && degInOct === 6;
        const preSolved = descending && i === 0;

        const prevRF = i > 0 ? rF[i - 1] : null;
        const prevLF = i > 0 ? lF[i - 1] : null;

        const rhPivot = prevRF !== null && (
          (!descending && rF[i] === 1 && prevRF > 1) ||
          (descending && prevRF === 1 && rF[i] > 1)
        );
        const lhPivot = prevLF !== null && (
          (!descending && prevLF === 1 && lF[i] > 1) ||
          (descending && lF[i] === 1 && prevLF > 1)
        );

        if (hand === "both") {
          const lhNote = makeNoteForClef("bass", baseLhD + stepOff, ks, isRaised7, lF[i], preSolved);
          const rhNote = makeNoteForClef("treble", baseRhD + stepOff, ks, isRaised7, rF[i], preSolved);
          cols.push({
            clef: "both",
            duration: "q",
            slurFromPrev: rhPivot || lhPivot,
            slurTrebleFromPrev: rhPivot,
            slurBassFromPrev: lhPivot,
            notes: [lhNote, rhNote]
          });
        } else if (hand === "rh") {
          cols.push({
            clef: "treble",
            duration: "q",
            slurFromPrev: rhPivot,
            slurTrebleFromPrev: rhPivot,
            notes: [makeNoteForClef("treble", baseRhD + stepOff, ks, isRaised7, rF[i], preSolved)]
          });
        } else {
          cols.push({
            clef: "bass",
            duration: "q",
            slurFromPrev: lhPivot,
            slurBassFromPrev: lhPivot,
            notes: [makeNoteForClef("bass", baseLhD + stepOff, ks, isRaised7, lF[i], preSolved)]
          });
        }
      }
      return cols;
    };

    const chunkMeasureCols = (cols, chunkSize = 8) => {
      if (cols.length <= chunkSize) return [cols];
      return [cols.slice(0, chunkSize), cols.slice(chunkSize)];
    };

    const filterFingerDisplay = (fNum, isPivot, idx) => {
      const fMode = rxFingerMode();
      if (fMode === "off") return null;
      if (fMode === "tucks") {
        return (idx === 0 || isPivot) ? fNum : null;
      }
      return fNum;
    };

    // Hands moving apart from the same note and back. Each hand keeps the fingers it has in its own scale, and in the
    // harmonic minor both play the raised seventh: the right hand on its way up to the top, the left one step below the start.
    if (hand === "contrary") {
      const upSteps = isArp ? [0, 2, 4, 7] : [0, 1, 2, 3, 4, 5, 6, 7], downSteps = isArp ? [0, 3, 5, 7] : upSteps;
      const rf = spec.rhF, lf = [...spec.lhF].reverse(), startRhD = spec.rhD, startLhD = startRhD <= 2 && rf[0] === 1 && lf[0] === 1 ? startRhD : startRhD - 7;   // both thumbs on one key near middle C, otherwise an octave apart
      const half = (inward) => {
        const order = upSteps.map((_, k) => k); if (inward) order.reverse();
        return order.map((k, i) => {
          const p = i ? order[i - 1] : -1, turn = (f) => i > 0 && (inward ? f[p] === 1 && f[k] > 1 : f[k] === 1 && f[p] > 1), tr = turn(rf), tl = turn(lf), pre = inward && i === 0;
          const rh = makeNoteForClef("treble", startRhD + upSteps[k], ks, !!spec.raised7 && upSteps[k] === 6, filterFingerDisplay(rf[k], tr, i), pre);
          const lh = makeNoteForClef("bass", startLhD - downSteps[k], ks, !!spec.raised7 && downSteps[k] === 1, filterFingerDisplay(lf[k], tl, i), pre);
          return { clef: "both", duration: "q", slurFromPrev: tr || tl, slurTrebleFromPrev: tr, slurBassFromPrev: tl, notes: rh.midi === lh.midi ? [rh] : [lh, rh].sort((a, b) => a.midi - b.midi) };
        });
      };
      return dir === "updown" ? [half(false), half(true)] : [half(false)];
    }

    const applyFingerFilterToCols = (cols) => {
      cols.forEach((col, idx) => {
        const isPiv = !!col.slurFromPrev;
        col.notes.forEach(n => {
          n.finger = filterFingerDisplay(n.finger, isPiv, idx);
        });
      });
      return cols;
    };

    const ascAll = applyFingerFilterToCols(buildDirectionalCols(false));
    const measures = [...chunkMeasureCols(ascAll, 8)];
    if (dir === "updown") {
      const descAll = applyFingerFilterToCols(buildDirectionalCols(true));
      measures.push(...chunkMeasureCols(descAll, 8));
    }
    return measures;
  }

  function getChordPoolForPack(packId) {
    if (SMOOTH_CHORD_LOOPS[packId]) {
      return SMOOTH_CHORD_LOOPS[packId].steps.map(st => CHORD_BY_ID[st.baseChordId]).filter(Boolean);
    }
    if (CHORD_PROGRESSIONS[packId]) {
      return CHORD_PROGRESSIONS[packId].seq.map(id => CHORD_BY_ID[id]).filter(Boolean);
    }
    if (packId === "core12") return FAMILIAR_CHORDS.filter(c => c.group === "core12");
    if (packId === "dom7") return FAMILIAR_CHORDS.filter(c => c.is7th);
    if (packId === "inversions") return FAMILIAR_CHORDS.filter(c => c.group === "core12" && !c.is7th);
    return FAMILIAR_CHORDS;
  }

  function pickNextAdaptiveFamiliarChord(pool, excludeId = null) {
    const cands = pool.length > 1 && excludeId ? pool.filter(c => c.id !== excludeId) : pool;
    const nowMs = Date.now();
    const weights = cands.map(c => {
      const st = state.chordStats[c.id];
      if (!st || st.attempts === 0) return 145;
      const r = fsrsRetrievability(st, nowMs);
      let w = 14 + Math.max(0, 1 - r) * 160 + ((st.fsrsD || 5.5) - 1) * 5.2 + Math.max(0, 44 - Math.min(44, (st.fsrsS || 0.5) * 6));
      if (r < 0.90) w += 48;
      if (st.attempts < 3) w += 25;
      if (st.avgMs > 1750) w += 26;
      return w;
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cands.length; i++) {
      r -= weights[i];
      if (r <= 0) return cands[i];
    }
    return cands[0];
  }

  function tupleToStaveNoteItem(clef, tuple, finger = null) {
    const [letter, oct, acc, midi] = tuple;
    const lIdx = LETTERS.indexOf(letter);
    const d = (oct - 4) * 7 + lIdx;
    const pos = getStaffPos(clef, d);
    return {
      pos,
      midi,
      key: `${letter.toLowerCase()}/${oct}`,
      explicitAcc: acc,
      finger,
      solved: false
    };
  }

  function invertTupleList(tuples, invCount, clef) {
    let arr = tuples.map(t => [...t]);
    for (let k = 0; k < invCount; k++) {
      const lowest = arr.shift();
      lowest[1] += 1;
      lowest[3] += 12;
      arr.push(lowest);
    }
    const topMidi = arr[arr.length - 1][3];
    if (clef === "treble" && topMidi > 81) {
      arr = arr.map(t => [t[0], t[1] - 1, t[2], t[3] - 12]);
    } else if (clef === "bass" && topMidi > 62) {
      arr = arr.map(t => [t[0], t[1] - 1, t[2], t[3] - 12]);
    }
    return arr;
  }

  function selectNextFamiliarChordTarget(isDailyChords = false) {
    if (isDailyChords) return rxChordTarget();
    const packId = isDailyChords ? "core12" : state.chordPack;
    const pool = getChordPoolForPack(packId);

    if (!isDailyChords && CHORD_PROGRESSIONS[packId]) {
      const seq = CHORD_PROGRESSIONS[packId].seq;
      const cid = seq[chordProgIdx % seq.length];
      activeChordId = cid;
      activeChordInv = 0;
      return {
        chord: CHORD_BY_ID[cid],
        badge: `${CHORD_PROGRESSIONS[packId].name} · Chord ${(chordProgIdx % seq.length) + 1}/4 (${cid})`,
        showFirstRepCue: state.showChordFirstCue && chordProgIdx < 4
      };
    }

    if (chordLockInQueue && chordLockInQueue.repsLeft > 0 && CHORD_BY_ID[chordLockInQueue.chordId]) {
      const c = CHORD_BY_ID[chordLockInQueue.chordId];
      const repNum = 6 - chordLockInQueue.repsLeft;
      activeChordId = c.id;
      activeChordInv = 0;
      return {
        chord: c,
        badge: `Lock-In Drill · ${c.symbol} (Rep ${repNum} of 5)`,
        showFirstRepCue: repNum === 1
      };
    }

    if (isDailyChords) {
      const c = pickNextAdaptiveFamiliarChord(pool, activeChordId);
      activeChordId = c.id;
      activeChordInv = 0;
      return {
        chord: c,
        badge: `Daily 3/3 · Familiar Chord ${dailyChordsSolved + 1} of 12 (${c.symbol})`,
        showFirstRepCue: state.showChordFirstCue && (state.chordStats[c.id]?.attempts || 0) === 0
      };
    }

    if (state.chordDrill === "pin") {
      const c = CHORD_BY_ID[state.pinnedChordId] || FAMILIAR_CHORDS[0];
      activeChordId = c.id;
      if (state.chordPack === "inversions" && !c.is7th) {
        activeChordInv = activeChordRep % 3;
      } else {
        activeChordInv = 0;
      }
      return {
        chord: c,
        badge: `Pinned Over & Over · ${c.symbol} (Rep ${activeChordRep + 1})`,
        showFirstRepCue: state.showChordFirstCue && activeChordRep === 0
      };
    }

    if (state.chordDrill === "pingpong") {
      const pair = (recentClickedChords.length === 2 && CHORD_BY_ID[recentClickedChords[0]] && CHORD_BY_ID[recentClickedChords[1]])
        ? recentClickedChords
        : PING_PONG_PAIRS[state.pingPongIdx % PING_PONG_PAIRS.length];
      const cid = pair[activeChordRep % 2];
      const c = CHORD_BY_ID[cid] || FAMILIAR_CHORDS[0];
      activeChordId = c.id;
      activeChordInv = 0;
      return {
        chord: c,
        badge: `Ping-Pong ${pair[0]} ↔ ${pair[1]} · Rep ${(activeChordRep % 8) + 1} of 8 (${c.symbol})`,
        showFirstRepCue: false
      };
    }

    if (state.chordDrill === "rep5") {
      let c = CHORD_BY_ID[activeChordId];
      if (!c || !pool.some(item => item.id === c.id)) {
        c = pickNextAdaptiveFamiliarChord(pool, null);
        activeChordId = c.id;
        activeChordRep = 0;
      }
      if (state.chordPack === "inversions" && !c.is7th) {
        activeChordInv = activeChordRep % 3;
      } else {
        activeChordInv = 0;
      }
      return {
        chord: c,
        badge: `Memorize ×5 · ${c.symbol} (Rep ${activeChordRep + 1} of 5)`,
        showFirstRepCue: state.showChordFirstCue && activeChordRep === 0
      };
    }

    const c = pickNextAdaptiveFamiliarChord(pool, activeChordId);
    activeChordId = c.id;
    activeChordInv = state.chordPack === "inversions" && !c.is7th ? Math.floor(Math.random() * 3) : 0;
    return {
      chord: c,
      badge: `Familiar Chords · ${c.symbol} (${c.name})`,
      showFirstRepCue: state.showChordFirstCue && (state.chordStats[c.id]?.attempts || 0) === 0
    };
  }

  function buildSinglePieceBarCols(bar, isLookahead = false) {
    bar = rxLined(bar);
    if (bar.t && bar.b) return rxStaffBarCols(bar, isLookahead);
    return bar.cols.map((cSpec) => {
      if (cSpec.rest) return rxWithTup(rxRestCol(cSpec.dur, bar, isLookahead), cSpec, bar);
      if (cSpec.tie) return rxWithTup(rxTieCol(cSpec, bar, isLookahead), cSpec, bar);
      const items = cSpec.notes.map((tuple) => {
        const [clef, letter, oct, acc, midi, fNum] = tuple;
        return tupleToStaveNoteItem(clef, [letter, oct, acc, midi], fNum || null);
      }).sort((a, b) => a.midi - b.midi);
      const hasT = items.some(n => n.pos.clef === "treble");
      const hasB = items.some(n => n.pos.clef === "bass");
      return {
        clef: (hasT && hasB) ? "both" : (hasT ? "treble" : "bass"),
        duration: cSpec.dur || "q",
        rxTieOut: !!cSpec.tieOut,
        rxTup: cSpec.tup || null,
        rxTg: cSpec.tup ? (bar.label || "") + ":" + cSpec.tg : null,
        slurFromPrev: false,
        isLookaheadCol: isLookahead,
        pieceTip: bar.tip,
        pieceBarLabel: bar.label,
        notes: items
      };
    });
  }

  function rxMarkBar(cols, piece, i) {
    const m = rxMeterOf(piece), last = i === piece.bars.length - 1;
    cols.forEach(c => { c.rxMeter = m; c.rxFirst = i === 0; c.rxLast = last; });
    return cols;
  }
  function buildBeginnerPieceMeasure(pieceId, barIdx, forceLookahead = false) {
    const piece = BEGINNER_PIECES[pieceId] || BEGINNER_PIECES.ode_rh;
    const normIdx = barIdx % piece.bars.length;
    const bar = piece.bars[normIdx];
    const cols = rxMarkBar(buildSinglePieceBarCols(bar, false), piece, normIdx);
    const wantFlow2 = forceLookahead || state.pieceFlow === "flow2";
    if (wantFlow2 && piece.bars.length > 1 && normIdx < piece.bars.length - 1 && cols.length <= 6 && !cols[cols.length - 1].rxRest) {
      const nextBar = piece.bars[normIdx + 1];
      if (nextBar && nextBar.cols && (cols.length + nextBar.cols.length) <= 10) {
        cols[cols.length - 1].barBreakAfter = true;
        const nextCols = rxMarkBar(buildSinglePieceBarCols(nextBar, true), piece, normIdx + 1);
        return [...cols, ...nextCols];
      }
    }
    return cols;
  }

  function buildGuidedCurriculumPrompt() {
    if (rxMemOn) return rxMemPrompt();
    if (guidedStage === 5) return rxRhythmPrompt();
    if (guidedStage === 6) return rxEarPrompt();
    const spec = getCurrentGuidedSpec();
    const ksId = KEY_SIGS[spec.ks] ? spec.ks : "C";

    // Stage 2 (~3 min): Apply Your Level's Notes in Real Music (2-Hand Sight Reading, Chord Shape & Short Piece)
    if (guidedStage === 2) {
      if (guidedStageStep >= GUIDED_BOTH_WARMUP) {
        return buildBeginnerPieceMeasure(rxMusicPieceId(spec), guidedPieceBarIdx, true);
      }
      if (guidedStageStep === 2 && spec.chords && spec.chords.length > 0) {
        const cid = spec.chords[state.guidedLevel % spec.chords.length];
        const chord = CHORD_BY_ID[cid] || CHORD_BY_ID.C;
        const trebleItems = chord.rh.notes.map((t, idx) => tupleToStaveNoteItem("treble", t, chord.rh.f[idx] || null));
        const bassItem = tupleToStaveNoteItem("bass", chord.lh.notes[0], 5);
        return [{
          clef: "both",
          duration: "w",
          chordId: chord.id,
          shapeHeader: `${chord.symbol} · RH ${chord.rh.f.join("-")}`,
          bassShapeHeader: "LH 5",
          chordFullTitle: `${chord.name} (Both Hands)`,
          guidedSubCue: `Read bottom-to-top: ${chord.shapeCue}`,
          notes: [bassItem, ...trebleItems].sort((a, b) => a.midi - b.midi)
        }];
      }
      const lhPool = spec.lhIds.map(id => POS_BY_ID[id]).filter(Boolean);
      const rhPool = spec.rhIds.map(id => POS_BY_ID[id]).filter(Boolean);
      const lhPos = pickNextAdaptivePos(lhPool.length ? lhPool : [POS_BY_ID.C3]);
      const lhItem = buildSingleNoteItem(lhPos, ksId, false, null);
      const consonantIntervals = new Set([0, 3, 4, 7, 8, 9]);
      const consonantRh = rhPool.filter(rp => {
        const rItem = buildSingleNoteItem(rp, ksId, false, null);
        return rItem.midi > lhItem.midi + 2 && consonantIntervals.has(((rItem.midi - lhItem.midi) % 12 + 12) % 12);
      });
      const rhPos = pickNextAdaptivePos(consonantRh.length ? consonantRh : (rhPool.length ? rhPool : [POS_BY_ID.E4]));
      const rhItem = buildSingleNoteItem(rhPos, ksId, false, null);
      return [{
        clef: "both",
        duration: "w",
        chordMetaLabel: `Level ${spec.level} · Grand Staff Note Pair`,
        guidedSubCue: "Recognize both staves together: spot your Left Hand bass note first, then your Right Hand note.",
        notes: [lhItem, rhItem].sort((a, b) => a.midi - b.midi)
      }];
    }

    // Stage 0 (Right Hand ~3m) or Stage 1 (Left Hand ~3m)
    const isRH = guidedStage === 0;
    const rawIds = isRH ? spec.rhIds : spec.lhIds;
    const pool = rxNotePool(spec, isRH);

    // (the fixed 1/3/7/14-day refresher is replaced by FSRS review inside rxNotePool)
    if (false) {
      const dueList = getDueGuidedRefresherPositions(isRH ? "treble" : "bass");
      if (dueList.length > 0) {
        const pick = dueList[(guidedStageStep + state.guidedLevel) % dueList.length];
        const rPos = POS_BY_ID[pick.id];
        if (rPos) {
          return [{
            clef: rPos.clef,
            duration: "w",
            _refresherLvl: pick.lvlNum,
            guidedSubCue: `Quick spaced refresher from Level ${pick.lvlNum}`,
            notes: [buildSingleNoteItem(rPos, ksId, false, null)]
          }];
        }
      }
    }

    // Curriculum-Gated "Play What You Hear" Ear Check-In on step 7
    if (guidedStageStep === 7 && pool.length >= 2) {
      const earPos = pickNextAdaptivePos(pool);
      const earItem = buildSingleNoteItem(earPos, ksId, false, null);
      setTimeout(() => { if (window.__REFLEX_GEN__ === MY_BOOT_GEN) hearCurrentPrompt(); }, 160);
      return [{
        clef: earPos.clef,
        duration: "w",
        isEarPrompt: true,
        guidedSubCue: "Play What You Hear — listen to the piano tone (press P to replay, Space for hint).",
        notes: [earItem]
      }];
    }

    if (spec.style === "flow" && (guidedStageStep % 2 === 1) && pool.length >= 3) {
      const flowCols = buildFlowPhrasePrompt(pool, ksId, false);
      if (flowCols[0]) flowCols[0].guidedSubCue = spec.cue;
      return flowCols;
    }
    if (spec.style === "intervals" && (guidedStageStep % 2 === 1) && pool.length >= 3) {
      const intCols = buildIntervalPrompt(pool, ksId);
      if (intCols[0]) intCols[0].guidedSubCue = spec.cue;
      return intCols;
    }

    const pos = pickNextAdaptivePos(pool.length ? pool : [isRH ? POS_BY_ID.C4_RH : POS_BY_ID.C4_LH]);
    const singleNoteCue = rxPreviewCue(pos) || (spec.style === "flow"
      ? (isRH
          ? "Spot the nearest Treble Landmark (Middle C4, Treble G4, or Treble C5), then read 1 step or 1 skip."
          : "Spot the nearest Bass Landmark (Middle C4, Bass F3, or Bass C3), then read 1 step or 1 skip.")
      : spec.cue);
    return [{
      clef: pos.clef,
      duration: "w",
      guidedSubCue: singleNoteCue,
      notes: [buildSingleNoteItem(pos, ksId, false, null)]
    }];
  }

  function buildFamiliarChordPromptInner(isDailyChords = false) {
    if (!isDailyChords && SMOOTH_CHORD_LOOPS[state.chordPack]) {
      const loop = SMOOTH_CHORD_LOOPS[state.chordPack];
      const step = loop.steps[smoothChordStepIdx % loop.steps.length];
      activeChordId = step.baseChordId;
      const hand = isDailyChords ? rxChordHand() : state.chordHand;
      const badge = `${loop.name} · Step ${(smoothChordStepIdx % loop.steps.length) + 1} of ${loop.steps.length} (${step.symbol})`;

      if (hand === "both") {
        const bassItem = tupleToStaveNoteItem("bass", step.bassRoot, 5);
        const trebleItems = step.rh.notes.map((t, idx) => tupleToStaveNoteItem("treble", t, step.rh.f[idx] || null));
        return [{
          clef: "both",
          duration: "w",
          chordId: step.baseChordId,
          chordMetaLabel: badge,
          chordRuleCue: step.cue,
          chordFullTitle: `${step.fullTitle} (Both Hands)`,
          notes: [bassItem, ...trebleItems].sort((a, b) => a.midi - b.midi)
        }];
      }
      const isRH = hand === "rh";
      const clef = isRH ? "treble" : "bass";
      const side = isRH ? step.rh : step.lh;
      const items = side.notes.map((t, idx) => tupleToStaveNoteItem(clef, t, side.f[idx] || null)).sort((a, b) => a.midi - b.midi);
      return [{
        clef,
        duration: "w",
        chordId: step.baseChordId,
        chordMetaLabel: badge,
        chordRuleCue: step.cue,
        chordFullTitle: step.fullTitle,
        notes: items
      }];
    }

    const sel = selectNextFamiliarChordTarget(isDailyChords);
    const chord = sel.chord;
    const inv = activeChordInv;
    const invTag = inv === 1 ? " (1st Inv)" : (inv === 2 ? " (2nd Inv)" : "");
    const hand = isDailyChords ? rxChordHand() : state.chordHand;

    const getFingersForInv = (baseF, isRH, is4Note) => {
      if (is4Note || inv === 0) return baseF;
      if (inv === 1) return isRH ? [1, 2, 5] : [5, 3, 1];
      return isRH ? [1, 3, 5] : [5, 2, 1];
    };

    if (hand === "both") {
      const rhTuples = invertTupleList(chord.rh.notes, inv, "treble");
      const rhF = getFingersForInv(chord.rh.f, true, !!chord.is7th);
      const bassItem = tupleToStaveNoteItem("bass", chord.bassRoot, 5);
      const trebleItems = rhTuples.map((t, idx) => tupleToStaveNoteItem("treble", t, rhF[idx] || null));
      const allNotes = [bassItem, ...trebleItems].sort((a, b) => a.midi - b.midi);

      return [{
        clef: "both",
        duration: "w",
        chordId: chord.id,
        chordMetaLabel: sel.badge,
        chordRuleCue: sel.showFirstRepCue ? chord.shapeCue : "",
        chordFullTitle: `${chord.name}${invTag} (Both Hands)`,
        notes: allNotes
      }];
    }

    const isRH = hand === "rh";
    const clef = isRH ? "treble" : "bass";
    const handTag = isRH ? "RH" : "LH";
    const specSide = isRH ? chord.rh : chord.lh;
    const tuples = invertTupleList(specSide.notes, inv, clef);
    const fingers = getFingersForInv(specSide.f, isRH, !!chord.is7th);
    const items = tuples.map((t, idx) => tupleToStaveNoteItem(clef, t, fingers[idx] || null)).sort((a, b) => a.midi - b.midi);

    return [{
      clef,
      duration: "w",
      chordId: chord.id,
      chordMetaLabel: sel.badge,
      chordRuleCue: sel.showFirstRepCue ? chord.shapeCue : "",
      chordFullTitle: `${chord.name}${invTag}`,
      notes: items
    }];
  }

  function findRootD(clef, rootMod, minD, maxD) {
    for (let d = minD; d <= maxD; d++) {
      if (((d % 7) + 7) % 7 === rootMod) return d;
    }
    return minD;
  }

  function buildLeftHandMeasure(loopId, patternId, barIndex) {
    const loop = LH_LOOPS[loopId] || LH_LOOPS.C;
    const ks = KEY_SIGS[loop.ks] || KEY_SIGS.C;
    const bar = loop.bars[barIndex % 4];
    const rootD = findRootD("bass", bar.rootMod, -14, -8);

    const mkBeat = (d, finger, isThird = false) => {
      const pos = getStaffPos("bass", d);
      const ksAlt = ks.alter[pos.letter] || 0;
      const alt = (isThird && bar.raised3) ? ksAlt + 1 : ksAlt;
      let explicitAcc = null;
      if (alt !== ksAlt) explicitAcc = alt === 1 ? "#" : (alt === -1 ? "b" : "n");
      return {
        clef: "bass",
        duration: "q",
        slurFromPrev: false,
        barChordName: bar.chord,
        notes: [{
          pos,
          midi: pos.naturalMidi + alt,
          key: `${pos.letter.toLowerCase()}/${pos.octave}`,
          explicitAcc,
          finger,
          solved: false
        }]
      };
    };

    if (patternId === "broken") {
      return [mkBeat(rootD, 5), mkBeat(rootD + 2, 3, true), mkBeat(rootD + 4, 1), mkBeat(rootD + 2, 3, true)];
    }
    if (patternId === "alberti") {
      return [mkBeat(rootD, 5), mkBeat(rootD + 4, 1), mkBeat(rootD + 2, 3, true), mkBeat(rootD + 4, 1)];
    }
    return [mkBeat(rootD, 5), mkBeat(rootD + 4, 2), mkBeat(rootD + 7, 1), mkBeat(rootD + 4, 2)];
  }

  /* =====================================================================
     6. VEXFLOW 4.2.5 DUAL-STAVE URTEXT ENGRAVER (+ CLEAN SVG FALLBACK)
     ===================================================================== */
  function fallbackStaffY(clef, d) {
    return clef === "treble" ? 124 - (d - 2) * 7 : 184 - (d + 2) * 7;
  }

  function fallbackAccGlyph(acc, x, y, color) {
    if (acc === "#") {
      return `<g transform="translate(${x},${y})" stroke="${color}" stroke-linecap="round">
        <line x1="-2.3" y1="-8.5" x2="-2.3" y2="8.5" stroke-width="1.3"/>
        <line x1="2.3" y1="-8.5" x2="2.3" y2="8.5" stroke-width="1.3"/>
        <line x1="-5" y1="-2" x2="5" y2="-4.2" stroke-width="2.1"/>
        <line x1="-5" y1="4.2" x2="5" y2="2" stroke-width="2.1"/>
      </g>`;
    }
    if (acc === "b") {
      return `<g transform="translate(${x},${y})" stroke="${color}" fill="none" stroke-linecap="round">
        <line x1="-3" y1="-12" x2="-3" y2="5" stroke-width="1.4"/>
        <path d="M -3 -2 C 3.5 -5, 4.8 0.8, -3 5" stroke-width="1.7"/>
      </g>`;
    }
    if (acc === "n") {
      return `<g transform="translate(${x},${y})" stroke="${color}" stroke-linecap="round">
        <line x1="-2.4" y1="-8.5" x2="-2.4" y2="4" stroke-width="1.3"/>
        <line x1="2.4" y1="-4" x2="2.4" y2="8.5" stroke-width="1.3"/>
        <line x1="-2.4" y1="-2.2" x2="2.4" y2="-4" stroke-width="2"/>
        <line x1="-2.4" y1="4" x2="2.4" y2="2.2" stroke-width="2"/>
      </g>`;
    }
    return "";
  }

  /* ---- Reflex 6.0: the staff is drawn to fit its box, at any window size ---- */
  const RX_MAX_SCALE = 2.7;
  let rxLayoutKey = "", rxDrawnCols = null;
  let rxLayoutCols = 1;

  // Heights in the drawing: the treble staff's lines run from 68 to 108 and the bass staff's from 192 to 232.
  const RX_VIEW = [47, 253];   // always in view: from the top of the treble clef to a little below the bass staff
  function rxNoteY(p) { return p.clef === "treble" ? 108 - (p.d - 2) * 5 : 232 - (p.d + 10) * 5; }
  /* In a lesson the staff keeps one size and one place from the first question to the last. There is always room for the highest and the lowest note
     on two ledger lines, for a name over it, and for the fingering of a scale over the right hand and under the left. Only a lesson that asks for notes
     further out, or for a scale with a sharp or flat on nearly every note, is drawn smaller, and then all of it is. */
  const RX_LESSON_VIEW = [18, 271];
  function rxSteady() {
    const s = rxMem.s; if (rxPlaying !== "lesson" || !s) return [...RX_VIEW, 0];
    if (!s.view) {
      let [top, bottom] = RX_LESSON_VIEW, room = 0; const p = s.plan || {}, o = s.only || {}, ks = rxMemKs, rh = rxMemRhythm;
      const take = (at) => { const q = POS_BY_ID[at], y = q && rxNoteY(q); if (q) { top = Math.min(top, y - 19); bottom = Math.max(bottom, y + 19); } };
      const all = [].concat(...["back", "learn", "spot"].map(k => s[k] || []), o.queue || [], (s.exam && s.exam.queue) || []);
      all.filter(e => e.k === "card" && /^row:s/.test(e.id)).forEach(e => { room = Math.max(room, rxChordsWide(rxKey(e.id).split("|")[2].split(","), true)); });   // three new chords with a letter beside each note
      new Set([].concat(p.fresh || [], o.learn || [], all.map(e => e.id))).forEach(id => {
        if (/^(note|acc):/.test(id)) take(rxKey(id).split(":")[0]);
        else if (/^row:n/.test(id)) rxKey(id).split("|")[2].split(",").forEach(x => take(x.split(":")[0]));
        else if (/^sc:/.test(id)) room = Math.max(room, 48 + rxRowRoomNeeded(rxBuild(id, true, {})));
      });
      rxMemKs = ks; rxMemRhythm = rh; s.view = [top, bottom, room];
    }
    return s.view.slice();
  }
  function rxSpan(cols) {
    let [top, bottom] = rxSteady();
    cols.forEach(c => c.notes.forEach(n => { if (!n.pos || n.pos.id === "rx_rest") return; const y = rxNoteY(n.pos); top = Math.min(top, y - 13); bottom = Math.max(bottom, y + 13); }));
    return [top, bottom];
  }
  // the room a row takes: every head, the sharps and flats in front of it in as many columns as keep them apart, and air between
  const RX_ROW_ENDS = 30;   // the air after the clefs and after the last of them
  function rxAccCols(ds) { const at = []; ds.sort((p, q) => q - p).forEach(d => { let k = 0; while (at[k] != null && at[k] - d < 6) k++; at[k] = d; }); return at.length; }
  const rxAccRoom = (ds) => { const k = rxAccCols(ds); return k ? 1 + 12.1 * k : 0; };
  function rxRowRoomNeeded(cols) {
    return RX_ROW_ENDS + (cols.length - 1) * (cols.some(c => c.notes.length > 1) || cols.length > 6 ? 6 : 15) + cols.reduce((sum, c) => sum + (c.duration === "w" ? 18 : 13) + rxAccRoom(c.notes.filter(n => n.explicitAcc).map(n => n.pos.d)), 0);
  }
  /* The chords of a line stand in even places, the same ones on every page, each in the middle of its own together with the sharps and flats in front of it.
     So a line asked by name gives nothing away, and a chord is written under its name without anything moving. Only where three signs stand in front of one
     chord are its neighbours pushed a little, and that from the start. wide: how wide each chord is. Returns the middle of each, and how far apart the places are. */
  const RX_PLACE = 62;   // no further apart than this
  function rxLineUp(wide, room) {
    const n = wide.length, lo = -9, hi = room + 2, P = Math.min(RX_PLACE, (hi - lo) / n), even = wide.map((_, i) => (lo + hi - P * n) / 2 + P * (i + 0.5)); let at = even;
    for (let air = 6; air >= 0; air--) {
      const t = at = even.slice(), apart = (i) => (wide[i - 1] + wide[i]) / 2 + air;
      t[0] = Math.max(t[0], lo + wide[0] / 2); for (let i = 1; i < n; i++) t[i] = Math.max(t[i], t[i - 1] + apart(i));
      t[n - 1] = Math.min(t[n - 1], hi - wide[n - 1] / 2); for (let i = n - 2; i >= 0; i--) t[i] = Math.min(t[i], t[i + 1] - apart(i + 1));
      if (t[0] >= lo + wide[0] / 2 - 0.5) break;
    }
    return [at, P];
  }
  // The signs in front of a chord stand a little closer together than the engine sets them, and closer still in a line with many. What a line of chords
  // then needs beside the clef: on a phone every line there is fits at the one size of the lesson
  function rxSigns(cols) {
    const chords = !!cols[0].rxRow && cols[0].notes.length > 1, wide = (a, b) => chords ? cols.reduce((sum, c) => { const k = rxAccCols(c.notes.filter(n => n.explicitAcc).map(n => n.pos.d)); return sum + 19.2 + (k ? a + b * k : 0); }, 0) : 0;
    const close = wide(0, 12.1) + 4 * (cols.length - 1) > 204, m = window.Vex.Flow.getMusicFontStack()[0].getMetrics().accidental;
    m.accidentalSpacing = close ? 1.5 : 2; m.leftPadding = close ? 0 : 1;
    return 10 + (cols.length - 1) + (close ? wide(-1, 11.6) : wide(0, 12.1));
  }
  // a line is spread over the room it gets. Returns how far each column reaches to the left and right of where its head begins
  function rxSpreadRow(notes, room, mid, beside) {   // beside: what stands to the right of each head, on a page that teaches
    const m = notes.map((n, i) => { const t = n.getTickContext().getMetrics(); return [t.totalLeftPx || 0, Math.max(12, t.notePx || 0) + (beside ? beside[i] : 0)]; });
    if (!beside && currentCols[0].rxRow && currentCols[0].notes.length > 1) {
      const wide = m.map(([l, w]) => l + w), [at, P] = rxLineUp(wide, room), half = P / 2 - 2;
      notes.forEach((n, i) => { n.getTickContext().setX(at[i] - wide[i] / 2 + m[i][0]); });
      return Object.assign(m.map(([l], i) => {
        const c = wide[i] / 2 - l, open = Math.max(half, wide[i] / 2 + 3), side = (d) => at[i + d] == null ? 99 : Math.abs(at[i + d] - at[i]);   // c: the middle, from where the head begins
        return { shut: [Math.min(half, side(-1) / 2 - 1) - c, Math.min(half, side(1) / 2 - 1) + c], 0: Math.min(open, side(-1) - (wide[i - 1] || 0) / 2 - 1) - c, 1: Math.min(open, side(1) - (wide[i + 1] || 0) / 2 - 1) + c };
      }), { mids: at });
    }
    const gap = Math.max(4, Math.min(34, (room - m.reduce((a, [l, w]) => a + l + w, 0)) / (notes.length - 0.6))), pad = Math.max(3, Math.min(10, gap / 2 - 1)); let x = mid ? Math.max(0, (room - m.reduce((a, [l, w]) => a + l + w, 0) - gap * (notes.length - 1)) / 2 - 12) : 0;
    notes.forEach((n, i) => { n.getTickContext().setX(x + m[i][0]); x += m[i][0] + m[i][1] + gap; });
    // in a scale from memory the band stands right after the last note, as wide as for any other, so that it doesn't tell where a sharp or flat is coming
    return m.map(([l, w], i) => ({ 0: l + pad, 1: w + pad, next: i ? [m[i - 1][1] + gap - pad, w + 2 * pad] : null }));
  }
  /* A lesson's staff is as large as it can be with room for the widest thing the lesson shows, which is a row of four chords or a scale, and
     everything else is drawn at that same size: on a phone 262 of the drawing's units go across, with more width 360. A song whose chords
     need more room than that, with sharps in front of nearly every note, is shown by name on a phone (rxRowFits). */
  const RX_ROOM = [262, 360], rxRoomHere = () => RX_ROOM[(document.getElementById("vexStage").clientWidth || window.innerWidth) < 560 ? 0 : 1];
  const rxChordsWide = (chords, letters) => 48 + RX_ROW_ENDS + (chords.length - 1) * 6 + chords.reduce((sum, c) => sum + 18 + (letters ? rxLetterRoom(c) : 0) + rxAccRoom(rxWordTones(c).filter(t => t[2]).map(t => t[1] * 7 + RX_LETTERS.indexOf(t[0]))), 0);
  const rxLetterRoom = (c) => rxWordTones(c).some(t => t[2]) ? 16 : 12;   // the letters beside a chord, with or without a sharp or flat among them
  function rxRowFits(chords) { return rxChordsWide(chords) <= rxRoomHere(); }
  // the notes of a chord as a row's id writes it, C or C/1, from the bottom up
  function rxWordTones(w) { const [c, n] = w.split("/"), t = RX_CHORD[c].tones, up = (x) => [x[0], x[1] + 1, x[2], x[3] + 12]; return !n ? t : n === "1" ? [t[1], t[2], up(t[0])] : [t[2], up(t[0]), up(t[1])]; }
  // opts.closed: a whole bar or a piece, shown between its barlines. Everything else is a close-up of a page: its staff
  // runs on past the edge of the screen, and the note asked for sits in the middle.
  function rxComputeStageLayout(container, colCount, ksId, opts) {
    const boxW = Math.max(160, container.clientWidth || 780);
    const boxH = Math.max(120, container.clientHeight || 282);
    const key = [
      getEffectiveSubmode(), guidedStage, state.notesStyle, state.pieceId, state.pieceFlow,
      state.scaleKey, state.scaleHand, state.scaleOctaves, state.chordPack, state.lhPattern, ksId
    ].join("|");
    if (key !== rxLayoutKey) { rxLayoutKey = key; rxLayoutCols = 1; }
    // on a practice page the staff keeps one size while you play; in a lesson it keeps one size for everything
    const lesson = rxPlaying === "lesson" && !opts.closed && !opts.beats;
    rxLayoutCols = rxPlaying === "lesson" ? colCount || 1 : Math.max(rxLayoutCols, colCount || 1);

    const ks = KEY_SIGS[ksId] || KEY_SIGS.C, narrow = boxW < 560;
    const sharps = (ks.trebleD && ks.trebleD.length) || 0, lead = (opts.closed && !opts.beats ? 14 : 2) + 46 + sharps * 11 + (sharps ? 6 : 0) + (opts.ts ? (opts.beats ? 11 : 18) : 0);
    const body = opts.row ? opts.row : lesson ? 100 : rxLayoutCols === 1 ? (narrow ? 154 : 190) : rxLayoutCols * (narrow ? 28 : 50) + (narrow ? 16 : 36);
    const need = opts.beats ? lead + 22 + opts.beats * opts.beatW + 53 : lead + body + (opts.closed ? 14 : 0);
    const [top, bottom] = opts.span;
    const scale = Math.min(RX_MAX_SCALE, boxW / (lesson ? Math.max(need, rxSteady()[2], RX_ROOM[narrow ? 0 : 1]) : need), boxH / (bottom - top));
    // in a lesson the clefs stand in one place, whatever the question is, and the question stands in the middle
    if (lesson) return { width: Math.max(need, Math.min(500, Math.round(boxW / scale))), scale, boxW, boxH, narrow, pin: true };
    const cap = opts.closed ? Math.max(need, Math.min(880, Math.round(need * 1.35))) : Math.round(need * (rxLayoutCols === 1 ? 1.1 : 1.2));
    return { width: Math.max(need, Math.min(cap, Math.round(boxW / scale))), scale, boxW, boxH, narrow };
  }

  function rxInitStageResize() {
    const el = document.getElementById("vexStage");
    if (!el) return;
    let lastW = el.clientWidth;
    let lastH = el.clientHeight;
    let timer = null;
    const check = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
      lastW = w;
      lastH = h;
      clearTimeout(timer);
      timer = setTimeout(() => { try { renderVexFlowScore(); } catch (_) {} }, 50);
    };
    if (window.ResizeObserver) new ResizeObserver(check).observe(el);
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", () => setTimeout(check, 250));
  }

  function renderFallbackSvgScore(container, hasTrebleTarget, hasBassTarget) {
    renderFallbackSvgScoreInner(container, hasTrebleTarget, hasBassTarget);
    try {
      const svg = container.querySelector("svg"); svg.setAttribute("viewBox", "0 0 780 282"); svg.removeAttribute("width"); svg.removeAttribute("height"); svg.style.cssText = "width:100%;height:100%";
    } catch (_) {}
  }

  function renderFallbackSvgScoreInner(container, hasTrebleTarget, hasBassTarget) {
    const leftX = 36;
    const rightX = 754;
    const ks = KEY_SIGS[getCurrentKeySigId()] || KEY_SIGS.C;
    const tCol = hasTrebleTarget || (ghostNote && ghostNote.clef === "treble") ? "var(--ink)" : "var(--edge)";
    const bCol = hasBassTarget || (ghostNote && ghostNote.clef === "bass") ? "var(--ink)" : "var(--edge)";
    let svg = `<svg viewBox="0 0 780 282" xmlns="http://www.w3.org/2000/svg">`;

    for (let i = 0; i < 5; i++) {
      const ty = 68 + i * 14;
      const by = 184 + i * 14;
      svg += `<line x1="${leftX}" y1="${ty}" x2="${rightX}" y2="${ty}" stroke="${tCol}" stroke-width="1.2"/>`;
      svg += `<line x1="${leftX}" y1="${by}" x2="${rightX}" y2="${by}" stroke="${bCol}" stroke-width="1.2"/>`;
    }
    svg += `<line x1="${leftX}" y1="68" x2="${leftX}" y2="240" stroke="var(--ink)" stroke-width="1.6"/>`;
    svg += `<line x1="${rightX - 6}" y1="68" x2="${rightX - 6}" y2="240" stroke="var(--ink)" stroke-width="1.2"/>`;
    svg += `<line x1="${rightX}" y1="68" x2="${rightX}" y2="240" stroke="var(--ink)" stroke-width="3.2"/>`;

    const gx = leftX + 24;
    svg += `<path d="M ${gx - 2} 115 C ${gx - 8} 111, ${gx - 7} 101, ${gx + 1} 99 C ${gx + 12} 97, ${gx + 15} 111, ${gx + 7} 120 C ${gx - 2} 128, ${gx - 16} 121, ${gx - 15} 106 C ${gx - 14} 88, ${gx + 8} 72, ${gx + 7} 52 C ${gx + 6} 41, ${gx - 2} 41, ${gx - 3} 54 L ${gx + 2} 139 C ${gx + 3} 147, ${gx - 7} 149, ${gx - 9} 142" fill="none" stroke="${tCol}" stroke-width="2.5" stroke-linecap="round"/>`;
    const fx = leftX + 22;
    svg += `<circle cx="${fx - 5}" cy="198" r="4" fill="${bCol}"/><path d="M ${fx - 5} 198 C ${fx - 6} 187, ${fx + 4} 183, ${fx + 10} 190 C ${fx + 16} 198, ${fx + 10} 217, ${fx - 8} 234" fill="none" stroke="${bCol}" stroke-width="2.8" stroke-linecap="round"/><circle cx="${fx + 18}" cy="191" r="2.2" fill="${bCol}"/><circle cx="${fx + 18}" cy="205" r="2.2" fill="${bCol}"/>`;

    let ksOffset = 0;
    if (ks.type !== "none") {
      const glyph = ks.type === "sharp" ? "#" : "b";
      (ks.trebleD || []).forEach((d, idx) => {
        svg += fallbackAccGlyph(glyph, leftX + 56 + idx * 12, fallbackStaffY("treble", d), tCol);
      });
      (ks.bassD || []).forEach((d, idx) => {
        svg += fallbackAccGlyph(glyph, leftX + 56 + idx * 12, fallbackStaffY("bass", d), bCol);
      });
      ksOffset = (ks.trebleD || []).length * 12 + 12;
    }

    const startX = leftX + 115 + ksOffset;
    const endX = rightX - 65;
    const xs = currentCols.length === 1
      ? [Math.round((startX + endX) / 2)]
      : currentCols.map((_, i) => startX + (i * (endX - startX)) / (currentCols.length - 1));

    currentCols.forEach((col, cIdx) => {
      const x = xs[cIdx];
      if (col.barBreakAfter && cIdx < xs.length - 1) {
        const midBarX = Math.round((x + xs[cIdx + 1]) / 2);
        svg += `<line x1="${midBarX}" y1="68" x2="${midBarX}" y2="240" stroke="var(--mute)" stroke-width="1.4"/>`;
      }
      if (currentCols.length > 1 && cIdx === activeColIdx) {
        svg += `<circle cx="${x}" cy="154" r="3.4" fill="var(--ok)"/>`;
      }
      if (col.isEarPrompt && hintStage === 0 && col.notes.some(n => !n.solved)) {
        const earY = col.clef === "bass" ? 212 : 96;
        svg += `<rect x="${x - 68}" y="${earY - 18}" width="136" height="34" rx="10" fill="var(--seg)" stroke="var(--staff2)" stroke-width="1.4"/>`;
        svg += `<text x="${x}" y="${earY + 4}" text-anchor="middle" font-family="Reflex Score,Georgia,serif" font-size="13" font-weight="bold" fill="var(--blue)">♪ Listen &amp; Play</text>`;
        return;
      }
      col.notes.forEach((n) => {
        const nClef = n.pos.clef;
        const d = n.pos.d;
        const ny = fallbackStaffY(nClef, d);
        const colStroke = n.solved ? "var(--ok)" : (col.isLookaheadCol ? "var(--wait)" : (cIdx > activeColIdx && currentCols.length > 1 ? RX_WAIT : "var(--ink)"));
        if (nClef === "treble" && d <= 0) {
          for (let k = 0; k >= d; k -= 2) svg += `<line x1="${x - 13}" y1="${fallbackStaffY("treble", k)}" x2="${x + 13}" y2="${fallbackStaffY("treble", k)}" stroke="var(--ink)" stroke-width="1.4"/>`;
        } else if (nClef === "treble" && d >= 12) {
          for (let k = 12; k <= d; k += 2) svg += `<line x1="${x - 13}" y1="${fallbackStaffY("treble", k)}" x2="${x + 13}" y2="${fallbackStaffY("treble", k)}" stroke="var(--ink)" stroke-width="1.4"/>`;
        } else if (nClef === "bass" && d >= 0) {
          for (let k = 0; k <= d; k += 2) svg += `<line x1="${x - 13}" y1="${fallbackStaffY("bass", k)}" x2="${x + 13}" y2="${fallbackStaffY("bass", k)}" stroke="var(--ink)" stroke-width="1.4"/>`;
        } else if (nClef === "bass" && d <= -12) {
          for (let k = -12; k >= d; k -= 2) svg += `<line x1="${x - 13}" y1="${fallbackStaffY("bass", k)}" x2="${x + 13}" y2="${fallbackStaffY("bass", k)}" stroke="var(--ink)" stroke-width="1.4"/>`;
        }
        if (n.explicitAcc) svg += fallbackAccGlyph(n.explicitAcc, x - 20, ny, colStroke);
        const dur = col.duration || "w";
        const isHollow = dur === "w" || dur === "h";
        if (dur !== "w") {
          const stemUp = (nClef === "treble" ? d < 6 : d < -6);
          const sx = stemUp ? x + 7.2 : x - 7.2;
          const sy2 = stemUp ? ny - 36 : ny + 36;
          svg += `<line x1="${sx}" y1="${ny}" x2="${sx}" y2="${sy2}" stroke="${colStroke}" stroke-width="1.6"/>`;
        }
        if (isHollow) {
          svg += `<g transform="translate(${x},${ny}) rotate(-18)"><ellipse cx="0" cy="0" rx="8.0" ry="5.5" fill="var(--p1)" stroke="${colStroke}" stroke-width="2.1"/></g>`;
        } else {
          svg += `<g transform="translate(${x},${ny}) rotate(-18)"><ellipse cx="0" cy="0" rx="8.2" ry="5.6" fill="${colStroke}"/></g>`;
        }
        if (n.finger && col.notes.length <= 2) {
          const fy = nClef === "treble" ? Math.min(54, ny - 18) : Math.max(258, ny + 22);
          svg += `<text x="${x}" y="${fy}" text-anchor="middle" font-family="Reflex Score,Georgia,serif" font-size="12" font-weight="bold" fill="var(--ink)">${n.finger}</text>`;
        }
      });
      if (col.shapeHeader) {
        svg += `<text x="${x}" y="44" text-anchor="middle" font-family="Reflex Score,Georgia,serif" font-size="13" font-weight="bold" fill="var(--ink)">${col.shapeHeader}</text>`;
      }
    });

    svg += `</svg>`;
    container.innerHTML = svg;
  }

  // the names in styles.css, so that a staff already drawn follows from day to night
  const RX_REST = "var(--mute)", RX_INK = "var(--ink)", RX_OK = "var(--ok)", RX_BLUE = "var(--blue)", RX_NEW = "var(--new)", RX_NO = "var(--no)", RX_LINE = "var(--staff2)", RX_WAIT = "var(--wait)", RX_CLEF = "var(--clef)";
  function rxNameNote(ctx, text, x, y, color, align, size) {
    ctx.save();
    ctx.setFont("Jost", size || 13, "600");
    ctx.setFillStyle(color);
    const w = ctx.measureText(text).width;
    const put = () => { ctx.fillText(text, align === "right" ? x - w : align === "center" ? x - w / 2 : x, y + (size || 13) * 0.35); const all = ctx.svg ? ctx.svg.getElementsByTagName("text") : []; return all[all.length - 1]; };
    // the staff lines stop short of a name, so that none of them reads as part of a letter
    if (currentCols.length === 1) { const under = put(); if (under) { under.setAttribute("class", "halo"); under.setAttribute("aria-hidden", "true"); } }
    put();
    ctx.restore();
  }
  function renderVexFlowScore() {
    const container = document.getElementById("vexStage");
    if (!container || currentCols.length === 0) return;

    const rxStaffMode = currentCols.some(c => c.rxBar);
    const hasTrebleTarget = rxStaffMode || currentCols.some(c => c.notes.some(n => n.pos.clef === "treble"));
    const hasBassTarget = rxStaffMode || currentCols.some(c => c.notes.some(n => n.pos.clef === "bass"));
    updateHandBadgesUI(hasTrebleTarget, hasBassTarget);
    // a new question slides in like the next line of a page; the same one, drawn again, stays where it is

    container.innerHTML = "";
    const isUnrevealedEar = currentCols.length === 1 && currentCols[0].isEarPrompt && hintStage === 0 && currentCols[0].notes.some(n => !n.solved);
    // a chord asked for by name has its name over the staff, and is written under it as it is played
    const ask = document.getElementById("askBig"), askHtml = rxAskHtml(), named = !!currentCols[0].rxName;
    if (ask) { ask.innerHTML = askHtml; ask.classList.toggle("hidden", !askHtml); }
    const VF = (!isUnrevealedEar && window.Vex && window.Vex.Flow) ? window.Vex.Flow : null;
    if (!VF) {
      renderFallbackSvgScore(container, hasTrebleTarget, hasBassTarget);
      return;
    }

    try {
      const height = 282;
      const ksId = getCurrentKeySigId(), rxTs = rxRhythmTimeSig(), span = rxSpan(currentCols);
      const inBar = !!rxTs && !rxStaffMode && !hasBassTarget, oneStaff = inBar && rxPlaying !== "lesson";   // a rhythm needs no second staff, but in a lesson the page stays as it is
      // printed music gives a longer note more room, though not twice as much for twice as long, so that short notes don't crowd
      const lens = inBar ? rxCurRhythm.pattern.map(d => Math.pow(RX_BEATS[d] || 1, oneStaff ? 0.7 : 0.58)) : [], beats = lens.reduce((a, b) => a + b, 0), shortest = Math.min(1, ...lens);
      if (oneStaff) { span[0] = 44; span[1] = 132; }
      const pieceTs = rxStaffMode && currentCols[0].rxFirst && currentCols[0].rxMeter ? currentCols[0].rxMeter.ts : null;   // printed once, at the start
      const isRow = !!currentCols[0].rxRow, chordRoom = rxSigns(currentCols); let reach = null;
      const closed = rxStaffMode || (!(inBar && !oneStaff) && (!!rxTs || currentCols.some(c => c.pieceBarLabel !== undefined || c.barBreakAfter)));
      const layout = rxComputeStageLayout(container, rxStaffMode ? rxStaffCount(currentCols) : currentCols.length, ksId, { closed, ts: !!(rxTs || pieceTs), span, beats: oneStaff ? beats : 0, beatW: Math.max(37, 17 / shortest), row: inBar && !oneStaff ? 34 + beats * 15 / Math.pow(shortest, 0.9) : isRow || (rxPlaying === "lesson" && !closed && currentCols.length > 2) ? isRow && currentCols[0].notes.length > 1 && !rxShowing() ? chordRoom : rxRowRoomNeeded(currentCols) : 0 }), runs = !closed || oneStaff;   // runs: the staff lines go off both edges of the screen
      const width = layout.width;
      const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();

      const staveX = oneStaff ? 5 : 14, staveW = width - (closed ? 14 : 0) - staveX, drawnW = runs ? staveW + 2 * layout.boxW / layout.scale : staveW;
      const vexKs = (KEY_SIGS[ksId] || KEY_SIGS.C).vex, lines = { fill_style: RX_LINE };
      ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
      const trebleStave = new VF.Stave(staveX, 28, drawnW, lines).addClef("treble");
      const bassStave = new VF.Stave(staveX, 152, drawnW, lines).addClef("bass");
      [trebleStave, bassStave].forEach(v => { v.setDefaultLedgerLineStyle({ strokeStyle: RX_LINE, lineWidth: 1.5 }); if (runs) v.setBegBarType(VF.Barline.type.NONE); });
      if (vexKs && vexKs !== "C" && vexKs !== "Am") {
        trebleStave.addKeySignature(vexKs);
        bassStave.addKeySignature(vexKs);
      }
      if (rxTs || pieceTs) { const near = inBar ? 8 : undefined; trebleStave.addTimeSignature(rxTs || pieceTs, near); bassStave.addTimeSignature(rxTs || pieceTs, near); }

      trebleStave.setContext(ctx).draw();
      if (!oneStaff) {
        bassStave.setContext(ctx).draw();
        // a whole bar is printed with its brace; a single question is a close-up, and its lines run off both edges
        if (closed) {
          ctx.setFillStyle(RX_CLEF); ctx.setStrokeStyle(RX_CLEF);
          new VF.StaveConnector(trebleStave, bassStave).setType(VF.StaveConnector.type.BRACE).setContext(ctx).draw();
          new VF.StaveConnector(trebleStave, bassStave).setType(VF.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
          ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
        }
      }
      if (runs) container.querySelectorAll(".vf-stave path").forEach(q => q.setAttribute("d", q.getAttribute("d").replace(/^M[-\d.]+ /, "M-900 ")));
      const rxAsk = (rxAns && rxAns.kind === "study") || rxTrying() || (rxPlaying === "lesson" && rxMem.s && rxMem.s.cur && rxMem.s.cur.kind === "study") ? RX_NEW : RX_BLUE;
      ctx.setFillStyle(RX_LINE); ctx.setStrokeStyle(RX_LINE);
      if (closed && !oneStaff) new VF.StaveConnector(trebleStave, bassStave).setType(rxStaffMode && currentCols[currentCols.length - 1].rxLast ? VF.StaveConnector.type.BOLD_DOUBLE_RIGHT : VF.StaveConnector.type.SINGLE_RIGHT).setContext(ctx).draw();

      ctx.setFillStyle(RX_INK); ctx.setStrokeStyle(RX_INK);
      const rxBeamTint = (own) => own.every(c => currentCols[c].notes.every(n => n.solved)) ? own.some(c => currentCols[c].rxMiss) ? RX_NO : RX_OK : own.includes(activeColIdx) && rxAns && ["miss", "reveal", "study"].includes(rxAns.kind) ? rxAsk : own.some(c => c <= activeColIdx) ? RX_INK : RX_WAIT;
      const fingers = [];
      const buildStaveNoteForClef = (clefName, notesForClef, col, cIdx, headerText) => {
        const sortedNotes = [...notesForClef].sort((a, b) => a.midi - b.midi);
        const sn = new VF.StaveNote({
          clef: clefName,
          keys: sortedNotes.map(n => n.key),
          duration: col.duration || "w",
          auto_stem: true
        });

        if (/^(?:[whq]|8|16|32)d/.test(col.duration || "") && VF.Dot && VF.Dot.buildAndAttach) {
          try { VF.Dot.buildAndAttach([sn], { all: true }); } catch (_) {}
        }
        const rxHidden = rxColHidden(currentCols[cIdx]);
        // what is still to be played from memory keeps the room for its sharps and flats from the start, so that nothing in the line moves when they are written
        sortedNotes.forEach((n, kIdx) => {
          if (!n.explicitAcc) return;
          const sign = new VF.Accidental(n.explicitAcc); if (rxHidden && !n.solved) sign.setStyle({ fillStyle: "rgba(0,0,0,0)", strokeStyle: "rgba(0,0,0,0)" });
          sn.addModifier(sign, kIdx);
        });

        const allColSolved = sortedNotes.every(n => n.solved);
        if (allColSolved) {
          const tone = currentCols[cIdx].rxMiss ? RX_NO : RX_OK; sn.setStyle({ fillStyle: tone, strokeStyle: tone });
        } else if (cIdx > activeColIdx && currentCols.length > 1 && !col.rxRow) {
          sn.setStyle({ fillStyle: RX_WAIT, strokeStyle: RX_WAIT });
        } else {
          const tint = (rxAns && cIdx === activeColIdx && ["miss", "reveal", "study"].includes(rxAns.kind)) || rxTrying() ? rxAsk : RX_INK;   // something new is purple from the start
          sn.setStyle({ fillStyle: tint, strokeStyle: tint });
          sortedNotes.forEach((n, kIdx) => {
            if (n.solved) {
              sn.setKeyStyle(kIdx, { fillStyle: RX_OK, strokeStyle: RX_OK });
            }
          });
        }

        if (col.rxRest && !col.rxTie) sn.setStyle({ fillStyle: RX_REST, strokeStyle: RX_REST });
        if (col.rxTie) {
          const rxPrev = currentCols[cIdx - 1];
          const rxHeld = cIdx === 0 || cIdx < activeColIdx || (rxPrev && rxPrev.notes.every(n => n.solved));
          sn.setStyle(rxHeld ? { fillStyle: RX_OK, strokeStyle: RX_OK } : { fillStyle: RX_WAIT, strokeStyle: RX_WAIT });
        }
        if (rxHidden && !allColSolved) {
          const clear = { fillStyle: "rgba(0,0,0,0)", strokeStyle: "rgba(0,0,0,0)" };
          sn.setStyle(clear);
          try { sn.setLedgerLineStyle(clear); } catch (_) {}
          sortedNotes.forEach((n, kIdx) => {
            if (n.solved) sn.setKeyStyle(kIdx, { fillStyle: RX_OK, strokeStyle: RX_OK });
          });
        }

        try {
          const topJust = (VF.Annotation && VF.Annotation.VerticalJustify) ? VF.Annotation.VerticalJustify.TOP : 1;
          const botJust = (VF.Annotation && VF.Annotation.VerticalJustify) ? VF.Annotation.VerticalJustify.BOTTOM : 3;
          const fingerJust = clefName === "bass" ? botJust : topJust;
          const hasSingleFinger = sortedNotes.length === 1 && sortedNotes[0].finger;
          if (headerText) {
            const headerJust = (clefName === "bass" && hasSingleFinger) ? topJust : fingerJust;
            const chordAnn = new VF.Annotation(headerText)
              .setFont("Reflex Score", 12, "bold")
              .setVerticalJustification(headerJust);
            sn.addModifier(chordAnn, headerJust === botJust ? 0 : sortedNotes.length - 1);
          }
          if (hasSingleFinger && rxStaffMode) fingers.push({ sn, clef: clefName, finger: sortedNotes[0].finger, color: allColSolved ? RX_OK : cIdx > activeColIdx ? RX_WAIT : RX_INK });
          else if (hasSingleFinger && (!headerText || clefName === "bass")) {
            const fAnn = new VF.Annotation(String(sortedNotes[0].finger))
              .setFont("Reflex Score", 12, "bold")
              .setVerticalJustification(fingerJust);
            sn.addModifier(fAnn, 0);
          }
        } catch (_) {}
        return sn;
      };

      const beside = rxShowing() && currentCols[0].notes.length > 1 ? rxKey(rxMem.s.cur.id).split("|")[2].split(",").map(rxLetterRoom) : null;
      const noteStartX = layout.pin && currentCols.length === 1 ? Math.max(trebleStave.getNoteStartX() + 14, Math.round(width / 2) - (currentCols[0].duration === "w" ? 20 : 18)) : Math.max(trebleStave.getNoteStartX(), bassStave.getNoteStartX()) + (currentCols.length === 1 ? (layout.narrow ? 38 : 60) : layout.pin ? 4 : 10);
      trebleStave.setNoteStartX(noteStartX);
      bassStave.setNoteStartX(noteStartX);

      const availWidth = staveW - (noteStartX - staveX) - 36;
      const formatWidth = currentCols.length === 1 ? Math.min(250, availWidth * 0.52) : availWidth;
      const vexPrimaryNotes = [];
      const vexTrebleNotes = [];
      const vexBassNotes = [];

      if (rxStaffMode) {
        const rs = rxStaffTickables(VF, currentCols, (clef, notes, col, cIdx, dur) =>
          buildStaveNoteForClef(clef, notes, Object.assign({}, col, { duration: dur, rxRest: false, rxTie: false }), cIdx, null));
        rs.byCol.forEach((x, cIdx) => { vexTrebleNotes[cIdx] = x.t || null; vexBassNotes[cIdx] = x.b || null; vexPrimaryNotes[cIdx] = x.t || x.b || null; });
        const tVoiceS = new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(rs.t);
        const bVoiceS = new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(rs.b);
        new VF.Formatter().joinVoices([tVoiceS]).joinVoices([bVoiceS]).format([tVoiceS, bVoiceS], formatWidth - (rs.segs.length - 1) * RX_BAR_GAP);
        rxPartBars(rs);
        tVoiceS.draw(ctx, trebleStave);
        bVoiceS.draw(ctx, bassStave);
        rxDrawStaffExtras(VF, ctx, rs, trebleStave, bassStave, rxBeamTint);
        rxDrawFingers(ctx, fingers, 15);
      } else if (hasTrebleTarget && hasBassTarget) {
        const tTickables = [];
        const bTickables = [];
        currentCols.forEach((col, cIdx) => {
          const tNotes = col.notes.filter(n => n.pos.clef === "treble");
          const bNotes = col.notes.filter(n => n.pos.clef === "bass");
          const dur = col.duration || "w";
          const tSn = tNotes.length > 0
            ? buildStaveNoteForClef("treble", tNotes, col, cIdx, col.shapeHeader)
            : new VF.GhostNote(dur);
          const bSn = bNotes.length > 0
            ? buildStaveNoteForClef("bass", bNotes, col, cIdx, col.bassShapeHeader || (!tNotes.length ? col.shapeHeader : null))
            : new VF.GhostNote(dur);
          tTickables.push(tSn);
          bTickables.push(bSn);
          vexTrebleNotes.push(tNotes.length > 0 ? tSn : null);
          vexBassNotes.push(bNotes.length > 0 ? bSn : null);
          vexPrimaryNotes.push(tNotes.length > 0 ? tSn : bSn);
        });

        const rxTups = rxMakeTuplets(VF, currentCols, tTickables, [bTickables]);
        const tVoice = new VF.Voice({ num_beats: Math.max(4, currentCols.length), beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
        const bVoice = new VF.Voice({ num_beats: Math.max(4, currentCols.length), beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
        tVoice.addTickables(tTickables);
        bVoice.addTickables(bTickables);

        new VF.Formatter().joinVoices([tVoice]).joinVoices([bVoice]).format([tVoice, bVoice], formatWidth);
        if (isRow || (layout.pin && currentCols.length > 2)) reach = rxSpreadRow(vexPrimaryNotes, staveX + staveW - noteStartX - (layout.pin ? 18 : 24), layout.pin, beside);
        else if (layout.pin && currentCols.length === 2) vexPrimaryNotes.forEach((sn, i) => { try { sn.getTickContext().setX(width / 2 - noteStartX + (i ? 10 : -50)); } catch (_) {} });
        tVoice.draw(ctx, trebleStave);
        bVoice.draw(ctx, bassStave);
        rxDrawTuplets(ctx, rxTups);
      } else {
        const colClef = hasTrebleTarget ? "treble" : "bass";
        const targetStave = colClef === "treble" ? trebleStave : bassStave;
        currentCols.forEach((col, cIdx) => {
          const sn = buildStaveNoteForClef(colClef, col.notes, col, cIdx, col.shapeHeader || (col.barChordName && cIdx === 0 ? col.barChordName : null));
          vexPrimaryNotes.push(sn);
          if (colClef === "treble") vexTrebleNotes.push(sn);
          else vexBassNotes.push(sn);
        });

        const rxTups1 = rxMakeTuplets(VF, currentCols, vexPrimaryNotes);
        const voice = new VF.Voice({ num_beats: Math.max(4, vexPrimaryNotes.length), beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
        voice.addTickables(vexPrimaryNotes);
        const rxBeams1 = rxMakeBeams(VF, currentCols, vexPrimaryNotes);
        rxTups1.forEach(t => { if (rxBeams1.some(b => t.getNotes().every(n => b.notes.includes(n)))) t.setBracketed(false); });   // the beam already shows which notes belong together
        new VF.Formatter().joinVoices([voice]).format([voice], formatWidth);
        if (isRow || (layout.pin && currentCols.length > 2)) reach = rxSpreadRow(vexPrimaryNotes, staveX + staveW - noteStartX - (layout.pin ? 18 : 24), layout.pin, beside);
        else if (layout.pin && currentCols.length === 2) vexPrimaryNotes.forEach((sn, i) => { try { sn.getTickContext().setX(width / 2 - noteStartX + (i ? 10 : -50)); } catch (_) {} });
        if (inBar) {
          // the last note, in the next bar, stands clear of the barline
          const over = 15, room = staveW - (noteStartX - staveX) - (oneStaff ? 34 : 42) - over, unit = oneStaff ? room / beats : Math.min(room / beats, 52), from = oneStaff ? 2 : Math.max(2, (room - unit * beats) / 2 - 16); let at = 0;
          vexPrimaryNotes.forEach((sn, i) => { try { sn.getTickContext().setX(from + at * unit + (i >= lens.length ? over : 0)); } catch (_) {} at += lens[i] || 0; });
        }
        voice.draw(ctx, targetStave);
        rxBeams1.forEach(b => { try { const c = rxBeamTint(b.cols); b.beam.setStyle({ fillStyle: c, strokeStyle: c }); b.beam.setContext(ctx).draw(); } catch (_) {} });
        rxDrawTuplets(ctx, rxTups1);
      }

      if (inBar) currentCols.forEach((col, i) => {
        if (!col.rxCount || !vexPrimaryNotes[i]) return;
        const x = vexPrimaryNotes[i].getAbsoluteX() + 6, small = /^[(]/.test(col.rxCount);
        rxNameNote(ctx, col.rxCount, x, oneStaff ? 128 : 131, col.rxMiss ? RX_NO : i === activeColIdx ? rxAsk : i < activeColIdx ? RX_OK : small ? RX_WAIT : RX_INK, "center", /\d/.test(col.rxCount) ? 12 : 10.5);
      });

      // Draw engraved mid-stave barline for 2-Bar Lookahead Sight-Reading Flow
      currentCols.forEach((col, cIdx) => {
        if (!rxStaffMode && col.barBreakAfter && vexPrimaryNotes[cIdx] && vexPrimaryNotes[cIdx + 1]) {
          try {
            const x1 = vexPrimaryNotes[cIdx].getAbsoluteX() + 14;
            const x2 = vexPrimaryNotes[cIdx + 1].getAbsoluteX() - 6;
            const barX = inBar ? Math.round(x2 - 5) : Math.round((x1 + x2) / 2);
            const topY = trebleStave.getYForLine(0);
            const botY = (oneStaff ? trebleStave : bassStave).getYForLine(4);
            ctx.save();
            ctx.setStrokeStyle(RX_LINE);
            ctx.setLineWidth(1.3);
            ctx.beginPath();
            ctx.moveTo(barX, topY);
            ctx.lineTo(barX, botY);
            ctx.stroke();
            ctx.restore();
          } catch (_) {}
        }
      });

      // once the last of a line is played the band has gone on past it, or back to a place that was missed
      const over = rxPlaying === "lesson" && !rxMemRhythm && currentCols.every(c => c.notes.every(n => n.solved)), at = over ? (rxLineOver() || { miss: -1 }).miss : activeColIdx;
      if (vexPrimaryNotes.length > 1 && vexPrimaryNotes[at]) {
        try {
          const actX = vexPrimaryNotes[at].getAbsoluteX() + 6;
          let bandTop = (hasTrebleTarget ? trebleStave.getYForLine(0) : bassStave.getYForLine(0)) - 14;
          let bandBot = (hasBassTarget ? bassStave.getYForLine(4) : trebleStave.getYForLine(4)) + 14;
          if (isRow) currentCols.forEach(c => c.notes.forEach(n => { bandTop = Math.min(bandTop, rxNoteY(n.pos) - 14); bandBot = Math.max(bandBot, rxNoteY(n.pos) + 14); }));   // one height for the whole line
          if (named || rxShowing()) bandTop = RX_NAME_Y - 19;   // it takes in the name
          ctx.save();
          ctx.setFillStyle(rxAsk === RX_NEW ? "var(--band-new)" : "var(--band)");
          const gaps = [-1, 1].map(d => vexPrimaryNotes[at + d] ? Math.abs(vexPrimaryNotes[at + d].getAbsoluteX() + 6 - actX) : 99), half = Math.max(9, Math.min(16, Math.min(...gaps) - 7.5));   // it never reaches the next note
          const r = reach && reach[at], dark = rxColHidden(currentCols[at]);   // dark: still to come from memory
          if (r && dark && r.next) ctx.fillRect(vexPrimaryNotes[at - 1].getAbsoluteX() + r.next[0], bandTop, r.next[1], bandBot - bandTop);
          else if (r) { const [a, b] = dark && r.shut ? r.shut : [r[0], r[1]]; ctx.fillRect(actX - 6 - a, bandTop, a + b, bandBot - bandTop); }
          else ctx.fillRect(actX - half, bandTop, half * 2, bandBot - bandTop);
          ctx.restore();
          const bandRects = container.querySelectorAll("svg rect");
          const bandRect = bandRects[bandRects.length - 1];
          if (bandRect) { bandRect.setAttribute("rx", "9"); bandRect.setAttribute("ry", "9"); bandRect.setAttribute("stroke", "none"); }
        } catch (_) {}
      }

      if (currentCols.length === 1 && currentCols[0].chordId && rxColHidden(currentCols[0]) && vexPrimaryNotes[0]) {
        try {
          const rc = CHORD_BY_ID[currentCols[0].chordId];
          ctx.save();
          ctx.setFont(RX_SERIF, 34, "bold");
          ctx.setFillStyle(RX_INK);
          ctx.fillText(rc.symbol, vexPrimaryNotes[0].getAbsoluteX() - 8, trebleStave.getYForLine(0) - 20);
          ctx.restore();
        } catch (_) {}
      }

      rxDrawTies(VF, ctx, currentCols, vexTrebleNotes);
      currentCols.forEach((col, cIdx) => {
        if (cIdx === 0) return;
        if (!rxColHidden(col) && col.slurTrebleFromPrev && vexTrebleNotes[cIdx - 1] && vexTrebleNotes[cIdx]) {
          try {
            const curve = new VF.Curve(vexTrebleNotes[cIdx - 1], vexTrebleNotes[cIdx], {
              cps: [{ x: 0, y: -15 }, { x: 0, y: -15 }],
              y_shift: -10
            });
            ctx.save();
            ctx.setStrokeStyle("var(--staff2)");
            ctx.setFillStyle("var(--staff2)");
            curve.setContext(ctx).draw();
            ctx.restore();
          } catch (_) {}
        }
        if (!rxColHidden(col) && col.slurBassFromPrev && vexBassNotes[cIdx - 1] && vexBassNotes[cIdx]) {
          try {
            const curve = new VF.Curve(vexBassNotes[cIdx - 1], vexBassNotes[cIdx], {
              cps: [{ x: 0, y: 15 }, { x: 0, y: 15 }],
              y_shift: 10
            });
            ctx.save();
            ctx.setStrokeStyle("var(--staff2)");
            ctx.setFillStyle("var(--staff2)");
            curve.setContext(ctx).draw();
            ctx.restore();
          } catch (_) {}
        }
      });

      if (anchorGhost && vexPrimaryNotes[activeColIdx]) {
        try {
          const aStave = anchorGhost.clef === "treble" ? trebleStave : bassStave;
          const aNote = new VF.StaveNote({
            clef: anchorGhost.clef,
            keys: [anchorGhost.key],
            duration: "w",
            auto_stem: true
          });
          aNote.setStyle({ fillStyle: "rgba(184, 107, 25, 0.58)", strokeStyle: "rgba(184, 107, 25, 0.58)" });
          aNote.setStave(aStave).setContext(ctx);
          const activeAbsX = vexPrimaryNotes[activeColIdx].getAbsoluteX();
          const desiredRelX = Math.max(vexPrimaryNotes.length > 1 ? -8 : -50, (activeAbsX - aStave.getNoteStartX()) - (vexPrimaryNotes.length > 1 ? 26 : 54));
          const atc = new VF.TickContext();
          atc.addTickable(aNote).preFormat().setX(desiredRelX);
          aNote.draw();
        } catch (_) {}
      }

      // a wrong note is drawn beside a single note; beside a chord it would only be clutter, and the keys below show it
      const crowded = currentCols[activeColIdx] && ghostNote && currentCols[activeColIdx].notes.filter(n => n.pos.clef === ghostNote.clef).length > 1;
      if (ghostNote && !crowded && performance.now() < ghostNote.untilTs && vexPrimaryNotes[activeColIdx]) {
        try {
          const gStave = ghostNote.clef === "treble" ? trebleStave : bassStave;
          const gNote = new VF.StaveNote({
            clef: ghostNote.clef,
            keys: [ghostNote.key],
            duration: "w",
            auto_stem: true
          });
          if (ghostNote.explicitAcc) {
            gNote.addModifier(new VF.Accidental(ghostNote.explicitAcc), 0);
          }
          gNote.setStyle({ fillStyle: ghostNote.color, strokeStyle: ghostNote.color });
          gNote.setStave(gStave).setContext(ctx);
          const activeAbsX = vexPrimaryNotes[activeColIdx].getAbsoluteX(), two = vexPrimaryNotes.length === 2;
          const desiredRelX = Math.min(
            staveW - (noteStartX - staveX) - (two ? 14 : ghostNote.label ? 44 : 34),
            (activeAbsX - gStave.getNoteStartX()) + (two ? 28 : vexPrimaryNotes.length > 1 ? (isRow ? ghostNote.explicitAcc ? 17 : 4 : 26) : layout.narrow ? 38 : 54)
          );
          const tc = new VF.TickContext();
          tc.addTickable(gNote).preFormat().setX(Math.max(12, desiredRelX));
          gNote.draw();
          if (ghostNote.label && currentCols.length <= 2) {
            // after a given note there is little room to the right, so there the name goes above or below it
            const nm = ghostNote.label.replace(/\d+$/, ""), gx = gNote.getAbsoluteX(), gy = gNote.getYs()[0];
            if (two) rxNameNote(ctx, nm, gx + 8, gy + (gy < vexPrimaryNotes[activeColIdx].getYs()[0] ? -13 : 14), ghostNote.color, "center", 11);
            else rxNameNote(ctx, nm, gx + 20, gy, ghostNote.color, "left", 12);
          }
        } catch (_) {}
      }

      // three new chords side by side: every note with its letter to the right of it, so that the page can be looked over before it is played
      if (rxShowing() && currentCols[0].notes.length > 1) currentCols.forEach((col, i) => {
        const sn = vexPrimaryNotes[i], ys = sn.getYs(), at = ys.slice(), gap = 8.8, x = sn.getAbsoluteX() + 21 + ((sn.getMetrics && sn.getMetrics().rightDisplacedHeadPx) || 0), color = col.notes.every(n => n.solved) ? RX_OK : i === activeColIdx ? RX_NEW : RX_REST;
        for (let k = 0; k < 4; k++) for (let j = 1; j < at.length; j++) { const d = gap - (at[j - 1] - at[j]); if (d > 0) { at[j - 1] += d / 2; at[j] -= d / 2; } }
        col.notes.slice().sort((a, b) => a.midi - b.midi).forEach((n, j) => rxNameNote(ctx, rxNoteName(n), x, at[j], color, "left", 8.5));
      });
      // the answer, named on the staff beside its note
      if (rxAns && rxAns.kind !== "warm" && currentCols.length <= 2 && !rxShowing() && !(rxPlaying === "lesson" && rxMemRhythm)) {
        try {
          const cIdx = activeColIdx, col = currentCols[cIdx], done = col.notes.every(n => n.solved);
          const color = done ? RX_OK : rxAsk;
          [vexTrebleNotes[cIdx], vexBassNotes[cIdx]].forEach((sn, which) => {
            if (!sn || !sn.getYs) return;
            const mine = col.notes.filter(n => n.pos.clef === (which ? "bass" : "treble")).sort((x, y) => x.midi - y.midi), ys = sn.getYs();
            // one note is named on its left, clear of any wrong note to its right; a chord on its right, clear of its own accidentals,
            // with the names of neighbours eased apart; and a note that follows a given one, off the end without the stem
            const x = sn.getAbsoluteX();
            if (mine.length > 1) {
              const at = ys.slice(), gap = 8.8;
              for (let k = 0; k < 4; k++) for (let i = 1; i < at.length; i++) { const d = gap - (at[i - 1] - at[i]); if (d > 0) { at[i - 1] += d / 2; at[i] -= d / 2; } }
              const past = (sn.getMetrics && sn.getMetrics().rightDisplacedHeadPx) || 0;   // two notes a step apart sit side by side
              mine.forEach((n, i) => rxNameNote(ctx, rxNoteName(n), x + (col.duration === "w" ? 22 : 18) + past, at[i], color, "left", 8.5));
            } else if (currentCols.length === 2) rxNameNote(ctx, rxNoteName(mine[0]), x + 6, ys[0] + (sn.hasStem && sn.hasStem() && sn.getStemDirection() < 0 ? -14 : 14), color, "center", 11);
            else rxNameNote(ctx, rxNoteName(mine[0], currentCols.length === 1 && col.notes.length === 1), x - 8 - (mine[0].explicitAcc ? 14 : 0), ys[0], color, "right", currentCols.length === 1 ? 13 : 11);
          });
        } catch (_) {}
      }

      // frame it: everything drawn is in view, and what is asked for sits in the middle unless that would cut the clefs off
      const svg = container.querySelector("svg");
      if (svg) {
        let [top, bottom] = span, k = layout.scale;
        // a letter a hair past the edge is no reason for the whole page to move
        try { const b = svg.getBBox(); if (b.height > 0) { const over = layout.pin && isRow ? 0 : top - (b.y - 1), under = b.y + b.height + 1 - bottom; if (over > 5) top -= over; if (under > 5) bottom += under; } } catch (_) {}
        k = Math.min(k, layout.boxH / (bottom - top));
        const w = layout.boxW / k, h = layout.boxH / k, left = staveX - (oneStaff ? 4 : closed ? 14 : 1);
        const mid = layout.pin ? width / 2 : currentCols.length === 1 && !closed ? vexPrimaryNotes[0].getAbsoluteX() + 7 : closed ? (left + staveX + staveW) / 2 : (left + width) / 2;
        const lead = layout.narrow ? 6 : Math.max(6, Math.min(20, w - (staveX + staveW - left) - 4));   // air before the clef, as long as the last note still fits
        const x = Math.min(left - lead, mid - w / 2), y = (top + bottom - h) / 2;
        svg.setAttribute("viewBox", [x, y, w, h].map(v => v.toFixed(2)).join(" "));
        if (named || currentCols[0].rxTell) rxRowNames(svg, vexPrimaryNotes.map((n, i) => reach && reach.mids ? noteStartX + 12 + reach.mids[i] : n.getAbsoluteX() + 8.5), x + w);
        if (ask && askHtml) rxAskPlace(ask, container, (RX_NAME_Y - y) * k);
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.style.cssText = "width:100%;height:100%";
      }
    } catch (_) {
      container.innerHTML = "";
      renderFallbackSvgScore(container, hasTrebleTarget, hasBassTarget);
    }
  }

  function updateHandBadgesUI(rhActive, lhActive) {
    const rh = document.getElementById("badgeRH");
    const lh = document.getElementById("badgeLH");
    if (rh) rh.dataset.on = rhActive ? "1" : "";
    if (lh) lh.dataset.on = lhActive ? "1" : "";
  }

  /* =====================================================================
     7. DEAL NEXT PROMPT, SPRINT DEBRIEFS & STAGE TRANSITIONS
     ===================================================================== */
  function resetSprintMetrics() {
    notesSprintSolved = 0;
    sprintCleanCount = 0;
    sprintTotalCount = 0;
    sprintBestStreak = 0;
    sprintTimes = [];
    guidedSingleNoteTimes = [];
    sprintWeakMap = {};
  }

  function computeMedianMs(arr) {
    if (!arr || arr.length === 0) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  function formatGuidedMedianSec(ms) {
    if (ms === null || !Number.isFinite(ms)) return "—";
    const s2 = (ms / 1000).toFixed(2);
    return `${s2.endsWith("0") ? s2.slice(0, -1) : s2} s`;
  }

  function formatLocalISODate(d = new Date()) {
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const dy = String(d.getDate()).padStart(2, "0");
    return `${yr}-${mo}-${dy}`;
  }

  function getSlowestQualifiedNotes(limit = 3) {
    const byName = new Map();
    POSITIONS.forEach(p => {
      const st = state.noteStats && state.noteStats[p.id];
      if (!st || !Number.isFinite(st.avgMs)) return;
      const cleanCnt = typeof st.cleanAttempts === "number"
        ? st.cleanAttempts
        : Math.max(0, (st.attempts || 0) - (st.fsrsLapses || 0));
      if (cleanCnt < 3) return;
      const name = `${p.letter}${p.octave}`;
      const prev = byName.get(name);
      if (!prev || st.avgMs > prev.avgMs) {
        byName.set(name, { name, avgMs: st.avgMs, cleanCnt });
      }
    });
    return Array.from(byName.values())
      .sort((a, b) => b.avgMs - a.avgMs || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  function renderGuidedProgressHtml(compact = false) {
    const recent14 = Array.isArray(state.guidedHistory) ? state.guidedHistory.slice(-14) : [];
    const slowest = getSlowestQualifiedNotes(3);

    let trendInner = "";
    if (recent14.length === 0) {
      trendInner = `<div class="text-[13px] text-[#6F695E] mt-0.5">No completed Guided sessions yet — finish today's 3 blocks to track median s &amp; clean %.</div>`;
    } else {
      const first = recent14[0];
      const last = recent14[recent14.length - 1];
      const fmtS = (v) => (typeof v === "number" && Number.isFinite(v)) ? `${v.toFixed(2).replace(/0$/, "")}s` : "—";
      const summaryLine = recent14.length >= 2
        ? `Median ${fmtS(first.medianSec)} → <strong>${fmtS(last.medianSec)}</strong> · Clean ${first.cleanPct}% → <strong>${last.cleanPct}%</strong>`
        : `Lv ${last.level} · Median <strong>${fmtS(last.medianSec)}</strong> · Clean <strong>${last.cleanPct}%</strong>`;

      const bars = recent14.map((entry) => {
        const mSec = (typeof entry.medianSec === "number" && Number.isFinite(entry.medianSec)) ? entry.medianSec : 2.2;
        const hPct = Math.round(Math.max(22, Math.min(100, ((2.8 - Math.min(2.6, mSec)) / 2.2) * 100)));
        const metGoal = (entry.cleanPct >= 90) && (typeof entry.medianSec === "number" && entry.medianSec <= 1.5);
        const barColor = metGoal ? "#1B684F" : "#B56818";
        const tip = `${entry.date || ""} · Lv ${entry.level || "?"} · ${fmtS(entry.medianSec)} median · ${entry.cleanPct ?? 0}% clean (${entry.notesAnswered ?? 0} notes)`;
        return `<div class="flex-1 min-w-[8px] max-w-[18px] h-6 bg-[#E6E0D2] rounded-[3px] flex items-end overflow-hidden" title="${tip}"><div style="height:${hPct}%;background:${barColor};width:100%;border-radius:2px;"></div></div>`;
      }).join("");

      const chipTail = recent14.slice(-3).map(e => {
        const dShort = (typeof e.date === "string" && e.date.length >= 10) ? e.date.slice(5) : "Session";
        return `<span class="text-[12.5px] text-[#55514A] tabular-nums">${dShort}: ${fmtS(e.medianSec)} · ${e.cleanPct}%</span>`;
      }).join("<span class='text-[#BEB8AA] mx-1'>·</span>");

      trendInner = `
        <div class="text-[13px] text-[#55514A] tabular-nums mt-0.5">${summaryLine}</div>
        <div class="flex items-end gap-1 mt-1.5">${bars}</div>
        <div class="mt-1 leading-tight">${chipTail}</div>
      `;
    }

    const slowHtml = slowest.length === 0
      ? `<div class="text-[13px] text-[#6F695E] mt-0.5">Need 3+ clean attempts on a note to rank.</div>`
      : `<div class="flex flex-wrap gap-1 mt-1">${slowest.map(n => `<span class="px-2 py-0.5 rounded-md bg-[#FDFCF8] border border-[#E0D9C9] text-[13px] text-[#17151A] tabular-nums"><strong>${n.name}</strong> ${(n.avgMs / 1000).toFixed(2).replace(/0$/, "")}s</span>`).join("")}</div>`;

    const wrapCls = compact
      ? "rounded-xl bg-[#F4F0E6] border border-[#E0D9C9] px-3.5 py-2.5 grid gap-3 sm:grid-cols-[1.35fr_1fr] items-start"
      : "grid gap-3 sm:grid-cols-[1.35fr_1fr] items-start";

    return `
      <div class="${wrapCls}">
        <div class="min-w-0">
          <div class="font-bold text-[13.5px] text-[#17151A]">Last 14 Guided Sessions (${recent14.length}/14)</div>
          ${trendInner}
        </div>
        <div class="min-w-0 sm:border-l sm:border-[#E0D9C9] sm:pl-3">
          <div class="font-bold text-[13.5px] text-[#17151A]">Slowest Notes Right Now</div>
          ${slowHtml}
        </div>
      </div>
    `;
  }

  function refreshPracticePlanProgress() {}

  /* Daily tab: last session at a glance, with the trend over the last 14 sessions. */
  function rxRenderDailyChip() {}

  /* Focus view hides the menus so the staff can use the whole window. */
  let rxAutoFocused = false;
  function rxSetFocus() {}
  /* On a phone there is no room for menus and music at once: listening shows the music. */
  function rxAutoFocusForListening() {}

  /* Hands are on the piano, not the keyboard, so keep the screen from sleeping while listening. */
  let rxWakeLock = null;
  let rxWantAwake = false;
  async function rxKeepAwake() {
    try {
      if (!rxWantAwake || rxWakeLock || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
      rxWakeLock = await navigator.wakeLock.request("screen");
      rxWakeLock.addEventListener("release", () => { rxWakeLock = null; });
    } catch (_) {
      rxWakeLock = null;
    }
  }
  function rxAllowSleep() {
    rxWantAwake = false;
    try { if (rxWakeLock) rxWakeLock.release(); } catch (_) {}
    rxWakeLock = null;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") rxKeepAwake();
  });

  function startScaleSession() {
    const sub = getEffectiveSubmode();
    const sKey = sub === "daily_scale" ? rxScaleCfg().key : state.scaleKey;
    const sHand = sub === "daily_scale" ? rxScaleCfg().hand : state.scaleHand;
    const sDir = sub === "daily_scale" ? "updown" : state.scaleDir;
    const sOct = sub === "daily_scale" ? rxScaleCfg().oct : (sHand === "contrary" ? 1 : state.scaleOctaves);
    scaleMeasures = buildScaleMeasures(sKey, sHand, sDir, sOct);
    scaleMeasureIdx = 0;
    scaleCleanRun = true;
    scaleRunStartTs = 0;
    scaleRunNoteCount = 0;
    dealPrompt(true);
  }

  function dealPrompt(keepScaleMeasure = false) {
    if (advancingTimer) {
      clearTimeout(advancingTimer);
      advancingTimer = null;
    }
    ghostNote = null;
    anchorGhost = null;
    hadMissOnCol = false;
    measureStepTimes = [];
    promptAgainNoteIds.clear();
    promptAgainChordIds.clear();
    closeRevealBanner();
    rxAns = null;
    rxDealMark = [sprintCleanCount, sprintTotalCount];

    const sub = getEffectiveSubmode();
    const ksId = getCurrentKeySigId();
    rxPageMeter();

    if (sub === "duel" && duelState) {
      const pos = duelState.queue[duelState.step];
      currentCols = [{
        clef: pos.clef,
        duration: "w",
        notes: [buildSingleNoteItem(pos, ksId, false, null)]
      }];
      activeColIdx = 0;
    } else if (sub === "daily_guided") {
      currentCols = buildGuidedCurriculumPrompt(keepScaleMeasure);
      const firstUnsolved = currentCols.findIndex(c => c.notes.some(n => !n.solved));
      activeColIdx = firstUnsolved >= 0 ? firstUnsolved : 0;
    } else if (sub === "daily_notes") {
      const pool = getNotesPool("both");
      const pos = pickNextAdaptivePos(pool);
      currentCols = [{
        clef: pos.clef,
        duration: "w",
        notes: [buildSingleNoteItem(pos, ksId, false, null)]
      }];
      activeColIdx = 0;
    } else if (sub === "notes") {
      const pool = getNotesPool(null);
      if (state.notesStyle === "flow" && !customWeakPoolIds) {
        currentCols = buildFlowPhrasePrompt(pool, ksId, state.accidentals);
      } else if (state.notesStyle === "intervals" && !customWeakPoolIds) {
        currentCols = buildIntervalPrompt(pool, ksId);
      } else if (state.notesStyle === "twohand" && !customWeakPoolIds) {
        currentCols = buildTwoHandEasyPrompt(ksId);
      } else {
        const pos = pickNextAdaptivePos(pool);
        currentCols = [{
          clef: pos.clef,
          duration: "w",
          notes: [buildSingleNoteItem(pos, ksId, state.accidentals, null)]
        }];
      }
      activeColIdx = 0;
    } else if (sub === "scales" || sub === "daily_scale") {
      if (!keepScaleMeasure || scaleMeasures.length === 0) {
        const sKey = sub === "daily_scale" ? rxScaleCfg().key : state.scaleKey;
        const sHand = sub === "daily_scale" ? rxScaleCfg().hand : state.scaleHand;
        const sDir = sub === "daily_scale" ? "updown" : state.scaleDir;
        scaleMeasures = buildScaleMeasures(sKey, sHand, sDir, sub === "daily_scale" ? rxScaleCfg().oct : (sHand === "contrary" ? 1 : state.scaleOctaves));
        scaleMeasureIdx = 0;
        scaleCleanRun = true;
        scaleRunStartTs = 0;
        scaleRunNoteCount = 0;
      }
      currentCols = scaleMeasures[scaleMeasureIdx];
      rxTagScaleCols(currentCols);
      const firstUnsolved = currentCols.findIndex(c => c.notes.some(n => !n.solved));
      activeColIdx = firstUnsolved >= 0 ? firstUnsolved : 0;
    } else if (sub === "chords" || sub === "daily_chords") {
      currentCols = buildFamiliarChordPrompt(sub === "daily_chords");
      activeColIdx = 0;
    } else if (sub === "pieces") {
      currentCols = buildBeginnerPieceMeasure(state.pieceId, pieceBarIdx);
      activeColIdx = 0;
    } else if (sub === "lh") {
      currentCols = buildLeftHandMeasure(state.lhLoop, state.lhPattern, lhBarIdx);
      activeColIdx = 0;
    }

    while (activeColIdx < currentCols.length - 1 && currentCols[activeColIdx] && currentCols[activeColIdx].rxRest) activeColIdx++;
    rxSkipHeldBar();
    promptStartTs = performance.now();
    rxRowOpen();
    updateHudAndStrips();
    renderVexFlowScore();
    rxQuiet();
  }

  /* =====================================================================
     8. GUESS & MICROPHONE VERIFICATION LOOP + SPRINT / CHORD PROGRESSION
     ===================================================================== */
  let recentMidiHits = [];
  let lastSolvedTs = 0;
  let lastSolvedMidi = -1;
  let minRmsSinceSolve = 1.0;

  /* What to do next, in words that match the tab and whether Reflex can hear you. */
  function rxIdleText() {
    if (!rxHearing()) return sprintTotalCount ? "" : state.showTestStrip ? "Tap the keys to answer" : "Turn on the microphone, or tap the keys";
    const s = rxMem.s;
    if (rxPlaying === "lesson") return !s || !s.cur ? "" : s.cur.kind === "warm" ? "Listening for your piano" : rxAskedByName() ? (rxTrying() && !s.cur.pick.sure ? rxTryCue(s.cur.id) : rxWhy()) : "";
    return "";
  }

  function setVerdict(tone, message, pillText = null, more = "") {
    const card = document.getElementById("verdictCard");
    card.classList.remove("state-hit", "state-octave", "state-miss");
    if (tone === "hit") card.classList.add("state-hit");
    else if (tone === "octave") card.classList.add("state-octave");
    else if (tone === "miss") card.classList.add("state-miss");
    const vt = document.getElementById("verdictText");
    vt.textContent = message || "";
    vt.className = tone === "neutral" ? "say is-quiet" : "say";
    document.getElementById("sayMore").textContent = more || "";
    rxFit(vt); rxPanel();
  }
  // a line of words too long for its place is set smaller, so it never pushes the page about
  function rxFit(el) {
    el.style.fontSize = ""; if ((rxPlaying !== "lesson" && rxPlaying !== "read") || !el.textContent || el.classList.contains("is-two")) return;
    const W = el.clientWidth, w = el.scrollWidth; if (W && w > W + 1) el.style.fontSize = `${Math.max(0.62, W / w * 0.985) * parseFloat(getComputedStyle(el).fontSize)}px`;
  }

  function completeSimultaneousChordFromMic(keys) {
    rxSaw("heard", { keys: keys || currentCols[activeColIdx] && currentCols[activeColIdx].notes.map(n => n.midi), step: activeColIdx });
    const now = performance.now();
    if (advancingTimer || overlayState || !currentCols[activeColIdx]) return;
    markGuidedActivity();
    const col = currentCols[activeColIdx];
    if (rxRowOn()) rxRow.live[activeColIdx] = true;
    if (col.rxRow && keys && keys.length) col.notes.forEach(n => { const k = keys.find(m => ((m - n.midi) % 12 + 12) % 12 === 0); if (k != null) n.at = k; });
    const ksId = getCurrentKeySigId();
    const preferFlats = (KEY_SIGS[ksId] || KEY_SIGS.C).type === "flat";
    col.notes.forEach(n => { n.solved = true; });
    ghostNote = null;
    lastSolvedTs = now;
    lastSolvedMidi = col.notes[col.notes.length - 1].midi;
    minRmsSinceSolve = 1.0;
    renderVexFlowScore();
    completeCurrentColumn(now, lastSolvedMidi, preferFlats);
  }

  // Some keys went down together and they weren't the chord. A full chord with a wrong key in it is a wrong answer.
  // Fewer keys than that may be a finger finding its place, so Reflex just says what it heard and waits.
  let rxHeardNames = {};
  // a wrong key is spelled as the key signature has it; with none, with flats beside flats, and in a chord unless the chord has sharps
  function rxFlatsHere() {
    const col = currentCols[activeColIdx], type = (KEY_SIGS[getCurrentKeySigId()] || KEY_SIGS.C).type, names = col ? col.notes.map(n => rxNoteName(n)) : [];
    return type === "flat" || (type !== "sharp" && (names.some(n => /♭/.test(n)) || (names.length > 2 && !names.some(n => /♯/.test(n)))));
  }
  // what some keys make: a chord that is known by name, or else the keys one by one, spelled to suit the chord that was asked for
  function rxKeysSaid(col, keys) {
    const pc = m => ((m % 12) + 12) % 12;
    const name = m => { const n = col.notes.find(x => pc(x.midi) === pc(m)); return n ? rxNoteName(n) : rxNice(formatMidiNoteName(m, !col.notes.some(x => /♯/.test(rxNoteName(x)))).replace(/-?\d+$/, "")); };
    // a chord he knows by name is told by its name: C minor for C major is a mix-up worth seeing
    // (C♯ major where C♯ minor was asked for, D♭ major anywhere else, since that is how it is taught)
    const pcs = new Set(keys.map(pc)), same = pcs.size < 3 ? [] : Object.values(RX_CHORD).filter(c => c.tones.length === pcs.size && c.tones.every(tp => pcs.has(pc(tp[3]))) && pc(c.tones[0][3]) === pc(keys[0]));
    const asked = col.notes.map(n => rxNoteName(n)), known = same.find(c => asked.includes(c.tones[0][0] + rxAccName(c.tones[0][2]))) || same.find(c => RX_GROUP_OF["chy:" + c.id]) || same[0];
    const said = known ? known.name : [...new Set(keys.map(name))].join(" ");
    return { said, known, name };
  }
  function rxHeardChord(keys, odd, sure) {
    const col = currentCols[activeColIdx];
    if (!col || advancingTimer || overlayState || rxTakeOn) return;
    rxSaw("heard", { keys, odd, step: activeColIdx, by: sure ? "closer look" : "mic" });
    if (!sure && rxRowOn()) { if (odd.length && keys.length >= Math.min(3, col.notes.length)) rxRow.keys[activeColIdx] = { k: odd[0], at: performance.now() }; return; }   // in a row, what isn't right yet is told once the whole row has been listened to again
    const pc = m => ((m % 12) + 12) % 12, { said, known, name } = rxKeysSaid(col, keys);
    // spelled as in the chord he played: E♭ in C minor, C♯ in A major
    rxHeardNames = {}; keys.forEach(m => { const tp = known && known.tones.find(t => pc(t[3]) === pc(m)); rxHeardNames[pc(m)] = tp ? tp[0] + rxAccName(tp[2]) : name(m); });
    if (odd.length && keys.length >= Math.min(3, col.notes.length)) {
      if (rxAns && (rxAns.kind === "miss" || rxAns.kind === "reveal" || rxAns.kind === "study")) { setVerdict(rxAns.kind === "study" ? "octave" : "miss", rxAns.kind === "study" ? `That was ${said}` : document.getElementById("verdictText").textContent, null, rxAns.kind === "study" ? "The lit keys are the chord." : `You played ${said}.`); return; }
      markGuidedActivity();
      handleWrongKeys(odd, said);
      return;
    }
    // the note that belongs at the bottom was heard above another key, so this is another position whatever the third key was
    const bass = pc(col.notes[0].midi);
    if (!odd.length && col.rxBass && pc(keys[0]) !== bass && (keys.length >= col.notes.length || keys.some(m => pc(m) === bass)) && !(rxAns && rxAns.kind === "study")) {
      markGuidedActivity();
      handleWrongKeys([keys[0]], `${name(keys[0])} at the bottom`);
      return;
    }
    if (!odd.length) {
      // part of the chord: what was heard counts, and the rest can follow
      let news = 0;
      col.notes.forEach(n => { const k = keys.find(m => m === n.midi || (col.rxAnyOctave && pc(m) === pc(n.midi))); if (!n.solved && k != null) { n.solved = true; n.at = k; news++; } });
      if (!news) {
        // the right notes, but the page says which octave
        const up = col.notes[0].midi - keys[0];
        if (!rxAns && keys.length >= col.notes.length && Math.abs(up) % 12 === 0) setVerdict("octave", "Right notes, other octave", null, `Play them ${Math.abs(up) > 12 ? "two octaves" : "an octave"} ${up > 0 ? "higher" : "lower"}.`);
        return;
      }
      lastSolvedTs = performance.now();
      if (col.notes.every(n => n.solved)) { completeCurrentColumn(lastSolvedTs, col.notes[col.notes.length - 1].midi, false); return; }
      renderVexFlowScore();
      const left = col.notes.filter(n => !n.solved).length;
      setVerdict("neutral", `Heard ${col.notes.filter(n => n.solved).map(n => rxNoteName(n)).join(" and ")}. ${left === 1 ? "One more." : `${left} more.`}`, null, "");
      return;
    }
    if (!rxAns) setVerdict("neutral", `Heard ${said}`, null, "");
  }

  function handlePartialOctaveHandFromMic(solvedNote, missingHandLabel) {
    const now = performance.now();
    markGuidedActivity();
    if (solvedNote.solved) return;
    solvedNote.solved = true;
    lastSolvedTs = now;
    lastSolvedMidi = solvedNote.midi;
    renderVexFlowScore();
    setVerdict("neutral", `Heard the ${/Left/.test(missingHandLabel) ? "right" : "left"} hand. Play both together.`, null, "");
  }

  function rxWrongBass(col) {
    if (!col.rxBass || !col.notes.every(n => n.at != null)) return false;
    const low = Math.min(...col.notes.map(n => n.at));
    return ((low - col.notes[0].midi) % 12 + 12) % 12 !== 0;
  }
  // the first slip on a question: it is no longer a clean answer, and the note or chord comes round again sooner
  function rxFirstMiss(col, primaryTarget) {
    if (!hadMissOnCol) {
      hadMissOnCol = true;
      streak = 0;
      const sub = getEffectiveSubmode();
      if (sub === "scales" || sub === "daily_scale") scaleCleanRun = false;

      if ((sub === "notes" || sub === "daily_notes" || sub === "daily_guided" || sub === "pieces") && !primaryTarget.pos.ext) {
        sprintWeakMap[primaryTarget.pos.id] = (sprintWeakMap[primaryTarget.pos.id] || 0) + 1;
        remediationQueue.push({ wait: 3, posId: primaryTarget.pos.id });
        remediationQueue.push({ wait: 7, posId: primaryTarget.pos.id });
        const st = state.noteStats[primaryTarget.pos.id];
        if (st && !promptAgainNoteIds.has(primaryTarget.pos.id)) {
          promptAgainNoteIds.add(primaryTarget.pos.id);
          st.attempts++;
          fsrsReviewStat(st, 1, Date.now());
          saveState();
        }
      }

      if ((sub === "chords" || sub === "daily_chords" || sub === "daily_guided") && col.chordId) {
        const cst = state.chordStats[col.chordId];
        if (cst && !promptAgainChordIds.has(col.chordId)) {
          promptAgainChordIds.add(col.chordId);
          cst.attempts++;
          fsrsReviewStat(cst, 1, Date.now());
          saveState();
        }
        if (sub === "chords" && state.chordDrill === "spaced") {
          chordLockInQueue = { chordId: col.chordId, repsLeft: 5 };
        }
      }
    }
  }
  // a chord with the wrong keys in it: all of them are shown, the ones that don't belong in red
  function handleWrongKeys(odd, said) {
    const col = currentCols[activeColIdx];
    rxFirstMiss(col, col.notes.find(n => !n.solved) || col.notes[0]);
    if (rxMemOn && getEffectiveSubmode() === "daily_guided") rxMemWrong(odd[0], said);
    ghostNote = null;
    updateHudAndStrips();
    rxShowMiss(odd, said);
  }

  function handleDetectedPitch(midi, source) {
    if (rxTakeOn) { if (source !== "mic" && source !== "row") rxTakeKey(midi, source); return; }
    if (rxCard) { if (source !== "mic" && source !== "row") rxCardEnd(); return; }   // the card at the start of a step: a key goes on, and answers nothing
    rxSaw("heard", { key: midi, step: activeColIdx, by: source });
    if (source === "mic") {
      const rxCol = currentCols[activeColIdx];
      if (rxCol && rxCol.notes.length > 1 && midi < Math.min(...rxCol.notes.map(n => n.midi)) - 7) return;
      // the same note in both hands is settled by the octave check, which knows one hand from two
      if (rxCol && rxCol.notes.length === 2 && Math.abs(rxCol.notes[0].midi - rxCol.notes[1].midi) % 12 === 0) return;
    }
    const now = performance.now();
    if (rxSoloOn() && source !== "mic" && source !== "row") rxRow.tapped = true;
    if (source === "test" && rxMem.s && rxMem.s.cur) rxMem.s.cur.tap = true;
    markGuidedActivity();

    if (!micActive && source !== "mic") {
      playReferencePitches([midi], false);
    }

    if (overlayState) {
      if (midi === 60 || (overlayState.claimMidi && midi === overlayState.claimMidi)) {
        const fn = overlayState.onPrimary;
        hideStageOverlay();
        fn();
      }
      return;
    }

    // the page takes a moment to step to the next note of a row, and a key tapped in that moment is meant for it
    if (advancingTimer && source !== "mic" && source !== "row" && rxRowOn() && !rxRow.closing && activeColIdx < currentCols.length - 1 && currentCols[activeColIdx].notes.every(n => n.solved)) { clearTimeout(advancingTimer); advancingTimer = null; rxNextCol(); }
    if (advancingTimer || !currentCols[activeColIdx]) return;

    const col = currentCols[activeColIdx];
    const ksId = getCurrentKeySigId(), preferFlats = rxFlatsHere();
    const heardLabel = rxNice(formatMidiNoteName(midi, preferFlats));

    if (source === "midi" && col.notes.length > 1) {
      recentMidiHits = recentMidiHits.filter(h => now - h.ts < 200);
      recentMidiHits.push({ midi, ts: now });
      const heldSet = new Set(recentMidiHits.map(h => h.midi));
      if (col.notes.every(n => n.solved || heldSet.has(n.midi)) && !rxWrongBass(col)) {
        col.notes.forEach(n => { n.solved = true; });
        ghostNote = null;
        renderVexFlowScore();
        completeCurrentColumn(now, midi, preferFlats);
        return;
      }
    }

    if (source !== "mic" && source !== "row" && rxRowOn() && rxRowTap(midi, source)) return;   // tapped, or from a cable: every key is certain, and so is where they lead

    const exactTarget = col.notes.find(n => !n.solved && (n.midi === midi || (col.rxAnyOctave && ((n.midi - midi) % 12 + 12) % 12 === 0)));
    if (exactTarget) {
      if (source === "mic" && rxRowOn()) rxRow.live[activeColIdx] = true;
      exactTarget.solved = true;
      exactTarget.at = midi;
      ghostNote = null;
      lastSolvedTs = now;
      lastSolvedMidi = midi;
      minRmsSinceSolve = 1.0;

      renderVexFlowScore();

      if (col.notes.every(n => n.solved) && rxWrongBass(col)) {
        // the right three notes in the wrong order: that is a different position of the chord
        const low = col.notes.reduce((p, q) => (q.at < p.at ? q : p)), said = rxNoteName(low);
        col.notes.forEach(n => { n.solved = false; n.at = null; });
        rxFirstMiss(col, col.notes[0]);
        if (rxMemOn && getEffectiveSubmode() === "daily_guided") rxMemWrong(midi);
        updateHudAndStrips();
        rxShowMiss(null, `${said} at the bottom`);
      } else if (col.notes.every(n => n.solved)) {
        completeCurrentColumn(now, midi, preferFlats);
      } else {
        const got = col.notes.filter(n => n.solved).map(n => rxNoteName(n)), left = col.notes.length - got.length;
        setVerdict("neutral", `Heard ${got.join(" and ")}. ${left === 1 ? "One more." : `${left} more.`}`, null, "");
      }
      return;
    }

    if (col.notes.length > 1 && col.notes.some(n => n.solved && n.midi === midi)) {
      return;
    }
    if (source !== "row" && rxMemOn && activeColIdx > 0 && now - lastSolvedTs < 1500 && currentCols[activeColIdx - 1] && currentCols[activeColIdx - 1].notes.some(n => n.solved && n.midi === midi)) {
      return;
    }
    if (source === "mic" && rxRowOn()) {
      // after a slip, the next note heard clearly means you have played on. Anything else is told once the whole row has been listened to again
      const f = rxRow, next = currentCols[activeColIdx + 1];
      if (f.slip[activeColIdx] && next && next.notes.length === 1 && next.notes[0].midi === midi && col.notes.length === 1) { rxRowStep(activeColIdx, null); if (rxRowOn() && !rxRow.closing) handleDetectedPitch(midi, "mic"); return; }
      if (!f.keys[activeColIdx]) f.keys[activeColIdx] = { k: midi, at: now };
      return;
    }

    // with two notes far apart, a wrong key is judged against the one it was played beside
    const near = (n) => Math.abs(n.midi - midi), open = col.notes.filter(n => !n.solved);
    const primaryTarget = open.length ? open.reduce((a, b) => near(b) < near(a) ? b : a) : col.notes[0];

    const octaveMatch = open.find(n => n.midi % 12 === midi % 12 && !(near(n) > 12 && col.notes.some(k => near(k) <= 4)));
    if (octaveMatch && octaveMatch.midi !== midi) {
      const diff = octaveMatch.midi - midi;
      const octCount = Math.max(1, Math.round(Math.abs(diff) / 12));
      const dirWord = diff > 0 ? "higher" : "lower";
      const octLabel = octCount === 1 ? "an octave" : `${octCount} octaves`;

      const spelled = spellMidiForStaff(midi, ksId, col.clef === "both" ? octaveMatch.pos.clef : col.clef, preferFlats);
      ghostNote = {
        clef: spelled.clef,
        d: spelled.d,
        key: spelled.key,
        explicitAcc: spelled.explicitAcc,
        color: "var(--hm)",
        untilTs: now + 60000
      };
      renderVexFlowScore();
      setVerdict("octave", "Right letter, other octave", null, `Play it ${octLabel} ${dirWord}.`);
      return;
    }

    if (rxRowOn() && rxRow.open && !activeColIdx && source !== "row") { setVerdict("neutral", `Start on ${rxNoteName(col.notes[0])}`, null, ""); return; }
    rxFirstMiss(col, primaryTarget);
    if (source !== "mic" && source !== "row" && rxRowOn() && !rxRow.slip[activeColIdx]) rxRow.slip[activeColIdx] = { got: midi };

    if (rxMemOn && getEffectiveSubmode() === "daily_guided") rxMemWrong(midi);
    const spelledWrong = spellMidiForStaff(midi, ksId, col.clef === "both" ? primaryTarget.pos.clef : col.clef, preferFlats);
    ghostNote = {
      clef: spelledWrong.clef,
      d: spelledWrong.d,
      key: spelledWrong.key,
      explicitAcc: spelledWrong.explicitAcc,
      color: RX_NO,
      untilTs: now + 60000,
      label: heardLabel
    };

    const subNow = getEffectiveSubmode();
    if (!duelState && (subNow === "notes" || subNow === "daily_notes") && !primaryTarget.pos.ext) {
      const poolIds = new Set(getActiveNotesPoolIds());
      const wrongPosMatch = POSITIONS.find(p =>
        poolIds.has(p.id) && p.id !== primaryTarget.pos.id && p.clef === spelledWrong.clef && p.d === spelledWrong.d
      ) || POSITIONS.find(p =>
        poolIds.has(p.id) && p.id !== primaryTarget.pos.id && p.naturalMidi === midi
      );
      if (wrongPosMatch) {
        const pair = [primaryTarget.pos.id, wrongPosMatch.id].sort();
        const cKey = `${pair[0]}|${pair[1]}`;
        state.confusions[cKey] = (state.confusions[cKey] || 0) + 1;
        saveState();
        if (state.confusions[cKey] >= 2) {
          primaryTarget._triggerDuel = { posA: primaryTarget.pos, posB: wrongPosMatch, key: cKey };
        }
      }
    }
    if (duelState && duelState.queue.length < 10) {
      duelState.queue.push(primaryTarget.pos);
    }

    updateHudAndStrips();
    if (rxAns && rxAns.kind === "study") { renderVexFlowScore(); setVerdict("octave", `That was ${heardLabel}`, null, "The lit key is the one."); return; }
    rxShowMiss(midi, heardLabel);
  }

  function computeEvennessSuffix() {
    if (measureStepTimes.length < 3) return "";
    const intervals = [];
    for (let i = 1; i < measureStepTimes.length; i++) {
      intervals.push(measureStepTimes[i] - measureStepTimes[i - 1]);
    }
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    if (mean <= 0) return "";
    const mad = intervals.reduce((s, x) => s + Math.abs(x - mean), 0) / intervals.length;
    const evenPct = Math.max(40, Math.min(99, Math.round(100 * (1 - (mad / mean) * 0.75))));
    return `${evenPct}% even`;
  }

  function startTwinDuel(posA, posB, cKey) {
    const seq = [posA, posB, posA, posB, Math.random() < 0.5 ? posA : posB, Math.random() < 0.5 ? posB : posA];
    for (let i = seq.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    duelState = { posA, posB, key: cKey, queue: seq, step: 0 };
    dealPrompt();
    setVerdict("neutral", `You’ve mixed up ${posA.letter}${posA.octave} and ${posB.letter}${posB.octave}. Six quick ones to tell them apart.`, null, "");
  }

  function rxNextCol() {
    activeColIdx++;
    while (activeColIdx < currentCols.length - 1 && currentCols[activeColIdx].rxRest) activeColIdx++;
    hadMissOnCol = false;
    anchorGhost = null;
    closeRevealBanner();
    promptStartTs = performance.now();
    updateHudAndStrips();
    renderVexFlowScore();
    rxQuiet(); rxUndoSync();
  }
  function completeCurrentColumn(now, lastMidi, preferFlats) {
    if (rxSoloOn() && !rxRow.done && rxSoloClose(() => completeCurrentColumn(now, lastMidi, preferFlats))) return;
    const elapsedMs = Math.max(130, now - promptStartTs);
    const secStr = (elapsedMs / 1000).toFixed(2);
    const col = currentCols[activeColIdx];
    const cleanFirstTry = !hadMissOnCol && hintStage === 0;
    const sub = getEffectiveSubmode();
    let rxFeedMsg = "";

    recordSolvedMidisForDecay(col.notes.map(n => n.midi), now);
    if (sub === "scales" || sub === "daily_scale") {
      if (scaleRunNoteCount === 0) scaleRunStartTs = now;
      scaleRunNoteCount++;
    }

    measureStepTimes.push(now); rxRowMark(now, cleanFirstTry);
    if (rxRow && hintStage > 0) rxRow.shown.add(activeColIdx);
    sprintTotalCount++;
    if (cleanFirstTry) {
      sprintCleanCount++;
      streak++;
      if (streak > sprintBestStreak) sprintBestStreak = streak;
      sprintTimes.push(Math.min(4000, elapsedMs));
      if (
        sub === "daily_guided" &&
        (guidedStage === 0 || guidedStage === 1) &&
        currentCols.length === 1 &&
        col.notes.length === 1 &&
        !col.isEarPrompt
      ) {
        guidedSingleNoteTimes.push(elapsedMs);
      }
      recentTimes.push(Math.min(3500, elapsedMs));
      if (recentTimes.length > 20) recentTimes.shift();
    }

    let duelToLaunch = null;
    const reviewNowMs = Date.now();
    col.notes.forEach(n => {
      if (rxMemOn && (sub === "notes" || sub === "lh") && col.notes.length === 1 && n.midi === n.pos.naturalMidi) rxFeedMsg = rxMemNoteSeen(n.pos.id, cleanFirstTry, elapsedMs, "cold") || rxFeedMsg;
      if (n._triggerDuel) duelToLaunch = n._triggerDuel;
      const st = state.noteStats[n.pos.id];
      if (st) {
        if (cleanFirstTry) {
          st.attempts++;
          st.cleanAttempts = (st.cleanAttempts || 0) + 1;
          rxMarkClean(st);
          st.avgMs = Math.round(st.avgMs * 0.72 + Math.min(3000, elapsedMs) * 0.28);
          const noteGrade = elapsedMs <= 950 ? 4 : (elapsedMs <= 2400 ? 3 : 2);
          fsrsReviewStat(st, noteGrade, reviewNowMs);
        } else if (!promptAgainNoteIds.has(n.pos.id)) {
          promptAgainNoteIds.add(n.pos.id);
          st.attempts++;
          fsrsReviewStat(st, 1, reviewNowMs);
        }
      }
    });

    if (col.chordId && state.chordStats[col.chordId]) {
      const cst = state.chordStats[col.chordId];
      if (cleanFirstTry) {
        cst.attempts++;
        cst.cleanAttempts = (cst.cleanAttempts || 0) + 1;
        cst.avgMs = Math.round(cst.avgMs * 0.70 + Math.min(3500, elapsedMs) * 0.30);
        const chordGrade = elapsedMs <= 1150 ? 4 : (elapsedMs <= 2650 ? 3 : 2);
        fsrsReviewStat(cst, chordGrade, reviewNowMs);
      } else if (!promptAgainChordIds.has(col.chordId)) {
        promptAgainChordIds.add(col.chordId);
        cst.attempts++;
        fsrsReviewStat(cst, 1, reviewNowMs);
      }
    }
    rxChordAnswered(col, cleanFirstTry, elapsedMs);
    if (rxMemOn && sub === "chords" && col.chordId && RX_CHORD[col.chordId] && !activeChordInv) rxFeedMsg = rxMemFeed("chy:" + col.chordId, cleanFirstTry, elapsedMs, "seen") || rxFeedMsg;
    if (col._refresherLvl && cleanFirstTry && state.guidedCompleted[col._refresherLvl]) {
      state.guidedCompleted[col._refresherLvl].refreshStage = Math.min(3, (state.guidedCompleted[col._refresherLvl].refreshStage || 0) + 1);
      state.guidedCompleted[col._refresherLvl].doneAt = reviewNowMs;
    }
    saveState();

    const isLastCol = !currentCols.slice(activeColIdx + 1).some(c => !c.rxRest && !c.isLookaheadCol) && !currentCols.slice(activeColIdx + 1).some(c => !c.rxRest);
    const evennessInfo = (isLastCol && currentCols.length >= 4) ? computeEvennessSuffix() : "";
    let beatTimingInfo = "";
    const activePreset = PULSE_PRESETS[pulsePresetIdx];
    if (activePreset && activePreset.bpm > 0 && pulseCountInLeft === 0 && lastPulseTickTs > 0 && currentCols.length > 1) {
      const beatPeriodMs = 60000 / activePreset.bpm;
      const distFromTick = (now - lastPulseTickTs) % beatPeriodMs;
      const signedErr = distFromTick > beatPeriodMs / 2 ? distFromTick - beatPeriodMs : distFromTick;
      if (Math.abs(signedErr) <= Math.max(115, beatPeriodMs * 0.16)) beatTimingInfo = "on the beat";
      else beatTimingInfo = signedErr < 0 ? "a little early" : "a little late";
    }
    if (isLastCol && rxRowOn() && !rxRow.done) { rxRowClose(); return; }
    if (rxMemOn && sub === "daily_guided" && isLastCol) {
      // the lesson: grade it now, leave the result on view for a moment, then ask the next one
      const second = rxRow && rxRow.solo && rxRow.shut ? Math.min(400, performance.now() - rxRow.shut) : 0, hold = Math.max(380, rxMemClose() - second);
      updateHudAndStrips();
      renderVexFlowScore();
      advancingTimer = setTimeout(() => { advancingTimer = null; rxMemNext(); }, hold);
      return;
    }
    if (rxPlaying === "lesson") {
      // part of the way through a scale or a rhythm: the note turns green and that is enough
      if (!(rxAns && rxAns.kind === "study")) { rxAns = null; setVerdict("neutral", "", null, ""); }
    } else {
      rxAns = { kind: cleanFirstTry ? "right" : "missed" };
      const extra = [col.notes.length === 1 || col.chordId ? `${(elapsedMs / 1000).toFixed(1)} s` : "", beatTimingInfo, evennessInfo, rxFeedMsg].filter(Boolean);
      setVerdict("hit", col.chordFullTitle || col.notes.map(n => rxNoteName(n, col.notes.length === 1)).join(" "), null, extra.join(", "));
    }

    updateHudAndStrips();

    // 2-Bar Lookahead Slide: when finishing Bar N (before the mid-stave barline), slide Bar N+1 left and deal Bar N+2 on the right!
    if (col.barBreakAfter && !isLastCol) {
      if (sub === "pieces" && state.pieceFlow === "flow2") {
        advancingTimer = setTimeout(() => {
          advancingTimer = null;
          pieceBarIdx++;
          dealPrompt();
        }, 210);
        return;
      }
      if (sub === "daily_guided" && guidedStage === 2 && guidedStageStep >= GUIDED_BOTH_WARMUP) {
        advancingTimer = setTimeout(() => {
          advancingTimer = null;
          guidedPieceBarIdx++;
          dealPrompt();
        }, 210);
        return;
      }
    }

    if (!isLastCol) {
      advancingTimer = setTimeout(() => { advancingTimer = null; rxNextCol(); }, (sub === "scales" || sub === "daily_scale" || (rxPlaying === "lesson" && currentCols.length > 3)) ? 90 : 165);
      return;
    }

    if (duelToLaunch && !duelState) {
      advancingTimer = setTimeout(() => {
        advancingTimer = null;
        startTwinDuel(duelToLaunch.posA, duelToLaunch.posB, duelToLaunch.key);
      }, 270);
      return;
    }

    advancingTimer = setTimeout(() => {
      advancingTimer = null;
      advanceAfterMeasureComplete();
    }, rxAns && rxAns.kind === "missed" ? 800 : 420);
  }

  function checkAutoUnlockNotes() {
    if (state.notesPreset !== "ladder") return false;
    const unlocked = UNLOCK_LADDER.slice(0, state.unlockedCount);
    const ready = unlocked.every(id => state.noteStats[id].mastery >= 80 && state.noteStats[id].attempts >= 2);
    if (ready && state.unlockedCount < UNLOCK_LADDER.length) {
      state.unlockedCount++;
      saveState();
      return true;
    }
    return false;
  }

  function formatDebriefBadges() {
    const acc = sprintTotalCount > 0 ? Math.round((sprintCleanCount / sprintTotalCount) * 100) : 100;
    let medSec = "—";
    if (sprintTimes.length > 0) {
      const sorted = [...sprintTimes].sort((a, b) => a - b);
      medSec = `${(sorted[Math.floor(sorted.length / 2)] / 1000).toFixed(2)}s`;
    }
    const weakIds = Object.entries(sprintWeakMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(e => e[0]);
    return { acc, medSec, bestStreak: sprintBestStreak, weakIds };
  }

  function advanceAfterMeasureComplete() {
    const sub = getEffectiveSubmode();

    if (sub === "duel" && duelState) {
      duelState.step++;
      if (duelState.step >= duelState.queue.length) {
        state.confusions[duelState.key] = 0;
        saveState();
        duelState = null;
        rxNextSay = "Good. Back to the set.";
      }
      dealPrompt();
      return;
    }

    if (sub === "daily_guided") {
      const gSpec = getCurrentGuidedSpec();
      const minsSplit = getGuidedStageMinsSplit(rxLessonMins());
      const targetSecs = minsSplit.map(m => m * 60);

      if (rxMemOn) { rxMemClose(); return; }
      if (guidedStage === 5) { rxRhythmBarDone(); return; }
      if (guidedStage === 6) { rxEarDone(); return; }

      if (guidedStage === 0 || guidedStage === 1) {
        rxNotesPromptDone();
        guidedStageStep++;
        saveState();
        if (rxPartFinished()) { rxNextPart(); return; }
        dealPrompt();
        return;
      }

      if (guidedStage === 2) {
        if (guidedStageStep < GUIDED_BOTH_WARMUP) {
          if (rxPromptClean()) rxNoteWork("duo");
          guidedStageStep++;
          guidedPieceBarIdx = 0;
          dealPrompt();
          return;
        }
        const mp = BEGINNER_PIECES[rxMusicPieceId(gSpec)] || BEGINNER_PIECES.ode_rh;
        if (guidedPieceBarIdx < mp.bars.length - 1) {
          guidedPieceBarIdx++;
          dealPrompt();
          return;
        }
        const rxHm = rxHandsAdvance();
        if (rxHm) { guidedPieceBarIdx = 0; dealPrompt(); setVerdict("hit", rxHm, ""); return; }
        if (guidedPiecePass < 1 && guidedStageSec[2] < targetSecs[2] * 0.7) {
          guidedPiecePass++;
          guidedPieceBarIdx = 0;
          setVerdict("hit", `First pass of ${mp.name} complete — read through once more smoothly.`, "Pass 2 of 2");
          dealPrompt();
          return;
        }
        rxFinishLesson();
        return;
      }
    }

    if (activeMode === "daily") {
      rxAdvanceDailyPart();
      return;
    }

    if (sub === "notes") {
      const inc = state.notesStyle === "flow" ? 4 : 1;
      notesSprintSolved += inc;
      const unlockedNew = checkAutoUnlockNotes();
      if (unlockedNew) {
        rxNextSay = `One more note added: ${state.unlockedCount} of 34 in play`;
      }

      const sprintLimit = customWeakPoolIds ? 15 : state.notesSprintGoal;
      if (sprintLimit > 0 && notesSprintSolved >= sprintLimit) {
        const stats = formatDebriefBadges();
        showStageOverlay(
          "",
          `${sprintLimit} notes done`,
          stats.weakIds.length > 0 ? "" : "Every one right the first time.",
          () => {
            customWeakPoolIds = null;
            resetSprintMetrics();
            dealPrompt();
          },
          stats.weakIds.length > 0 ? "Practice the ones you missed" : null,
          stats.weakIds.length > 0 ? () => {
            customWeakPoolIds = stats.weakIds;
            resetSprintMetrics();
            dealPrompt();
          } : null,
          [[`${stats.acc}%`, "clean"], [stats.medSec.replace(/(\d)s$/, "$1 s"), "a note"], [stats.bestStreak, "in a row"]],
          stats.weakIds.length > 0 ? rxTagLists([["Missed", stats.weakIds.map(id => "note:" + id), "is-no"]]) : null
        );
        document.getElementById("ovPrimaryBtn").textContent = state.notesSprintGoal ? `Another ${state.notesSprintGoal}` : "Again";
        return;
      }
      dealPrompt();
      return;
    }

    if (sub === "scales") {
      if (scaleMeasureIdx < scaleMeasures.length - 1) {
        scaleMeasureIdx++;
        dealPrompt(true);
        return;
      }
      const st = state.scaleStats[state.scaleKey];
      const boost = scaleCleanRun ? 35 : 18;
      const hKey = state.scaleHand === "contrary" ? "contrary" : (state.scaleHand === "both" ? "both" : (state.scaleHand === "rh" ? "rh" : "lh"));
      st[hKey] = Math.min(100, (st[hKey] || 0) + boost);

      let runBpmBadge = null;
      if (scaleCleanRun && scaleRunNoteCount >= 5 && scaleRunStartTs > 0) {
        const spanSec = (performance.now() - scaleRunStartTs) / 1000;
        if (spanSec > 0.8) {
          const bpm = Math.max(24, Math.min(220, Math.round(((scaleRunNoteCount - 1) / spanSec) * 60)));
          const isNewBest = bpm > (st.bestBpm || 0);
          if (isNewBest) st.bestBpm = bpm;
          runBpmBadge = isNewBest ? [[bpm, "notes a minute, your best"]] : [[bpm, "notes a minute"], [st.bestBpm, "your best"]];
        }
      }
      saveState();
      updateHudAndStrips();

      const curIdx = SCALE_ORDER.indexOf(state.scaleKey);
      const nextKey = SCALE_ORDER[(curIdx + 1) % SCALE_ORDER.length];
      showStageOverlay(
        "",
        scaleCleanRun ? "Clean run" : "Done, with a few slips",
        `${rxTidy(SCALE_SPECS[state.scaleKey].name)}, ${RX_HAND_WORD[state.scaleHand]}`,
        () => {
          state.scaleKey = nextKey;
          document.getElementById("scaleSelect").value = nextKey;
          saveState();
          startScaleSession();
        },
        "Play it again",
        () => startScaleSession(),
        runBpmBadge
      );
      document.getElementById("ovPrimaryBtn").textContent = `Next: ${rxTidy(SCALE_SPECS[nextKey].name)}`;
      return;
    }

    if (sub === "chords") {
      if (SMOOTH_CHORD_LOOPS[state.chordPack]) {
        smoothChordStepIdx++;
        dealPrompt();
        return;
      }
      if (CHORD_PROGRESSIONS[state.chordPack]) {
        chordProgIdx++;
        dealPrompt();
        return;
      }
      if (chordLockInQueue && chordLockInQueue.repsLeft > 0) {
        chordLockInQueue.repsLeft--;
        if (chordLockInQueue.repsLeft <= 0) chordLockInQueue = null;
        dealPrompt();
        return;
      }
      if (state.chordDrill === "rep5") {
        activeChordRep++;
        if (activeChordRep >= 5) {
          activeChordRep = 0;
          const pool = getChordPoolForPack(state.chordPack);
          activeChordId = pickNextAdaptiveFamiliarChord(pool, activeChordId).id;
        }
        dealPrompt();
        return;
      }
      if (state.chordDrill === "pin") {
        activeChordRep++;
        dealPrompt();
        return;
      }
      if (state.chordDrill === "pingpong") {
        activeChordRep++;
        if (activeChordRep >= 8) {
          activeChordRep = 0;
          state.pingPongIdx = (state.pingPongIdx + 1) % PING_PONG_PAIRS.length;
          saveState();
        }
        dealPrompt();
        return;
      }
      dealPrompt();
      return;
    }

    if (sub === "pieces") {
      const piece = BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh;
      if (state.pieceFlow === "loop1") {
        dealPrompt();
        return;
      }
      if (pieceBarIdx < piece.bars.length - 1) {
        pieceBarIdx++;
        dealPrompt();
        return;
      }
      const pKeys = Object.keys(BEGINNER_PIECES);
      const nextPKey = pKeys[(pKeys.indexOf(state.pieceId) + 1) % pKeys.length];
      showStageOverlay(
        "",
        "You played it all",
        `${rxPieceName(state.pieceId)}, ${piece.bars.length} bars`,
        () => {
          pieceBarIdx = 0;
          dealPrompt();
        },
        `Next: ${rxPieceName(nextPKey)}`,
        () => {
          state.pieceId = nextPKey;
          pieceBarIdx = 0;
          document.getElementById("pieceSelect").value = nextPKey;
          saveState();
          dealPrompt();
        }
      );
      document.getElementById("ovPrimaryBtn").textContent = "Play it again";
      return;
    }

    if (sub === "lh") {
      lhBarIdx = (lhBarIdx + 1) % 4;
      dealPrompt();
      return;
    }

    dealPrompt();
  }

  /* =====================================================================
     9. TWO-STAGE NON-SPOILER LANDMARK HINT & CLEAN REVEAL (SPACEBAR)
     ===================================================================== */
  function closeRevealBanner() {
    revealOpen = false;
    hintStage = 0;
    anchorGhost = null;
    rxAns = rxAns && rxAns.kind === "study" ? rxAns : null;   // something new keeps its answer on view all the way through
  }

  function toggleManualReveal() {
    const col = currentCols[activeColIdx];
    if (!col || overlayState || advancingTimer || rxTakeOn) return;
    if (rxAns && rxAns.kind === "study") return;
    if (rxQuizzing()) { rxQuizNo(true); return; }
    if (rxMemRhythm && rxPlaying === "lesson") { hearCurrentPrompt(); return; }
    const again = !!(rxAns && (rxAns.kind === "reveal" || rxAns.kind === "miss"));
    const target = col.notes.find(n => !n.solved) || col.notes[0];
    if (hintStage === 0) {
      streak = 0;
      if (!target.pos.ext && state.noteStats[target.pos.id]) {
        sprintWeakMap[target.pos.id] = (sprintWeakMap[target.pos.id] || 0) + 1;
        remediationQueue.push({ wait: 3, posId: target.pos.id });
        remediationQueue.push({ wait: 6, posId: target.pos.id });
      }
      if (col.chordId && state.chordDrill === "spaced") chordLockInQueue = { chordId: col.chordId, repsLeft: 5 };
    }
    hintStage = 1;
    rxAns = { kind: "reveal", all: again, heard: rxAns && rxAns.heard };
    const [say, more] = rxAnswerNow();
    if (rxTrying()) updateHudAndStrips();
    renderVexFlowScore();
    setVerdict("show", say, null, more);
  }
  // the answer to whatever is being asked now, in words
  function rxAnswerNow() {
    const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur;
    if (c) return rxAnswerText(c.id, currentCols, activeColIdx, c.pick);
    const col = currentCols[activeColIdx], notes = col.notes.filter(n => !n.solved);
    const names = [...new Set((notes.length ? notes : col.notes).map(n => rxNoteName(n, col.notes.length === 1)))];
    const fg = (notes.length ? notes : col.notes).map(n => n.finger || n.fg).filter(Boolean);
    return [names.join(" "), fg.length ? `finger${fg.length > 1 ? "s" : ""} ${fg.join(" ")}` : ""];
  }
  function rxShowMiss(midi, heardLabel) {
    if (rxQuizzing()) { rxQuizNo(false); return; }
    rxAns = { kind: "miss", heard: midi, all: !!(rxAns && rxAns.all && rxAns.kind !== "study") };
    const [say] = rxAnswerNow();
    if (rxTrying()) updateHudAndStrips();
    renderVexFlowScore();
    setVerdict("miss", `That’s ${say}`, null, `You played ${heardLabel}. Now play the ${rxTrying() ? "purple" : "blue"} key${currentCols[activeColIdx].notes.length > 1 ? "s" : ""}.`);
    rxUndoSync();
  }

  /* =====================================================================
     10. THE PIANO YOU HEAR, AND THE MICROPHONE
     ===================================================================== */
  const MIC_SENS_PRESETS = [
    { label: "High", minGate: 0.0013, mult: 2.00, yinThresh: 0.25, minClarity: 0.61, tickPct: 14 },
    { label: "Medium", minGate: 0.0030, mult: 2.30, yinThresh: 0.21, minClarity: 0.67, tickPct: 24 },
    { label: "Low", minGate: 0.0065, mult: 2.65, yinThresh: 0.17, minClarity: 0.74, tickPct: 36 }
  ];

  // Gentle Optional Woodblock Tempo Pulse (high-pitched soft wooden tick above 1.9 kHz so it never interferes with piano pitch fundamentals)
  /* ---------- the beat ----------
     Every click is set on the sound clock a little ahead of its time, so it falls where it should however busy the page is with listening, and
     what the page shows of it lights up as it sounds. The sound is a brush on a snare, which has no pitch that could be taken for a key. */
  const rxBeat = { at: 0, n: 0, tick: 0, q: [], live: false, noise: null };
  const rxBeatNow = () => rxBeat.live ? audioCtx.currentTime : performance.now() / 1000;
  function rxBeatSound(at, one) {
    const ctx = audioCtx, B = rxBeat;
    if (!B.noise || B.noise.sampleRate !== ctx.sampleRate) { B.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.12), ctx.sampleRate); const x = B.noise.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), g = ctx.createGain(), loud = one ? 0.34 : 0.17, len = one ? 0.085 : 0.05;
    src.buffer = B.noise; band.type = "bandpass"; band.frequency.value = one ? 4600 : 6400; band.Q.value = 0.8; high.type = "highpass"; high.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(band); band.connect(high); high.connect(g); g.connect(ctx.destination); src.start(at); src.stop(at + len + 0.02);
  }
  function rxBeatPump() {
    const B = rxBeat, bar = rxCountIn(); if (!B.tick) return;
    if (!B.live && audioCtx && audioCtx.state === "running") { const left = B.at - rxBeatNow(); B.live = true; B.at = audioCtx.currentTime + Math.max(0.06, left); B.q = []; }
    const now = rxBeatNow();
    if (B.at < now - 0.25) { const missed = Math.ceil((now - B.at) / B.tick); B.n += missed; B.at += missed * B.tick; }   // the page was asleep
    while (B.at < now + 0.14) { if (B.live) rxBeatSound(B.at, B.n < bar ? B.n === 0 : (B.n - bar) % rxAccentEvery() === 0); B.q.push([B.n++, B.at]); B.at += B.tick; }
    while (B.q.length && B.q[0][1] <= now + 0.004) { const [n, at] = B.q.shift(); rxBeatTick(n, performance.now() - (now - at) * 1000); }
  }
  // a click has sounded: the first bar counts in
  function rxBeatTick(n, ts) {
    const bar = rxCountIn(), preset = PULSE_PRESETS[pulsePresetIdx], lbl = document.getElementById("pulseBtnLabel"), dot = document.getElementById("pulseBeatDot"), k = n - bar;
    lastPulseTickTs = ts; pulseCountInLeft = Math.max(0, bar - n - 1); if (k >= 0) pulseBeatCounter = k + 1;
    if (lbl) lbl.textContent = k < 0 ? "Counting in" : preset.label;
    rxBeatShow(k < 0 ? n : k, k < 0);
    if (dot) { dot.classList.remove("beat-flash", "beat-accent"); void dot.offsetWidth; dot.classList.add((k < 0 ? n : k) % rxAccentEvery() === 0 ? "beat-accent" : "beat-flash"); setTimeout(() => dot.classList.remove("beat-flash", "beat-accent"), 120); }
  }

  function cycleTempoPulse() {
    pulsePresetIdx = (pulsePresetIdx + 1) % PULSE_PRESETS.length;
    if (pulseTimerId) { clearInterval(pulseTimerId); pulseTimerId = null; }
    const preset = PULSE_PRESETS[pulsePresetIdx], lbl = document.getElementById("pulseBtnLabel"), btn = document.getElementById("pulseBtn"), dot = document.getElementById("pulseBeatDot");
    if (btn) btn.classList.toggle("active-dark", preset.bpm > 0);
    if (preset.bpm <= 0) {
      pulseCountInLeft = 0; lastPulseTickTs = 0; rxBeat.tick = 0; rxBeat.q = [];
      if (lbl) lbl.textContent = preset.label;
      if (dot) dot.classList.remove("beat-flash", "beat-accent");
      return;
    }
    ensureAudioContext();
    pulseCountInLeft = rxCountIn(); pulseBeatCounter = 0;
    rxBeat.live = !!(audioCtx && audioCtx.state === "running");
    Object.assign(rxBeat, { tick: 60 / preset.bpm / (rxCompound ? 2 : 1), n: 0, q: [], at: rxBeatNow() + 0.1 });
    pulseTimerId = setInterval(rxBeatPump, 25);
  }

  const MIC_PROFILE_MODS = {
    room:    { gateMult: 1.0,  clarityAdd: 0.00 },
    digital: { gateMult: 0.90, clarityAdd: 0.03 },
    quiet:   { gateMult: 0.72, clarityAdd: -0.03 },
    noisy:   { gateMult: 1.55, clarityAdd: 0.05 }
  };

  let micSensIdx = 0;
  let selectedMicDeviceId = "";
  let audioCtx = null;
  let micActive = false;
  let micStream = null;
  let micSourceNode = null;
  let micAnalyser = null;
  let micWorkletNode = null;
  let micZeroGainNode = null;
  let micFloatBuf = null;
  let micFreqDbBuf = null;

  let workletRingBuf = new Float32Array(8192);
  let workletWritePos = 0;
  let workletSamplesReady = 0;
  let workletLoadedOnCtx = false;

  let ambientRms = 0.0018;
  let prevRms = 0;
  let voteMidi = -1;
  let voteFrames = 0;
  let chordVoteFrames = 0;
  let partialHighFrames = 0;
  let partialLowFrames = 0;
  let lastAcceptedMidi = -1;
  let lastAcceptedTs = 0;
  let ignoreMicUntilTs = 0;

  let latestWorkletPitch = null;

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // Concert-grand voicing: soft warm bass & inner voices, singing top melody note, subtle natural roll
  function voicePianoNotes(midis, baseVel = 0.72) {
    const sorted = [...midis].sort((a, b) => a - b);
    return sorted.map((midi, idx) => {
      const isTop = idx === sorted.length - 1;
      const isBass = idx === 0 && sorted.length > 1 && midi < 58;
      let vel = baseVel;
      if (sorted.length > 1) {
        vel = isTop ? Math.min(0.86, baseVel + 0.08) : (isBass ? Math.max(0.48, baseVel - 0.14) : Math.max(0.44, baseVel - 0.19));
      }
      const rollSec = sorted.length > 1 ? idx * 0.011 : 0;
      return { midi, noteName: formatMidiNoteName(midi, false), vel, rollSec };
    });
  }

  function colDurationToSeconds(durCode, isMultiCol) {
    if (!isMultiCol) return 1.35;
    if (durCode === "w") return 1.15;
    if (durCode === "h") return 0.72;
    if (durCode === "8" || durCode === "16") return 0.25;
    return 0.42;
  }

  /* The piano you hear. Real recorded notes of a concert grand (the Salamander Grand Piano), one for every three keys,
     kept with the app: Listen sounds like a piano from the first press, with or without a connection. */
  const rxSound = { clips: new Map(), loading: null, out: null };
  function rxSoundLoad() {
    if (rxSound.loading) return rxSound.loading;
    rxSound.loading = (async () => {
      const res = await fetch("piano.bin");
      if (!res.ok) throw new Error(String(res.status));
      const all = await res.arrayBuffer(), dv = new DataView(all), n = dv.getUint32(0, true);
      // a context that never plays can read the clips before anything on the page has been touched
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, reader = new Off(2, 1, 44100);
      let at = 4; const jobs = [];
      for (let i = 0; i < n; i++) {
        const key = dv.getUint32(at, true), len = dv.getUint32(at + 4, true), part = all.slice(at + 8, at + 8 + len); at += 8 + len;
        jobs.push(new Promise((ok, no) => { const p = reader.decodeAudioData(part, ok, no); if (p && p.catch) p.catch(no); }).then(buf => {
          const x = buf.getChannelData(0); let top = 0; for (let j = 0; j < Math.min(x.length, 22050); j++) top = Math.max(top, Math.abs(x[j]));
          let a = 0; while (a < x.length && Math.abs(x[a]) < top * 0.02) a++;     // past the silence at the head of the file
          let e = 0; const m = Math.min(x.length, a + 13230); for (let j = a; j < m; j++) e += x[j] * x[j];
          rxSound.clips.set(key, { buf, from: Math.max(0, a / buf.sampleRate - 0.002), even: Math.min(12, 0.08 / Math.max(0.002, Math.sqrt(e / Math.max(1, m - a)))) });
        }));
      }
      await Promise.all(jobs);
      return true;
    })().catch(() => { rxSound.loading = null; rxSound.clips.clear(); return false; });
    return rxSound.loading;
  }
  function rxSoundOut(ctx) {
    if (rxSound.out && rxSound.out.context === ctx) return rxSound.out;
    const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
    limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.16;
    // a short, soft room, so that notes don't end in nothing
    const n = Math.round(ctx.sampleRate * 0.7), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += 0.22 * ((Math.random() * 2 - 1) - low); x[i] = low * Math.exp(-6.5 * i / n) * Math.min(1, i / 260); } }
    room.buffer = ir; wet.gain.value = 0.16;
    out.connect(limit); out.connect(room); room.connect(wet); wet.connect(limit); limit.connect(ctx.destination);
    rxSound.out = out;
    return out;
  }
  // whatever Reflex is playing fades out at once, and listening starts again
  function rxSoundStop() {
    const out = rxSound.out; if (!out) return;
    try { out.gain.setTargetAtTime(0, out.context.currentTime, 0.03); setTimeout(() => { try { out.disconnect(); } catch (_) {} }, 400); } catch (_) {}
    if (rxSound.busy > performance.now()) ignoreMicUntilTs = Math.min(ignoreMicUntilTs, performance.now() + 350);
    rxSound.out = null; rxSound.busy = 0;
  }
  function rxSoundNote(ctx, midi, when, hold, vel) {
    let key = 0; rxSound.clips.forEach((_, k) => { if (!key || Math.abs(k - midi) < Math.abs(key - midi)) key = k; });
    const clip = rxSound.clips.get(key), src = ctx.createBufferSource(), soft = ctx.createBiquadFilter(), g = ctx.createGain(), loud = 1.5 * vel * clip.even;
    src.buffer = clip.buf; src.playbackRate.value = Math.pow(2, (midi - key) / 12) * tuningA4Hz / 440;
    soft.type = "lowpass"; soft.frequency.value = 1800 + 9000 * vel * vel;
    g.gain.setValueAtTime(loud, when); g.gain.setValueAtTime(loud, when + hold); g.gain.setTargetAtTime(0, when + hold, 0.085);   // the damper comes down
    src.connect(soft); soft.connect(g); g.connect(rxSoundOut(ctx));
    src.start(when, clip.from); src.stop(when + hold + 0.6);
  }
  // seconds until the next bar begins, by the beat that is running
  function rxNextBar() {
    const B = rxBeat, bar = rxCountIn(); if (!B.tick) return 0.1;
    let at = B.at + (Math.ceil(B.n / bar) * bar - B.n) * B.tick; while (at - rxBeatNow() < 0.18) at += bar * B.tick;
    return at - rxBeatNow();
  }
  // steps: [{ midis, at, hold, vel }], in seconds from now, or from lead() seconds from now. Resolves once they are under way.
  async function rxSoundPlay(steps, hush, lead) {
    const ctx = ensureAudioContext(); if (!ctx) return;
    let wait = lead ? lead() : 0;
    const end = () => wait + Math.max(...steps.map(x => x.at + x.hold));
    const quiet = () => { if (hush && micActive) { ignoreMicUntilTs = Math.max(ignoreMicUntilTs, performance.now() + Math.round(end() * 1000) + 550); voteFrames = 0; chordVoteFrames = 0; } rxSound.busy = performance.now() + end() * 1000; };
    quiet();
    if (ctx.state === "suspended") { try { await ctx.resume(); } catch (_) {} }
    if (!rxSound.clips.size) await Promise.race([rxSoundLoad(), new Promise(r => setTimeout(r, 900))]);
    if (lead) wait = lead();
    quiet();
    const t0 = ctx.currentTime + (lead ? wait : 0.02);
    steps.forEach(x => {
      if (!rxSound.clips.size) { playModeledGrandFallback(x.midis, wait + x.at, x.hold, x.vel); return; }
      voicePianoNotes(x.midis, x.vel).forEach(v => rxSoundNote(ctx, v.midi, t0 + x.at + v.rollSec, x.hold, v.vel));
    });
  }

  function playModeledGrandFallback(midis, delaySec = 0, holdSec = 1.25, baseVel = 0.72) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const voiced = voicePianoNotes(midis, baseVel);
    const polyScale = 1 / Math.max(1, Math.pow(voiced.length, 0.42));

    voiced.forEach(({ midi, vel, rollSec }) => {
      const start = ctx.currentTime + delaySec + rollSec;
      const f0 = midiToHz(midi);
      const B = pianoInharmonicityB(midi);
      const noteGain = Math.min(0.18, 0.25 * vel * polyScale);

      const felt = ctx.createBiquadFilter();
      felt.type = "lowpass";
      const brightHz = Math.min(6200, Math.max(750, f0 * (3.4 + vel * 4.6)));
      felt.frequency.setValueAtTime(brightHz, start);
      felt.frequency.exponentialRampToValueAtTime(Math.max(420, f0 * 2.1), start + holdSec * 0.9);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, start);
      master.gain.linearRampToValueAtTime(noteGain, start + 0.007);
      master.gain.exponentialRampToValueAtTime(noteGain * 0.42, start + 0.24);
      master.gain.exponentialRampToValueAtTime(0.0005, start + holdSec + 0.45);
      felt.connect(master);
      master.connect(ctx.destination);

      const partials = [
        [1, 0.74, "triangle"],
        [2, 0.24, "sine"],
        [3, 0.11, "sine"],
        [4, 0.05, "sine"],
        [5, 0.022, "sine"]
      ];
      partials.forEach(([k, amp, type]) => {
        const fk = partialFreq(f0, k, B);
        if (fk > 5800) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(fk, start);
        g.gain.setValueAtTime(amp, start);
        osc.connect(g);
        g.connect(felt);
        osc.start(start);
        osc.stop(start + holdSec + 0.48);
      });
    });
  }

  async function playReferencePitches(midis, suppressMic = true, holdSec = 1.45, baseVel = 0.74) {
    if (!midis || midis.length === 0) return;
    await rxSoundPlay([{ midis, at: 0, hold: holdSec, vel: baseVel }], suppressMic);
  }

  async function hearCurrentPrompt() {
    if (!currentCols || currentCols.length === 0) return;
    if (currentCols.length > 1) {
      const steps = [], n = currentCols.length; let at = 0;
      // a rhythm is played with the beat that is clicking: at its speed, from the first beat of a bar
      const inTime = rxPlaying === "lesson" && rxMemRhythm, stretch = inTime ? 100 / (PULSE_PRESETS[pulsePresetIdx].bpm || 66) : 1;
      currentCols.forEach((c, i) => {
        const step = rxStepSec(c) * stretch;
        if (c.rxRest && !c.rxGiven) { at += step; return; }
        const arch = n > 2 ? Math.sin((i / Math.max(1, n - 1)) * Math.PI) : 0.5;
        steps.push({ midis: c.notes.map(x => x.midi), at, hold: inTime ? Math.max(0.09, Math.min(1.6, step * 0.86)) : Math.max(0.36, (step + rxTieHold(currentCols, i)) * 1.32), vel: 0.64 + arch * 0.14 });
        at += step;
      });
      if (steps.length) await rxSoundPlay(steps, true, inTime ? rxNextBar : null);
      return;
    }
    const col = currentCols[activeColIdx] || currentCols[0];
    await playReferencePitches(col.notes.map(x => x.midi), true, 1.55, 0.74);
  }

  async function startRoomCalibration() {
    const btn = document.getElementById("calibrateRoomBtn");
    if (!micActive) await startMicrophoneStream(selectedMicDeviceId || null);
    if (!micActive || !micFreqDbBuf) return;
    isCalibratingRoom = true;
    calibrationFrames = [];
    calibrationRmsSum = 0;
    if (btn) btn.textContent = "Listening…";
  }

  function finishRoomCalibration() {
    isCalibratingRoom = false;
    const btn = document.getElementById("calibrateRoomBtn");
    if (btn) btn.textContent = "Done";
    if (calibrationFrames.length === 0) return;

    const bands = new Float32Array(64);
    for (let b = 0; b < 64; b++) {
      let sum = 0;
      for (const fr of calibrationFrames) sum += fr[b];
      bands[b] = sum / calibrationFrames.length + 4.5;
    }
    calibratedBandFloorDb = bands;
    ambientRms = Math.max(0.0008, Math.min(0.015, (calibrationRmsSum / calibrationFrames.length) * 1.15));
    rxToast("The room’s own noise is tuned out.");
    if (!rxPlaying) rxMicPark();
  }

  async function populateMicDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(d => d.kind === "audioinput");
      const sel = document.getElementById("micDeviceSelect");
      if (audioInputs.length <= 1) {
        document.getElementById("micDeviceRow").classList.add("hidden");
        return;
      }
      sel.innerHTML = "";
      const activeTrack = micStream ? micStream.getAudioTracks()[0] : null;
      const currentLabel = activeTrack ? activeTrack.label : "";

      audioInputs.forEach((dev, idx) => {
        const opt = document.createElement("option");
        opt.value = dev.deviceId;
        opt.textContent = dev.label || `Microphone ${idx + 1}`;
        if (
          (selectedMicDeviceId && dev.deviceId === selectedMicDeviceId) ||
          (!selectedMicDeviceId && currentLabel && dev.label === currentLabel)
        ) {
          opt.selected = true;
        }
        sel.appendChild(opt);
      });
      document.getElementById("micDeviceRow").classList.remove("hidden");
    } catch (_) {}
  }

  function readLatestTimeDomainBuffer(dest) {
    if (workletSamplesReady >= dest.length) {
      const len = dest.length;
      const tail = workletWritePos;
      const firstPart = len - tail;
      dest.set(workletRingBuf.subarray(tail, len), 0);
      if (tail > 0) {
        dest.set(workletRingBuf.subarray(0, tail), firstPart);
      }
      return;
    }
    micAnalyser.getFloatTimeDomainData(dest);
  }

  /* The background detector reports a pitch; check it against the spectrum so a note is not
     placed an octave off (the usual way a pitch tracker goes wrong on a piano). */

  /* One bad frame must never stop the listening. */
  function pollMicrophoneLoop() {
    try {
      pollMicrophoneLoopBody();
    } catch (_) {
      if (micActive) requestAnimationFrame(pollMicrophoneLoop);
    }
  }

  /* Reflex listening engine (rxm): attack check, steady pitch, harmonics checked against the room. */
  /* =====================================================================
     LISTENING ENGINE v8 (Dec 11, 2026)
     A note counts only when all of these hold:
       1. a fresh attack: the level jumps well above the room's own noise floor (learned all the time),
       2. a clear, steady pitch right after that attack (McLeod pitch method, several frames in a row),
       3. a piano-like sound: at least two harmonics above the room noise, loudest at the attack, still
          sounding after it (a knock or a clap dies at once; a voice swells and slides),
       4. the octave checked against the harmonics that appeared with the attack.
     One attack gives one note, so a ringing string, the app's own playback and room sounds between
     notes are never counted, and a re-struck note is.
     ===================================================================== */
  const RXM_FRAME = 1024;            // level window (about 21 ms)
  const RXM_PITCH_N = 2048;          // pitch window (about 43 ms)
  const RXM_SPEC_N = 4096;           // spectrum window (about 85 ms)
  const RXM_SENS = [
    { floorMult: 2.6, absGate: 0.0009, clarity: 0.80, frames: 4 },   // Sensitive
    { floorMult: 3.2, absGate: 0.0018, clarity: 0.84, frames: 4 },   // Balanced
    { floorMult: 4.2, absGate: 0.0025, clarity: 0.87, frames: 5 }    // Quiet fan / noisy room
  ];
  let rxmFloor = 0.0012;
  let rxmFloorSeeded = false;
  let rxmRmsHist = [];
  let rxmAttackLevels = [];
  let rxmPreRms = 0, rxmLevelOnset = false;
  let rxmArmed = false, rxmOnsetTs = 0, rxmOnsetPeak = 0, rxmPeakTs = 0, rxmUsed = false, rxmEarlyRms = 0, rxmLastAccMidi = -1, rxmLastAccTs = -1e9;
  let rxmUsedMidis = new Set();
  let rxmPitchHist = [];
  let rxmTuneHist = [], rxmTuneCents = 0;
  /* What the pitch check reads on this piano is not quite how it is tuned: strong high overtones, which on a string stand a little sharp, pull it up by
     as much as 30 cents. A whole row listened to again says how the strings themselves stand, so that is what overtones are looked for by, once there is one. */
  const rxmTuneTrue = () => rxRowTune == null ? rxmTuneCents : rxRowTune - 1200 * Math.log2(tuningA4Hz / 440);
  // once that is known, the pitch check starts from there as well: a piano a third of a half step flat would be out of its reach from 440
  function rxmTuneTake() { if (rxRowTune == null) return; const c = rxmTuneTrue(); rxmTuneHist = []; rxmTuneCents = Math.abs(c) < 8 ? 0 : c; }
  let rxmMpm = null;
  let rxmSpecA = null, rxmSpecB = null;
  let rxmLastDebug = null;
  let rxmShareHist = [];

  function rxmResetListening() {
    rxmArmed = false; rxmUsed = false; rxmUsedMidis = new Set(); rxmPitchHist = []; rxmRmsHist = [];
    rxmBeat.last = performance.now();
  }

  // Two spectra each frame: 4096 points (sharp in time) and 8192 points (fine enough to separate the partials of low notes).
  function rxmMakeSpec(N) {
    const bits = Math.round(Math.log2(N));
    const sp = { N, re: new Float64Array(N), im: new Float64Array(N), hann: new Float32Array(N), rev: new Uint32Array(N),
      db: new Float32Array(N / 2), prev: new Float32Array(N / 2), pre: new Float32Array(N / 2), noise: null,
      ring: Array.from({ length: 10 }, () => new Float32Array(N / 2).fill(-140)), ringPos: 0 };
    for (let i = 0; i < N; i++) {
      sp.hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
      let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      sp.rev[i] = r;
    }
    return sp;
  }
  function rxmFft(sp, buf) {
    const N = sp.N, re = sp.re, im = sp.im;
    sp.prev.set(sp.db);
    sp.ring[sp.ringPos].set(sp.db); sp.ringPos = (sp.ringPos + 1) % sp.ring.length;
    const off = buf.length - N;
    for (let i = 0; i < N; i++) { re[sp.rev[i]] = buf[off + i] * sp.hann[i]; im[sp.rev[i]] = 0; }
    for (let size = 2; size <= N; size <<= 1) {
      const half = size >> 1, step = -2 * Math.PI / size;
      const wpr = Math.cos(step), wpi = Math.sin(step);
      for (let st = 0; st < N; st += size) {
        let wr = 1, wi = 0;
        for (let j = 0; j < half; j++) {
          const a = st + j, b = a + half;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          const t = wr; wr = t * wpr - wi * wpi; wi = t * wpi + wi * wpr;
        }
      }
    }
    const scale = 4 / N;
    for (let k = 0; k < N / 2; k++) sp.db[k] = 10 * Math.log10((re[k] * re[k] + im[k] * im[k]) * scale * scale + 1e-14);
  }
  function rxmSpectrum(buf, sampleRate) {
    if (!rxmSpecA) { rxmSpecA = rxmMakeSpec(RXM_SPEC_N); rxmSpecB = rxmMakeSpec(Math.min(8192, buf.length)); }
    rxmFft(rxmSpecA, buf);
    rxmFft(rxmSpecB, buf);
  }
  // spectrum from `back` frames ago (1 = the previous frame)
  // Phones may draw fewer frames (30 a second in Low Power Mode), so look-backs are set in time, not in frames.
  let rxmFrameMs = 1000 / 60, rxmLastNow = -1;
  function rxmBack(ms) { return Math.max(1, Math.min(3, Math.round(ms / rxmFrameMs))); }
  function rxmFramesFor(ms, min) { return Math.max(min, Math.round(ms / rxmFrameMs)); }
  function rxmPast(sp, back) { return sp.ring[(sp.ringPos - back + sp.ring.length * 4) % sp.ring.length]; }
  function rxmSnapshotPre(back) { for (const sp of [rxmSpecA, rxmSpecB]) sp.pre.set(rxmPast(sp, back)); }

  // Share of the sound's energy that is new in the last ~50 ms: catches a new key over a note that is still ringing.
  function rxmNewEnergyShare(sampleRate) {
    const sp = rxmSpecA, old = rxmPast(sp, rxmBack(50));
    const k0 = Math.max(2, Math.floor(55 / (sampleRate / sp.N))), k1 = Math.min(sp.db.length - 1, Math.floor(5000 / (sampleRate / sp.N)));
    let fresh = 0, total = 0;
    for (let k = k0; k <= k1; k++) {
      const d = sp.db[k];
      const floorDb = sp.noise ? 10 * Math.log10(sp.noise[k] + 1e-14) + 6 : -120;
      if (d < floorDb) continue;
      const p = Math.pow(10, d / 10);
      total += p;
      if (d - Math.max(old[k], floorDb - 6) >= 9) fresh += p;
    }
    return total > 0 ? fresh / total : 0;
  }

  function rxmUpdateNoise(quiet, force) {
    for (const sp of [rxmSpecA, rxmSpecB]) {
      const n = sp.db.length;
      if (!sp.noise) { sp.noise = new Float32Array(n); for (let k = 0; k < n; k++) sp.noise[k] = Math.pow(10, sp.db[k] / 10); continue; }
      if (force) { for (let k = 0; k < n; k++) sp.noise[k] = Math.max(sp.noise[k] * 0.9, Math.pow(10, sp.db[k] / 10)); continue; }
      if (!quiet) continue;
      for (let k = 0; k < n; k++) {
        const p = Math.pow(10, sp.db[k] / 10);
        // follow drops quickly, rises slowly (so a note never becomes "room noise")
        sp.noise[k] = p < sp.noise[k] ? sp.noise[k] * 0.8 + p * 0.2 : sp.noise[k] * 0.97 + p * 0.03;
      }
    }
  }

  // Peak level of one partial above the room's noise at that frequency, and how much it rose since just before the attack.
  function rxmPartial(sp, hz, sampleRate) {
    const db = sp.db;
    const binHz = sampleRate / sp.N;
    const c = hz / binHz;
    const rad = Math.max(1.2, c * 0.012);
    const lo = Math.max(2, Math.floor(c - rad)), hi = Math.min(db.length - 2, Math.ceil(c + rad));
    if (hi <= lo) return { snr: 0, rise: 0, db: -200 };
    let best = -200, bi = lo;
    for (let k = lo; k <= hi; k++) if (db[k] > best) { best = db[k]; bi = k; }
    // local floor: a low percentile of the neighbourhood, so a neighbouring partial does not count as "noise"
    const w = Math.max(6, Math.round(c * 0.08));
    const nbs = [];
    for (let k = Math.max(2, bi - w); k <= Math.min(db.length - 2, bi + w); k++) {
      if (Math.abs(k - bi) > 2) nbs.push(db[k]);
    }
    nbs.sort((a, b) => a - b);
    const localDb = nbs.length ? nbs[Math.floor(nbs.length * 0.35)] : -140;
    const roomDb = sp.noise ? 10 * Math.log10(sp.noise[bi] + 1e-14) + 4 : -140;
    const snr = Math.max(0, best - Math.max(localDb, roomDb));
    // compare the same bin before the attack (a neighbouring note's peak must not hide a new partial)
    // edge: the loudest point sits on the window's edge and keeps climbing outside it, so it belongs to a neighbouring pitch
    const edge = (bi === lo && db[lo - 1] > db[lo]) || (bi === hi && db[hi + 1] > db[hi]);
    return { snr, rise: best - sp.pre[bi], edge, db: best };
  }

  // Is there a real peak at this frequency (not the side of a neighbouring pitch's peak)?
  function rxmTruePeak(sp, hz, sampleRate) {
    const db = sp.db, binHz = sampleRate / sp.N, c = hz / binHz;
    let bi = Math.round(c);
    for (const k of [bi - 1, bi + 1]) if (k > 1 && k < db.length - 1 && db[k] > db[bi]) bi = k;
    if (bi < 2 || bi > db.length - 2 || db[bi] < db[bi - 1] || db[bi] < db[bi + 1]) return false;
    const a = db[bi - 1], b = db[bi], g = db[bi + 1], den = a - 2 * b + g;
    const pk = bi + (den < 0 ? 0.5 * (a - g) / den : 0);
    const cents = Math.abs(1200 * Math.log2(Math.max(1e-6, pk) / c));
    return cents <= Math.max(40, 600 / c);
  }

  function rxmPartialHz(midi, k) {
    const f0 = tuningA4Hz * Math.pow(2, (midi - 69 + (rxmTuneTrue() + rxOwn(midi)) / 100) / 12);
    const B = pianoInharmonicityB(midi) * 2.2;
    return k * f0 * Math.sqrt(1 + B * k * k);
  }

  // Harmonic evidence for one candidate note.
  function rxmEvidence(midi, sampleRate) {
    const out = { p: [], count: 0, sum: 0, rise: 0 };
    let riseN = 0;
    const sp = rxmPartialHz(midi, 1) < 170 ? rxmSpecB : rxmSpecA;
    for (let k = 1; k <= 8; k++) {
      const hz = rxmPartialHz(midi, k);
      if (hz > sampleRate * 0.45 || hz > 9000) break;
      const e = rxmPartial(sp, hz, sampleRate);
      out.p[k] = e;
      if (k <= 6 && e.snr >= 8 && e.rise >= 4) out.count++;
      if (k <= 6) out.sum += Math.min(30, e.snr);
      if (k <= 4 && e.snr >= 6) { out.rise += e.rise; riseN++; }
    }
    out.rise = riseN ? out.rise / riseN : 0;
    return out;
  }

  // Pick the octave the harmonics support. The pitch tracker sets the letter; the spectrum settles the octave.
  function rxmResolveOctave(midi, sampleRate) {
    let m = midi;
    const ev = rxmEvidence(m, sampleRate);
    const sn = (e, k) => (e.p[k] ? e.p[k].snr : 0);
    const rs = (e, k) => (e.p[k] ? e.p[k].rise : 0);
    // One octave lower? Its odd harmonics (1, 3) are not harmonics of the higher note, so they must be there and new.
    if (m - 12 >= 28) {
      const lo = rxmEvidence(m - 12, sampleRate);
      const odd = Math.max(sn(lo, 1), sn(lo, 3));
      // below about 60 Hz a small mic and the room tell us little, so lean on the 3rd and 5th harmonics there
      const lowF = rxmPartialHz(m - 12, 1) < 60;
      const new1 = !lowF && sn(lo, 1) >= 12 && rs(lo, 1) >= 8, new3 = sn(lo, 3) >= 12 && rs(lo, 3) >= 8;
      const both = lowF ? (sn(lo, 3) >= 10 && sn(lo, 5) >= 6) : ((sn(lo, 1) >= 6 && sn(lo, 3) >= 6) || (sn(lo, 3) >= 8 && sn(lo, 5) >= 6));
      if ((new1 || new3) && both && odd >= 0.45 * Math.max(sn(ev, 1), sn(ev, 2))) return { midi: m - 12, ev: lo };
    }
    // One octave higher? Only if this note's own fundamental and third harmonic are missing.
    if (m + 12 <= 108 && sn(ev, 1) < 5 && sn(ev, 3) < 5) {
      const hi = rxmEvidence(m + 12, sampleRate);
      if (sn(hi, 1) >= 14) return { midi: m + 12, ev: hi };
    }
    return { midi: m, ev };
  }

  /* Which key explains what is sounding? Every clear, new peak is a vote. The right key accounts for the loud peaks and has the
     overtones it should have. The key an octave down leaves its odd overtones over; the key an octave up is missing them; a
     neighbour in the bass leaves nearly everything over. */
  function rxmPeaks(sr, low, top, again) {
    const sp = rxmSpecB, db = sp.db, bin = sr / sp.N, lo = Math.max(3, Math.floor(low / bin)), hi = Math.min(db.length - 3, Math.ceil(top / bin)), out = []; let max = -200;
    for (let k = lo; k <= hi; k++) {
      if (!(db[k] > db[k - 1] && db[k] >= db[k + 1])) continue;
      const room = sp.noise ? 10 * Math.log10(sp.noise[k] + 1e-14) + 4 : -140; if (db[k] - room < 8 || (!again && db[k] - sp.pre[k] < 7)) continue;   // again: the same key struck twice, so its peaks were there already
      const den = db[k - 1] - 2 * db[k] + db[k + 1]; out.push({ f: (k + (den < 0 ? 0.5 * (db[k - 1] - db[k + 1]) / den : 0)) * bin, db: db[k] }); max = Math.max(max, db[k]);
    }
    return out.filter(q => q.db > max - 40).map(q => Object.assign(q, { w: q.db - max + 40 }));
  }
  function rxmFit(peaks, midi, sr, top) {
    const f0 = rxmPartialHz(midi, 1), near = 0.6 * sr / rxmSpecB.N; let got = 0, all = 0, has = 0, want = 0; const seen = new Set();
    peaks.forEach(q => { all += q.w; let k = Math.max(1, Math.round(q.f / f0)); if (k > 3 && Math.abs(rxmPartialHz(midi, k - 1) - q.f) < Math.abs(rxmPartialHz(midi, k) - q.f)) k--;
      if (Math.abs(rxmPartialHz(midi, k) - q.f) <= Math.min(0.24 * f0, near + q.f * (0.012 + 0.0012 * Math.min(k, 12)))) { got += q.w; seen.add(k); } });
    for (let k = 1; k <= 8; k++) { const f = rxmPartialHz(midi, k); if (f > top) break; const u = (f < 100 ? 0.15 : f < 190 ? 0.5 : 1) * (k <= 4 ? 1 : 0.5); want += u; if (seen.has(k)) has += u; }
    return { got: all ? got / all : 0, has: want ? has / want : 0 };
  }
  /* Before a single asked-for note counts, it has to explain the sound better than the keys whose overtones it shares: the same
     letter one octave and two either side, and the twelfth either side. 1: it does. 0: not settled yet. Any other number: that
     key was played instead. A higher key leaves out the note's odd overtones; a lower one puts new ones between them; so each has
     its own margin. The longer the note has sounded the finer the spectrum, so a clear case passes at once and a close one waits.
     (Margins measured on six recorded pianos, every note of the course, soft and loud, through full and thin microphones.) */
  const RXM_KIN = [12, -12, 19, -19, 24, -24];
  const RXM_OCT = [   // from this key up: the least it must explain, then its margin over each of those, within 125, 150, 215, 300 ms and after
    [72, [0, 0, 0, 0, 0], [[0.08, 0.06, 0.06, 0.08, 0.08], [-0.155, -0.155, -0.155, -0.155, -0.155], [0.065, 0.06, 0.07, 0.08, 0.08], [-0.12, -0.14, -0.18, -0.18, -0.18], [0.09, 0.07, 0.06, 0.08, 0.08], [-0.14, -0.16, -0.18, -0.20, -0.20]]],
    [60, [0.16, 0.17, 0.19, 0.35, 0.35], [[0.10, 0.08, 0.10, 0.15, 0.12], [-0.09, -0.14, -0.155, -0.155, -0.155], [0.11, 0.10, 0.11, 0.15, 0.15], [0.04, -0.04, -0.04, -0.04, -0.04], [0.11, 0.12, 0.13, 0.15, 0.15], [0.03, 0.02, -0.01, 0.01, 0.01]]],
    [48, [0.30, 0.32, 0.35, 0.45, 0.45], [[0.17, 0.15, 0.12, 0.15, 0.12], [0, -0.02, 0, 0.02, 0.02], [0.18, 0.18, 0.18, 0.20, 0.20], [0.06, 0.03, 0.06, 0.09, 0.09], [0.25, 0.22, 0.20, 0.20, 0.20], [0, 0, 0.02, 0.04, 0.04]]],
    [0, [0.34, 0.38, 0.44, 0.50, 0.50], [[0.16, 0.16, 0.14, 0.12, 0.08], [0.03, 0.03, 0.08, 0.12, 0.03], [0.20, 0.24, 0.20, 0.20, 0.16], [0, 0, 0.07, 0.09, 0.07], [0.22, 0.23, 0.28, 0.28, 0.22], [-9, -9, -9, -9, -9]]]
  ];
  function rxmJudge(t, now, anyOctave, again) {
    // from the C above middle C up, the knock of the key is as loud as the string, so what lies well below the note is left out
    const sr = audioCtx.sampleRate, since = now - rxmOnsetTs, f0 = rxmPartialHz(t, 1), top = Math.min(4200, 10.5 * f0), peaks = rxmPeaks(sr, t >= 72 ? 0.42 * f0 : 50, top, again);
    if (peaks.length < (t >= 72 ? 1 : 2)) return 1;      // too little to weigh: the pitch check stands
    const fit = (m) => { const q = rxmFit(peaks, m, sr, top); return q.got * (0.35 + 0.65 * q.has); };
    const own = fit(t);
    if (anyOctave) { rxmJudged = { t, own, kin: [], since }; return Math.max(own, fit(t + 12), fit(t - 12)) >= (t < 72 ? 0.3 : 0.06) || since > 300 ? 1 : 0; }
    const kin = RXM_KIN.map(d => fit(t + d)), k = since < 125 ? 0 : since < 150 ? 1 : since < 215 ? 2 : since < 300 ? 3 : 4, [, least, over] = RXM_OCT.find(r => t >= r[0]);
    rxmJudged = { t, own, kin, since };
    if (own >= least[k] && kin.every((x, i) => own - x >= over[i][k])) return 1;
    if (k < 3 || (t >= 72 && k > 3)) return 0;
    const best = kin.indexOf(Math.max(...kin));
    return kin[best] >= 0.4 && own - kin[best] < (t >= 72 ? -0.25 : -0.12) ? t + RXM_KIN[best] : 0;
  }
  let rxmJudged = null, rxmPend = null;
  /* The top notes die away within a tenth of a second, sooner than the octave check can be sure of them. A note that has passed
     everything else waits here, and the check goes on weighing the sound it left for a third of a second after the attack. */
  function rxmPending(now) {
    const p = rxmPend; if (!p) return null;
    if (p.on !== rxmOnsetTs || !rxmArmed || rxmUsed || now - rxmOnsetTs > 330 || !rxmTargetMidis().includes(p.t)) { rxmPend = null; return null; }
    const v = rxmJudge(p.t, now, p.any, p.again); if (!v) return null;
    rxmPend = null; return v === 1 ? p.t : v;
  }
  // Is this key's own pitch sounding, and new? Below about 170 Hz a small microphone may miss it, so there its octave will do.
  function rxmSounds(midi, sampleRate, riseNeed) {
    const f0 = rxmPartialHz(midi, 1);
    for (const k of f0 < 170 ? [1, 2] : [1]) {
      const hz = rxmPartialHz(midi, k), sp = hz < 1200 ? rxmSpecB : rxmSpecA, q = rxmPartial(sp, hz, sampleRate);
      if (!q.edge && q.snr >= 8 && q.rise >= riseNeed && rxmTruePeak(sp, hz, sampleRate)) return true;
    }
    return false;
  }
  // how loud the key's own pitch is (or its octave, where the pitch itself is too low for a small microphone)
  function rxmLoudness(midi, sampleRate) {
    return Math.max(...(rxmPartialHz(midi, 1) < 170 ? [1, 2] : [1]).map(k => { const hz = rxmPartialHz(midi, k); return rxmPartial(hz < 1200 ? rxmSpecB : rxmSpecA, hz, sampleRate).db; }));
  }
  /* A closer look. The checks above know pitches, but not what makes them, and a word or a knock can have a pitch as well. So before a note counts, the
     networks that judge the rows are asked about the last half second too: was this key struck here? From an eighth of a second after the attack they can
     tell. Comes back with the odds of each key, or null where there is no way to tell. */
  let rxmTaken = 0, rxmOnsetAt = 0, rxmLook = null;   // how many samples have come in, and how many had when the last attack was noticed
  function rxmClosely(asks) {
    const rec = rxmDiag.rec, sr = audioCtx ? audioCtx.sampleRate : 0; if (!rec || !micWorkletNode || !sr) return null;
    const since = (rxmTaken - rxmOnsetAt) / sr; if (rxmLook && rxmLook.on === rxmOnsetTs && rxmTaken - rxmLook.taken < 0.025 * sr && rxmLook.asks === asks.map(q => q.m).join()) return rxmLook.y;
    if (since < 0.1 || since > 0.6) return null;
    const n = Math.min(rxmTaken, rec.length, Math.round(sr * (since + 0.45))), x = new Float32Array(n); for (let i = 0, p = rxmDiag.recPos - n; i < n; i++, p++) x[i] = rec[p < 0 ? p + rec.length : p] / 32767;
    const cols = currentCols || [], back = cols[activeColIdx - 1], old = cols.slice(Math.max(0, activeColIdx - 4), Math.max(0, activeColIdx)).flatMap(c => c.notes.map(q => q.midi)), same = rxmLook && rxmLook.on === rxmOnsetTs;
    const r = RXL.instant(x, sr, since + 0.08, since - 0.02, asks, { at: same && rxmLook.at != null ? rxmLook.at + (rxmTaken - rxmLook.taken) / sr : null, tune: rxTuneGuess(), own: rxOwnT, give: rxGiveT, still: rxRoomNow(), usual: rxLoudAsRule(), was: back ? back.notes.map(q => q.midi) : [], ring: old });
    rxmLook = { on: rxmOnsetTs, taken: rxmTaken, asks: asks.map(q => q.m).join(), at: r ? r.at : null, y: r ? r.y : null }; return rxmLook.y;
  }
  const rxmAll = (keys, least) => { const y = rxmClosely(keys.map(m => ({ m, others: keys.filter(q => q !== m) }))); return y ? Math.min(...y) > least : true; };
  // a chord that the checks put together has to have been struck as well. A key of it may be faint, but not most of them, and before the first of a row less so
  function rxmStruck(keys, now) {
    const y = rxmClosely(keys.map(m => ({ m, others: keys.filter(q => q !== m) }))); if (!y) return !micWorkletNode || (now - rxmOnsetTs > 600 && !rxSoloOn() && !rxRowOn());
    return y.reduce((a, v) => a + Math.max(-6, Math.min(6, v)), 0) / y.length > (rxRowOn() ? (activeColIdx ? 0.5 : 2) : !rxSoloOn() && now - rxmOnsetTs > 300 ? -1 : 0.5);
  }
  const rxmAsk = (m) => { const y = rxmClosely([{ m }]); return y ? y[0] : null; };
  // Is it really the key beside this one? A loud F sharp leaves a faint trace at F, enough to pass for a D minor's third. If the
  // key a semitone away has a clear peak of its own that is much the louder, it is that one, unless another asked-for key explains it.
  function rxmBeside(midi, asked, sampleRate) {
    const k = rxmPartialHz(midi, 1) < 170 ? 2 : 1, look = (m) => { const hz = rxmPartialHz(m, k), sp = hz < 1200 ? rxmSpecB : rxmSpecA; return [rxmPartial(sp, hz, sampleRate), sp, hz]; };
    const own = look(midi)[0].db;
    return [midi - 1, midi + 1].some(m => {
      if (asked.includes(m)) return false;
      const [q, sp, hz] = look(m);
      if (q.edge || q.snr < 12 || q.rise < 6 || q.db < own + 9 || !rxmTruePeak(sp, hz, sampleRate)) return false;
      return !asked.some(o => { if (o === midi) return false; for (let j = 1; j <= 8; j++) if (Math.abs(1200 * Math.log2(hz / rxmPartialHz(o, j))) < 45) return true; return false; });
    });
  }
  // The keys sounding now, lowest first: every clear new peak that isn't an overtone of a lower one.
  function rxmTones(sampleRate) {
    const found = [];
    for (let m = 43; m <= 93; m++) {
      const hz = rxmPartialHz(m, 1), sp = hz < 1200 ? rxmSpecB : rxmSpecA, q = rxmPartial(sp, hz, sampleRate);
      if (q.edge || q.snr < 14 || q.rise < 6 || !rxmTruePeak(sp, hz, sampleRate)) continue;
      // How much louder than the key's own pitch its overtones may be. A small microphone hears little of the bass, so more there.
      const over = hz < 170 ? 24 : 18;
      if (found.some(o => { if (!o.string || o.db < q.db - (rxmPartialHz(o.midi, 1) < 170 ? 24 : 18)) return false; for (let k = 2; k <= 10; k++) if (Math.abs(1200 * Math.log2(hz / rxmPartialHz(o.midi, k))) < 40) return true; return false; })) continue;
      // A string sounds its octave or its twelfth along with itself; the knock of the keys does not. If what is there is far
      // louder than the pitch below it, that is another key, and this is the knock.
      const string = [2, 3].some(k => { const h = rxmPartialHz(m, k), s2 = h < 1200 ? rxmSpecB : rxmSpecA, o = rxmPartial(s2, h, sampleRate); return !o.edge && o.snr >= 8 && o.rise >= 6 && o.db < q.db + over && rxmTruePeak(s2, h, sampleRate); });
      found.push({ midi: m, db: q.db, string });
    }
    const top = found.reduce((x, y) => Math.max(x, y.db), -200);
    return found.filter(x => x.db > top - 22);
  }

  // Chords: each chord tone must show its own harmonics (ones no other chord tone shares) rising with the attack.
  // Tones are collected over the moments after the attack, so a rolled chord or a far mic still adds up.
  let rxmChordSeen = new Map(), rxmChordOnset = -1, rxmChordStart = -1e9, rxmChordForeign = 0, rxmChordKey = "";
  function rxmChordCheck(now, midis, entry, solved) {
    const sr = audioCtx.sampleRate;
    const key = midis.join(",");
    if (key !== rxmChordKey) { rxmChordKey = key; rxmChordStart = -1e9; rxmChordOnset = -1; }
    if (rxmChordOnset !== rxmOnsetTs) {
      // a rolled chord brings several attacks; tones already heard stay heard for the length of the roll
      if (rxmOnsetTs - rxmChordStart > 900) { rxmChordStart = rxmOnsetTs; rxmChordSeen = new Map(); rxmChordForeign = 0; }
      rxmChordOnset = rxmOnsetTs;
    }
    // A clear, steady pitch that is not a chord tone (a voice, a TV) means this sound is not the chord.
    // (A chord can make the pitch tracker name a low note that is not there, a common root of the chord tones.
    // That note's own fundamental is missing, so only a pitch whose fundamental is really sounding counts.)
    const fp1 = entry && entry.ev && entry.ev.p ? entry.ev.p[1] : null;
    if (entry && !entry.direct && entry.clarity >= 0.9 && fp1 && fp1.snr >= 10 && fp1.rise >= 6
      && !midis.some(m => ((entry.midi - m) % 12 + 12) % 12 === 0)) rxmChordForeign++;
    const others = (t) => midis.filter(m => m !== t);
    // Between the chord's harmonics a piano leaves the spectrum quiet. Speech and TV put peaks there too.
    let probes = 0, busy = 0, probeSum = 0;
    for (const t of midis) {
      const f0 = rxmPartialHz(t, 1);
      const sp = f0 < 170 ? rxmSpecB : rxmSpecA;
      for (let k = 1; k <= 5; k++) {
        const hz = f0 * (k + 0.5);
        if (hz > 5000) break;
        const near = midis.some(o => { for (let j = 1; j <= 12; j++) { const h = rxmPartialHz(o, j); if (Math.abs(1200 * Math.log2(hz / h)) < 60) return true; } return false; });
        if (near) continue;
        probes++;
        const q = rxmPartial(sp, hz, sr);
        if (q.snr >= 8) busy++;
        probeSum += Math.min(30, q.snr);
      }
    }
    const status = [], ownBest = [];
    // Striking a chord again while it still rings lifts its partials only as much as the sound jumped,
    // so on a clear jump in level the tones need only rise with it (a tone left ringing does not rise at all).
    const jumpDb = 20 * Math.log10(Math.max(rxmOnsetPeak, rxmPreRms) / rxmPreRms);
    const restrike = jumpDb < 20;
    const riseNeed = Math.max(3, Math.min(6, 0.45 * jumpDb)), fundRise = Math.max(5, Math.min(10, 0.7 * jumpDb));
    // the hammer's thump fills the whole spectrum for the first moments, so tones count only after it
    const thump = now - rxmOnsetTs < 90;
    const loud = midis.map(t => rxmLoudness(t, sr)), loudest = Math.max(...loud);
    for (const t of midis) {
      const ev = rxmEvidence(t, sr);
      let own = 0, ownTotal = 0, ownFund = false, odd = 0;
      for (let k = 1; k <= 6; k++) {
        const hz = rxmPartialHz(t, k);
        const shared = others(t).some(o => { for (let j = 1; j <= 10; j++) { const h = rxmPartialHz(o, j); if (Math.abs(1200 * Math.log2(hz / h)) < 35) return true; } return false; });
        if (shared) continue;
        ownTotal++;
        // a semitone apart, low partials need the finer spectrum to stay apart
        const psp = hz < 1200 ? rxmSpecB : rxmSpecA;
        const q = rxmPartial(psp, hz, sr);
        if (q.edge || !rxmTruePeak(psp, hz, sr)) continue;
        if (q && q.snr >= 8 && q.rise >= riseNeed) own++;
        if (k === 1 && q && q.snr >= 18 && q.rise >= fundRise) ownFund = true;
        if (k % 2 && q && q.snr >= 18 && q.rise >= Math.max(8, riseNeed) && q.db > loudest - 30) odd++;
        if (q) ownBest[midis.indexOf(t)] = Math.max(ownBest[midis.indexOf(t)] || 0, Math.min(30, q.snr));
      }
      const q1 = ev.p[1], q2 = ev.p[2];
      // a phone mic can lose a tone's upper harmonics; a strong, new fundamental of its own is enough then
      // struck again while ringing, a tone with few partials of its own (a low tone, an octave below another) may show just one rising
      let present = ownTotal >= 2 ? (own >= 2 || ownFund || (restrike && ownTotal <= 3 && own >= 1)) : ownTotal === 1 ? own >= 1 : (!!q1 && q1.snr >= 10 && q1.rise >= riseNeed) || (!!q2 && q2.snr >= 12 && q2.rise >= riseNeed + 2);
      // overtones alone can come from the other keys: G's from C, a high E's from a low C. The key itself has to sound: its own pitch,
      // or, where the room swallows that, two of the odd overtones that no other asked-for key shares
      if (present && (odd < 2 && (!rxmSounds(t, sr, riseNeed) || loud[midis.indexOf(t)] < loudest - 24) || rxmBeside(t, midis, sr))) present = false;
      status.push({ midi: t, present });
    }
    // Crowded: many peaks between the chord's harmonics, about as strong as the chord's own. That is a voice or a TV.
    const ownVals = ownBest.filter(v => v > 0);
    const ownMean = ownVals.length ? ownVals.reduce((a, b) => a + b, 0) / ownVals.length : 0;
    const crowded = probes >= 4 && busy / probes >= 0.5 && probeSum / probes >= 0.7 * ownMean;
    // A tone that is really there stands out from the room's echo of the attack, and is not far below the other tones.
    const probeMean = probes ? probeSum / probes : 0;
    const topOwn = ownVals.length ? Math.max(...ownVals) : 0;
    status.forEach((x, i) => {
      const b = ownBest[i];
      if (b != null && (b < probeMean + 6 || b < 0.45 * topOwn)) x.present = false;
    });
    for (const x of status) {
      if (x.present && !crowded && !thump) rxmChordSeen.set(x.midi, (rxmChordSeen.get(x.midi) || 0) + 1);
      x.heard = (rxmChordSeen.get(x.midi) || 0) >= rxmFramesFor(50, 2) || !!(solved && solved.has(x.midi));
      delete x.present;
    }
    const complete = rxmChordForeign < 2 && status.every(x => x.heard);
    // once the chord is accepted, what was heard is used up: the next attack must show the tones again
    if (complete) rxmChordStart = -1e9;
    return { complete, status };
  }

  // The same note in both hands. The lower key's odd overtones belong to it alone, so a missing left hand always shows.
  // The upper key hides inside the lower one's even overtones, so it only has to be strong enough to be there.
  // Only what is new with this attack counts: the last step of the scale may still be ringing.
  function rxmOctaveCheck(now, lo, hi, moved) {
    const none = { both: false, onlyHigh: false, onlyLow: false, low: false, high: false }, since = now - rxmOnsetTs, sr = audioCtx.sampleRate;
    if (since < 90 || since > 700) return none;
    const at = (m, k) => { const hz = rxmPartialHz(m, k), sp = hz < 1200 ? rxmSpecB : rxmSpecA, q = rxmPartial(sp, hz, sr); return { db: q.db, on: !q.edge && q.snr >= 8 && q.rise >= 4 && rxmTruePeak(sp, hz, sr) }; };
    const l1 = at(lo, 1), l3 = at(lo, 3), l5 = at(lo, 5), h1 = at(hi, 1), top = Math.max(l1.db, l3.db, h1.db), by = (x, d) => x.on && x.db > top - d;
    const low = by(l1, 12) || (by(l3, 26) && (by(l1, 26) || by(l5, 30))), high = by(h1, moved ? 18 : 25);
    // a different key in either hand: leave it to be told as a wrong answer. First the keys right beside the ones asked for, which
    // show before anything else does; then any other
    const beside = (m, own) => [-2, -1, 1, 2].some(d => { const hz = rxmPartialHz(m + d, 1), sp = hz < 1200 ? rxmSpecB : rxmSpecA, q = rxmPartial(sp, hz, sr); return !q.edge && q.snr >= 12 && q.rise >= 8 && q.db > own - 8 && q.db > top - 24 && rxmTruePeak(sp, hz, sr); });
    if (beside(hi, h1.db) || beside(lo, l1.db)) return { ...none, foreign: true };
    // (where the right hand is faint, anything as loud as it is)
    const least = high && h1.db <= top - 18 ? h1.db - 2 : top - 16;
    if (rxmTones(sr).some(x => x.string && x.db > least && x.midi > lo - 12 && x.midi < hi + 12 && ![0, 12, 19, 24, 28, 31, 34, 36].includes(x.midi - lo) && ![7, 16].includes(x.midi - lo))) return { ...none, foreign: true };
    if (low && high) return { both: true, onlyHigh: false, onlyLow: false, low, high };
    if (since < 200) return { ...none, low, high };
    return { both: false, onlyHigh: high && !low, onlyLow: low && !high, low, high };
  }
  // Of the pitches heard, which are certainly keys? Overtones go. So do the odd overtones of a very low key whose own
  // pitch the microphone may have missed (its third and fifth partials look like a fifth and a sixth): those are only possible.
  function rxmSift(midis, apart) {
    const all = [...midis].sort((p, q) => p - q), keys = [], maybe = [];
    const lowHere = t => { const u = t - 12; if (u < 40) return true; const hz = rxmPartialHz(u, 1); return rxmPartial(hz < 1200 ? rxmSpecB : rxmSpecA, hz, audioCtx.sampleRate).snr >= 5; };
    for (const m of all) {
      if (all.some(t => t < m && [12, 19, 24, 28, 31, 34, 36].includes(m - t))) continue;
      if (all.some(t => t < m && t <= 62 && [7, 16, 22].includes(m - t) && lowHere(t))) maybe.push(m); else keys.push(m);
    }
    if (apart) return { keys, maybe };
    // one hand played it, so the keys lie within a hand's reach of each other
    let lo = 0, most = -1;
    for (const k of keys) { const c = keys.filter(m => m >= k && m - k <= 14).length; if (c > most) { most = c; lo = k; } }
    const near = m => m >= lo && m - lo <= 14;
    return { keys: keys.filter(near), maybe: maybe.filter(near) };
  }
  // Which keys were pressed in this try at a chord, gathered once the hammer noise is over (about an eighth of a second).
  // It settles two things the check above can't: the chord played in another octave, and a chord that is simply wrong.
  let rxmTry = null;
  function rxmChordTry(now, col) {
    const since = now - rxmOnsetTs;
    if (!rxmTry || rxmTry.col !== col || rxmOnsetTs - rxmTry.last > 900) rxmTry = { col, last: rxmOnsetTs, kept: new Set(), n: 0, tally: new Map(), whole: 0, told: false };
    const y = rxmTry; y.top = y.top || new Map();   // tally: how many looks each pitch was seen in, and in how many it had a string's overtones
    if (rxmOnsetTs !== y.last) { y.last = rxmOnsetTs; y.n = 0; y.tally = new Map(); y.top = new Map(); y.told = false; }   // the next key of a rolled chord
    if (since < 125 || since > 450 || y.told) return null;
    const pc = m => ((m % 12) + 12) % 12, want = new Set(col.notes.map(n => pc(n.midi)));
    const often = i => [...y.tally].filter(([, c]) => c[i] >= 0.6 * y.n).map(([m]) => m);
    const sum = () => rxmSift(new Set([...y.kept, ...often(1)]), col.clef === "both");
    if (since <= 340) {
      y.n++;
      const tones = rxmTones(audioCtx.sampleRate), top = tones.reduce((v, x) => Math.max(v, x.db), -200);
      tones.forEach(x => { const c = y.tally.get(x.midi) || [0, 0]; c[0]++; if (x.string) c[1]++; y.tally.set(x.midi, c); if (x.string && x.db > top - 18) y.top.set(x.midi, (y.top.get(x.midi) || 0) + 1); });
      if (col.rxAnyOctave && y.n >= 3) {
        const { keys, maybe } = sum(), faint = often(0).filter(m => m > keys[0] && m - keys[0] <= 14);   // high up, a key's overtones can be too weak to see
        const got = new Set([...keys, ...maybe, ...faint].map(pc));
        const right = keys.length && [...want].every(p => got.has(p)) && keys.every(m => want.has(pc(m))) && (!col.rxBass || pc(keys[0]) === pc(col.notes[0].midi));
        y.whole = right ? y.whole + 1 : 0;
        if (y.whole >= rxmFramesFor(50, 2)) { y.told = true; return { right: true, keys }; }
      }
      return null;
    }
    y.told = true;
    if (y.n < 5) return null;
    const { keys, maybe } = sum();
    keys.forEach(m => y.kept.add(m)); maybe.forEach(m => y.kept.add(m));
    if (!keys.length) return null;
    // a key that might only be an overtone still counts once the others show that this isn't the chord
    const odd = keys.filter(m => !want.has(pc(m)));
    return { right: false, keys: [...keys, ...maybe.filter(m => odd.length || want.has(pc(m)))].sort((p, q) => p - q), odd };
  }

  /* Rhythm has its own ear. Only the moment of each strike matters there, not its pitch, and quick repeated notes are
     over before a pitch can be checked. The sound is narrowed to the middle of the piano, where the metronome's click
     has almost nothing, and a strike is a sudden rise in what is left, placed to within a few thousandths of a second. */
  const rxmBeat = { last: -1e9, floor: 0 };
  function rxmRhythmOn() {
    return !!(rxCurRhythm && !rxCurRhythm.done && ((rxPlaying === "lesson" && rxMemRhythm) || (!rxMemOn && guidedStage === 5 && getEffectiveSubmode() === "daily_guided")));
  }
  function rxmStrike(now) {
    const sr = audioCtx.sampleRate, buf = micFloatBuf, hop = Math.round(sr * 0.004), win = Math.round(sr * 0.010), steps = 38;
    const from = Math.max(1, buf.length - steps * hop - win), warm = Math.max(1, from - 600);
    const hp = Math.exp(-2 * Math.PI * 140 / sr), lp = 1 - Math.exp(-2 * Math.PI * 750 / sr);
    const sq = new Float32Array(buf.length - from);
    let h = 0, a1 = 0, b1 = 0, c1 = 0, d1 = 0;
    for (let i = warm; i < buf.length; i++) {
      h = hp * (h + buf[i] - buf[i - 1]);
      a1 += lp * (h - a1); b1 += lp * (a1 - b1); c1 += lp * (b1 - c1); d1 += lp * (c1 - d1);
      if (i >= from) sq[i - from] = d1 * d1;
    }
    const env = new Float32Array(steps);
    for (let j = 0; j < steps; j++) { let s = 0; for (let i = j * hop; i < j * hop + win; i++) s += sq[i]; env[j] = Math.sqrt(s / win); }
    // two strikes can't be much closer than the shortest note of the bar
    const bpm = PULSE_PRESETS[pulsePresetIdx].bpm || 66, short = Math.min(...rxCurRhythm.pattern.map(d => RX_BEATS[d] || 1));
    const apart = Math.max(95, Math.min(300, 0.55 * short * 60000 / bpm));
    // perfect silence is a gap in the audio, never a room: it must not lower the bar, or the room's own noise after it looks like a key
    const real = env.filter(v => v > 1e-7), quiet = real.length ? Math.min(...real) : 0;
    if (quiet) rxmBeat.floor = rxmBeat.floor ? (quiet < rxmBeat.floor ? rxmBeat.floor * 0.8 + quiet * 0.2 : Math.min(0.02, rxmBeat.floor * 1.004)) : quiet;
    const need = Math.max(0.0007, rxmBeat.floor * 3.5), full = rxmBeat.peak || 0;
    for (let j = 12; j < steps - 13; j++) {
      const ts = now - (steps - j) * 4;
      if (ts - rxmBeat.last < apart) continue;
      const low = Array.from(env.subarray(j - 12, j)).sort((p, q) => p - q)[4];   // a gap shorter than a finger can make is a hiccup in the audio, not a lift
      const high = Math.min(env[j + 2], env[j + 3], env[j + 4]), peak = Math.max(env[j + 2], env[j + 3], env[j + 4], env[j + 5]);
      // a string goes on sounding; the metronome's click, a tap or a cough is gone within a twentieth of a second
      const on = Math.min(env[j + 10], env[j + 11], env[j + 12]), under = Math.max(low, rxmBeat.floor), before = Math.max(env[j - 1], env[j - 2], env[j - 3], env[j - 4]);
      // a strike comes all at once; two strings beating against each other swell over a tenth of a second
      // (nor is a strike a whisper beside the ones before it, least of all while the last of them still rings)
      if (high < need || high < full * (ts - rxmBeat.last < 1600 ? 0.18 : 0.04) || env[j + 1] <= env[j - 1] * 1.12 || high < 1.3 * before) continue;
      // the same key struck again while it still rings adds less, but the jump is sharper than anything a ringing string does
      const again = high >= under * 1.25 && high >= 1.45 * before && on >= Math.max(0.42 * peak, 1.15 * low);
      if (again || (high >= under * 1.55 && on >= Math.max(0.45 * peak, 1.3 * low))) { rxmBeat.last = ts; rxmBeat.peak = Math.max(high, (rxmBeat.peak || 0) * 0.8); return ts; }
    }
    return 0;
  }
  // One note was asked for, a key went down, and the quick check couldn't settle on it (a neighbour in the bass, the same
  // letter in another octave). Look a little longer: a string starts at once, holds one pitch exactly, and dies away,
  // which a voice doesn't. Returns the key only when all three are true.
  let rxmOne = null;
  function rxmOneKey(now, r, col) {
    const since = now - rxmOnsetTs, sr = audioCtx.sampleRate;
    if (!rxmOne || rxmOne.on !== rxmOnsetTs || rxmOne.col !== col) rxmOne = { on: rxmOnsetTs, col, n: 0, tally: new Map(), pitch: new Map(), first: 0, told: false };
    const y = rxmOne;
    if (y.told || since < 125 || since > 470) return null;
    if (since <= 360) {
      y.n++; if (!y.first) y.first = r.rms;
      rxmTones(sr).forEach(x => {
        if (!x.string) return;
        y.tally.set(x.midi, (y.tally.get(x.midi) || 0) + 1);
        const hz = rxmPartialHz(x.midi, 1), sp = hz < 1200 ? rxmSpecB : rxmSpecA, db = sp.db; let k = Math.round(hz * sp.N / sr);
        for (const q of [k - 1, k + 1]) if (db[q] > db[k]) k = q;
        const den = db[k - 1] - 2 * db[k] + db[k + 1], at = k + (den < 0 ? 0.5 * (db[k - 1] - db[k + 1]) / den : 0);
        const p = y.pitch.get(x.midi) || []; p.push(1200 * Math.log2(at * sr / sp.N / hz)); y.pitch.set(x.midi, p);
      });
      return null;
    }
    y.told = true;
    if (y.n < rxmFramesFor(130, 4) || rxmPeakTs - rxmOnsetTs > 100 + 1.5 * rxmFrameMs || r.rms > 0.92 * rxmOnsetPeak) return null;
    const { keys } = rxmSift(new Set([...y.tally].filter(([, c]) => c >= 0.7 * y.n).map(([m]) => m)), true);
    if (keys.length !== 1) return null;
    const c = y.pitch.get(keys[0]), spread = Math.max(...c) - Math.min(...c), hz = rxmPartialHz(keys[0], 1);
    if (spread > Math.max(14, 2600 / hz) || Math.abs(c.reduce((p, q) => p + q, 0) / c.length) > 38) return null;
    // a small microphone hears a low string from its octave up, so a low key is named by whichever octave explains it better
    if (keys[0] < 57) {
      const low = keys[0] - 12, top = Math.min(2600, 10.5 * rxmPartialHz(low, 1)), peaks = rxmPeaks(sr, 50, top, false), fit = (m) => { const q = rxmFit(peaks, m, sr, top); return q.got * (0.35 + 0.65 * q.has); };
      if (peaks.length > 2 && fit(low) - fit(keys[0]) > 0.15) return low;
    }
    return keys[0];
  }
  // Is a key sounding below the chord that was asked for? Then the asked notes may only be its overtones: the same chord
  // an octave down, or in another position. Known once the hammer noise is over.
  function rxmLower(col) {
    const y = rxmTry; if (!y || y.col !== col || y.last !== rxmOnsetTs || y.n < 1) return null;
    const lo = Math.min(...col.notes.map(n => n.midi));
    return [...y.top].some(([m, c]) => m < lo && lo - m <= 14 && c >= (col.rxBass ? 0.35 : 0.6) * y.n);
  }
  /* A scale played smoothly and quickly: each key goes down while the last one still rings, so the level hardly moves and the usual
     attack is never seen. So the step being waited for is watched for itself: its own overtones, the ones the last key doesn't
     share, climbing well clear of where they were an eighth of a second ago. */
  let rxmStepSeen = 0, rxmLostTs = -1e9, rxmCarry = null;
  /* In a scale, the next step heard clearly right after an attack that was never settled means the step before it was that attack.
     Both count. (A key that was really left out brings no attack of its own, so it is still caught.) */
  function rxmSkipped(now, heard) {
    const col = currentCols[activeColIdx], next = currentCols[activeColIdx + 1];
    if (currentCols.length < 3 || !col || !next || col.rxRest || col.notes.length !== 1 || next.notes.length !== 1 || col.notes[0].solved || heard === col.notes[0].midi || heard !== next.notes[0].midi) return false;
    if (rxmLostTs < lastSolvedTs - 60 || now - rxmLostTs > 900) return false;
    rxmLostTs = -1e9; rxmCarry = { midi: heard, until: now + 600 };
    const at = activeColIdx; handleDetectedPitch(col.notes[0].midi, "mic");
    if (rxRow) rxRow.live[at] = false;   // taken on trust; what it really was is settled with the rest of the row
    return true;
  }
  function rxmStepIn(now, rms, gate, sr) {
    const col = currentCols && currentCols[activeColIdx], left = col && col.notes ? col.notes.filter(n => !n.solved).map(n => n.midi) : [];
    if (!left.length || currentCols.length < 3 || activeColIdx < 1 || col.rxRest || rms < gate || !(rxmUsed || !rxmArmed) || now - rxmOnsetTs < 130) { rxmStepSeen = 0; return 0; }
    const t = Math.min(...left), last = (currentCols[activeColIdx - 1].notes || []).map(n => n.midi); if (last.includes(t)) { rxmStepSeen = 0; return 0; }   // the same key again needs a real attack
    const back = Math.max(2, Math.min(rxmSpecA.ring.length - 1, Math.round(130 / rxmFrameMs))); let own = 0, first = false;
    for (let k = 1; k <= 5; k++) {
      const hz = rxmPartialHz(t, k); if (last.some(o => { for (let j = 1; j <= 10; j++) if (Math.abs(1200 * Math.log2(hz / rxmPartialHz(o, j))) < 70) return true; return false; })) continue;
      const sp = hz < 260 ? rxmSpecB : rxmSpecA, q = rxmPartial(sp, hz, sr), old = rxmPast(sp, back), b = Math.round(hz * sp.N / sr);
      if (!q.edge && q.snr >= 12 && q.db - Math.max(old[b - 1], old[b], old[b + 1]) >= 12 && rxmTruePeak(sp, hz, sr)) { own++; if (k === 1) first = true; }
    }
    rxmStepSeen = own >= 3 || (own >= 2 && (first || t < 50)) ? rxmStepSeen + 1 : 0;
    return rxmStepSeen >= 2 ? back : 0;
  }
  function rxmTargetMidis() {
    const col = currentCols && currentCols[activeColIdx];
    if (!col || !col.notes) return [];
    return col.notes.filter(n => !n.solved).map(n => n.midi);
  }

  function rxmListenFrame(now, sens, prof) {
    const sr = audioCtx.sampleRate;
    const dtf = now - rxmLastNow;
    if (rxmLastNow >= 0 && dtf > 4 && dtf < 250) rxmFrameMs = rxmFrameMs * 0.9 + dtf * 0.1;
    rxmLastNow = now;
    const buf = micFloatBuf;
    const N = buf.length;
    let s2 = 0;
    for (let i = N - RXM_FRAME; i < N; i++) s2 += buf[i] * buf[i];
    const rms = Math.sqrt(s2 / RXM_FRAME);
    const cfg = RXM_SENS[Math.max(0, Math.min(RXM_SENS.length - 1, micSensIdx))];
    const gate = Math.max(cfg.absGate * prof.gateMult, rxmFloor * cfg.floorMult * prof.gateMult);

    rxmSpectrum(buf, sr);

    // learn the room: the floor follows quiet stretches down fast and creeps up slowly under steady noise
    const settled = !rxmArmed || now - rxmOnsetTs > 900;
    if (!rxmFloorSeeded) { rxmFloor = Math.max(0.0002, rms); rxmFloorSeeded = true; }
    else if (rms < rxmFloor) rxmFloor = Math.max(0.0002, rxmFloor * 0.8 + rms * 0.2);
    else if (settled) rxmFloor = Math.min(0.05, rxmFloor * 1.0025);
    rxmUpdateNoise(rms < rxmFloor * 1.8, false);

    // attack: a jump over the last 100 ms and over the previous frame, clear of the floor
    const hist = rxmRmsHist;
    const prev = hist.length ? hist[hist.length - 1] : rms;
    let recentMin = rms;
    for (let i = Math.max(0, hist.length - rxmFramesFor(100, 2)); i < hist.length; i++) recentMin = Math.min(recentMin, hist[i]);
    hist.push(rms); if (hist.length > 12) hist.shift();
    // for 200 ms after an attack the room is still filling with that note, so a second attack must clearly outdo it
    const young = rxmArmed && now - rxmOnsetTs < 200;
    const levelAttack = hist.length >= 4 && rms >= gate && rms >= recentMin * 1.45 && rms >= prev * 1.15 && now - rxmOnsetTs > 90
      && (!young || rms >= rxmOnsetPeak * 1.8);
    const share = rxmNewEnergyShare(sr);
    rxmShareHist.push(share); if (rxmShareHist.length > 3) rxmShareHist.shift();
    // a new key while the last one still rings: the level hardly jumps, but most of the energy is at new pitches
    const legatoAttack = !levelAttack && hist.length >= 4 && rms >= gate && !young && now - rxmOnsetTs > 120
      && share >= 0.25 && rms >= prev * 0.9 && (rxmShareHist.length < 2 || rxmShareHist[rxmShareHist.length - 2] < share);
    const isAttack = levelAttack || legatoAttack;
    if (isAttack) {
      // a quick scale can bring the next key before the last attack was settled: remember that a key was struck there
      if (rxmArmed && !rxmUsed && now - rxmOnsetTs > 90) rxmLostTs = rxmOnsetTs;
      rxmArmed = true; rxmUsed = false; rxmUsedMidis = new Set(); rxmPitchHist = [];
      rxmOnsetTs = now; rxmOnsetAt = rxmTaken; rxmOnsetPeak = rms; rxmPeakTs = now; rxmAttackLevels = [];
      rxmPreRms = Math.max(1e-6, recentMin); rxmLevelOnset = levelAttack;
      rxmSnapshotPre(rxmBack(100));
    } else {
      const back = rxmStepIn(now, rms, gate, sr);
      if (back) {
        rxmArmed = true; rxmUsed = false; rxmUsedMidis = new Set(); rxmPitchHist = []; rxmStepSeen = 0;
        rxmOnsetTs = now - 50; rxmOnsetAt = rxmTaken - Math.round(0.05 * sr); rxmOnsetPeak = rms; rxmPeakTs = now - 50; rxmAttackLevels = [[now - 50, rms]]; rxmEarlyRms = rms;
        rxmPreRms = Math.max(1e-6, rms); rxmLevelOnset = false; rxmSnapshotPre(back);
      } else if (rxmArmed && now - rxmOnsetTs > 750) rxmArmed = false;
    }
    if (rxmArmed && rms > rxmOnsetPeak) rxmOnsetPeak = rms;
    // when the sound first came close to its loudest; judged by time, so a phone drawing fewer frames still reads it right
    if (rxmArmed && now - rxmOnsetTs <= 400) {
      rxmAttackLevels.push([now, rms]);
      const near = rxmAttackLevels.find(x => x[1] >= rxmOnsetPeak * 0.85);
      rxmPeakTs = near ? near[0] : now;
    }
    if (rxmArmed && now - rxmOnsetTs <= 36) rxmEarlyRms = rms;
    const meterOn = rms >= gate;
    if (!rxmArmed || rxmUsed || now - rxmOnsetTs < 25) return { rms, gate, meterOn, armed: rxmArmed };

    // pitch right after the attack
    if (!rxmMpm && window.Pitchy && window.Pitchy.PitchDetector) rxmMpm = window.Pitchy.PitchDetector.forFloat32Array(RXM_PITCH_N);
    let hz = 0, clarity = 0;
    if (rxmMpm) { const r = rxmMpm.findPitch(buf.subarray(N - RXM_PITCH_N), sr); hz = r[0]; clarity = r[1]; }
    let entry = null;
    if (hz >= 26 && hz <= 4400 && clarity > 0.5) {
      const midiF = 69 + 12 * Math.log2(hz / tuningA4Hz) - rxmTuneCents / 100;
      let m0 = Math.round(midiF), cents = (midiF - m0) * 100 - rxOwn(m0);
      if (Math.abs(cents) > 30) for (const m of [m0 - 1, m0 + 1]) { const c = (midiF - m) * 100 - rxOwn(m); if (Math.abs(c) < Math.abs(cents)) { m0 = m; cents = c; } }   // a key that stands off the rest can lie nearer to where the next one ought to be
      const res = rxmResolveOctave(m0, sr);
      entry = { midi: res.midi, cents, clarity, ev: res.ev, ts: now };
    }
    // While an earlier key still sounds, the pitch tracker can lose the new note in the mixture.
    // Then check the asked-for note directly: most of its harmonics, odd ones included, must have just appeared.
    const tgts = rxmTargetMidis();
    // The pitch tracker can name a harmonic of the asked-for note (a laptop mic barely hears a low string's
    // fundamental), or the octave below it. If the asked-for note's own harmonics are there, it is that note.
    if (entry && !tgts.includes(entry.midi)) {
      for (const t of tgts) {
        const d = entry.midi - t;
        if (d !== 12 && d !== 19 && d !== 24 && d !== -12) continue;
        const tev = rxmEvidence(t, sr);
        const has = (k, snr) => !!(tev.p[k] && tev.p[k].snr >= snr && tev.p[k].rise >= 6);
        let own = 0;
        if (d === -12) {
          // heard an octave low: the lower note's odd harmonics would have to be there
          // (the knock of the key and the last note fill in a little of everything, so an odd one far below the even ones is only that)
          const cev = entry.ev, much = cev.p[2] ? Math.max(cev.p[2].db, cev.p[4] ? cev.p[4].db : -200) - 14 : -999;
          const c = (k) => !!(cev.p[k] && cev.p[k].snr >= 10 && cev.p[k].rise >= 8 && cev.p[k].db > much);
          if (!c(1) && !c(3) && has(1, 8) && has(2, 8)) own = 9;
        } else {
          const ratio = d === 12 ? 2 : d === 19 ? 3 : 4;
          for (let k = 1; k <= 7; k++) if (k % ratio !== 0 && has(k, 8)) own++;
          if (d === 12 && has(3, 10)) own++;
        }
        if (own >= 2) { entry = { midi: t, cents: entry.cents, clarity: entry.clarity, ev: tev, ts: now, fixed: d }; break; }
      }
    }
    if (tgts.length === 1 && (!entry || entry.midi !== tgts[0])) {
      const tev = rxmEvidence(tgts[0], sr);
      const isFresh = (k) => !!(tev.p[k] && tev.p[k].snr >= 10 && tev.p[k].rise >= 10);
      let fresh = 0;
      for (let k = 1; k <= 6; k++) if (isFresh(k)) fresh++;
      // below about 160 Hz a laptop mic hardly hears the fundamental, so lean on the 2nd to 5th harmonics
      const low = rxmPartialHz(tgts[0], 1) < 160;
      const oddFresh = low ? (isFresh(3) && (isFresh(2) || isFresh(4) || isFresh(5))) : (isFresh(1) && (isFresh(2) || isFresh(3)));
      if (fresh >= (low ? 3 : 4) && oddFresh && (!entry || entry.clarity < 0.93)) entry = { midi: tgts[0], cents: 0, clarity: 0.9, ev: tev, ts: now, direct: true };
    }
    rxmPitchHist.push(entry);
    if (rxmPitchHist.length > 8) rxmPitchHist.shift();
    if (!entry) return { rms, gate, meterOn, armed: true };

    const targets = rxmTargetMidis(), askCol = currentCols && currentCols[activeColIdx];
    const isTarget = targets.includes(entry.midi) || (!!askCol && askCol.rxAnyOctave && askCol.notes.length === 1 && (((entry.midi - askCol.notes[0].midi) % 12) + 12) % 12 === 0);
    const baseNeed = rxmFramesFor(cfg.frames * 1000 / 60, 4);
    const need = isTarget ? baseNeed : baseNeed + rxmFramesFor(2000 / 60, 1);
    const minClar = isTarget ? cfg.clarity + prof.clarityAdd - 0.05 : Math.max(0.9, cfg.clarity + prof.clarityAdd);
    const tail = rxmPitchHist.slice(-need);
    if (tail.length < need || tail.some(e => !e || e.midi !== entry.midi || e.clarity < minClar)) return { rms, gate, meterOn, armed: true, entry };
    let cMin = 999, cMax = -999;
    for (const e of tail) { cMin = Math.min(cMin, e.cents); cMax = Math.max(cMax, e.cents); }
    const centsLimit = isTarget ? 42 : 30;
    if (Math.abs(entry.cents) > centsLimit || cMax - cMin > 12) return { rms, gate, meterOn, armed: true, entry };

    // piano-like: two or more harmonics clear of the room, loudest at the attack, still sounding
    const ev = entry.ev;
    const f0 = rxmPartialHz(entry.midi, 1);
    // the top two octaves are short, thin sounds under a loud knock of the key, so the asked-for note gets more room there
    const high = isTarget && f0 > 900;
    const needCount = f0 > (high ? 1200 : 1400) ? 1 : f0 > 500 ? 2 : 3;
    const sn = (k) => (ev.p[k] ? ev.p[k].snr : 0);
    const strongest = Math.max(sn(1), sn(2), sn(3));
    if (ev.count < needCount || strongest < 12 || (sn(1) < 8 && sn(2) < 8)) return { rms, gate, meterOn, armed: true, entry, why: 'harmonics' };
    // a whistle or a beep is one pure tone; a piano string always has overtones that start with it, though on a small upright
    // those of the top notes are very faint
    if (f0 <= 1400) {
      const snrs = ev.p.slice(1).map(q => (q ? q.snr : 0)).sort((a, b) => b - a);
      if (snrs[0] - (snrs[1] || 0) > (high ? 46 : 30)) return { rms, gate, meterOn, armed: true, entry, why: 'pure-tone' };
    }
    // the note's own harmonics must be new with this attack (a re-struck string only gets louder, so it needs less)
    const restrike = entry.midi === rxmLastAccMidi && now - rxmLastAccTs < 4000;
    if (ev.rise < (restrike ? 5 : 10)) return { rms, gate, meterOn, armed: true, entry, why: 'not-new' };
    if (!restrike) {
      const top = ev.p.slice(1, 7).filter(Boolean).sort((a, b) => b.snr - a.snr).slice(0, 3);
      if (top.filter(q => q.rise >= 12).length < 2) return { rms, gate, meterOn, armed: true, entry, why: 'not-new' };
    }
    // a hammer reaches full level at once; a voice, a hum or a whistle fades in (allow for the gap between frames)
    // (a note out of silence in an echoey room also builds up, but its harmonics rise far more than any voice's)
    if (rxmPeakTs - rxmOnsetTs > 100 + 1.5 * rxmFrameMs) return { rms, gate, meterOn, armed: true, entry, why: 'swell' };
    if (ev.rise < (high ? 18 : 30) && rxmEarlyRms < rxmOnsetPeak * 0.4) return { rms, gate, meterOn, armed: true, entry, why: 'slow-attack' };
    if (now - rxmOnsetTs > 400) return { rms, gate, meterOn, armed: true, entry, why: 'late' };
    if (rms < rxmOnsetPeak * (high ? 0.04 : 0.22) || rms < gate * 0.6) return { rms, gate, meterOn, armed: true, entry, why: 'died' };
    if (now - rxmOnsetTs < 60) return { rms, gate, meterOn, armed: true, entry };

    // A wrong note is called only when it is clear: not a harmonic of the asked-for note, and the asked-for
    // note is not sounding too. Anything less is treated as unsure, and Reflex keeps listening.
    if (!isTarget) {
      for (const t of targets) {
        const d = entry.midi - t;
        if (d === 19 || d === -19) return { rms, gate, meterOn, armed: true, entry, why: 'unsure' };
        const tev = rxmEvidence(t, audioCtx.sampleRate);
        let tf = 0;
        for (let k = 1; k <= 6; k++) if (tev.p[k] && tev.p[k].snr >= 10 && tev.p[k].rise >= 8) tf++;
        if (tf >= 3) return { rms, gate, meterOn, armed: true, entry, why: 'unsure' };
        if ((d === 12 || d === -12 || d === 24 || d === -24) && entry.clarity < 0.93) return { rms, gate, meterOn, armed: true, entry, why: 'unsure' };
      }
    }
    // where several notes are asked for at once, the chord check and the keys heard decide; one pitch caught in the mixture
    // says nothing about which position was played
    const col = currentCols && currentCols[activeColIdx];
    const multi = !!(col && col.notes && col.notes.length > 1);
    if (multi) return { rms, gate, meterOn, armed: true, entry, why: 'chord' };
    if (rxmUsedMidis.has(entry.midi)) return { rms, gate, meterOn, armed: true, entry };
    // the same letter an octave off, or a neighbour in the bass, can pass everything above
    if (isTarget && targets.length === 1) {
      const v = rxmJudge(targets[0], now, !!(askCol && askCol.rxAnyOctave), restrike);
      if (!v) { rxmPend = { t: targets[0], on: rxmOnsetTs, any: !!(askCol && askCol.rxAnyOctave), again: restrike }; return { rms, gate, meterOn, armed: true, entry, why: 'octave?' }; }
      if (v !== 1) entry = Object.assign({}, entry, { midi: v });
    }

    // and it has to be a key: at the first note of a row, where all sorts may be heard before it, more surely so, and less where no second look follows
    if (isTarget && targets.includes(entry.midi)) { const y = rxmAsk(entry.midi); if (y != null ? y < (rxRowOn() ? (activeColIdx ? 0 : 2.5) : !rxSoloOn() && now - rxmOnsetTs > 300 ? -1.5 : 0) : micWorkletNode && now - rxmOnsetTs < 140) return { rms, gate, meterOn, armed: true, entry, why: 'a key?' }; }
    else if (!isTarget) { const after = rxRowOn() && rxRow.slip[activeColIdx] && currentCols[activeColIdx + 1], on = after && after.notes.length === 1 && after.notes[0].midi === entry.midi;   // after a slip, the next note means you have played on
      if (!on && (rxSoloOn() || rxRowOn())) return { rms, gate, meterOn, armed: true, entry, why: 'left to the second look' }; if (micWorkletNode) { const y = now - rxmOnsetTs < 220 ? null : rxmAsk(entry.midi); if (y == null || y < 2) return { rms, gate, meterOn, armed: true, entry, why: 'a key?' }; } }
    rxmUsedMidis.add(entry.midi);
    rxmLastAccMidi = entry.midi; rxmLastAccTs = now;
    if (!multi || targets.length <= 1) rxmUsed = true;
    // learn the piano's own tuning from clear notes (an untuned piano can sit a quarter tone flat)
    if (entry.clarity >= 0.9) {
      const avgC = tail.reduce((a, e) => a + e.cents, 0) / tail.length;
      rxmTuneHist.push(avgC + rxmTuneCents); if (rxmTuneHist.length > 9) rxmTuneHist.shift();
      if (rxmTuneHist.length >= 5) {
        const sorted = [...rxmTuneHist].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        rxmTuneCents = Math.max(-RX_OFF, Math.min(RX_OFF, Math.abs(med) < 8 ? 0 : med));
      }
    }
    return { rms, gate, meterOn, armed: true, entry, accept: entry.midi };
  }

  // What Reflex hears, shown beside the meter: note name with octave, and how far off pitch in cents.
  function rxmNoteLabel(midi, entry) {
    let name = String(midi);
    try { name = formatMidiNoteName(midi, false); } catch (_) {}
    if (!entry || entry.direct || !isFinite(entry.cents)) return name;
    const c = Math.round(entry.cents + rxmTuneCents);
    return name + " " + (c > 0 ? "+" : c < 0 ? "\u2212" : "\u00b1") + Math.abs(c) + "\u00a2";
  }

  // A short record of what the listener decided, and the last 30 seconds of mic audio, for troubleshooting.
  const rxmDiag = { log: [], rec: null, recPos: 0, recFull: false, run: 0, at: 0, mic: null };   // run: how many samples there have been since the last gap; at: when the last of them came
  function rxmDiagLog(now, r) {
    if (!r.entry && r.accept == null) return;
    const e = r.entry;
    rxmDiag.log.push({ t: Math.round(now), m: e ? e.midi : null, c: e ? Math.round(e.cents) : null, q: e ? +e.clarity.toFixed(2) : null,
      d: e && e.direct ? 1 : 0, f: e && e.fixed ? e.fixed : 0, why: r.why || null, acc: r.accept != null ? r.accept : null,
      rms: +r.rms.toFixed(4), tg: rxmTargetMidis().join(",") });
    if (rxmDiag.log.length > 600) rxmDiag.log.splice(0, 100);
  }
  function rxmRecPush(samples) {
    if (!audioCtx) return;
    const len = Math.round(audioCtx.sampleRate * 30);
    if (!rxmDiag.rec || rxmDiag.rec.length !== len) { rxmDiag.rec = new Int16Array(len); rxmDiag.recPos = 0; rxmDiag.recFull = false; rxmDiag.run = 0; }
    const rec = rxmDiag.rec, now = performance.now(); rxmTaken += samples.length;
    if (now - rxmDiag.at > 1500) rxmDiag.run = 0;   // the microphone was off for a while: what comes before that is another time
    rxmDiag.at = now; rxmDiag.run += samples.length;
    for (let i = 0; i < samples.length; i++) {
      const v = Math.max(-1, Math.min(1, samples[i]));
      rec[rxmDiag.recPos] = v * 32767;
      if (++rxmDiag.recPos >= rec.length) { rxmDiag.recPos = 0; rxmDiag.recFull = true; }
    }
  }
  // A context made before the mic opened can run at a different rate from the mic (iPhones switch rates when
  // recording starts). Rebuild it so the listener and the mic agree. The piano's clips belong to no context, so they carry over.
  function rxmRebuildAudioContext() {
    try { if (audioCtx && audioCtx.close) audioCtx.close(); } catch (_) {}
    audioCtx = null; workletLoadedOnCtx = false;   // the recorder belongs to the context it was loaded into, and without it the closer look has nothing to go by
    ensureAudioContext();
  }
  async function rxmCheckMicTrack(stream) {
    const info = { at: Date.now() };
    try {
      const tr = stream.getAudioTracks()[0];
      let st = tr && tr.getSettings ? tr.getSettings() : {};
      // some phones report voice processing on even after asking for it off; ask once more on the open track
      if (tr && tr.applyConstraints && (st.echoCancellation === true || st.noiseSuppression === true || st.autoGainControl === true)) {
        info.reapplied = true;
        try { await tr.applyConstraints({ echoCancellation: false, noiseSuppression: false, autoGainControl: false }); } catch (e) { info.reapplyError = String(e && e.name || e); }
        st = tr.getSettings ? tr.getSettings() : st;
      }
      info.label = tr ? tr.label : "";
      info.trackRate = st.sampleRate || null;
      info.echoCancellation = st.echoCancellation; info.noiseSuppression = st.noiseSuppression; info.autoGainControl = st.autoGainControl;
      info.channelCount = st.channelCount || null;
    } catch (e) { info.error = String(e); }
    if (!audioCtx) ensureAudioContext();
    info.ctxRateBefore = audioCtx ? audioCtx.sampleRate : null;
    if (audioCtx && info.trackRate && Math.abs(audioCtx.sampleRate - info.trackRate) > 1) { rxmRebuildAudioContext(); info.rebuilt = true; }
    info.ctxRate = audioCtx ? audioCtx.sampleRate : null;
    rxmDiag.mic = info;
    return info;
  }
  window.__rxmDiag = {
    log: () => rxmDiag.log.slice(),
    tuneCents: () => rxmTuneCents,
    sampleRate: () => (audioCtx ? audioCtx.sampleRate : 0),
    // what the browser says about the mic: its rate and whether the phone's voice processing is on
    mic: () => rxmDiag.mic,
    // the recording as 16-bit samples in time order, base64-encoded
    audioBase64: () => {
      const rec = rxmDiag.rec; if (!rec) return "";
      const ordered = rxmDiag.recFull ? new Int16Array(rec.length) : rec.slice(0, rxmDiag.recPos);
      if (rxmDiag.recFull) { ordered.set(rec.subarray(rxmDiag.recPos), 0); ordered.set(rec.subarray(0, rxmDiag.recPos), rec.length - rxmDiag.recPos); }
      const bytes = new Uint8Array(ordered.buffer);
      let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    }
  };

  /* Two things that go wrong while listening: the phone takes the microphone away (a call, Siri, another app), which
     leaves perfect silence or a stopped audio clock, and no piano is within earshot when a lesson opens. */
  let rxmZeroSince = 0, rxmStillSince = 0, rxmRestartAt = -1e9, rxmResumeAt = 0, rxmStartedAt = 0, rxmToldFor = null;
  function rxmWatch(now, rms) {
    if (audioCtx && audioCtx.state !== "running" && audioCtx.state !== "closed" && now - rxmResumeAt > 700) { rxmResumeAt = now; audioCtx.resume().catch(() => {}); }
    if (rms > 0) rxmZeroSince = 0;
    else if (!rxmZeroSince) rxmZeroSince = now;
    else if (now - rxmZeroSince > 2500 && now - rxmRestartAt > 12000 && !document.hidden) { rxmRestartAt = now; rxmZeroSince = 0; startMicrophoneStream(selectedMicDeviceId || null); return; }
    // or the sound just stops coming, and what is read is the same last moment over and over, in which no key is ever struck
    if (!micWorkletNode || !rxmDiag.at || now - rxmDiag.at < 1000) rxmStillSince = 0;
    else if (!rxmStillSince) rxmStillSince = now;
    else if (now - rxmStillSince > 2000 && now - rxmRestartAt > 12000 && !document.hidden) { rxmRestartAt = now; rxmStillSince = 0; rxmDiag.at = 0; rxmRebuildAudioContext(); startMicrophoneStream(selectedMicDeviceId || null); return; }
    const c = rxPlaying === "lesson" && rxMem.s && rxMem.s.cur;
    if (c && c.kind === "warm" && !c.done && !rxAns && rxmToldFor !== c && now - Math.max(promptStartTs, rxmOnsetTs, rxmStartedAt) > 9000) {
      rxmToldFor = c;
      setVerdict("neutral", "Reflex can’t hear a piano yet", null, "Move this device closer to it and play middle C.");
    }
  }

  function pollMicrophoneLoopBody() {
    if (window.__REFLEX_GEN__ !== MY_BOOT_GEN) return;
    if (!micActive || !micAnalyser || !micFloatBuf) return;

    const now = performance.now();
    if (ghostNote && now >= ghostNote.untilTs) {
      ghostNote = null;
      renderVexFlowScore();
    }

    readLatestTimeDomainBuffer(micFloatBuf);

    const tailStart = micFloatBuf.length - 2048;
    let sumSq = 0;
    for (let i = tailStart; i < micFloatBuf.length; i++) sumSq += micFloatBuf[i] * micFloatBuf[i];
    const rms2048 = Math.sqrt(sumSq / 2048);
    rxmWatch(now, rms2048);
    if (rms2048 < minRmsSinceSolve) minRmsSinceSolve = rms2048;

    const meterPct = Math.min(100, Math.round(Math.pow(Math.min(1, rms2048 * 16), 0.58) * 100));
    document.getElementById("micLevelBar").style.opacity = (meterPct / 100).toFixed(2);

    // Tune Out Room: 75 quiet frames set the noise floor directly
    if (isCalibratingRoom && micFreqDbBuf) {
      micAnalyser.getFloatFrequencyData(micFreqDbBuf);
      const bandSnap = new Float32Array(64);
      const nBins = micFreqDbBuf.length;
      for (let b = 0; b < 64; b++) {
        const s = Math.floor((b / 64) * nBins);
        const e = Math.max(s + 1, Math.floor(((b + 1) / 64) * nBins));
        let acc = 0;
        for (let k = s; k < e; k++) acc += micFreqDbBuf[k];
        bandSnap[b] = acc / (e - s);
      }
      calibrationFrames.push(bandSnap);
      calibrationRmsSum += rms2048;
      if (audioCtx) {
        rxmSpectrum(micFloatBuf, audioCtx.sampleRate);
        rxmUpdateNoise(true, true);
      }
      if (calibrationFrames.length >= 75) {
        rxmFloor = Math.max(0.0002, Math.min(0.05, (calibrationRmsSum / calibrationFrames.length) * 1.1));
        rxmFloorSeeded = true;
        finishRoomCalibration();
      }
      requestAnimationFrame(pollMicrophoneLoop);
      return;
    }

    const pulseDot = document.getElementById("livePulseDot");
    const topDot = document.getElementById("topMicDot");

    // While Reflex plays a note itself (Hear, ear prompts, part changes) nothing counts, and a new attack is needed after.
    if (now < ignoreMicUntilTs) {
      rxmResetListening();
      voteFrames = 0; chordVoteFrames = 0; partialHighFrames = 0; partialLowFrames = 0;
      if (pulseDot) pulseDot.style.transform = "scale(1)";
      if (topDot) topDot.style.transform = "scale(1)";
      requestAnimationFrame(pollMicrophoneLoop);
      return;
    }

    const prof = MIC_PROFILE_MODS[state.micProfile] || MIC_PROFILE_MODS.room;
    const sens = MIC_SENS_PRESETS[micSensIdx];
    const r = rxmListenFrame(now, sens, prof);
    if (rxmRhythmOn()) {
      const hit = advancingTimer || overlayState || rxTakeOn ? 0 : rxmStrike(now);
      if (r.accept != null) r.accept = null;
      const col = currentCols[activeColIdx];
      if (hit && col && !col.rxRest) {
        col.notes.forEach(n => { n.solved = true; });
        ghostNote = null; lastSolvedTs = now; lastSolvedMidi = 67;
        markGuidedActivity();
        renderVexFlowScore();
        completeCurrentColumn(hit, 67, false);
      }
    }
    rxmLastDebug = r;
    ambientRms = rxmFloor;

    const lit = r.meterOn ? "scale(1.38)" : "scale(1)";
    if (pulseDot) pulseDot.style.transform = lit;
    if (topDot) topDot.style.transform = lit;
    const engineTag = document.getElementById("micEngineTag");

    // Chords and two-hand octaves: checked on the full spectrum, but only in the moments after an attack.
    const activeCol = currentCols[activeColIdx];
    if (activeCol && activeCol.notes.length > 1 && !advancingTimer && !overlayState && micFreqDbBuf && !rxTakeOn
        && rxmArmed && !rxmUsed && now - rxmOnsetTs >= 30) {
      micAnalyser.getFloatFrequencyData(micFreqDbBuf);
      const unsolvedNotes = activeCol.notes.filter(n => !n.solved).sort((a, b) => a.midi - b.midi);
      const allColMidis = activeCol.notes.map(n => n.midi).sort((a, b) => a - b);
      const isOctavePair = allColMidis.length === 2 && (allColMidis[1] - allColMidis[0] === 12 || allColMidis[1] - allColMidis[0] === 24);
      if (isOctavePair && unsolvedNotes.length) {
        let octRes = rxmOctaveCheck(now, allColMidis[0], allColMidis[1]), moved = null;
        // in a scale it is the keys and the hands that count: either hand may be an octave from where it is written, as long
        // as they are one or two octaves apart. (An octave up for both is left out: the right hand alone would pass for it.)
        if (!octRes.both && !octRes.foreign && activeCol.clef === "both" && (activeCol.rxHands || getEffectiveSubmode() === "scales") && unsolvedNotes.length === 2) {
          const [lo, hi] = allColMidis;
          for (const [a, b] of [[12, 0], [0, -12], [-12, 0], [0, 12], [-12, -12]]) {
            const gap = hi + b - lo - a; if ((gap !== 12 && gap !== 24) || lo + a < 36) continue;
            const alt = rxmOctaveCheck(now, lo + a, hi + b, true); if (alt.both) { octRes = alt; moved = [a, b]; break; }
          }
        }
        // both keys have to have been struck, wherever the checks put them, and at the first step for certain. And where they can't tell, the closer look may
        if (now - rxmOnsetTs >= 118 && now - rxmOnsetTs < 450) {
          const at = moved ? [allColMidis[0] + moved[0], allColMidis[1] + moved[1]] : allColMidis, own = rxmClosely([{ m: allColMidis[0], others: [allColMidis[1]] }, { m: allColMidis[1], others: [allColMidis[0]] }]);
          if (own && own[0] > (activeColIdx ? 1.5 : 3) && own[1] > (activeColIdx ? -1 : 1) && !octRes.foreign) { octRes = Object.assign({}, octRes, { both: true }); moved = null; }
          else if (own && octRes.both) { const y = moved ? rxmClosely([{ m: at[0], others: [at[1]] }, { m: at[1], others: [at[0]] }]) : own; if (y && Math.min(...y) < (activeColIdx ? 0 : 1.5)) octRes = Object.assign({}, octRes, { both: false }); }
        } else if (micWorkletNode && now - rxmOnsetTs < 118) octRes = Object.assign({}, octRes, { both: false });
        // one hand already heard: only the other is waited for
        if (unsolvedNotes.length === 1 && (unsolvedNotes[0].midi === allColMidis[0] ? octRes.low : octRes.high)) octRes.both = true;
        if (octRes.both) {
          chordVoteFrames++; partialHighFrames = 0; partialLowFrames = 0;
          if (engineTag) engineTag.textContent = "Heard octave";
          if (chordVoteFrames >= rxmFramesFor(34, 2)) {
            chordVoteFrames = 0; voteFrames = 0; rxmUsed = true;
            completeSimultaneousChordFromMic();
            requestAnimationFrame(pollMicrophoneLoop);
            return;
          }
        } else if (octRes.onlyHigh) {
          chordVoteFrames = 0; partialHighFrames++;
          if (partialHighFrames >= rxmFramesFor(100, 3)) { partialHighFrames = 0; rxmUsed = true; handlePartialOctaveHandFromMic(activeCol.notes.find(n => n.midi === allColMidis[1]), "Left Hand octave"); }
        } else if (octRes.onlyLow) {
          chordVoteFrames = 0; partialLowFrames++;
          if (partialLowFrames >= rxmFramesFor(100, 3)) {
            partialLowFrames = 0; rxmUsed = true; const low = activeCol.notes.find(n => n.midi === allColMidis[0]);
            // the right hand can hide inside the left's overtones, so when both have been played again it is taken as heard
            if (low.solved) { completeSimultaneousChordFromMic(); requestAnimationFrame(pollMicrophoneLoop); return; }
            handlePartialOctaveHandFromMic(low, "Right Hand octave");
          }
        } else {
          chordVoteFrames = 0;
        }
        const got = rxmUsed ? null : rxmChordTry(now, activeCol);
        if (got && !got.right && got.odd.length && got.keys.length > 1 && !rxSoloOn() && !rxRowOn() && rxmAll(got.keys, 1)) rxHeardChord(got.keys, got.odd);
      } else if (unsolvedNotes.length >= 1) {
        // Check the whole chord: notes already heard are still ringing and are chord tones, not intruders.
        const checkMidis = allColMidis;
        const cc = now - rxmOnsetTs <= 900 ? rxmChordCheck(now, checkMidis, r.entry, new Set(activeCol.notes.filter(n => n.solved).map(n => n.midi))) : { complete: false, status: [] };
        if (engineTag && cc.status.length) engineTag.textContent = "Chord: " + cc.status.map(x => (x.heard ? "" : "?") + rxmNoteLabel(x.midi, null)).join(" ");
        const got = rxmChordTry(now, activeCol);
        // where the octave or the position matters, make sure nothing is sounding underneath
        const lower = activeCol.clef === "both" || (activeCol.rxAnyOctave && !activeCol.rxBass) || unsolvedNotes.length < activeCol.notes.length ? false : now - rxmOnsetTs < (activeCol.rxBass ? 220 : 160) ? null : rxmLower(activeCol);
        if (cc.complete && lower === false && rxmStruck(checkMidis, now)) {
          chordVoteFrames = 0; voteFrames = 0; rxmUsed = true;
          if (engineTag) engineTag.textContent = "Heard chord " + cc.status.map(x => rxmNoteLabel(x.midi, null)).join(" ");
          completeSimultaneousChordFromMic();
          requestAnimationFrame(pollMicrophoneLoop);
          return;
        }
        chordVoteFrames = 0;
        if (got) {
          if (engineTag) engineTag.textContent = "Heard " + got.keys.map(m => rxmNoteLabel(m, null)).join(" ");
          if (got.right) {
            if (rxmStruck(got.keys, now)) {
              rxmUsed = true;
              completeSimultaneousChordFromMic(got.keys);
              requestAnimationFrame(pollMicrophoneLoop);
              return;
            }
          } else if (got.odd.length ? !rxSoloOn() && !rxRowOn() && rxmAll(got.keys, 1) : rxmAll(got.keys, 0)) rxHeardChord(got.keys, got.odd);
        }
      }
    } else {
      chordVoteFrames = 0;
    }

    if (r.accept == null && activeCol && activeCol.notes.length === 1 && !activeCol.rxRest && !advancingTimer && !overlayState && !rxTakeOn && !rxmRhythmOn() && rxmArmed && !rxmUsed) {
      let key = rxmPending(now);
      if (key == null && !(currentCols.length > 2)) {
        key = rxmOneKey(now, r, activeCol);
        if (key != null && key === activeCol.notes[0].midi && !activeCol.notes[0].solved) { const v = rxmJudge(key, now, !!activeCol.rxAnyOctave); key = v === 1 ? key : v || null; }
      }
      if (key != null && (rxSoloOn() || rxRowOn()) && key !== activeCol.notes[0].midi && !(activeCol.rxAnyOctave && (key - activeCol.notes[0].midi) % 12 === 0)) key = null;   // a wrong key is told by the second look
      if (key != null) { const y = rxmAsk(key); if (y != null && y < 0) key = null; }
      if (key == null && now - rxmOnsetTs >= 118 && now - rxmOnsetTs < 450 && !activeCol.rxAnyOctave) { const y = rxmAsk(activeCol.notes[0].midi); if (y != null && y > (!rxSoloOn() && !rxRowOn() && now - rxmOnsetTs > 250 ? 0.5 : 2.5)) key = activeCol.notes[0].midi; }
      if (key == null && !activeCol.rxAnyOctave && !activeCol.notes[0].solved && rxElsewhere(activeCol.notes[0].midi, now)) key = activeCol.notes[0].midi;
      if (key != null) { r.accept = key; rxmUsed = true; rxmLastAccMidi = key; rxmLastAccTs = now; }
    }
    if (rxmCarry && r.accept == null && !advancingTimer && !overlayState) {
      if (now > rxmCarry.until || !activeCol || activeCol.notes.length !== 1) rxmCarry = null;
      else if (activeCol.notes[0].midi === rxmCarry.midi && !activeCol.notes[0].solved) { r.accept = rxmCarry.midi; rxmCarry = null; }
    }
    if (rxWarmOn()) { const m = currentCols[0].notes[0].midi; if (r.accept === m) rxWarmLater(m); else if (rxWarmListen(now, r)) { r.accept = m; rxmUsed = true; rxmLastAccMidi = m; rxmLastAccTs = now; } }
    rxmDiagLog(now, r);
    if (r.accept != null) {
      if (engineTag) engineTag.textContent = "Heard " + rxmNoteLabel(r.accept, r.entry);
      lastAcceptedMidi = r.accept;
      lastAcceptedTs = now;
      if (!rxmSkipped(now, r.accept)) handleDetectedPitch(r.accept, "mic");
    } else if (engineTag && r.armed && r.entry && !(activeCol && activeCol.notes.length > 1)) {
      engineTag.textContent = "Hearing " + rxmNoteLabel(r.entry.midi, r.entry);
    } else if (engineTag && !r.armed && now - lastAcceptedTs > 1500) {
      engineTag.textContent = "Listening";
    }

    requestAnimationFrame(pollMicrophoneLoop);
  }

  function teardownMicAudioGraph() {
    if (micWorkletNode) {
      try {
        micWorkletNode.port.onmessage = null;
        micWorkletNode.disconnect();
      } catch (_) {}
      micWorkletNode = null;
    }
    if (micSourceNode) {
      try { micSourceNode.disconnect(); } catch (_) {}
      micSourceNode = null;
    }
    if (micAnalyser) {
      try { micAnalyser.disconnect(); } catch (_) {}
      micAnalyser = null;
    }
    if (micZeroGainNode) {
      try { micZeroGainNode.disconnect(); } catch (_) {}
      micZeroGainNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach(t => t.stop());
      micStream = null;
    }
    workletSamplesReady = 0;
  }

  async function attachOptionalAudioWorklet(ctx, sourceNode, zeroGain) {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === "undefined") return false;
    try {
      if (!workletLoadedOnCtx) {
        const workletCode = `
          class ReflexCaptureProcessor extends AudioWorkletProcessor {
            constructor() {
              super();
              this._chunk = new Float32Array(512);
              this._offset = 0;
              this._yinWin = new Float32Array(2048);
              this._yinDiff = new Float32Array(1024);
              this._yinCmnd = new Float32Array(1024);
              this._hopCount = 0;
            }
            _estimateYin() {
              const W = 1024;
              const buf = this._yinWin;
              let sumSq = 0;
              for (let i = 0; i < 2048; i++) sumSq += buf[i] * buf[i];
              const rms = Math.sqrt(sumSq / 2048);
              if (rms < 0.0012) return null;
              const maxTau = Math.min(W - 2, Math.floor(sampleRate / 48));
              const minTau = Math.max(4, Math.floor(sampleRate / 1550));
              const diff = this._yinDiff;
              const cmnd = this._yinCmnd;
              cmnd[0] = 1;
              let runSum = 0;
              for (let tau = 1; tau <= maxTau; tau++) {
                let s = 0;
                for (let i = 0; i < W; i += 2) {
                  const d = buf[i] - buf[i + tau];
                  s += d * d;
                }
                diff[tau] = s * 2;
                runSum += diff[tau];
                cmnd[tau] = runSum > 0 ? (diff[tau] * tau) / runSum : 1;
              }
              let bestTau = -1;
              for (let tau = minTau; tau < maxTau; tau++) {
                if (cmnd[tau] < 0.22) {
                  while (tau + 1 < maxTau && cmnd[tau + 1] < cmnd[tau]) tau++;
                  bestTau = tau;
                  break;
                }
              }
              if (bestTau < 0) return null;
              const y1 = cmnd[bestTau - 1], y2 = cmnd[bestTau], y3 = cmnd[bestTau + 1];
              const denom = 2 * (2 * y2 - y1 - y3);
              const trueTau = Math.abs(denom) > 1e-7 ? bestTau + (y3 - y1) / denom : bestTau;
              return { hz: sampleRate / trueTau, clarity: Math.max(0, 1 - y2), rms };
            }
            process(inputs) {
              const input = inputs[0];
              if (input && input[0]) {
                const ch = input[0];
                for (let i = 0; i < ch.length; i++) {
                  this._chunk[this._offset++] = ch[i];
                  if (this._offset >= 512) {
                    this._yinWin.copyWithin(0, 512);
                    this._yinWin.set(this._chunk, 1536);
                    this._hopCount++;
                    const bgPitch = (this._hopCount % 2 === 0) ? this._estimateYin() : null;
                    this.port.postMessage({ samples: this._chunk, bgPitch });
                    this._chunk = new Float32Array(512);
                    this._offset = 0;
                  }
                }
              }
              return true;
            }
          }
          registerProcessor("reflex-capture-proc", ReflexCaptureProcessor);
        `;
        const blob = new Blob([workletCode], { type: "application/javascript" });
        const url = URL.createObjectURL(blob);
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        workletLoadedOnCtx = true;
      }
      micWorkletNode = new AudioWorkletNode(ctx, "reflex-capture-proc");
      workletWritePos = 0;
      workletSamplesReady = 0;
      latestWorkletPitch = null;
      micWorkletNode.port.onmessage = (ev) => {
        const payload = ev.data;
        const samples = (payload && payload.samples) ? payload.samples : payload;
        if (payload && payload.bgPitch) {
          latestWorkletPitch = { hz: payload.bgPitch.hz, clarity: payload.bgPitch.clarity, rms: payload.bgPitch.rms, ts: performance.now() };
        }
        if (!samples || !samples.length) return;
        rxmRecPush(samples); if (rxRow) rxRowFeed(samples);
        const ringLen = workletRingBuf.length;
        for (let i = 0; i < samples.length; i++) {
          workletRingBuf[workletWritePos] = samples[i];
          workletWritePos = (workletWritePos + 1) % ringLen;
        }
        if (workletSamplesReady < ringLen) {
          workletSamplesReady = Math.min(ringLen, workletSamplesReady + samples.length);
        }
      };
      sourceNode.connect(micWorkletNode);
      micWorkletNode.connect(zeroGain);
      return true;
    } catch (_) {
      return false;
    }
  }

  // counted while it is being asked for, so a page can wait to see whether there is one
  let rxMicTrying = 0, rxMicNo = false;   // rxMicNo: there is none, or it was refused, and the keys on the screen are played instead
  async function startMicrophoneStream(deviceIdOverride = null) { rxMicTrying++; try { await rxMicStream(deviceIdOverride); } finally { rxMicTrying--; } }
  async function rxMicStream(deviceIdOverride) {
    const mainCta = document.getElementById("mainMicCta");
    const engineTag = document.getElementById("micEngineTag");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      rxMicNo = true;
      setVerdict("octave", "No microphone here", null, "Open Reflex in Safari or Chrome, or tap the keys.");
      return;
    }
    try {
      teardownMicAudioGraph();
      rxmResetListening(); rxmFloorSeeded = false; rxmTuneTake();
      const audioConstraints = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      };
      if (deviceIdOverride) {
        audioConstraints.deviceId = { exact: deviceIdOverride };
      }

      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      } catch (_) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        } catch (_e) {
          const fallbackConstraints = deviceIdOverride ? { deviceId: { exact: deviceIdOverride } } : true;
          micStream = await navigator.mediaDevices.getUserMedia({ audio: fallbackConstraints });
        }
      }
      await rxmCheckMicTrack(micStream);

      const ctx = ensureAudioContext();
      if (ctx.state !== "running") {
        await ctx.resume();
      }

      micSourceNode = ctx.createMediaStreamSource(micStream);
      micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 8192;
      micAnalyser.smoothingTimeConstant = 0.0;

      micZeroGainNode = ctx.createGain();
      micZeroGainNode.gain.setValueAtTime(0.0, ctx.currentTime);

      micSourceNode.connect(micAnalyser);
      micAnalyser.connect(micZeroGainNode);
      micZeroGainNode.connect(ctx.destination);

      const hasWorklet = await attachOptionalAudioWorklet(ctx, micSourceNode, micZeroGainNode);
      if (engineTag) engineTag.textContent = "Listening";

      micFloatBuf = new Float32Array(micAnalyser.fftSize);
      micFreqDbBuf = new Float32Array(micAnalyser.frequencyBinCount);

      ambientRms = 0.0018;
      prevRms = 0;
      voteFrames = 0;
      chordVoteFrames = 0;
      partialHighFrames = 0;
      partialLowFrames = 0;
      micActive = true;
      rxmStartedAt = performance.now(); rxmZeroSince = 0;
      micStream.getAudioTracks().forEach(t => { t.onended = () => { if (micActive && micStream && micStream.getAudioTracks().includes(t)) startMicrophoneStream(selectedMicDeviceId || null); }; });
      rxWantAwake = true;
      rxKeepAwake();
      mainCta.classList.add("hidden");
      rxMicSync();
      requestAnimationFrame(pollMicrophoneLoop);
      rxTakeAfresh();
      await populateMicDevices();
      if (!(rxAns && rxAns.kind !== "study")) rxQuiet();
      // a question that was up while the microphone was starting begins its clock now
      if (rxMem.s && rxMem.s.cur && !rxMem.s.cur.done) rxMem.s.cur.t0 = Math.max(rxMem.s.cur.t0 || 0, performance.now());
    } catch (err) {
      micActive = false;
      rxMicSync();
      rxMicNo = true;
      setVerdict("octave", "The microphone is blocked", null, "Allow it for Reflex in Safari’s or your system’s settings. Until then, tap the keys.");
    }
  }

  async function toggleMicrophone() {
    if (micActive) {
      micActive = false;
      rxAllowSleep();
      teardownMicAudioGraph();
      document.getElementById("mainMicCta").classList.remove("hidden");
      document.getElementById("micLevelBar").style.opacity = "0";
      rxMicSync();
      rxQuiet(); rxTakeAfresh();
      return;
    }
    await startMicrophoneStream(selectedMicDeviceId || null);
  }

  function serializeCleanAppHtml() {
    if (window.__REFLEX_ACTIVE_SOURCE__ && typeof window.__REFLEX_ACTIVE_SOURCE__ === "string") {
      return window.__REFLEX_ACTIVE_SOURCE__;
    }
    const clone = document.documentElement.cloneNode(true);
    ["vexStage", "capsuleStrip", "scaleCapsuleStrip", "familiarChordStrip", "lhBarPills", "blankKeybed", "micDeviceSelect"].forEach(id => {
      const el = clone.querySelector("#" + id);
      if (el) el.innerHTML = "";
    });
    ["dockUpgradeModal", "landmarksGuideModal", "optionsPanel", "stageOverlay", "revealBanner", "liveMeterWrap", "downloadStandaloneBtn", "notesMoreDrawer", "scalesMoreDrawer", "chordsMoreDrawer", "heardPitchPill", "hudStatsWrap"].forEach(id => {
      const el = clone.querySelector("#" + id);
      if (el) {
        el.classList.add("hidden");
        el.classList.remove("flex");
      }
    });
    const mainCta = clone.querySelector("#mainMicCta");
    if (mainCta) mainCta.classList.remove("hidden");
    const topMic = clone.querySelector("#topMicBtn");
    if (topMic) topMic.classList.remove("mic-live");
    const topMicLbl = clone.querySelector("#topMicLabel");
    if (topMicLbl) topMicLbl.textContent = "Mic Off";
    clone.querySelectorAll("link[data-dynamic-pwa]").forEach(n => n.remove());
    return "<!DOCTYPE html>\n" + clone.outerHTML;
  }

  function downloadStandaloneHtml(filename = "reflex.html") {
    try {
      const htmlSource = serializeCleanAppHtml();
      const blob = new Blob([htmlSource], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setVerdict("hit", `Downloaded ${filename} — ready for your Mac Dock.`, "Downloaded");
    } catch (_) {}
  }

  /* =====================================================================
     10B. RETINA MACOS DOCK ICON (.ICNS + 1024px .PNG) & LIVE UPGRADER
     ===================================================================== */
  let generatedIcon1024DataUrl = "";
  let deferredPwaPrompt = null;

  function drawReflexSquircleIcon(canvas) {
    const size = canvas.width;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, size, size);

    const pad = size * 0.06;
    const w = size - pad * 2;
    const r = size * 0.225;

    const traceSquircle = (inset) => {
      const x = pad + inset;
      const y = pad + inset;
      const s = w - inset * 2;
      const rad = Math.max(3, r - inset * 0.8);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + s - rad, y);
      ctx.quadraticCurveTo(x + s, y, x + s, y + rad);
      ctx.lineTo(x + s, y + s - rad);
      ctx.quadraticCurveTo(x + s, y + s, x + s - rad, y + s);
      ctx.lineTo(x + rad, y + s);
      ctx.quadraticCurveTo(x, y + s, x, y + s - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    };

    // Henle Urtext ivory squircle background
    const grad = ctx.createLinearGradient(0, pad, 0, size - pad);
    grad.addColorStop(0, "#FDFBF7");
    grad.addColorStop(1, "#EAE2D2");
    traceSquircle(0);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clip interior for piano keybed at bottom
    ctx.save();
    traceSquircle(0);
    ctx.clip();

    // 5 clean engraved staff lines
    const startY = size * 0.24;
    const gapY = size * 0.072;
    ctx.strokeStyle = "rgba(23, 22, 20, 0.24)";
    ctx.lineWidth = Math.max(1, size * 0.009);
    for (let i = 0; i < 5; i++) {
      const ly = startY + i * gapY;
      ctx.beginPath();
      ctx.moveTo(pad + size * 0.07, ly);
      ctx.lineTo(size - pad - size * 0.07, ly);
      ctx.stroke();
    }

    // Calligraphic G-clef on left
    ctx.fillStyle = "#17151A";
    ctx.font = `${Math.round(size * 0.44)}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("𝄞", size * 0.35, startY + gapY * 2.15);

    // Crisp Emerald G4 quarter note on right
    const nx = size * 0.68;
    const ny = startY + gapY * 3;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(-0.28);
    ctx.fillStyle = "#1B684F";
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.072, size * 0.052, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#1B684F";
    ctx.lineWidth = Math.max(1.5, size * 0.022);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(nx + size * 0.062, ny - size * 0.01);
    ctx.lineTo(nx + size * 0.062, ny - size * 0.23);
    ctx.stroke();

    // Clean 7-white-key + 5-black-key octave keybed along bottom
    const kbTop = size * 0.69;
    const kbH = size - pad - kbTop;
    const kbLeft = pad;
    const kbW = w;
    const wkW = kbW / 7;

    ctx.fillStyle = "#FDFCF8";
    ctx.fillRect(kbLeft, kbTop, kbW, kbH);
    ctx.strokeStyle = "#BFB7A6";
    ctx.lineWidth = Math.max(1, size * 0.008);
    for (let k = 0; k <= 7; k++) {
      const kx = kbLeft + k * wkW;
      ctx.beginPath();
      ctx.moveTo(kx, kbTop);
      ctx.lineTo(kx, kbTop + kbH);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(kbLeft, kbTop);
    ctx.lineTo(kbLeft + kbW, kbTop);
    ctx.stroke();

    const bkOffsets = [0.92, 2.08, 3.88, 5.00, 6.12];
    const bkW = wkW * 0.58;
    const bkH = kbH * 0.60;
    ctx.fillStyle = "#17151A";
    for (const off of bkOffsets) {
      const bx = kbLeft + off * wkW - bkW / 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, kbTop, bkW, bkH, [0, 0, size * 0.015, size * 0.015]) : ctx.rect(bx, kbTop, bkW, bkH);
      ctx.fill();
    }

    ctx.restore();

    // Outer obsidian border
    traceSquircle(0);
    ctx.lineWidth = Math.max(1.5, size * 0.026);
    ctx.strokeStyle = "#17151A";
    ctx.stroke();
  }

  function canvasToPngBytes(size) {
    return new Promise((resolve, reject) => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      drawReflexSquircleIcon(c);
      c.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error("Canvas PNG export failed"));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      }, "image/png");
    });
  }

  async function buildMacIcnsBlob() {
    const specs = [
      { type: "icp4", size: 16 },
      { type: "icp5", size: 32 },
      { type: "icp6", size: 64 },
      { type: "ic07", size: 128 },
      { type: "ic08", size: 256 },
      { type: "ic09", size: 512 },
      { type: "ic10", size: 1024 }
    ];
    const chunks = [];
    let totalBytes = 8;
    for (const sp of specs) {
      const png = await canvasToPngBytes(sp.size);
      chunks.push({ type: sp.type, png });
      totalBytes += 8 + png.byteLength;
    }

    const out = new Uint8Array(totalBytes);
    const view = new DataView(out.buffer);
    out[0] = 0x69; out[1] = 0x63; out[2] = 0x6e; out[3] = 0x73; // 'icns'
    view.setUint32(4, totalBytes, false);

    let offset = 8;
    for (const ch of chunks) {
      for (let i = 0; i < 4; i++) out[offset + i] = ch.type.charCodeAt(i);
      view.setUint32(offset + 4, 8 + ch.png.byteLength, false);
      out.set(ch.png, offset + 8);
      offset += 8 + ch.png.byteLength;
    }
    return new Blob([out], { type: "image/icns" });
  }

  function initDockAppIconAndManifest() {
    try {
      const isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || !!window.navigator.standalone;
      const lbl = document.getElementById("dockAppLabel");
      const vBadge = document.getElementById("buildVersionBadge");
      const revertBtn = document.getElementById("revertBaseBuildBtn");
      const diskBtn = document.getElementById("saveOverwriteDiskBtn");

      if (typeof window.showSaveFilePicker === "function" && diskBtn) {
        diskBtn.classList.remove("hidden");
      }

      if (window.__REFLEX_UPGRADE_META__) {
        if (lbl) lbl.textContent = isStandalone ? `Dock · v${APP_BUILD_VERSION}` : "Dock & Icon";
        if (vBadge) vBadge.textContent = `Live Upgrade (${APP_BUILD_VERSION})`;
        if (revertBtn) revertBtn.classList.remove("hidden");
        const savedUrl = window.__REFLEX_UPGRADE_META__.remoteUrl;
        if (savedUrl) document.getElementById("upgradeUrlInput").value = savedUrl;
      }

      const savedRemote = localStorage.getItem("reflex_remote_upgrade_url");
      if (savedRemote && !document.getElementById("upgradeUrlInput").value) {
        document.getElementById("upgradeUrlInput").value = savedRemote;
      }
    } catch (_) {}
  }

  function showUpgradeNotice(tone, msg) {
    const box = document.getElementById("upgradeStatusMsg");
    if (!box) return;
    box.className = "note" + (tone === "ok" ? " is-ok" : tone === "err" ? " is-no" : "");
    box.textContent = msg;
  }

  function validateUpgradeHtml(rawHtml) {
    const trimmed = (rawHtml || "").trim();
    const closeScriptTag = "</" + "script>";
    if (trimmed.length < 500) {
      return { ok: false, error: "Paste the complete Reflex HTML file (starting with <!DOCTYPE html>)." };
    }
    if (!/<!doctype html>|<html/i.test(trimmed) || trimmed.indexOf(closeScriptTag) === -1) {
      return { ok: false, error: "Invalid HTML: missing <!DOCTYPE html> or closing script tag." };
    }
    if (trimmed.indexOf("vexStage") === -1) {
      return { ok: false, error: "This HTML file does not appear to be a Reflex piano app build." };
    }
    return { ok: true, html: trimmed };
  }

  function storeLiveUpgradeInIndexedDB(cleanHtml, remoteUrl = "") {
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open("ReflexDynamicDockDB", 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("bundles")) {
            db.createObjectStore("bundles");
          }
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          const tx = db.transaction("bundles", "readwrite");
          tx.objectStore("bundles").put({
            html: cleanHtml,
            version: APP_BUILD_VERSION,
            label: "Live Upgrade",
            updatedAt: Date.now(),
            remoteUrl
          }, "active_bundle");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  function clearLiveUpgradeInIndexedDB() {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open("ReflexDynamicDockDB", 1);
        req.onsuccess = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("bundles")) { resolve(); return; }
          const tx = db.transaction("bundles", "readwrite");
          tx.objectStore("bundles").delete("active_bundle");
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        };
        req.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function applyLiveUpgradeCode(rawCode, remoteUrl = "") {
    const check = validateUpgradeHtml(rawCode);
    if (!check.ok) {
      showUpgradeNotice("err", check.error);
      return;
    }
    try {
      await storeLiveUpgradeInIndexedDB(check.html, remoteUrl);
      if (remoteUrl) {
        try { localStorage.setItem("reflex_remote_upgrade_url", remoteUrl); } catch (_) {}
      }
      showUpgradeNotice("ok", "Live upgrade saved — reloading into the new version...");
      setTimeout(() => {
        window.__REFLEX_UPGRADE_BOOTED__ = true;
        window.__REFLEX_ACTIVE_SOURCE__ = check.html;
        window.__REFLEX_UPGRADE_META__ = { label: "Live Upgrade", updatedAt: Date.now(), remoteUrl };
        document.open();
        document.write(check.html);
        document.close();
      }, 320);
    } catch (_) {
      showUpgradeNotice("err", "Browser blocked IndexedDB storage — use Download index.html instead.");
    }
  }

  /* =====================================================================
     11. WEB MIDI SUPPORT & BLANK UNLABELLED TEST INPUT STRIP
     ===================================================================== */
  let midiAccess = null;

  function bindMidiDevices() {
    if (!midiAccess) return;
    let count = 0;
    let devName = "MIDI Ready";
    for (const input of midiAccess.inputs.values()) {
      count++;
      if (count === 1 && input.name) devName = input.name.slice(0, 16);
      input.onmidimessage = (e) => {
        const [st, note, vel] = e.data;
        if ((st & 0xf0) === 0x90 && vel > 0 && note >= 31 && note <= 89) {
          handleDetectedPitch(note, "midi");
        }
      };
    }
    const btn = document.getElementById("midiBtn");
    const lbl = document.getElementById("midiLabel");
    btn.classList.toggle("midi-live", count > 0);
    lbl.textContent = count > 0 ? devName : "MIDI Ready";
  }

  async function enableWebMidi() {
    if (!navigator.requestMIDIAccess) { rxToast("This browser can’t connect a MIDI keyboard. The microphone works everywhere."); return; }
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      midiAccess.onstatechange = bindMidiDevices;
      bindMidiDevices();
    } catch (_) {
      rxToast("The browser blocked the MIDI keyboard.");
    }
  }

  function buildBlankTestStrip() {
    const bed = document.getElementById("blankKeybed");
    bed.innerHTML = "";
    const whites = [];
    for (let m = 33; m <= 88; m++) {
      if (!BLACK_CHROMA.has(m % 12)) whites.push(m);
    }
    const wIdxMap = {};
    whites.forEach((m, idx) => {
      wIdxMap[m] = idx;
      const el = document.createElement("div");
      el.className = "blank-white-key";
      if (m === 60) {
        const dot = document.createElement("span");
        dot.className = "absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#7A7368] pointer-events-none";
        el.appendChild(dot);
      }
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handleDetectedPitch(m, "test");
      });
      bed.appendChild(el);
    });

    const wPct = 100 / whites.length;
    const bPct = wPct * 0.64;
    for (let m = 33; m <= 88; m++) {
      if (!BLACK_CHROMA.has(m % 12)) continue;
      const leftIdx = wIdxMap[m - 1];
      if (leftIdx === undefined) continue;
      const el = document.createElement("div");
      el.className = "blank-black-key";
      el.style.width = `${bPct}%`;
      el.style.left = `${(leftIdx + 1) * wPct - bPct / 2}%`;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleDetectedPitch(m, "test");
      });
      bed.appendChild(el);
    }
  }

  /* =====================================================================
     12. HUD, MASTERY CAPSULES, CHORD PILLS, OVERLAYS & EVENT BINDINGS
     ===================================================================== */
  function showStageOverlay(kicker, title, sub, onPrimary, secText = null, onSecondary = null, statsBadges = null, extraTrendHtml = null) {
    document.getElementById("ovKicker").textContent = kicker || "";
    document.getElementById("ovKicker").classList.toggle("hidden", !kicker);
    document.getElementById("ovTitle").textContent = title;
    document.getElementById("ovSub").textContent = sub || "";
    const statsRow = document.getElementById("ovStatsRow"), trendRow = document.getElementById("ovTrendRow");
    const has = !!(statsBadges && statsBadges.length);
    statsRow.innerHTML = has ? statsBadges.map(([n, l]) => `<div><b>${rxEsc(n)}</b>${rxEsc(l)}</div>`).join("") : "";
    statsRow.classList.toggle("hidden", !has);
    trendRow.innerHTML = extraTrendHtml || "";
    trendRow.classList.toggle("hidden", !extraTrendHtml);
    const sBtn = document.getElementById("ovSecondaryBtn"), two = !!(secText && onSecondary);
    document.getElementById("ovPrimaryBtn").textContent = "Continue";
    document.getElementById("ovLine").classList.add("hidden");
    sBtn.textContent = two ? secText : "";
    sBtn.classList.toggle("hidden", !two);
    const ov = document.getElementById("stageOverlay");
    ov.classList.remove("hidden");
    ov.scrollTop = 0;
    overlayState = { onPrimary, onSecondary };
    rxSndCard();
  }

  // under the headline, what moved up as a line of music, as many of them as fit
  // mixed: a few of every kind that was played, then set in order from green to purple; otherwise the list as it stands
  function rxFinishLine(list, mixed) {
    const line = document.getElementById("ovLine"), W = document.getElementById("stageOverlay").clientWidth || 393, room = W - 36, gap = 1.2;
    line.classList.toggle("hidden", !list.length); if (!list.length) return;
    if (mixed) list = rxByTurns(list.map(x => x.id)).map(id => list.find(x => x.id === id));
    let things = list.map(x => [muThing(x.id, W < 560), x.c]), g = W < 560 ? 15 : 20;
    const wide = () => things.reduce((a, [t]) => a + t.w + gap, -gap) * g;
    while (g > (W < 560 ? 11 : 13) && wide() > room) g -= 0.5;
    while (things.length > 1 && wide() > room) things.pop();
    if (mixed) things = ["ok", "blue", "new"].flatMap(c => things.filter(t => t[1] === c));
    const y = 8 * g; let x = (W - wide()) / 2, b = muLines(y, g, 0, W, "staff", 1.5);
    things.forEach(([t, c]) => { b += t.draw(x, y, g, c); x += (t.w + gap) * g; });
    line.innerHTML = muSvg(W, 12 * g, b);
  }

  function hideStageOverlay() {
    document.getElementById("stageOverlay").classList.add("hidden");
    document.getElementById("ovTrendRow").innerHTML = "";
    overlayState = null;
  }

/* ---------- the practice clock outside the lesson, and the daily log behind the streak ---------- */
  const RX_FREE_NAME = { notes: "Sight reading", chords: "Chords", scales: "Scales", pieces: "Pieces", lh: "Left hand" };
  let rxFreeSec = {};
  let rxLogTick = 0;
  function rxShowFreeTimer() {
    const el = document.getElementById("hudTimer");
    if (!el || activeMode === "daily" || duelState) return;
    el.textContent = formatClockMMSS(rxFreeSec[activeMode] || 0);
    el.title = "Time you’ve practiced here. It stops when you stop playing. Tap it to start again from zero.";
    el.classList.remove("hidden");
  }
  function rxLogPractice() {
    const t = rxTeacher(), d = formatLocalISODate(new Date());
    if (!t.practiceLog || typeof t.practiceLog !== "object") t.practiceLog = {};
    t.practiceLog[d] = (t.practiceLog[d] || 0) + 1;
    if (++rxLogTick % 30 === 0) {
      const keys = Object.keys(t.practiceLog).sort();
      if (keys.length > RX_HISTORY_KEEP) keys.slice(0, keys.length - RX_HISTORY_KEEP).forEach(k => { delete t.practiceLog[k]; });
      saveState();
    }
  }
  function rxPracticedOn(dateStr) {
    const t = rxTeacher(), log = t.practiceLog || {};
    if ((log[dateStr] || 0) >= 60) return true;
    return Array.isArray(state.guidedHistory) && state.guidedHistory.some(h => h && h.date === dateStr);
  }
  function rxStreakLine() {
    const d = new Date();
    if (!rxPracticedOn(formatLocalISODate(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (n < 400 && rxPracticedOn(formatLocalISODate(d))) { n++; d.setDate(d.getDate() - 1); }
    const log = rxTeacher().practiceLog || {}, w = new Date();
    let sec = 0;
    for (let k = 0; k < 7; k++) { sec += log[formatLocalISODate(w)] || 0; w.setDate(w.getDate() - 1); }
    const parts = [];
    if (n >= 2) parts.push(`${n} days in a row`);
    if (sec >= 60) parts.push(`${Math.round(sec / 60)} min played this week`);
    return parts.join(" · ");
  }
/* ---------- keeping progress safe, moving it over, and a daily reminder ---------- */
  function rxHasProgress() { return Object.keys(rxM().items || {}).length > 0; }
  async function rxSaveBackup() {
    const json = JSON.stringify(state, null, 1), name = `reflex-progress-${formatLocalISODate(new Date())}.json`;
    const t = rxTeacher();
    // on a phone the share sheet can save the file straight to iCloud Drive or Files
    try {
      if (navigator.canShare && typeof File === "function") {
        const f = new File([json], name, { type: "application/json" });
        if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: "Reflex backup" }); t.lastBackup = Date.now(); saveState(); return "shared"; }
      }
    } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    t.lastBackup = Date.now(); saveState();
    return "downloaded";
  }
  function rxBackupHtml() { return ""; }
  function rxReminderHtml() { return ""; }
  function rxAddReminder(hhmm) {
    const [h, mi] = String(hhmm || "19:30").split(":").map(Number);
    const d = new Date(); d.setHours(h || 19, mi || 0, 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    const p = (n) => String(n).padStart(2, "0");
    const loc = (x) => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
    const end = new Date(d.getTime() + (rxLessonMins() * 60000));
    const utc = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Reflex//Practice reminder//EN", "BEGIN:VEVENT",
      `UID:reflex-practice-${Date.now()}@reflex`, `DTSTAMP:${utc}`, `DTSTART:${loc(d)}`, `DTEND:${loc(end)}`, "RRULE:FREQ=DAILY",
      "SUMMARY:Reflex: today’s piano lesson", `URL:${location.origin}${location.pathname}`, `DESCRIPTION:${location.origin}${location.pathname}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reflex: today’s piano lesson", "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = "reflex-reminder.ics";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    rxTeacher().reminderTime = `${p(h || 19)}:${p(mi || 0)}`; saveState();
  }
  function rxBindActions() {
    if (window.__rxActBound) return;
    window.__rxActBound = true;
    // ask the browser to keep Reflex's storage, so a phone doesn't clear it to save space
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (_) {}
    document.addEventListener("click", async (e) => {
      const b = e.target && e.target.closest ? e.target.closest("[data-rx-act]") : null;
      if (!b) { if (e.target && e.target.closest && e.target.closest("[data-rx-time]")) e.stopPropagation(); return; }
      e.preventDefault(); e.stopPropagation();
      const act = b.getAttribute("data-rx-act");
      if (act === "restore") { const inp = document.getElementById("importProgressInput"); if (inp) inp.click(); }
      else if (act === "backup") { const r = await rxSaveBackup(); if (r !== "cancelled") { b.innerHTML = "<b>Saved</b>"; b.disabled = true; } }
      else if (act === "remind") { const inp = document.querySelector("[data-rx-time]"); rxAddReminder(inp ? inp.value : "19:30"); rxRenderPage("settings"); rxToast("Open the downloaded event to add it to your calendar."); }
      else if (act === "sendsound") rxSndSend();
      else if (act === "dropsound") rxSndClear();
      else if (act === "copy") rxCopyProgress();
      else if (act === "paste") rxPasteProgress();
      else if (act === "pastego") rxTakePasted(document.getElementById("pasteBox").value);
    }, true);
  }
  function rxTidy(t) {
    return rxNice(String(t || "")).replace(/\s*\(Both Hands\)/, "").replace(/\s*\(1st Inv\)/, ", first inversion").replace(/\s*\(2nd Inv\)/, ", second inversion")
      .replace(/\bMajor\b/g, "major").replace(/\bMinor\b/g, "minor").replace(/\bHarmonic\b/g, "harmonic").replace(/\bNatural\b/g, "natural").replace(/\bArpeggio\b/g, "arpeggio").replace(/\bChromatic\b/g, "chromatic");
  }
  const RX_HAND_WORD = { both: "hands together", contrary: "mirrored", rh: "right hand", lh: "left hand" };
  function updateHudAndStrips() {
    const sub = getEffectiveSubmode(), col = currentCols[0] || {};
    let title = "", cue = "", pct = 0, bar = true;
    const timerEl = document.getElementById("hudTimer");
    timerEl.classList.add("hidden");
    if (activeMode !== "daily") rxShowFreeTimer();

    if (sub === "duel" && duelState) {
      title = "Tell these two apart";
      pct = (duelState.step / Math.max(1, duelState.queue.length)) * 100;
    } else if (sub === "daily_guided") {
      title = rxMemTitle(); cue = rxAskedByName() && !rxAns ? "" : rxTrying() && (rxAns || !rxMem.s.cur.pick.sure) ? rxTryCue(rxMem.s.cur.id) : (currentCols[activeColIdx] || col).guidedSubCue || rxWhy();   // what gives away the chord you are at
      rxLessonBar();
    } else if (sub === "notes") {
      const goal = customWeakPoolIds ? 15 : state.notesSprintGoal;
      title = customWeakPoolIds ? "The ones you missed" : state.notesStyle === "flow" ? "Read all four" : state.notesStyle === "intervals" ? "Both notes together" : state.notesStyle === "twohand" ? "Both hands together" : "";
      pct = goal > 0 ? ((notesSprintSolved + (state.notesStyle === "flow" ? activeColIdx : 0)) / goal) * 100 : 0;
      bar = goal > 0;
    } else if (sub === "scales") {
      const sp = SCALE_SPECS[state.scaleKey] || SCALE_SPECS.C, best = state.scaleStats[state.scaleKey]?.bestBpm || 0;
      title = `${rxTidy(sp.name)}, ${RX_HAND_WORD[state.scaleHand]}`;
      const rule = state.scaleHand === "contrary" ? (sp.rhF.join() === [...sp.lhF].reverse().join() ? "Start together and move apart, with the same fingers in both hands." : "Start together and move apart. Each hand keeps its own fingers.") : state.scaleHand === "both" ? sp.ruleBoth : state.scaleHand === "rh" ? sp.ruleRH : sp.ruleLH;
      cue = [String(rule || "").replace(/^(Both Hands[^:]*: |RH |LH )/, "").replace(/ · /g, ". ").replace(/!$/, "."), best ? `Best so far: ${best}.` : ""].filter(Boolean).join(" ").replace(/([^.!])( Best)/, "$1.$2");
      const total = scaleMeasures.reduce((a, m) => a + m.length, 0), before = scaleMeasures.slice(0, scaleMeasureIdx).reduce((a, m) => a + m.length, 0);
      pct = ((before + activeColIdx) / Math.max(1, total)) * 100;
    } else if (sub === "chords") {
      const c = CHORD_BY_ID[activeChordId], fg = (col.notes || []).filter(n => n.finger).map(n => n.finger).join(" ");
      title = rxTidy(col.chordFullTitle || (c && c.name) || "Chord");
      cue = state.showChordFirstCue && activeChordRep > 0 && !SMOOTH_CHORD_LOOPS[state.chordPack] ? "" : `${RX_HAND_WORD[state.chordHand] === "hands together" ? "Both hands" : state.chordHand === "lh" ? "Left hand" : "Right hand"}${fg ? `, fingers ${fg}` : ""}`;
      if (SMOOTH_CHORD_LOOPS[state.chordPack]) { const n = SMOOTH_CHORD_LOOPS[state.chordPack].steps.length; pct = ((smoothChordStepIdx % n) / n) * 100; }
      else if (state.chordDrill === "rep5") pct = (activeChordRep / 5) * 100;
      else if (state.chordDrill === "pingpong") pct = ((activeChordRep % 8) / 8) * 100;
      else if (CHORD_PROGRESSIONS[state.chordPack]) pct = ((chordProgIdx % 4) / 4) * 100;
      else bar = false;
    } else if (sub === "pieces") {
      const piece = BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh, n = pieceBarIdx % piece.bars.length;
      title = rxPieceName(state.pieceId);
      pct = ((n + (activeColIdx / Math.max(1, currentCols.length))) / piece.bars.length) * 100;
    } else if (sub === "lh") {
      title = `Left hand, bar ${(lhBarIdx % 4) + 1} of 4`;
      pct = (((lhBarIdx % 4) * 4 + activeColIdx) / 16) * 100;
    }

    const badge = document.getElementById("hudContextBadge"), ruleEl = document.getElementById("scaleRuleHeader");
    badge.textContent = title; badge.classList.toggle("hidden", !title); badge.classList.toggle("is-hand", !!rxPlaying && /^(Right|Left) hand/.test(title)); rxFit(badge);
    ruleEl.textContent = cue; ruleEl.classList.toggle("hidden", !cue); ruleEl.classList.toggle("is-two", rxPlaying === "lesson" && rxMemRhythm); rxFit(ruleEl);
    document.getElementById("sprintBarWrap").style.visibility = bar ? "" : "hidden";
    document.getElementById("sprintBarFill").style.width = `${Math.max(0, Math.min(100, pct))}%`;

    const active = sprintTotalCount > 0 || streak > 0;
    document.getElementById("hudAcc").textContent = sprintTotalCount > 0 ? `${Math.round((sprintCleanCount / sprintTotalCount) * 100)}%` : "–";
    document.getElementById("hudStreak").textContent = String(streak);
    document.getElementById("hudPace").textContent = recentTimes.length ? `${(recentTimes.reduce((a, b) => a + b, 0) / recentTimes.length / 1000).toFixed(1)} s` : "–";
    document.getElementById("hudStatsWrap").classList.toggle("hidden", !active);
    document.getElementById("chordDrillGroup").parentNode.classList.toggle("hidden", !!(SMOOTH_CHORD_LOOPS[state.chordPack] || CHORD_PROGRESSIONS[state.chordPack]));
    document.getElementById("unlockedCountText").textContent = `${getActiveNotesPoolIds().length} / 34`;
    document.getElementById("pieceTools").classList.toggle("hidden", sub !== "pieces");
    if (sub === "pieces") rxPiecePills();
    if (document.getElementById("optSheet") && !document.getElementById("optSheet").classList.contains("hidden")) rxOptionStrips();
  }
  // the bar you are on, with a step either way
  function rxPiecePills() {
    const wrap = document.getElementById("pieceBarPills"), n = (BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh).bars.length, cur = pieceBarIdx % n;
    if (!wrap.children.length) {
      wrap.innerHTML = `<button type="button" aria-label="Previous bar"><svg><use href="#i-prev"/></svg></button><b></b><button type="button" aria-label="Next bar"><svg><use href="#i-next"/></svg></button>`;
      const step = (d) => { const k = (BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh).bars.length; pieceBarIdx = Math.max(0, Math.min(k - 1, (pieceBarIdx % k) + d)); dealPrompt(); };
      wrap.children[0].addEventListener("click", () => step(-1));
      wrap.children[2].addEventListener("click", () => step(1));
    }
    wrap.children[1].textContent = `Bar ${cur + 1} of ${n}`;
    wrap.children[0].disabled = cur === 0; wrap.children[2].disabled = cur === n - 1;
  }
  // the quick picks inside the options: which notes are in play, and one tap to any scale or chord
  function rxOptionStrips() {
    const strip = document.getElementById("capsuleStrip"), base = POSITIONS.filter(p => !p.extra);
    if (strip.children.length !== base.length) {
      strip.innerHTML = "";
      base.forEach(p => {
        const cap = document.createElement("button");
        cap.type = "button"; cap.className = "note-cap"; cap.dataset.id = p.id; cap.title = rxLabel("note:" + p.id);
        cap.innerHTML = `<span class="note-cap-fill"></span>`;
        cap.addEventListener("click", () => {
          const k = UNLOCK_LADDER.indexOf(p.id); if (k < 0) return;
          state.notesPreset = "ladder"; state.unlockedCount = Math.max(3, k + 1);
          document.getElementById("notesRangePreset").value = "ladder";
          customWeakPoolIds = null; saveState(); dealPrompt();
        });
        strip.appendChild(cap);
      });
    }
    const pool = new Set(getActiveNotesPoolIds()), now = new Set((currentCols[activeColIdx]?.notes || []).map(n => n.pos.id));
    Array.from(strip.children).forEach(cap => {
      const id = cap.dataset.id, on = pool.has(id), st = state.noteStats[id];
      cap.classList.toggle("locked", !on); cap.classList.toggle("current", now.has(id));
      cap.firstElementChild.style.height = on ? `${Math.max(12, st?.mastery || 0)}%` : "0%";
    });
    const chip = (label, title, on, fill, go) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip" + (on ? " active" : ""); b.title = title;
      b.innerHTML = `<i style="height:${Math.round(fill || 0)}%"></i><span>${rxEsc(label)}</span>`;
      b.addEventListener("click", go);
      return b;
    };
    const sWrap = document.getElementById("scaleCapsuleStrip"), hKey = state.scaleHand === "both" ? "both" : state.scaleHand === "rh" ? "rh" : "lh";
    sWrap.replaceChildren(...SCALE_ORDER.slice(0, 14).map(k => chip(/_harm$/.test(k) ? `${k[0]} harm` : /_nat$/.test(k) ? `${k[0]} min` : rxNice(SCALE_SPECS[k].short), rxTidy(SCALE_SPECS[k].name), k === state.scaleKey, state.scaleStats[k]?.[hKey], () => {
      state.scaleKey = k; document.getElementById("scaleSelect").value = k; saveState(); hideStageOverlay(); startScaleSession(); rxOptionStrips();
    })));
    const seen = new Set(), chords = getChordPoolForPack(state.chordPack).filter(c => !seen.has(c.id) && seen.add(c.id));
    document.getElementById("familiarChordStrip").replaceChildren(...chords.map(c => chip(c.symbol, rxTidy(c.name), activeChordId === c.id, state.chordStats[c.id]?.mastery, () => {
      activeChordId = c.id; state.pinnedChordId = c.id; activeChordRep = 0; chordLockInQueue = null;
      if (recentClickedChords[recentClickedChords.length - 1] !== c.id) recentClickedChords = [recentClickedChords[recentClickedChords.length - 1] || "C", c.id];
      if (SMOOTH_CHORD_LOOPS[state.chordPack]) { const i = SMOOTH_CHORD_LOOPS[state.chordPack].steps.findIndex(st => st.baseChordId === c.id); if (i >= 0) smoothChordStepIdx = i; }
      if (CHORD_PROGRESSIONS[state.chordPack]) { const i = CHORD_PROGRESSIONS[state.chordPack].seq.indexOf(c.id); if (i >= 0) chordProgIdx = i; }
      saveState(); dealPrompt();
    })));
  }
  function syncVisibleSubbar() {
    Object.entries({ subDaily: "daily", subNotes: "notes", subScales: "scales", subChords: "chords", subPieces: "pieces", subLH: "lh" }).forEach(([id, mode]) => {
      document.getElementById(id).classList.toggle("hidden", activeMode !== mode);
    });
    document.getElementById("optTitle").textContent = { notes: "Notes", scales: "Scales", chords: "Chords", pieces: "Pieces" }[activeMode] || "Options";
  }

  function bindEvents() {
    rxBindScreens();
    if (!navigator.requestMIDIAccess) {
      const midiRow = document.getElementById("midiRow");
      if (midiRow) midiRow.classList.add("hidden");
    }

    document.getElementById("topMicBtn").addEventListener("click", toggleMicrophone);
    document.getElementById("mainMicCta").addEventListener("click", toggleMicrophone);
    document.getElementById("liveMeterWrap").addEventListener("click", toggleMicrophone);

    // Calm progressive-disclosure drawers (keep pages uncluttered until requested)
    const bindCalmDrawer = (btnId, drawerId, openLabel, closedLabel) => {
      const btn = document.getElementById(btnId);
      const drw = document.getElementById(drawerId);
      if (!btn || !drw) return;
      btn.addEventListener("click", () => {
        const willOpen = drw.classList.contains("hidden");
        drw.classList.toggle("hidden", !willOpen);
        drw.classList.toggle("flex", willOpen);
        btn.classList.toggle("open-active", willOpen);
        btn.textContent = willOpen ? openLabel : closedLabel;
      });
    };

    document.getElementById("calibrateRoomBtn").addEventListener("click", startRoomCalibration);
    document.getElementById("hearBtn").addEventListener("click", hearCurrentPrompt);
    document.getElementById("pulseBtn").addEventListener("click", cycleTempoPulse);

    // 7 Landmark Notes & Beginner Cheat Sheet Modal
    const lmModal = document.getElementById("landmarksGuideModal");
    const openLmModal = () => {
      renderSevenLandmarksChartSvg();
      lmModal.classList.remove("hidden");
      lmModal.classList.add("flex");
    };
    const closeLmModal = () => {
      lmModal.classList.add("hidden");
      lmModal.classList.remove("flex");
    };
    document.getElementById("landmarksGuideBtn").addEventListener("click", openLmModal);
    document.getElementById("closeLandmarksModalBtn").addEventListener("click", closeLmModal);
    lmModal.addEventListener("pointerdown", (e) => {
      if (e.target === lmModal) closeLmModal();
    });



    const dlQuickBtn = document.getElementById("dlQuickIndexBtn");
    if (dlQuickBtn) dlQuickBtn.addEventListener("click", () => downloadStandaloneHtml("index.html"));
    document.getElementById("downloadStandaloneBtn").addEventListener("click", () => downloadStandaloneHtml("reflex.html"));

    // Mac Dock & Custom Retina Icon Modal
    const dockModal = document.getElementById("dockUpgradeModal");
    const openDockModal = () => {
      const optP = document.getElementById("optionsPanel");
      if (optP) { optP.classList.add("hidden"); optP.classList.remove("flex"); }
      dockModal.classList.remove("hidden");
      dockModal.classList.add("flex");
    };
    const closeDockModal = () => {
      dockModal.classList.add("hidden");
      dockModal.classList.remove("flex");
    };
    document.getElementById("dockAppBtn").addEventListener("click", openDockModal);
    document.getElementById("closeDockModalBtn").addEventListener("click", closeDockModal);
    dockModal.addEventListener("pointerdown", (e) => {
      if (e.target === dockModal) closeDockModal();
    });

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPwaPrompt = e;
      const row = document.getElementById("nativePwaInstallRow");
      row.classList.remove("hidden");
      row.classList.add("flex");
    });

    document.getElementById("triggerNativeInstallBtn").addEventListener("click", async () => {
      if (!deferredPwaPrompt) return;
      deferredPwaPrompt.prompt();
      await deferredPwaPrompt.userChoice.catch(() => {});
      deferredPwaPrompt = null;
      document.getElementById("nativePwaInstallRow").classList.add("hidden");
    });

    document.getElementById("dlDockIcnsBtn").addEventListener("click", async () => {
      try {
        showUpgradeNotice("info", "Building multi-resolution Reflex.icns (16px–1024px)...");
        const blob = await buildMacIcnsBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Reflex.icns";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showUpgradeNotice("ok", "Downloaded Reflex.icns — drag onto Reflex's ⌘I Get Info icon in Finder.");
      } catch (_) {
        showUpgradeNotice("err", "Could not build .icns — use Download 1024px .png instead.");
      }
    });

    document.getElementById("dlDockIconBtn").addEventListener("click", () => {
      if (!generatedIcon1024DataUrl) return;
      const a = document.createElement("a");
      a.href = generatedIcon1024DataUrl;
      a.download = "Reflex-Dock-Icon-1024.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showUpgradeNotice("ok", "Downloaded Reflex-Dock-Icon-1024.png (1024×1024 Retina icon).");
    });

    document.getElementById("dlReflexHtmlBtn").addEventListener("click", () => downloadStandaloneHtml("reflex.html"));
    document.getElementById("dlIndexHtmlBtn").addEventListener("click", () => downloadStandaloneHtml("index.html"));

    document.getElementById("upgradeFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById("upgradeCodeInput").value = String(reader.result || "");
        showUpgradeNotice("info", `Loaded ${file.name} — click Install Live Upgrade to activate it.`);
      };
      reader.readAsText(file);
    });

    document.getElementById("applyLiveUpgradeBtn").addEventListener("click", () => {
      const code = document.getElementById("upgradeCodeInput").value;
      applyLiveUpgradeCode(code, document.getElementById("upgradeUrlInput").value.trim());
    });

    document.getElementById("pullUrlUpgradeBtn").addEventListener("click", async () => {
      const url = document.getElementById("upgradeUrlInput").value.trim();
      if (!url) {
        showUpgradeNotice("err", "Enter a raw .html URL first (or load/paste HTML above).");
        return;
      }
      showUpgradeNotice("info", "Fetching latest Reflex build...");
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const txt = await res.text();
        await applyLiveUpgradeCode(txt, url);
      } catch (_) {
        showUpgradeNotice("err", "Could not fetch that URL (check that it is a public raw .html link).");
      }
    });

    document.getElementById("saveOverwriteDiskBtn").addEventListener("click", async () => {
      if (typeof window.showSaveFilePicker !== "function") return;
      const candidate = document.getElementById("upgradeCodeInput").value.trim() || serializeCleanAppHtml();
      const check = validateUpgradeHtml(candidate);
      if (!check.ok) {
        showUpgradeNotice("err", check.error);
        return;
      }
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: "index.html",
          types: [{ description: "Reflex HTML App", accept: { "text/html": [".html"] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(check.html);
        await writable.close();
        showUpgradeNotice("ok", "Saved directly over your local HTML file on disk.");
      } catch (_) {}
    });

    document.getElementById("revertBaseBuildBtn").addEventListener("click", async () => {
      await clearLiveUpgradeInIndexedDB();
      location.reload();
    });

    document.getElementById("exportProgressBtn").addEventListener("click", async () => {
      const r = await rxSaveBackup();
      if (r === "downloaded") showUpgradeNotice("ok", "The backup is in your Downloads folder.");
      else if (r === "shared") showUpgradeNotice("ok", "Backup saved.");
      rxRenderPage("settings");
    });
    rxBindActions();

    document.getElementById("importProgressInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result || "{}"));
          if (!imported || typeof imported !== "object" || !imported.noteStats) {
            showUpgradeNotice("err", "That file is not a Reflex backup.");
            return;
          }
          rxAddProgress(imported);
          showUpgradeNotice("ok", "The backup is in. Anything played more recently here was kept.");
        } catch (_) {
          showUpgradeNotice("err", "Reflex could not read that file.");
        }
      };
      reader.readAsText(file);
    });

    const micSensBtn = document.getElementById("micSensBtn");
    micSensBtn.addEventListener("click", () => {
      micSensIdx = (micSensIdx + 1) % MIC_SENS_PRESETS.length;
      const preset = MIC_SENS_PRESETS[micSensIdx];
      micSensBtn.textContent = preset.label;

    });

    const micDeviceSel = document.getElementById("micDeviceSelect");
    micDeviceSel.addEventListener("change", () => {
      selectedMicDeviceId = micDeviceSel.value;
      if (micActive) startMicrophoneStream(selectedMicDeviceId);
    });

    document.addEventListener("pointerdown", () => {
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      rxSoundLoad();
    });

    document.getElementById("revealBtn").addEventListener("click", toggleManualReveal);

    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Escape") { rxEscape(); return; }
      if (!rxPlaying) { if (e.code === "Space" && rxView === "today" && tag !== "BUTTON") { e.preventDefault(); rxGoOn(); } return; }
      if (rxSheetOpen()) return;
      if (rxTakeOn) {   // reading: space goes on, P plays the line and R starts it again
        if (rxTake && rxTake.line) { const f = { KeyP: rxReadHear, KeyR: rxReadAgain, KeyN: rxReadPress, Space: rxReadPress, KeyM: toggleMicrophone }[e.code]; if (f) { e.preventDefault(); f(); } return; }
        const id = { Space: "rxTakeGo", KeyR: "rxTakeAgain" }[e.code], b = id && document.getElementById(id); if (!b) return;
        e.preventDefault(); if (!b.classList.contains("hidden") && !(rxTake && rxTake.rec && !rxTake.rec.heard)) b.click();
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (overlayState) {
          const fn = overlayState.onPrimary;
          hideStageOverlay();
          fn();
        } else {
          toggleManualReveal();
        }
      } else if (e.code === "KeyP") {
        e.preventDefault();
        hearCurrentPrompt();
      } else if (e.code === "KeyM") {
        e.preventDefault();
        toggleMicrophone();
      } else if (e.code === "KeyU") {
        e.preventDefault();
        if (activeMode === "daily" && !overlayState) rxMisheard();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        if (overlayState && overlayState.onSecondary) {
          const fn = overlayState.onSecondary;
          hideStageOverlay();
          fn();
        } else if (activeMode === "scales" || (activeMode === "daily" && dailyStep === 1)) {
          startScaleSession();
        } else if (activeMode === "chords") {
          activeChordRep = 0;
          smoothChordStepIdx = 0;
          dealPrompt();
        } else if (activeMode === "pieces") {
          dealPrompt();
        }
      }
    });

    document.getElementById("ovPrimaryBtn").addEventListener("click", () => {
      if (!overlayState) return;
      const fn = overlayState.onPrimary;
      hideStageOverlay();
      fn();
    });
    document.getElementById("rxMicUndoBtn").addEventListener("click", () => rxMisheard());
    document.getElementById("ovSecondaryBtn").addEventListener("click", () => {
      if (!overlayState || !overlayState.onSecondary) return;
      const fn = overlayState.onSecondary;
      hideStageOverlay();
      fn();
    });



    // a switch is drawn by the style sheet; this keeps its state in step for the eye and for a screen reader
    const rxSwitch = (b, on) => { b.classList.toggle("active-dark", !!on); b.setAttribute("aria-checked", on ? "true" : "false"); b.textContent = on ? "On" : "Off"; b.setAttribute("aria-label", b.closest(".row").querySelector("b").textContent); };
    const optChordCueBtn = document.getElementById("optChordCueBtn");
    const syncChordCueUI = () => rxSwitch(optChordCueBtn, state.showChordFirstCue);
    syncChordCueUI();
    optChordCueBtn.addEventListener("click", () => {
      state.showChordFirstCue = !state.showChordFirstCue;
      syncChordCueUI();
      saveState();
      if (activeMode === "chords" || (activeMode === "daily" && dailyStep === 2)) dealPrompt();
    });

    const optMicProf = document.getElementById("optMicProfile");
    optMicProf.value = state.micProfile;
    optMicProf.addEventListener("change", () => {
      state.micProfile = optMicProf.value;
      saveState();
    });

    const optTuning = document.getElementById("optTuningA4");
    optTuning.value = String(state.tuningA4);
    optTuning.addEventListener("change", () => {
      state.tuningA4 = Number(optTuning.value) || 440;
      tuningA4Hz = state.tuningA4;
      saveState();
    });

    document.getElementById("midiBtn").addEventListener("click", enableWebMidi);

    const optKeySig = document.getElementById("optKeySig");
    optKeySig.value = state.keySig;
    optKeySig.addEventListener("change", () => {
      state.keySig = optKeySig.value;
      saveState();
      if (activeMode === "notes") dealPrompt();
    });

    const optAccBtn = document.getElementById("optAccBtn");
    const syncAccUI = () => rxSwitch(optAccBtn, state.accidentals);
    syncAccUI();
    optAccBtn.addEventListener("click", () => {
      state.accidentals = !state.accidentals;
      syncAccUI();
      saveState();
      if (activeMode === "notes") dealPrompt();
    });

    const optRhythmBtn = document.getElementById("optRhythmBtn"); rxSwitch(optRhythmBtn, state.rhythmOn);
    optRhythmBtn.addEventListener("click", () => { state.rhythmOn = !state.rhythmOn; rxSwitch(optRhythmBtn, state.rhythmOn); rxRhythmSync(); saveState(); });
    const optTestBtn = document.getElementById("optTestStripBtn");
    const syncTestStripUI = () => rxSwitch(optTestBtn, state.showTestStrip);
    syncTestStripUI();
    optTestBtn.addEventListener("click", () => {
      state.showTestStrip = !state.showTestStrip;
      syncTestStripUI();
      saveState();
    });

    let resetTimer = null;
    const resetBtn = document.getElementById("resetBtn");
    resetBtn.addEventListener("click", () => {
      if (!resetTimer) {
        resetBtn.textContent = "Tap again to erase";
        resetBtn.style.color = "var(--no)";
        resetTimer = setTimeout(() => {
          resetBtn.textContent = "Reset";
          resetBtn.style.color = "";
          resetTimer = null;
        }, 3000);
        return;
      }
      clearTimeout(resetTimer);
      resetTimer = null;
      resetBtn.textContent = "Reset";
      resetBtn.style.color = "";
      state.guidedLevel = 1;
      state.guidedCompleted = {};
      state.guidedHistory = [];
      state.unlockedCount = 24;
      state.notesPreset = "core24";
      state.noteStats = freshNoteStats();
      state.scaleStats = freshScaleStats();
      state.chordStats = freshChordStats();
      state.teacher = {};
      rxResetLessonRuntime();
      refreshPracticePlanProgress();
      streak = 0;
      recentTimes = [];
      remediationQueue = [];
      dailyStep = 0;
      dailyNotesSolved = 0;
      dailyChordsSolved = 0;
      dailyCompleted = [false, false, false];
      guidedStage = 0;
      guidedStageStep = 0;
      guidedPieceBarIdx = 0;
      guidedPiecePass = 0;
      guidedStageDone = [false, false, false, false, false, false, false, false];
      guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
      if (typeof window.__syncGuidedLevelDropdown === "function") window.__syncGuidedLevelDropdown();
      resetSprintMetrics();
      saveState();
      dealPrompt();
      rxMem.s = null; rxLessonDrop(); rxSndClear(true);
      rxRenderPage("settings");
      rxToast("Erased. Your next lesson starts from the beginning.");
    });

    // Daily Subbar (4-Stage Time-Guided Path + Classic 3-Step Warmup on 1 single row)
    const dailyMinsSel = document.getElementById("dailyMinsSelect");
    if (dailyMinsSel) {
      dailyMinsSel.value = String(state.dailySessionMins || 0);
      dailyMinsSel.addEventListener("change", () => {
        state.dailySessionMins = Number(dailyMinsSel.value) || 0;
        saveState();
        rxRenderPage("settings");
      });
    }

    const handsSel = document.getElementById("readHandsSelect");
    if (handsSel) { handsSel.value = state.readHands || ""; handsSel.addEventListener("change", () => { state.readHands = handsSel.value; saveState(); }); }

    setInterval(() => {
      if (window.__REFLEX_GEN__ !== MY_BOOT_GEN) return;
      const rxActive = !overlayState && !document.hidden && lastGuidedActivityTs > 0 && (performance.now() - lastGuidedActivityTs) < 22000;
      if (rxActive) rxLogPractice();
      if (!rxPlaying || rxPlaying === "read") return;   // reading from Memorize is practice, and takes nothing off a lesson left partway
      if (activeMode !== "daily") { if (rxActive && !duelState) { rxFreeSec[activeMode] = (rxFreeSec[activeMode] || 0) + 1; rxShowFreeTimer(); } return; }
      if (state.dailyTrack !== "guided" || overlayState) return;
      if (rxActive) {
        guidedStageSec[guidedStage] = (guidedStageSec[guidedStage] || 0) + 1;
        rxLessonBar();
      }
    }, 1000);
    { const te = document.getElementById("hudTimer"); if (te) te.addEventListener("click", () => { if (activeMode !== "daily") { rxFreeSec[activeMode] = 0; rxShowFreeTimer(); } }); }

    const SHORT_GUIDED_TITLES = [
      "Middle C & Treble G", "Bass F3 & Smooth Steps", "Steps vs. Skips", "Bass C3 Landmark",
      "First C, F & G7 Chords", "Treble C5 Landmark", "2-Hand Echo Canon", "Full C Major Octave",
      "G Major (First Sharp)", "2-Hand Minuet in G", "F Major (First Flat)", "Expressive A Minor",
      "High C6 Landmark", "Low C2 Landmark", "All 7 Landmarks"
    ];
    const guidedLvlSel = document.getElementById("guidedLevelSelect");
    const syncGuidedLevelDropdown = () => {
      if (!guidedLvlSel) return;
      guidedLvlSel.innerHTML = "";
      GUIDED_CURRICULUM_LEVELS.forEach((spec, idx) => {
        const opt = document.createElement("option");
        opt.value = String(spec.level);
        const doneMark = (state.guidedCompleted && state.guidedCompleted[spec.level] && state.guidedCompleted[spec.level].doneAt) ? " ✓" : "";
        opt.textContent = `Lv ${spec.level}: ${SHORT_GUIDED_TITLES[idx] || spec.title}${doneMark}`;
        guidedLvlSel.appendChild(opt);
      });
      guidedLvlSel.value = String(state.guidedLevel || 1);
    };
    window.__syncGuidedLevelDropdown = syncGuidedLevelDropdown;
    syncGuidedLevelDropdown();

    if (guidedLvlSel) {
      guidedLvlSel.addEventListener("change", () => {
        state.guidedLevel = Math.max(1, Math.min(GUIDED_CURRICULUM_LEVELS.length, Number(guidedLvlSel.value) || 1));
        rxResetLessonRuntime();
        guidedStage = 0;
        guidedStageStep = 0;
        guidedPieceBarIdx = 0;
        guidedPiecePass = 0;
        guidedStageDone = [false, false, false, false, false, false, false, false];
        guidedStageSec = [0, 0, 0, 0, 0, 0, 0, 0];
        scaleMeasures = [];
        resetSprintMetrics();
        saveState();
        hideStageOverlay();
        dealPrompt();
      });
    }

    const dailyTrackGrp = document.getElementById("dailyTrackGroup");
    if (dailyTrackGrp) {
      dailyTrackGrp.addEventListener("click", (e) => {
        const btn = e.target.closest(".seg-btn");
        if (!btn) return;
        state.dailyTrack = btn.dataset.dtrack === "warmup" ? "warmup" : "guided";
        resetSprintMetrics();
        hideStageOverlay();
        saveState();
        if (state.dailyTrack === "warmup" && dailyStep === 1) startScaleSession();
        else dealPrompt();
      });
    }

    const guidedStagesWrap = document.getElementById("guidedStagesWrap");
    if (guidedStagesWrap) {
      guidedStagesWrap.addEventListener("click", (e) => {
        const btn = e.target.closest(".guided-stage-btn");
        if (!btn) return;
        guidedStage = Number(btn.dataset.gstage) || 0;
        guidedStageStep = 0;
        rxCurChord = null;
        rxScaleRun = null;
        guidedPieceBarIdx = 0;
        guidedPiecePass = 0;
        scaleMeasures = [];
        markGuidedActivity();
        hideStageOverlay();
        dealPrompt();
      });
    }

    document.getElementById("dailyStepsWrap").addEventListener("click", (e) => {
      const btn = e.target.closest(".daily-step-btn");
      if (!btn) return;
      dailyStep = Number(btn.dataset.dstep);
      dailyNotesSolved = 0;
      dailyChordsSolved = 0;
      resetSprintMetrics();
      hideStageOverlay();
      if (dailyStep === 1) startScaleSession();
      else dealPrompt();
    });

    const dailyGoalSel = document.getElementById("dailyNoteGoalSelect");
    dailyGoalSel.value = String(state.dailyNoteGoal);
    dailyGoalSel.addEventListener("change", () => {
      state.dailyNoteGoal = Number(dailyGoalSel.value) || 50;
      dailyNotesSolved = 0;
      resetSprintMetrics();
      saveState();
      dealPrompt();
    });

    const dailyKeySel = document.getElementById("dailyKeySelect");
    dailyKeySel.value = state.dailyKey;
    dailyKeySel.addEventListener("change", () => {
      state.dailyKey = dailyKeySel.value;
      saveState();
      if (dailyStep === 1) startScaleSession();
      else dealPrompt();
    });

    // Notes Subbar
    document.querySelectorAll("#notesScopeGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.scope === state.notesScope);
    });
    document.getElementById("notesScopeGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#notesScopeGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.notesScope = btn.dataset.scope;
      if (state.notesPreset === "ladder") {

      }
      customWeakPoolIds = null;
      saveState();
      dealPrompt();
    });

    document.querySelectorAll("#notesStyleGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.nstyle === state.notesStyle);
    });
    document.getElementById("notesStyleGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#notesStyleGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.notesStyle = btn.dataset.nstyle;
      customWeakPoolIds = null;
      duelState = null;
      saveState();
      dealPrompt();
    });

    const rangePresetSel = document.getElementById("notesRangePreset");
    rangePresetSel.value = state.notesPreset;
    rangePresetSel.addEventListener("change", () => {
      state.notesPreset = rangePresetSel.value;
      if (state.notesPreset === "middle12") state.unlockedCount = 13;
      else if (state.notesPreset === "core24") state.unlockedCount = 24;
      else if (state.notesPreset === "landmarks7") state.unlockedCount = 8;
      else if (state.notesPreset === "full34") state.unlockedCount = 34;
      customWeakPoolIds = null;
      saveState();
      dealPrompt();
    });

    const sprintGoalSel = document.getElementById("notesSprintGoalSelect");
    sprintGoalSel.value = String(state.notesSprintGoal);
    sprintGoalSel.addEventListener("change", () => {
      state.notesSprintGoal = Number(sprintGoalSel.value);
      customWeakPoolIds = null;
      resetSprintMetrics();
      saveState();
      dealPrompt();
    });

    document.getElementById("addNoteBtn").addEventListener("click", () => {
      state.notesPreset = "ladder";
      rangePresetSel.value = "ladder";
      customWeakPoolIds = null;
      if (state.unlockedCount < UNLOCK_LADDER.length) {
        state.unlockedCount++;
        saveState();
        dealPrompt();
      }
    });
    document.getElementById("remNoteBtn").addEventListener("click", () => {
      state.notesPreset = "ladder";
      rangePresetSel.value = "ladder";
      customWeakPoolIds = null;
      if (state.unlockedCount > 3) {
        state.unlockedCount--;
        saveState();
        dealPrompt();
      }
    });

    // Scales Subbar
    const scaleSel = document.getElementById("scaleSelect");
    scaleSel.value = state.scaleKey;
    scaleSel.addEventListener("change", () => {
      state.scaleKey = scaleSel.value;
      saveState();
      hideStageOverlay();
      startScaleSession();
    });

    document.querySelectorAll("#scaleHandGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.shand === state.scaleHand);
    });
    document.getElementById("scaleHandGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#scaleHandGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.scaleHand = btn.dataset.shand;
      saveState();
      hideStageOverlay();
      startScaleSession();
    });

    document.querySelectorAll("#scaleOctGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.soct) === state.scaleOctaves);
    });
    document.getElementById("scaleOctGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#scaleOctGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.scaleOctaves = Number(btn.dataset.soct) || 1;
      saveState();
      hideStageOverlay();
      startScaleSession();
    });

    document.querySelectorAll("#scaleDirGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.sdir === state.scaleDir);
    });
    document.getElementById("scaleDirGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#scaleDirGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.scaleDir = btn.dataset.sdir;
      saveState();
      hideStageOverlay();
      startScaleSession();
    });

    const fModeBtn = document.getElementById("scaleFingerModeBtn");
    const syncFingerModeBtn = () => {
      const mapLbl = { all: "On every note", tucks: "Only where the thumb passes", off: "Off" };
      fModeBtn.textContent = mapLbl[state.scaleFingerMode] || mapLbl.all;
    };
    syncFingerModeBtn();
    fModeBtn.addEventListener("click", () => {
      const order = ["all", "tucks", "off"];
      state.scaleFingerMode = order[(order.indexOf(state.scaleFingerMode) + 1) % order.length];
      syncFingerModeBtn();
      saveState();
      startScaleSession();
    });

    // Chords Subbar
    const chordPackSel = document.getElementById("chordPackSelect");
    chordPackSel.value = state.chordPack;
    chordPackSel.addEventListener("change", () => {
      state.chordPack = chordPackSel.value;
      activeChordRep = 0;
      chordProgIdx = 0;
      smoothChordStepIdx = 0;
      chordLockInQueue = null;
      const pool = getChordPoolForPack(state.chordPack);
      if (pool.length > 0) activeChordId = pool[0].id;
      saveState();
      dealPrompt();
    });

    // Beginner Pieces & MusicXML (.musicxml / .xml / .mxl) Subbar
    const pieceSel = document.getElementById("pieceSelect");
    const importedOptGroup = document.getElementById("importedPiecesOptgroup");
    const syncImportedPiecesDropdown = () => {
      if (!importedOptGroup) return;
      importedOptGroup.innerHTML = "";
      const entries = Object.entries(state.importedPieces || {});
      importedOptGroup.classList.toggle("hidden", entries.length === 0);
      entries.forEach(([impId, impObj]) => {
        const opt = document.createElement("option");
        opt.value = impId;
        opt.textContent = `${impObj.name} (${impObj.bars.length} Bars)`;
        importedOptGroup.appendChild(opt);
      });
    };
    syncImportedPiecesDropdown();
    if (BEGINNER_PIECES[state.pieceId]) pieceSel.value = state.pieceId;
    pieceSel.addEventListener("change", () => {
      state.pieceId = pieceSel.value;
      pieceBarIdx = 0;
      saveState();
      hideStageOverlay();
      dealPrompt();
    });

    // Self-contained .mxl ZIP reader (uses standard browser DecompressionStream, zero external URLs)
    async function extractXmlFromMxlBuffer(arrayBuf) {
      const bytes = new Uint8Array(arrayBuf);
      const view = new DataView(arrayBuf);
      const dec = new TextDecoder("utf-8");
      const entries = [];
      let eocd = -1;
      for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
        if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      }
      if (eocd === -1) throw new Error("Invalid .mxl archive");
      const cdCount = view.getUint16(eocd + 10, true);
      let cdPos = view.getUint32(eocd + 16, true);
      for (let e = 0; e < cdCount && cdPos + 46 <= bytes.length; e++) {
        if (view.getUint32(cdPos, true) !== 0x02014b50) break;
        const method = view.getUint16(cdPos + 10, true);
        const compSize = view.getUint32(cdPos + 20, true);
        const nameLen = view.getUint16(cdPos + 28, true);
        const extraLen = view.getUint16(cdPos + 30, true);
        const commentLen = view.getUint16(cdPos + 32, true);
        const localOff = view.getUint32(cdPos + 42, true);
        const name = dec.decode(bytes.subarray(cdPos + 46, cdPos + 46 + nameLen));
        entries.push({ name, method, compSize, localOff });
        cdPos += 46 + nameLen + extraLen + commentLen;
      }
      const readEntryText = async (ent) => {
        const lNameLen = view.getUint16(ent.localOff + 26, true);
        const lExtraLen = view.getUint16(ent.localOff + 28, true);
        const dataStart = ent.localOff + 30 + lNameLen + lExtraLen;
        const slice = bytes.subarray(dataStart, dataStart + ent.compSize);
        if (ent.method === 0) return dec.decode(slice);
        if (ent.method === 8 && typeof DecompressionStream !== "undefined") {
          const ds = new DecompressionStream("deflate-raw");
          const writer = ds.writable.getWriter();
          writer.write(slice);
          writer.close();
          const outBuf = await new Response(ds.readable).arrayBuffer();
          return dec.decode(outBuf);
        }
        throw new Error("Unsupported .mxl compression");
      };
      let targetName = "";
      const containerEnt = entries.find(x => x.name.toLowerCase() === "meta-inf/container.xml");
      if (containerEnt) {
        const cXml = await readEntryText(containerEnt);
        const m = cXml.match(/full-path\s*=\s*["']([^"']+\.(?:musicxml|xml))["']/i);
        if (m) targetName = m[1];
      }
      const scoreEnt = (targetName && entries.find(x => x.name === targetName)) ||
        entries.find(x => !x.name.toLowerCase().startsWith("meta-inf/") && /\.(musicxml|xml)$/i.test(x.name));
      if (!scoreEnt) throw new Error("No MusicXML score found inside .mxl file");
      return readEntryText(scoreEnt);
    }

    function parseMusicXmlToPiece(xmlText, fallbackTitle) {
      const doc = new DOMParser().parseFromString(xmlText, "application/xml");
      if (doc.querySelector("parsererror")) throw new Error("Could not parse MusicXML file");
      const rawTitle =
        doc.querySelector("work > work-title")?.textContent?.trim() ||
        doc.querySelector("movement-title")?.textContent?.trim() ||
        fallbackTitle;
      const cleanTitle = (rawTitle || "Loaded Score").slice(0, 46);

      const fifthsMap = {
        "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F",
        "0": "C", "1": "G", "2": "D", "3": "A", "4": "E", "5": "B", "6": "F#"
      };
      let ks = "C";
      const fifthsNode = doc.querySelector("attributes > key > fifths");
      if (fifthsNode && fifthsMap[fifthsNode.textContent.trim()]) {
        ks = fifthsMap[fifthsNode.textContent.trim()];
      }

      const parts = Array.from(doc.querySelectorAll("score-partwise > part"));
      if (parts.length === 0) throw new Error("No musical parts found in score");
      const primaryPart = parts[0];
      const secondPart = parts.length > 1 ? parts[1] : null;
      const measureEls = Array.from(primaryPart.querySelectorAll(":scope > measure"));
      const secondMeasures = secondPart ? Array.from(secondPart.querySelectorAll(":scope > measure")) : [];

      let divisions = 4;
      const parsedBars = [];
      const maxBars = Math.min(64, measureEls.length);

      const extractNotesFromMeasureEl = (mEl, defaultClefHint, timeEventsMap) => {
        if (!mEl) return;
        const divEl = mEl.querySelector("attributes > divisions");
        if (divEl && Number(divEl.textContent) > 0) divisions = Number(divEl.textContent);
        let cursor = 0;
        let lastStart = 0;
        for (const child of Array.from(mEl.children)) {
          const tag = child.tagName;
          if (tag === "backup") {
            const d = Number(child.querySelector("duration")?.textContent || 0);
            cursor = Math.max(0, cursor - d);
          } else if (tag === "forward") {
            const d = Number(child.querySelector("duration")?.textContent || 0);
            cursor += d;
          } else if (tag === "note") {
            if (child.querySelector("grace")) continue;
            const isChordTone = !!child.querySelector("chord");
            const durTicks = Number(child.querySelector("duration")?.textContent || divisions);
            const onset = isChordTone ? lastStart : cursor;
            if (!isChordTone) {
              lastStart = cursor;
              cursor += durTicks;
            }
            if (child.querySelector("rest")) continue;
            // Skip tied-continuation notes so you only strike keys where a pianist actually presses them
            const ties = Array.from(child.querySelectorAll("tie")).map(t => t.getAttribute("type"));
            if (ties.includes("stop") && !ties.includes("start")) continue;
            const step = child.querySelector("pitch > step")?.textContent?.trim()?.toUpperCase();
            const octStr = child.querySelector("pitch > octave")?.textContent?.trim();
            if (!step || !LETTERS.includes(step) || !octStr) continue;
            const octave = Number(octStr);
            const alter = Math.round(Number(child.querySelector("pitch > alter")?.textContent || 0));
            const midi = (octave + 1) * 12 + LETTER_SEMI[step] + alter;
            if (midi < 21 || midi > 108) continue;
            const staffNum = Number(child.querySelector("staff")?.textContent || 0);
            const clef = staffNum === 2 ? "bass" : (staffNum === 1 ? "treble" : (defaultClefHint || (midi < 60 ? "bass" : "treble")));
            const ksAlter = (KEY_SIGS[ks]?.alter?.[step]) || 0;
            let explicitAcc = null;
            if (alter !== ksAlter) {
              explicitAcc = alter === 1 ? "#" : (alter === -1 ? "b" : (alter === 0 ? "n" : null));
            }
            const fRaw = Number(child.querySelector("notations > technical > fingering")?.textContent || 0);
            const finger = (fRaw >= 1 && fRaw <= 5) ? fRaw : null;
            const typeTxt = child.querySelector("type")?.textContent?.trim() || "";
            const durCode = typeTxt === "whole" ? "w" : (typeTxt === "half" ? "h" : ((typeTxt === "eighth" || typeTxt === "16th") ? "8" : "q"));
            if (!timeEventsMap.has(onset)) timeEventsMap.set(onset, { dur: durCode, notes: [] });
            const bucket = timeEventsMap.get(onset);
            if (!bucket.notes.some(n => n[4] === midi && n[0] === clef)) {
              bucket.notes.push([clef, step, octave, explicitAcc, midi, finger]);
            }
          }
        }
      };

      for (let i = 0; i < maxBars; i++) {
        const eventsMap = new Map();
        extractNotesFromMeasureEl(measureEls[i], null, eventsMap);
        if (secondMeasures[i]) extractNotesFromMeasureEl(secondMeasures[i], "bass", eventsMap);
        const sortedOnsets = Array.from(eventsMap.keys()).sort((a, b) => a - b);
        if (sortedOnsets.length === 0) continue;
        const cols = sortedOnsets.slice(0, 12).map(t => eventsMap.get(t));
        const barNum = parsedBars.length + 1;
        parsedBars.push({
          label: `Bar ${barNum}`,
          tip: `${cleanTitle} · Bar ${barNum} — read bottom-to-top, or click Listen (P) to hear the phrasing.`,
          cols
        });
      }
      if (parsedBars.length === 0) throw new Error("No playable piano notes found in score");
      return { name: cleanTitle, ks, bars: parsedBars };
    }

    // Open-Source @tonejs/midi + Built-In Offline Binary .mid/.midi Parser -> Grand Staff Measures
    function parseBinaryMidiFallback(arrayBuf) {
      const view = new DataView(arrayBuf);
      const bytes = new Uint8Array(arrayBuf);
      const magic = String.fromCharCode(bytes[0] || 0, bytes[1] || 0, bytes[2] || 0, bytes[3] || 0);
      if (magic !== "MThd") throw new Error("Invalid MIDI header");
      const numTracks = view.getUint16(10, false);
      const ppq = view.getUint16(12, false) || 480;
      let pos = 8 + view.getUint32(4, false);
      let fifths = 0;
      let beatsPerBar = 4;
      const tracks = [];
      for (let t = 0; t < numTracks && pos + 8 <= bytes.length; t++) {
        const tId = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
        const tLen = view.getUint32(pos + 4, false);
        const tEnd = Math.min(bytes.length, pos + 8 + tLen);
        pos += 8;
        if (tId !== "MTrk") { pos = tEnd; continue; }
        let curTick = 0;
        let runStatus = 0;
        const active = new Map();
        const notes = [];
        while (pos < tEnd) {
          let delta = 0;
          while (pos < tEnd) {
            const b = bytes[pos++];
            delta = (delta << 7) | (b & 0x7f);
            if ((b & 0x80) === 0) break;
          }
          curTick += delta;
          if (pos >= tEnd) break;
          let status = bytes[pos];
          if (status < 0x80) status = runStatus;
          else { pos++; if (status < 0xf0) runStatus = status; }
          const hi = status & 0xf0;
          if (hi === 0x90 || hi === 0x80) {
            const midi = bytes[pos++] & 0x7f;
            const vel = bytes[pos++] & 0x7f;
            if (hi === 0x90 && vel > 0) {
              active.set(midi, curTick);
            } else if (active.has(midi)) {
              const st = active.get(midi);
              active.delete(midi);
              notes.push({ midi, ticks: st, durationTicks: Math.max(1, curTick - st) });
            }
          } else if (hi === 0xa0 || hi === 0xb0 || hi === 0xe0) {
            pos += 2;
          } else if (hi === 0xc0 || hi === 0xd0) {
            pos += 1;
          } else if (status === 0xff) {
            const metaType = bytes[pos++];
            let mLen = 0;
            while (pos < tEnd) {
              const b = bytes[pos++];
              mLen = (mLen << 7) | (b & 0x7f);
              if ((b & 0x80) === 0) break;
            }
            if (metaType === 0x59 && mLen >= 1 && pos < tEnd) {
              const sf = bytes[pos] > 127 ? bytes[pos] - 256 : bytes[pos];
              fifths = sf;
            } else if (metaType === 0x58 && mLen >= 2 && pos + 1 < tEnd) {
              const num = bytes[pos];
              const denPow = bytes[pos + 1];
              beatsPerBar = Math.max(2, Math.round(num * (4 / Math.pow(2, denPow))));
            }
            pos += mLen;
          } else if (status === 0xf0 || status === 0xf7) {
            let sLen = 0;
            while (pos < tEnd) {
              const b = bytes[pos++];
              sLen = (sLen << 7) | (b & 0x7f);
              if ((b & 0x80) === 0) break;
            }
            pos += sLen;
          } else {
            break;
          }
        }
        if (notes.length > 0) tracks.push({ notes });
        pos = tEnd;
      }
      return { ppq, fifths, beatsPerBar, tracks };
    }

    function parseMidiBufferToPiece(arrayBuf, fallbackTitle) {
      let ppq = 480;
      let fifths = 0;
      let beatsPerBar = 4;
      let cleanTitle = fallbackTitle || "Imported MIDI Score";
      const rawNotes = [];

      if (typeof window.Midi === "function") {
        const m = new window.Midi(arrayBuf);
        ppq = (m.header && m.header.ppq) ? m.header.ppq : 480;
        if (m.header && m.header.name && m.header.name.trim()) cleanTitle = m.header.name.trim();
        if (m.header && Array.isArray(m.header.keySignatures) && m.header.keySignatures[0]) {
          const kName = m.header.keySignatures[0].key;
          if (KEY_SIGS[kName]) fifths = ({ C:0, G:1, D:2, A:3, E:4, B:5, "F#":6, F:-1, Bb:-2, Eb:-3, Ab:-4, Db:-5 })[kName] || 0;
        }
        if (m.header && Array.isArray(m.header.timeSignatures) && m.header.timeSignatures[0]) {
          const ts = m.header.timeSignatures[0].timeSignature;
          if (Array.isArray(ts) && ts.length >= 2) beatsPerBar = Math.max(2, Math.round(ts[0] * (4 / ts[1])));
        }
        const nonDrumTracks = (m.tracks || []).filter(tr => !tr.instrument?.percussion && tr.notes && tr.notes.length > 0);
        nonDrumTracks.forEach((tr, trIdx) => {
          tr.notes.forEach(n => {
            if (n.midi >= 28 && n.midi <= 96) {
              rawNotes.push({ midi: n.midi, ticks: n.ticks, durationTicks: Math.max(1, n.durationTicks || Math.round(ppq / 2)), trIdx, totalTracks: nonDrumTracks.length });
            }
          });
        });
      } else {
        const parsed = parseBinaryMidiFallback(arrayBuf);
        ppq = parsed.ppq;
        fifths = parsed.fifths;
        beatsPerBar = parsed.beatsPerBar;
        parsed.tracks.forEach((tr, trIdx) => {
          tr.notes.forEach(n => {
            if (n.midi >= 28 && n.midi <= 96) {
              rawNotes.push({ ...n, trIdx, totalTracks: parsed.tracks.length });
            }
          });
        });
      }

      if (rawNotes.length === 0) throw new Error("No playable piano notes found in MIDI file");
      const fifthsMap = { "0":"C", "1":"G", "2":"D", "3":"A", "4":"E", "5":"B", "6":"F#", "-1":"F", "-2":"Bb", "-3":"Eb", "-4":"Ab", "-5":"Db" };
      const ks = fifthsMap[String(fifths)] || "C";
      const gridTicks = Math.max(1, Math.round(ppq / 4)); // 16th-note quantization grid
      const barTicks = Math.max(ppq * 2, beatsPerBar * ppq);

      const spellForMidi = (midiNum, clef) => {
        const sp = spellMidiForStaff(midiNum, ks, clef);
        const p = diatonicToPitch(sp.d);
        return [clef, p.letter, p.octave, sp.explicitAcc, midiNum, null];
      };

      const barsMap = new Map();
      rawNotes.forEach(n => {
        const qTick = Math.round(n.ticks / gridTicks) * gridTicks;
        const barIdx = Math.floor(qTick / barTicks);
        if (barIdx >= 128) return;
        const inBarTick = qTick - barIdx * barTicks;
        if (!barsMap.has(barIdx)) barsMap.set(barIdx, new Map());
        const bMap = barsMap.get(barIdx);
        if (!bMap.has(inBarTick)) bMap.set(inBarTick, { notes: [], maxDur: 0 });
        const slot = bMap.get(inBarTick);
        const clef = (n.totalTracks >= 2 && n.trIdx >= 1 && n.midi <= 64) ? "bass" : (n.midi < 60 ? "bass" : "treble");
        if (!slot.notes.some(existing => existing[4] === n.midi)) {
          slot.notes.push(spellForMidi(n.midi, clef));
          slot.maxDur = Math.max(slot.maxDur, n.durationTicks);
        }
      });

      const sortedBarIndices = [...barsMap.keys()].sort((a, b) => a - b);
      const parsedBars = [];
      sortedBarIndices.forEach((bIdx) => {
        const bMap = barsMap.get(bIdx);
        const sortedSlots = [...bMap.entries()].sort((a, b) => a[0] - b[0]).slice(0, 12);
        const cols = sortedSlots.map(([, slot]) => {
          const qBeats = slot.maxDur / ppq;
          const dur = qBeats >= 3.2 ? "w" : (qBeats >= 1.6 ? "h" : (qBeats >= 0.7 ? "q" : "8"));
          return { dur, notes: slot.notes.sort((a, b) => a[4] - b[4]) };
        });
        if (cols.length > 0) {
          parsedBars.push({
            label: `Bar ${parsedBars.length + 1}`,
            tip: `${cleanTitle} · Bar ${parsedBars.length + 1} (missed notes feed automatically into your FSRS review).`,
            cols
          });
        }
      });
      if (parsedBars.length === 0) throw new Error("No playable measures extracted from MIDI");
      return { name: cleanTitle, ks, bars: parsedBars };
    }

    const musicXmlInput = document.getElementById("musicXmlInput");
    if (musicXmlInput) {
      musicXmlInput.addEventListener("change", async () => {
        const files = musicXmlInput.files ? Array.from(musicXmlInput.files) : [];
        if (files.length === 0) return;
        let loadedCount = 0;
        let firstLoadedId = null;
        let lastPieceObj = null;
        try {
          for (let fIdx = 0; fIdx < files.length; fIdx++) {
            const file = files[fIdx];
            const baseName = file.name.replace(/\.(musicxml|xml|mxl|mid|midi)$/i, "");
            let pieceObj = null;
            if (/\.(mid|midi)$/i.test(file.name)) {
              const buf = await file.arrayBuffer();
              pieceObj = parseMidiBufferToPiece(buf, baseName);
            } else {
              let xmlText = "";
              if (/\.mxl$/i.test(file.name)) {
                const buf = await file.arrayBuffer();
                xmlText = await extractXmlFromMxlBuffer(buf);
              } else {
                xmlText = await file.text();
              }
              pieceObj = parseMusicXmlToPiece(xmlText, baseName);
            }
            const prefix = /\.(mid|midi)$/i.test(file.name) ? "mid_" : "xml_";
            const impId = prefix + baseName.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24) + "_" + ((Date.now() + fIdx) % 100000);
            state.importedPieces[impId] = pieceObj;
            BEGINNER_PIECES[impId] = pieceObj;
            if (!firstLoadedId) firstLoadedId = impId;
            lastPieceObj = pieceObj;
            loadedCount++;
          }
          if (firstLoadedId) {
            state.pieceId = firstLoadedId;
            pieceBarIdx = 0;
            syncImportedPiecesDropdown();
            pieceSel.value = firstLoadedId;
            saveState();
            hideStageOverlay();
            dealPrompt();
            rxToast(loadedCount === 1 ? `${lastPieceObj.name}, ${lastPieceObj.bars.length} bars, is in Pieces.` : `${loadedCount} scores are in Pieces.`);
          }
        } catch (err) {
          rxToast("Reflex couldn’t read that file. MusicXML and MIDI files work.");
        } finally {
          musicXmlInput.value = "";
        }
      });
    }

    // Clean Full-Page Multi-Bar Sheet Preview Modal (VexFlow 2-bars-per-line overview)
    const fullSheetModal = document.getElementById("fullSheetModal");
    const openFullSheetBtn = document.getElementById("openFullSheetBtn");
    const closeFullSheetBtn = document.getElementById("closeFullSheetBtn");

    function renderFullSheetPreview() {
      const container = document.getElementById("fullSheetContainer");
      const titleEl = document.getElementById("fullSheetTitle");
      const subEl = document.getElementById("fullSheetSub");
      if (!container) return;
      const piece = BEGINNER_PIECES[state.pieceId] || BEGINNER_PIECES.ode_rh;
      if (titleEl) titleEl.textContent = rxPieceName(state.pieceId);
      if (subEl) subEl.textContent = `${piece.bars.length} bars. Tap one to practice it.`;
      rxEngrave(container, piece, piece.bars.map((_, i) => i), { now: pieceBarIdx % piece.bars.length, onBar: (i) => {
        pieceBarIdx = i;
        fullSheetModal.classList.add("hidden");
        fullSheetModal.classList.remove("flex");
        dealPrompt();
      } });
    }

    if (openFullSheetBtn && fullSheetModal) {
      openFullSheetBtn.addEventListener("click", () => {
        fullSheetModal.classList.remove("hidden");
        fullSheetModal.classList.add("flex");
        renderFullSheetPreview();   // drawn once it is on screen, so the lines fit its real width
      });
    }
    if (closeFullSheetBtn && fullSheetModal) {
      closeFullSheetBtn.addEventListener("click", () => {
        fullSheetModal.classList.add("hidden");
        fullSheetModal.classList.remove("flex");
      });
      fullSheetModal.addEventListener("click", (e) => {
        if (e.target === fullSheetModal) {
          fullSheetModal.classList.add("hidden");
          fullSheetModal.classList.remove("flex");
        }
      });
    }

    document.querySelectorAll("#pieceFlowGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.pflow === state.pieceFlow);
    });
    document.getElementById("pieceFlowGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#pieceFlowGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.pieceFlow = btn.dataset.pflow;
      saveState();
      dealPrompt();
    });

    document.querySelectorAll("#chordDrillGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.cdrill === state.chordDrill);
    });
    document.getElementById("chordDrillGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#chordDrillGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.chordDrill = btn.dataset.cdrill;
      if (state.chordDrill === "pin") state.pinnedChordId = activeChordId;
      if (state.chordDrill === "pin" || state.chordDrill === "pingpong") {
        const drw = document.getElementById("chordsMoreDrawer");
        const tBtn = document.getElementById("toggleChordsMoreBtn");
        if (drw && drw.classList.contains("hidden")) {
          drw.classList.remove("hidden");
          drw.classList.add("flex");
          if (tBtn) { tBtn.classList.add("open-active"); tBtn.textContent = "Hide Chords ▴"; }
        }
      }
      activeChordRep = 0;
      chordLockInQueue = null;
      saveState();
      dealPrompt();
    });

    document.querySelectorAll("#chordHandGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.chand === state.chordHand);
    });
    document.getElementById("chordHandGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#chordHandGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.chordHand = btn.dataset.chand;
      saveState();
      dealPrompt();
    });

    // Left Hand Subbar
    const lhLoopSel = document.getElementById("lhLoopSelect");
    lhLoopSel.value = state.lhLoop;
    lhLoopSel.addEventListener("change", () => {
      state.lhLoop = lhLoopSel.value;
      lhBarIdx = 0;
      saveState();
      dealPrompt();
    });

    document.querySelectorAll("#lhPatternGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.lhpat === state.lhPattern);
    });
    document.getElementById("lhPatternGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#lhPatternGroup .seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.lhPattern = btn.dataset.lhpat;
      saveState();
      dealPrompt();
    });
  }

  let hasBooted = false;
/*@@SCREENS@@*/

  function ensureExternalLibrariesLoaded() {
    if (!window.Vex) {
      const s = document.createElement("script");
      s.src = "vexflow-4.2.2.js";
      s.onload = () => { if (window.__REFLEX_GEN__ === MY_BOOT_GEN) renderVexFlowScore(); };
      document.head.appendChild(s);
    }
    if (!window.Tonal) {
      const t = document.createElement("script");
      t.src = "tonal-5.0.0.min.js";
      document.head.appendChild(t);
    }
    if (!window.Midi) {
      const tm = document.createElement("script");
      tm.src = "tonejs-midi-2.0.28.js";
      document.head.appendChild(tm);
    }
  }

  function bootApp() {
    if (hasBooted || window.__REFLEX_GEN__ !== MY_BOOT_GEN) return;
    hasBooted = true;
    rxRhythmSync();
    initDockAppIconAndManifest();
    ensureExternalLibrariesLoaded();
    buildBlankTestStrip();
    syncVisibleSubbar();
    bindEvents();
    rxInitStageResize();
    rxMountDesk();
    rxMountTakeButton();
    try { rxLessonBack(); } catch (_) { rxMem.s = null; rxLessonDrop(); }
    rxGo("today");
    setTimeout(rxFitSoon, 6000); setTimeout(rxSndLoad, 1200);
    if (RX_TRIAL) rxTrialStart();
    else try {
      const host = location.hostname;
      if ("serviceWorker" in navigator && (location.protocol === "https:" || host === "localhost" || host === "127.0.0.1")) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      }
    } catch (_) {}

    let vfChecks = 0;
    const vfPoll = setInterval(() => {
      if (window.__REFLEX_GEN__ !== MY_BOOT_GEN) {
        clearInterval(vfPoll);
        return;
      }
      vfChecks++;
      if (window.Vex && window.Vex.Flow) {
        clearInterval(vfPoll);
        renderVexFlowScore();
      } else if (vfChecks >= 40) {
        clearInterval(vfPoll);
      }
    }, 120);
  }

  window.onload = bootApp;
  if (document.readyState === "interactive" || document.readyState === "complete") {
    setTimeout(bootApp, 0);
  } else {
    document.addEventListener("DOMContentLoaded", bootApp);
  }
})();
