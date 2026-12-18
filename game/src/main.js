// Saffron Stacks entry point: wires engine state to the DOM, mouse and keys.
import { newMatch, startRound, playCard, endPlayerTurn, canPlay, stageShot } from './engine.js';
import { render } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let state;
let ui = { selectedUid: null, hint: '', floaters: [], muted: false };

function hintFor() {
  if (state.phase === 'play') {
    return ui.selectedUid != null
      ? 'Now click a stall (or press Q / W / E) to place the card.'
      : `You have ${state.player.coins} coins. Pick a card, stack your stalls, then end the turn.`;
  }
  if (state.phase === 'clash') return 'The stalls clash! Damage is the power difference.';
  return '';
}

function draw() {
  ui.hint = hintFor();
  render(root, state, ui);
}

function floatersFrom(events) {
  ui.floaters = events
    .filter((e) => e.type === 'damage' && e.amount > 0)
    .map((e) => ({
      kind: e.who === 'player' ? 'bad' : 'good',
      text: `${e.who === 'player' ? 'You take' : 'Rival takes'} ${e.amount} damage${e.blocked ? ` (${e.blocked} blocked)` : ''}`,
    }));
  if (ui.floaters.length) setTimeout(() => { ui.floaters = []; draw(); }, 2600);
}

function startGame(difficulty) {
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
  state = newMatch(seed, difficulty);
  ui.selectedUid = null;
  ui.floaters = [];
  startRound(state);
  sfx.deal();
  draw();
}

function placeSelected(laneIdx) {
  const card = state.player.hand.find((c) => c.uid === ui.selectedUid);
  if (!card || !canPlay(state, card, laneIdx)) return;
  const events = playCard(state, 'player', card.uid, laneIdx);
  ui.selectedUid = null;
  sfx.play();
  if (events.some((e) => e.type === 'heal')) sfx.heal();
  if (events.some((e) => e.type === 'damage')) sfx.hurt();
  floatersFrom(events);
  draw();
}

root.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (btn) {
    const action = btn.dataset.action;
    if (action === 'start') startGame(btn.dataset.diff || 'master');
    if (action === 'title') { state.phase = 'title'; draw(); }
    if (action === 'mute') { setMuted(!isMuted()); ui.muted = isMuted(); draw(); }
    if (action === 'end' && state.phase === 'play') {
      const events = endPlayerTurn(state);
      ui.selectedUid = null;
      sfx.clash();
      floatersFrom(events);
      if (state.phase === 'over') (state.winner === 'player' ? sfx.win : sfx.lose)();
      draw();
    }
    if (action === 'next' && state.phase === 'clash') {
      startRound(state);
      ui.floaters = [];
      sfx.deal();
      draw();
    }
    return;
  }
  const laneEl = ev.target.closest('.lane');
  const cardEl = ev.target.closest('.hand .card');
  if (cardEl && state.phase === 'play') {
    const uid = Number(cardEl.dataset.uid);
    const card = state.player.hand.find((c) => c.uid === uid);
    if (card && card.cost <= state.player.coins) {
      ui.selectedUid = ui.selectedUid === uid ? null : uid;
      sfx.coin();
      draw();
    }
    return;
  }
  if (laneEl && ui.selectedUid != null) placeSelected(Number(laneEl.dataset.lane));
});

window.addEventListener('keydown', (ev) => {
  if (state.phase === 'title' && (ev.key === 'Enter' || ev.key === ' ')) { startGame('master'); return; }
  if (state.phase === 'over' && ev.key === 'Enter') { startGame(state.difficulty); return; }
  if (state.phase === 'clash' && (ev.key === ' ' || ev.key === 'Enter')) {
    ev.preventDefault(); startRound(state); ui.floaters = []; draw(); return;
  }
  if (state.phase !== 'play') return;
  const n = Number(ev.key);
  if (n >= 1 && n <= state.player.hand.length) {
    const card = state.player.hand[n - 1];
    if (card.cost <= state.player.coins) { ui.selectedUid = card.uid; draw(); }
  }
  const lane = { q: 0, w: 1, e: 2 }[ev.key.toLowerCase()];
  if (lane != null && ui.selectedUid != null) placeSelected(lane);
  if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault();
    const events = endPlayerTurn(state);
    ui.selectedUid = null;
    sfx.clash();
    floatersFrom(events);
    draw();
  }
  if (ev.key === 'Escape') { ui.selectedUid = null; draw(); }
  if (ev.key.toLowerCase() === 'm') { setMuted(!isMuted()); ui.muted = isMuted(); draw(); }
});

// Screenshot staging (?shot=table|title|combo|win|loss) renders real engine
// states; normal play starts on the title screen.
if (shot) {
  root.classList.add('shot');
  state = stageShot(shot);
} else {
  state = newMatch(Number(params.get('seed')) || 42, 'master');
  startRound(state);
  state.phase = 'title';
}
draw();
