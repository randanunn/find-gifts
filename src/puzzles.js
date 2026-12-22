// The puzzle answers and printed-card content. Everything here has to match
// what gets printed, so the grown-up page builds its cards from this file.

import { CONFIG } from './config.js';

export const normalize = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Elf Alphabet: one Christmas emblem per letter.
export const ALPHABET = {
  A: 'tree', B: 'bell', C: 'cookie', D: 'deer', E: 'star', F: 'snowflake',
  G: 'gift', H: 'santa', I: 'socks', J: 'snowman', K: 'candle', L: 'lollipop',
  M: 'gloves', N: 'sled', O: 'ribbon', P: 'scarf', Q: 'milk', R: 'elf',
  S: 'candy', T: 'teddy', U: 'cocoa', V: 'penguin', W: 'carrot', X: 'notes',
  Y: 'moon', Z: 'train',
};

// Gate 1: secret message in the fridge, written in the Elf Alphabet.
export const FRIDGE_MESSAGE = ['THE PASSWORD IS', 'HOT COCOA'];

// Gate 2: Santa's Sack Math, under the tree. tree=4, snowman=3, gift=2, bell=7
export const TREE_MATH = {
  lines: [
    { items: ['tree', '+', 'tree', '+', 'tree'], result: '12' },
    { items: ['tree', '+', 'snowman', '+', 'snowman'], result: '10' },
    { items: ['snowman', '×', 'gift'], result: '6' },
    { items: ['bell', '−', 'gift'], result: '5' },
  ],
  code: ['bell', 'tree', 'snowman', 'gift'], // → 7 4 3 2
};

// Gate 3: Elf Word Jumble, in a shoe. Circled letters spell SLEIGH.
export const JUMBLE = [
  { scrambled: 'WOSNKALEF', answer: 'SNOWFLAKE', circle: 0, emoji: 'snowflake' },
  { scrambled: 'TOLEMSIET', answer: 'MISTLETOE', circle: 4, emoji: 'sparkles' },
  { scrambled: 'RIDENEER', answer: 'REINDEER', circle: 1, emoji: 'deer' },
  { scrambled: 'BEARINGDREG', answer: 'GINGERBREAD', circle: 1, emoji: 'cookie' },
  { scrambled: 'GKOTCSIN', answer: 'STOCKING', circle: 7, emoji: 'socks' },
  { scrambled: 'YEMNICH', answer: 'CHIMNEY', circle: 1, emoji: 'santa' },
];

// Frozen Lake: 9 columns × 13 rows. Row 0 is the FAR (north) side.
// You walk onto the lake at the bottom, from column 4, and leave at the top
// from column 1. Only these tiles are safe.
export const LAKE = {
  cols: 9,
  rows: 13,
  enterCol: 4,
  exitCol: 1,
  path: [
    [4, 12], [4, 11], [3, 11], [2, 11], [2, 10], [2, 9], [3, 9], [4, 9], [5, 9], [6, 9],
    [6, 8], [6, 7], [7, 7], [7, 6], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [3, 4],
    [3, 3], [4, 3], [5, 3], [6, 3], [6, 2], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1],
    [1, 1], [1, 0],
  ],
};

// Star Key letters each mini-game awards.
export const STAR_KEYS = {
  paint: { kid: 'coco', letter: 'N' },
  soccer: { kid: 'prescott', letter: 'O' },
  chess: { kid: 'beck', letter: 'E' },
  workshop: { kid: 'gwen', letter: 'L' },
};

export const MIRROR_MESSAGE = [
  'GREAT JOB, ELF AGENTS!',
  'To open the Vault, line up your',
  'four STAR KEY letters from the',
  'YOUNGEST elf to the OLDEST elf.',
  'That word is the password!',
];

export const ANSWERS = {
  g1: 'HOTCOCOA',
  g2: '7432',
  g3: 'SLEIGH',
  vault: 'NOEL',
};

export const kidName = (id) => CONFIG.kids[id]?.name ?? id;

// Coco's paint-by-number picture. Each letter is a color number.
export const PAINT_COLORS = [
  { key: 'B', n: 1, name: 'Sky Blue', hex: '#8fc7ef' },
  { key: 'G', n: 2, name: 'Tree Green', hex: '#1f8a3e' },
  { key: 'Y', n: 3, name: 'Star Gold', hex: '#ffd23c' },
  { key: 'R', n: 4, name: 'Berry Red', hex: '#e0283c' },
  { key: 'N', n: 5, name: 'Cocoa Brown', hex: '#7a4a24' },
  { key: 'W', n: 6, name: 'Snow White', hex: '#ffffff' },
];
export const PAINT_PICTURE = [
  'BBBBBBYBBBBBB',
  'BBBBBYYYBBBBB',
  'BBBBBBGBBBBBB',
  'BBBBBGGGBBBBB',
  'BBBBGGRGGBBBB',
  'BBBGGGGGGGBBB',
  'BBBBGYGGGBBBB',
  'BBBGGGGRGGBBB',
  'BBGGRGGGGYGBB',
  'BGGGGGYGGGGGB',
  'BBBBBNNNBBBBB',
  'BRRBBNNNBBYYB',
  'BRRBBBBBBBYYB',
  'WWWWWWWWWWWWW',
  'WWWWWWWWWWWWW',
];
