// ─────────────────────────────────────────────────────────────────────────────
//  GROWN-UP SETTINGS — edit this file to customize the hunt.
//  After editing, run `npm run build` and use dist/index.html.
// ─────────────────────────────────────────────────────────────────────────────

export const CONFIG = {
  gameTitle: 'The North Pole Ice Maze',

  // Each kid "owns" one mini-game and one Star Key letter.
  // Star Keys lined up youngest → oldest spell the Vault password (N-O-E-L).
  kids: {
    coco: { name: 'Coco', age: 7 },
    prescott: { name: 'Prescott', age: 9 },
    beck: { name: 'Beck', age: 11 },
    gwen: { name: 'Gwen', age: 13 },
  },

  // Typing this into ANY gate, or into the "grown-up skip" box of any
  // mini-game, opens or finishes it. Keep it secret from the kids!
  masterCode: 'JINGLEJANGLE',

  // Shown on the very last screen after the Vault opens.
  finale: {
    headline: 'YOU SAVED CHRISTMAS!',
    message:
      'The Vault is open and Jingle the elf is doing a happy dance. ' +
      'Your REAL presents are hiding somewhere in the house. Go find a grown-up ' +
      'and say the secret words: "JINGLE ALL THE WAY!"',
  },

  // BONUS: finding every glowing ornament in the maze sets off fireworks and
  // reveals this secret phrase for the kids to come say to you. (The game
  // doesn't mention a reward, so whatever you give them is a surprise!)
  ornamentBonus: {
    headline: 'YOU FOUND EVERY ORNAMENT!',
    phrase: 'TEN SHINY ORNAMENTS FOR THE NORTH POLE TREE!',
    message: 'Super secret bonus! Go find a grown-up and say this phrase all together, at the same time:',
  },

  // Where each printed clue card gets hidden. `riddle` is what the kids see in
  // the game. `hideAt` only appears on the grown-up page. If you change a
  // hiding spot, change its riddle so it still points there.
  //   NOTE: the "tree" spot is fixed, because Coco's paint-by-number picture
  //   IS the clue (it paints a Christmas tree with presents under it).
  clues: {
    fridge: {
      hideAt: 'Taped inside the fridge door (or on the milk jug)',
      riddle:
        'I hum all day and I keep things cold.\n' +
        'Milk, juice, and leftovers are what I hold.\n' +
        'Open my door, but be quick about that.\n' +
        'Your secret message is waiting, so grab it and scat!',
      hints: [
        'This place is in the kitchen.',
        'Where does your family keep the milk?',
        'Look inside the FRIDGE! Check the door shelves.',
      ],
    },
    tree: {
      hideAt: 'Under the Christmas tree (tucked under the tree skirt or a present)',
    },
    bathtub: {
      hideAt: 'In the bathtub (in a zip-top bag so it stays dry!)',
      riddle:
        'Rubber duckies love to float\n' +
        'where you splash and scrub, but there is no boat.\n' +
        'The map of the Frozen Lake is hiding there!',
      hints: [
        'Rubber duckies swim here...',
        'It is in a bathroom.',
        'Look in the BATHTUB!',
      ],
    },
    shoe: {
      hideAt: 'Stuffed inside a shoe or boot by the front door',
      riddle:
        'I have a tongue, but I never talk.\n' +
        'I go with you on every walk.\n' +
        'Look by the front door, down near the floor!',
      hints: [
        'You wear this on your feet.',
        'Shoes have a "tongue"! Check near the front door.',
        'Look inside the SHOES and BOOTS by the front door.',
      ],
    },
    mirror: {
      hideAt: 'Taped to a bathroom mirror',
      riddle:
        'Look where you see your own face every day.\n' +
        'The final secret note is hiding that way.\n' +
        'But the elves wrote it backwards, so keep it near:\n' +
        'you will need that same place to make it clear!',
      hints: [
        'Where do you look when you brush your teeth?',
        'It is taped to a MIRROR.',
        'Hold the backwards note up to the mirror to read it!',
      ],
    },
  },

  // The Hint button stays HIDDEN until the kids seem stuck on the current step,
  // meaning ANY of these happen:
  stuckAfter: {
    minutes: 6, // this long on the same step
    wrongAnswers: 3, // this many wrong codes typed at the current gate
    lakeFalls: 4, // this many splashes on the Frozen Lake
  },
  // Grown-up override: press and HOLD the H key for 5 seconds to turn the Hint
  // button on (or back off) whenever you like.

  // Once the Hint button appears, seconds before hint #1, #2, #3 unlock.
  hintDelaysSec: [0, 90, 240],
};
