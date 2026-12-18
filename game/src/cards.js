// Card pool and suit wheel for Saffron Stacks.
// Four spice suits chase each other in a wheel: each one beats the next,
// which is worth +2 power in a lane where the beaten suit is standing.

export const SUITS = {
  chili:   { id: 'chili',   name: 'Chili',   glyph: '▲', color: '#e64533', deep: '#8f1d10', beats: 'mint' },
  mint:    { id: 'mint',    name: 'Mint',    glyph: '❋', color: '#2fae6e', deep: '#145c37', beats: 'indigo' },
  indigo:  { id: 'indigo',  name: 'Indigo',  glyph: '●', color: '#4a6fd4', deep: '#22397c', beats: 'saffron' },
  saffron: { id: 'saffron', name: 'Saffron', glyph: '◆', color: '#e8a812', deep: '#8a5c00', beats: 'chili' },
};

export const SUIT_ORDER = ['chili', 'mint', 'indigo', 'saffron'];

// ability: guard = +shield, draw = draw a card, surge = +1 coin next round,
// mend = heal, sting = 1 damage straight to the rival, echo = +2 if another
// card of the same suit was played this round, feast = +1 power per lane you
// already lead when the clash resolves.
export const CARD_POOL = [
  { name: 'Ember Imp',      suit: 'chili',   cost: 1, power: 2, ability: 'sting', text: 'Sting: 1 damage to the rival now.' },
  { name: 'Pepper Duelist', suit: 'chili',   cost: 2, power: 4, ability: null,    text: 'A straight blade, honestly priced.' },
  { name: 'Cinder Twins',   suit: 'chili',   cost: 2, power: 2, ability: 'echo',  text: 'Echo: +2 power if another Chili was played this round.' },
  { name: 'Volcano Auntie', suit: 'chili',   cost: 4, power: 7, ability: null,    text: 'She haggles with eruptions. She wins.' },
  { name: 'Smoke Smuggler', suit: 'chili',   cost: 3, power: 3, ability: 'draw',  text: 'Draw a card when played.' },
  { name: 'Mint Sprite',    suit: 'mint',    cost: 1, power: 1, ability: 'mend',  text: 'Mend: heal 2 life when played.' },
  { name: 'Garden Warden',  suit: 'mint',    cost: 2, power: 3, ability: 'guard', text: 'Guard: +3 shield when played.' },
  { name: 'Verdant Herald', suit: 'mint',    cost: 3, power: 4, ability: 'surge', text: 'Surge: +1 coin next round.' },
  { name: 'Thorn Matriarch',suit: 'mint',    cost: 5, power: 8, ability: 'guard', text: 'Guard: +3 shield when played.' },
  { name: 'Dew Collector',  suit: 'mint',    cost: 2, power: 2, ability: 'echo',  text: 'Echo: +2 power if another Mint was played this round.' },
  { name: 'Ink Dabbler',    suit: 'indigo',  cost: 1, power: 2, ability: 'draw',  text: 'Draw a card when played.' },
  { name: 'Night Broker',   suit: 'indigo',  cost: 3, power: 5, ability: null,    text: 'Buys low at dusk, sells lower at dawn.' },
  { name: 'Tide Accountant',suit: 'indigo',  cost: 2, power: 2, ability: 'surge', text: 'Surge: +1 coin next round.' },
  { name: 'Starless Oracle',suit: 'indigo',  cost: 4, power: 5, ability: 'feast', text: 'Feast: +1 power for each lane you lead at the clash.' },
  { name: 'Veil Dancer',    suit: 'indigo',  cost: 2, power: 3, ability: 'sting', text: 'Sting: 1 damage to the rival now.' },
  { name: 'Saffron Peddler',suit: 'saffron', cost: 1, power: 2, ability: 'surge', text: 'Surge: +1 coin next round.' },
  { name: 'Gilded Caravan', suit: 'saffron', cost: 3, power: 4, ability: 'guard', text: 'Guard: +3 shield when played.' },
  { name: 'Sunscale Judge', suit: 'saffron', cost: 4, power: 6, ability: 'mend',  text: 'Mend: heal 2 life when played.' },
  { name: 'Amber Twins',    suit: 'saffron', cost: 2, power: 2, ability: 'echo',  text: 'Echo: +2 power if another Saffron was played this round.' },
  { name: 'Harvest Sovereign', suit: 'saffron', cost: 6, power: 10, ability: null, text: 'The whole market bows, then pays.' },
];

export function buildDeck(rng, copies = 2) {
  const deck = [];
  let uid = 0;
  for (let c = 0; c < copies; c++)
    for (const card of CARD_POOL) deck.push({ ...card, uid: uid++ });
  // Fisher-Yates with the seeded rng so a seed always deals the same game.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
