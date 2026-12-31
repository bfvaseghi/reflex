/* the listener as it is in the app, with its inner parts in reach */
import fs from "node:fs";
export function listener(file, inner) {
  const t = fs.readFileSync(file, "utf8"), a = t.indexOf("  function rxLineListener(EAR) {"), b = t.indexOf("  /*@@EAR@@*/"); let s = t.slice(a, b); const ear = JSON.parse(fs.readFileSync(file.replace("app.js", "ear.json"), "utf8"));
  s = s.replace(/return \{ analyze,( keys,)? row, fft \};/, `return { analyze, row, fft, ${inner} };`); return (0, eval)(`(${s})`)(ear);
}
export const OLD = "even, attacks, peaksAt, parts, share, tone, clues, weighUp, EARS, offGrid, seen, tones16, lie, hidden, stiff";
