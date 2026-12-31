import type { InkName } from '../lib/rings';
import { mix } from '../lib/scroll';
import { palette, SANS } from './frame';

// Old banknotes are cancelled by punching VOID through them.
const PUNCHED = [
  '#...#..###.',
  '#...#.#...#',
  '#...#.#...#',
  '#...#.#...#',
  '.#.#..#...#',
  '.#.#..#...#',
  '..#....###.',
  '...........',
  '.###..####.',
  '..#...#...#',
  '..#...#...#',
  '..#...#...#',
  '..#...#...#',
  '..#...#...#',
  '.###..####.',
];
const HOLES = PUNCHED.flatMap((row, y) => [...row].flatMap((dot, x) => (dot === '#' ? [[x - 5, y - 7] as const] : [])));

export interface Stamp {
  readonly letter: string;
  readonly from: InkName;
  /** Ink the stamp changes to, and how far the change has come. */
  readonly to: InkName;
  readonly changed: number;
  readonly note: string;
  readonly overprint: string;
  /** 0 is a press held above the sheet, 1 is ink on paper. */
  readonly pressed: number;
  readonly punched: number;
  readonly tilt: number;
  /** Rings engraved on the platter. */
  readonly tracks: number;
}

function perforate(c: CanvasRenderingContext2D, w: number, h: number): void {
  const pitch = Math.max(7, w / 17);
  const bite = pitch * 0.3;
  const across = Math.round(w / pitch);
  const down = Math.round(h / pitch);
  c.beginPath();
  for (let i = 1; i < across; i++) c.arc(-w / 2 + (i * w) / across, -h / 2, bite, Math.PI, 0, true);
  for (let i = 1; i < down; i++) c.arc(w / 2, -h / 2 + (i * h) / down, bite, -Math.PI / 2, Math.PI / 2, true);
  for (let i = 1; i < across; i++) c.arc(w / 2 - (i * w) / across, h / 2, bite, 0, Math.PI, true);
  for (let i = 1; i < down; i++) c.arc(-w / 2, h / 2 - (i * h) / down, bite, Math.PI / 2, -Math.PI / 2, true);
  c.closePath();
}

/** A disk platter: fine tracks, thinner in two wedges where the light falls. */
function engraveDisk(c: CanvasRenderingContext2D, y: number, r: number, tracks: number): void {
  const LIGHT = [-1.15, -0.45] as const;
  for (let i = 0; i <= tracks; i++) {
    const at = r * mix(0.36, 1, i / tracks);
    const lit = i % 3 !== 0 && i !== tracks;
    c.lineWidth = i === tracks ? 2 : 1;
    c.beginPath();
    if (lit)
      for (const half of [0, Math.PI]) {
        c.moveTo(at * Math.cos(LIGHT[1] + half), y + at * Math.sin(LIGHT[1] + half));
        c.arc(0, y, at, LIGHT[1] + half, LIGHT[0] + half + Math.PI);
      }
    else {
      c.moveTo(at, y);
      c.arc(0, y, at, 0, 7);
    }
    c.stroke();
  }
  c.beginPath();
  c.arc(0, y, r * 0.24, 0, 7);
  c.moveTo(r * 0.09, y);
  c.arc(0, y, r * 0.09, 0, 7);
  c.lineWidth = 1.5;
  c.stroke();
}

export function drawStamp(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stamp: Stamp): void {
  const ink = palette();
  const { from, to, changed, pressed, punched } = stamp;
  c.save();
  c.translate(x, y);
  c.rotate(stamp.tilt);
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  perforate(c, w, h);
  c.fillStyle = ink.sheet;
  c.strokeStyle = ink.soft;
  c.lineWidth = 1;
  c.fill();
  c.stroke();

  for (const [name, amount] of [
    [from, 1 - changed],
    [to, changed],
  ] as const) {
    if (!amount) continue;
    c.globalAlpha = amount * mix(1, 0.4, punched);
    c.strokeStyle = c.fillStyle = ink[name];
    c.lineWidth = 1;
    for (const inset of [0.075, 0.105]) c.strokeRect(w * (inset - 0.5), h * -0.5 + w * inset, w * (1 - inset * 2), h - w * inset * 2);
    engraveDisk(c, h * -0.03, w * 0.32, stamp.tracks);
    c.font = `800 ${w * 0.11}px ${SANS}`;
    c.fillText(stamp.letter, w * -0.32, h * -0.5 + w * 0.19);
    c.fillText(stamp.letter, w * 0.32, h * -0.5 + w * 0.19);
    if (name === to && stamp.note) {
      c.font = `700 ${Math.max(9, w * 0.085)}px ${SANS}`;
      c.fillText(stamp.note, 0, h * 0.5 - w * 0.19);
    }
  }

  if (pressed > 0) {
    c.save();
    const size = w * 0.13 * mix(1.15, 1, pressed);
    c.rotate(-0.3);
    c.font = `800 ${size}px ${SANS}`;
    const wide = c.measureText(stamp.overprint).width + size;
    const box = [-wide / 2, size * -1.25, wide, size * 1.9] as const;
    // Thins the petals underneath, so the words read in both themes.
    // The holes that follow say more than the words, so the words step back.
    const shown = pressed * mix(1, 0.3, punched);
    c.globalAlpha = shown * 0.8;
    c.fillStyle = ink.sheet;
    c.fillRect(...box);
    c.globalAlpha = shown;
    c.strokeStyle = c.fillStyle = ink.madder;
    c.lineWidth = Math.max(1.5, size * 0.11);
    c.strokeRect(...box);
    c.fillText(stamp.overprint, 0, size * -0.27);
    c.restore();
  }

  const pitch = (w * 0.66) / 11;
  const holes = Math.round(punched * HOLES.length);
  c.globalAlpha = 1;
  c.fillStyle = ink.ink;
  for (const [column, row] of HOLES.slice(0, holes)) {
    c.beginPath();
    c.arc(column * pitch, row * pitch, pitch * 0.42, 0, 7);
    c.fill();
  }
  c.restore();
}
