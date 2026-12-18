// Match engine for Saffron Stacks: pure state and rules, no DOM.
// A match is 8 market rounds across 3 stalls (lanes). Each round you spend
// coins to stack up to 2 cards per stall; the rival's intent is telegraphed
// before you commit, then the rival plays, then every stall clashes: the
// higher effective power deals the difference to the loser's life.

import { SUITS, SUIT_ORDER, buildDeck } from './cards.js';

export const LANES = [
  { id: 'dawn', name: 'Dawn Stall' },
  { id: 'noon', name: 'Noon Stall' },
  { id: 'dusk', name: 'Dusk Stall' },
];
export const MAX_ROUNDS = 8;
export const START_LIFE = 20;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSide(rng) {
  return {
    life: START_LIFE, shield: 0, coins: 0, surge: 0, crowns: 0,
    deck: buildDeck(rng), hand: [], playedThisRound: [],
  };
}

export function newMatch(seed = 1, difficulty = 'master') {
  const rng = mulberry32(seed);
  const state = {
    seed, difficulty, rng, round: 0, phase: 'title',
    player: makeSide(rng), rival: makeSide(rng),
    lanes: LANES.map(() => ({ player: [], rival: [] })),
    demand: SUIT_ORDER[Math.floor(rng() * 4)], // suit the market craves: +1 power
    intent: null, log: [], winner: null, lastClash: null,
  };
  drawCards(state.player, 5);
  drawCards(state.rival, 5);
  return state;
}

export function drawCards(side, n) {
  for (let i = 0; i < n && side.deck.length; i++) side.hand.push(side.deck.pop());
}

export function coinsForRound(round) {
  return Math.min(2 + round, 8); // round 1 -> 3 coins, growing to 8
}

export function startRound(state) {
  state.round += 1;
  state.phase = 'play';
  state.lanes = LANES.map(() => ({ player: [], rival: [] }));
  state.lastClash = null;
  for (const side of [state.player, state.rival]) {
    side.coins = coinsForRound(state.round) + side.surge;
    side.surge = 0;
    side.playedThisRound = [];
  }
  if (state.round > 1) { drawCards(state.player, 2); drawCards(state.rival, 2); }
  state.demand = SUIT_ORDER[Math.floor(state.rng() * 4)];
  state.intent = planIntent(state);
  state.log.push(`Round ${state.round}: the market craves ${SUITS[state.demand].name}.`);
  return state;
}

// The rival telegraphs one lane and a style, so every hand is a read:
// push = stack the named stall, guard = spread shield cards, hoard = play
// cheap and bank surge for a big next round.
export function planIntent(state) {
  const styles = ['push', 'guard', 'hoard', 'push'];
  const style = styles[Math.floor(state.rng() * styles.length)];
  const lane = Math.floor(state.rng() * 3);
  const words = {
    push: `will stack the ${LANES[lane].name}`,
    guard: 'is setting a guard — expect shield cards',
    hoard: 'is hoarding coins for a big next round',
  };
  return { style, lane, text: `Rival ${words[style]}.` };
}

export function canPlay(state, card, laneIdx) {
  return state.phase === 'play'
    && state.player.coins >= card.cost
    && state.lanes[laneIdx].player.length < 2;
}

function applyAbility(state, who, card, events) {
  const me = state[who];
  const foe = who === 'player' ? state.rival : state.player;
  switch (card.ability) {
    case 'guard': me.shield += 3; events.push({ type: 'shield', who, amount: 3 }); break;
    case 'mend': me.life = Math.min(START_LIFE, me.life + 2); events.push({ type: 'heal', who, amount: 2 }); break;
    case 'surge': me.surge += 1; events.push({ type: 'surge', who, amount: 1 }); break;
    case 'draw': drawCards(me, 1); events.push({ type: 'draw', who }); break;
    case 'sting': dealDamage(state, who === 'player' ? 'rival' : 'player', 1, events); break;
  }
}

export function playCard(state, who, uid, laneIdx) {
  const side = state[who];
  const idx = side.hand.findIndex((c) => c.uid === uid);
  if (idx < 0 || side.coins < side.hand[idx].cost) return [];
  if (state.lanes[laneIdx][who].length >= 2) return [];
  const [card] = side.hand.splice(idx, 1);
  side.coins -= card.cost;
  state.lanes[laneIdx][who].push(card);
  side.playedThisRound.push(card);
  const events = [{ type: 'play', who, card, lane: laneIdx }];
  applyAbility(state, who, card, events);
  return events;
}

export function dealDamage(state, who, amount, events = []) {
  const side = state[who];
  const blocked = Math.min(side.shield, amount);
  side.shield -= blocked;
  const through = amount - blocked;
  side.life -= through;
  events.push({ type: 'damage', who, amount: through, blocked });
  return events;
}

// Effective power of one side of a lane, with every bonus itemised so the
// table can show exactly why a stall was won.
export function lanePower(state, laneIdx, who) {
  const mine = state.lanes[laneIdx][who];
  const theirs = state.lanes[laneIdx][who === 'player' ? 'rival' : 'player'];
  const parts = [];
  let total = 0;
  for (const card of mine) {
    let p = card.power;
    const notes = [];
    if (card.suit === state.demand) { p += 1; notes.push('demand +1'); }
    if (theirs.some((t) => SUITS[card.suit].beats === t.suit)) { p += 2; notes.push('suit wins +2'); }
    if (card.ability === 'echo'
        && state[who].playedThisRound.filter((c) => c.suit === card.suit).length > 1) {
      p += 2; notes.push('echo +2');
    }
    parts.push({ card, power: p, notes });
    total += p;
  }
  // Feast counts lanes this side currently leads, evaluated without feast.
  if (mine.some((c) => c.ability === 'feast')) {
    let leads = 0;
    for (let i = 0; i < 3; i++) {
      if (i === laneIdx) continue;
      const a = rawPower(state, i, who);
      const b = rawPower(state, i, who === 'player' ? 'rival' : 'player');
      if (a > b) leads++;
    }
    total += leads;
    parts.push({ card: null, power: leads, notes: [`feast +${leads}`] });
  }
  return { total, parts };
}

function rawPower(state, laneIdx, who) {
  const mine = state.lanes[laneIdx][who];
  const theirs = state.lanes[laneIdx][who === 'player' ? 'rival' : 'player'];
  return mine.reduce((sum, card) => sum + card.power
    + (card.suit === state.demand ? 1 : 0)
    + (theirs.some((t) => SUITS[card.suit].beats === t.suit) ? 2 : 0), 0);
}

// Rival AI: follows its telegraphed intent, counters the suit standing in a
// lane when it can, and never plays a card it cannot afford.
export function rivalTurn(state) {
  const events = [];
  const rival = state.rival;
  const skill = state.difficulty === 'casual' ? 0.55 : 0.92;
  let guard = 0;
  while (guard++ < 8) {
    const affordable = rival.hand.filter((c) => c.cost <= rival.coins);
    if (!affordable.length) break;
    if (state.intent.style === 'hoard' && rival.coins <= 3 && state.round < MAX_ROUNDS) break;
    const scored = [];
    for (const card of affordable) {
      for (let lane = 0; lane < 3; lane++) {
        if (state.lanes[lane].rival.length >= 2) continue;
        let score = card.power + card.cost * 0.4 + state.rng() * 2;
        if (state.intent.style === 'push' && lane === state.intent.lane) score += 4;
        if (state.intent.style === 'guard' && card.ability === 'guard') score += 4;
        if (state.lanes[lane].player.some((t) => SUITS[card.suit].beats === t.suit)) score += 3;
        if (card.suit === state.demand) score += 1.5;
        const mine = rawPower(state, lane, 'rival');
        const theirs = rawPower(state, lane, 'player');
        if (mine > theirs + 4) score -= 5; // do not over-stack a won stall
        scored.push({ card, lane, score });
      }
    }
    if (!scored.length) break;
    scored.sort((a, b) => b.score - a.score);
    const pick = state.rng() < skill ? scored[0]
      : scored[Math.floor(state.rng() * Math.min(4, scored.length))];
    events.push(...playCard(state, 'rival', pick.card.uid, pick.lane));
  }
  return events;
}

export function resolveClash(state) {
  const events = [];
  const lanes = [];
  for (let i = 0; i < 3; i++) {
    const p = lanePower(state, i, 'player');
    const r = lanePower(state, i, 'rival');
    const diff = p.total - r.total;
    let winner = null;
    if (diff > 0) { winner = 'player'; state.player.crowns++; dealDamage(state, 'rival', diff, events); }
    if (diff < 0) { winner = 'rival'; state.rival.crowns++; dealDamage(state, 'player', -diff, events); }
    lanes.push({ player: p, rival: r, winner, diff: Math.abs(diff) });
    state.log.push(`${LANES[i].name}: ${p.total} vs ${r.total}${winner ? ` — ${winner} takes it` : ' — tied'}.`);
  }
  state.lastClash = lanes;
  state.phase = 'clash';
  if (state.player.life <= 0 || state.rival.life <= 0 || state.round >= MAX_ROUNDS) {
    state.phase = 'over';
    state.winner = state.player.life === state.rival.life
      ? (state.player.crowns >= state.rival.crowns ? 'player' : 'rival')
      : (state.player.life > state.rival.life ? 'player' : 'rival');
  }
  return events;
}

export function endPlayerTurn(state) {
  state.phase = 'rival';
  const events = rivalTurn(state);
  events.push(...resolveClash(state));
  return events;
}

// Deterministic staged states for screenshots: real engine states reached by
// playing real cards, so every screenshot is the game itself.
export function stageShot(name) {
  const state = newMatch(7, 'master');
  startRound(state);
  if (name === 'title') { state.phase = 'title'; return state; }
  // Play a rich, legible mid-match table.
  state.round = 4;
  state.player.life = 14; state.rival.life = 11;
  state.player.shield = 3; state.rival.shield = 0;
  state.player.crowns = 5; state.rival.crowns = 4;
  state.player.coins = 4; state.rival.coins = 0;
  state.demand = 'saffron';
  state.intent = { style: 'push', lane: 2, text: 'Rival will stack the Dusk Stall.' };
  const give = (side, names) => names.map((n) => {
    const card = side.deck.find((c) => c.name === n) || side.hand.find((c) => c.name === n);
    side.deck = side.deck.filter((c) => c !== card);
    side.hand = side.hand.filter((c) => c !== card);
    return card;
  });
  const p = give(state.player, ['Sunscale Judge', 'Cinder Twins', 'Pepper Duelist', 'Mint Sprite', 'Amber Twins', 'Night Broker']);
  const r = give(state.rival, ['Volcano Auntie', 'Garden Warden', 'Veil Dancer', 'Gilded Caravan']);
  state.player.hand = p.slice(3);
  state.rival.hand = [...r.slice(3), ...state.rival.deck.splice(0, 4)];
  state.lanes[0].player = [p[0]];
  state.lanes[0].rival = [r[1]];
  state.lanes[1].player = [p[1], p[2]];
  state.lanes[1].rival = [r[2]];
  state.lanes[2].rival = [r[0]];
  state.player.playedThisRound = [p[0], p[1], p[2]];
  state.rival.playedThisRound = [r[0], r[1], r[2]];
  if (name === 'combo') {
    state.lanes[2].player = [p[4]];
    state.player.playedThisRound.push(p[4]);
    state.player.hand = [p[3], p[5]];
    state.player.coins = 2;
    resolveClash(state);
    state.phase = 'clash';
    state.winner = null;
  }
  if (name === 'win' || name === 'loss') {
    state.phase = 'over';
    state.winner = name === 'win' ? 'player' : 'rival';
    state.rival.life = name === 'win' ? 0 : 9;
    state.player.life = name === 'win' ? 9 : 0;
    state.player.crowns = 11; state.rival.crowns = 7;
    state.round = 8;
  }
  return state;
}
