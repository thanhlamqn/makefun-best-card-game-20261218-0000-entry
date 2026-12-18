// DOM rendering for Saffron Stacks: the whole table is rebuilt from engine
// state on every change, so what you see is always exactly the rules' state.
import { SUITS, SUIT_ORDER } from './cards.js';
import { LANES, MAX_ROUNDS, lanePower } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHtml(card, opts = {}) {
  const suit = SUITS[card.suit];
  const cls = ['card', opts.small ? 'small' : '', opts.selected ? 'selected' : '',
    opts.disabled ? 'disabled' : '', opts.faceDown ? 'face-down' : ''].join(' ');
  if (opts.faceDown) return `<div class="${cls}" style="--suit:${suit.color};--deep:${suit.deep}"><div class="card-back">◆</div></div>`;
  return `<div class="${cls}" data-uid="${card.uid}" style="--suit:${suit.color};--deep:${suit.deep}"
      title="${esc(card.name)} — ${esc(card.text)}">
    <div class="card-cost" title="Cost">${card.cost}</div>
    <div class="card-art"><span class="card-glyph">${suit.glyph}</span>
      <span class="card-suit">${suit.name}</span></div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-text">${esc(card.text)}</div>
    <div class="card-power" title="Power">⚔ ${card.power}</div>
  </div>`;
}

function lifeBar(side, label, face) {
  const pct = Math.max(0, Math.min(100, (side.life / 20) * 100));
  return `<div class="duelist">
    <div class="face">${face}</div>
    <div class="duelist-main">
      <div class="duelist-name">${label}
        <span class="crowns" title="Stalls won">♛ ${side.crowns}</span>
        ${side.shield ? `<span class="shield" title="Shield">⛨ ${side.shield}</span>` : ''}
        <span class="coins" title="Coins">● ${side.coins}</span>
      </div>
      <div class="life-track"><div class="life-fill" style="width:${pct}%"></div>
        <span class="life-num">♥ ${side.life}</span></div>
    </div>
  </div>`;
}

function laneHtml(state, i, ui) {
  const lane = state.lanes[i];
  const p = lanePower(state, i, 'player');
  const r = lanePower(state, i, 'rival');
  const clash = state.lastClash && state.lastClash[i];
  const targeted = ui.selectedUid != null && lane.player.length < 2 && state.phase === 'play';
  const notes = (side) => side.parts.flatMap((x) => x.notes).join(' · ');
  return `<section class="lane ${targeted ? 'targeted' : ''} ${clash ? 'clashed' : ''}" data-lane="${i}">
    <header>${LANES[i].name} <span class="lane-key">${'QWE'[i]}</span></header>
    <div class="lane-side rival-side">
      ${lane.rival.map((c) => cardHtml(c, { small: true })).join('') || '<div class="empty-slot">empty stall</div>'}
    </div>
    <div class="versus">
      <span class="power-badge rival-badge ${clash && clash.winner === 'rival' ? 'won' : ''}">${r.total}</span>
      <span class="vs-word">${clash ? (clash.winner ? `${clash.diff} dmg` : 'tied') : 'vs'}</span>
      <span class="power-badge player-badge ${clash && clash.winner === 'player' ? 'won' : ''}">${p.total}</span>
    </div>
    <div class="lane-notes">${esc(notes(r))}${notes(r) && notes(p) ? ' &nbsp;|&nbsp; ' : ''}${esc(notes(p))}</div>
    <div class="lane-side player-side">
      ${lane.player.map((c) => cardHtml(c, { small: true })).join('') || '<div class="empty-slot">click a card, then this stall</div>'}
    </div>
  </section>`;
}

function titleHtml(ui) {
  return `<div class="overlay">
    <div class="panel title-panel">
      <div class="title-suits">${SUIT_ORDER.map((s) => `<span style="color:${SUITS[s].color}">${SUITS[s].glyph}</span>`).join(' ')}</div>
      <h1>Saffron Stacks</h1>
      <p class="tagline">A spice-market card duel in three stalls.</p>
      <div class="how">
        <p><b>Stack</b> up to 2 cards per stall, then end your turn. The higher
        power in each stall deals the difference to the loser's life. First to
        0 life falls; after ${MAX_ROUNDS} rounds the healthier merchant wins.</p>
        <p><b>Suit wheel:</b> <span style="color:#e64533">▲ Chili</span> beats
        <span style="color:#2fae6e">❋ Mint</span> beats
        <span style="color:#7d9bff">● Indigo</span> beats
        <span style="color:#e8a812">◆ Saffron</span> beats Chili — a winning suit
        is <b>+2 power</b>. The market's craved suit is <b>+1</b>, and Echo twins
        reward playing a suit twice.</p>
        <p>The rival <b>telegraphs its intent</b> every round. Read it, counter it,
        or bluff a stall and take the other two.</p>
        <p class="keys">Mouse: click a card, then a stall · Keys: 1–7 pick a card, Q W E place it, Space ends the turn</p>
      </div>
      <div class="title-buttons">
        <button data-action="start" data-diff="casual">Play · Casual rival</button>
        <button data-action="start" data-diff="master" class="primary">Play · Market Master</button>
      </div>
    </div>
  </div>`;
}

function overHtml(state) {
  const won = state.winner === 'player';
  return `<div class="overlay ${won ? 'win' : 'loss'}">
    <div class="panel">
      <div class="over-glyph">${won ? '♛' : '☂'}</div>
      <h1>${won ? 'The market is yours!' : 'Out-haggled…'}</h1>
      <p class="tagline">${won
        ? 'Every stall in the bazaar flies your colours tonight.'
        : 'The rival sweeps the stalls. Shuffle up and read the intent closer.'}</p>
      <div class="final-score">
        <span>You ♥ ${state.player.life} · ♛ ${state.player.crowns}</span>
        <span>Rival ♥ ${state.rival.life} · ♛ ${state.rival.crowns}</span>
      </div>
      <div class="title-buttons">
        <button data-action="start" data-diff="${state.difficulty}" class="primary">Play again</button>
        <button data-action="title">Title screen</button>
      </div>
    </div>
  </div>`;
}

export function render(root, state, ui) {
  const demand = SUITS[state.demand];
  const hand = state.player.hand.map((card, i) => {
    const afford = card.cost <= state.player.coins && state.phase === 'play';
    return `<div class="hand-slot" style="--i:${i}">${cardHtml(card, {
      selected: ui.selectedUid === card.uid, disabled: !afford,
    })}<div class="hand-key">${i + 1}</div></div>`;
  }).join('');
  root.innerHTML = `
  <div class="awning"></div>
  <header class="topbar">
    <div class="brand">◆ Saffron Stacks</div>
    <div class="round-pill">Round ${Math.max(1, state.round)} / ${MAX_ROUNDS}</div>
    <div class="demand-pill" style="--suit:${demand.color}">Market craves
      <b>${demand.glyph} ${demand.name}</b> (+1 power)</div>
    <div class="wheel" title="Suit wheel: each suit beats the next for +2">
      ${SUIT_ORDER.map((s) => `<span style="color:${SUITS[s].color}">${SUITS[s].glyph}</span>`).join(' › ')} ›
      <span style="color:${SUITS.chili.color}">▲</span></div>
    <button data-action="mute" class="icon-btn" title="Sound on/off">${ui.muted ? '🔇' : '🔊'}</button>
    <button data-action="title" class="icon-btn" title="Back to title">⌂</button>
  </header>
  <section class="rival-row">
    ${lifeBar(state.rival, 'Rival Merchant', '🦊')}
    <div class="rival-hand">${state.rival.hand.map(() => cardHtml({ suit: 'indigo' }, { small: true, faceDown: true })).join('')}</div>
    <div class="intent">👁 ${esc(state.intent ? state.intent.text : '')}</div>
  </section>
  <main class="lanes">${[0, 1, 2].map((i) => laneHtml(state, i, ui)).join('')}</main>
  <section class="player-row">
    ${lifeBar(state.player, 'You', '🧕')}
    <div class="hand">${hand || '<div class="empty-hand">No cards in hand</div>'}</div>
    <div class="turn-box">
      <div class="hint">${esc(ui.hint)}</div>
      ${state.phase === 'clash'
        ? '<button data-action="next" class="primary big">Next round →</button>'
        : `<button data-action="end" class="primary big" ${state.phase !== 'play' ? 'disabled' : ''}>End turn ⏎</button>`}
    </div>
  </section>
  <footer class="log">${state.log.slice(-2).map(esc).join(' &nbsp;·&nbsp; ')}</footer>
  <div class="floaters">${ui.floaters.map((f) => `<span class="floater ${f.kind}">${esc(f.text)}</span>`).join('')}</div>
  ${state.phase === 'title' ? titleHtml(ui) : ''}
  ${state.phase === 'over' ? overHtml(state) : ''}`;
}
