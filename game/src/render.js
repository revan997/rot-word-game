// ROT - render(): re-renders #app from Game (see wordgame-CONTRACT.md).
// Colours: bg #12100c, panel #1e1a14, text #f0e6d2, green #7fb069,
// amber #e0a458, red #d64545, wild purple #9b7ede, muted #a89f8d.
// Every screen also carries hidden stubs for the ids of the other screens,
// so all CONTRACT ids exist in the DOM at all times.

let lastShakeSeen = 0;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function hiddenStubs(ids) {
  let h = '<div hidden aria-hidden="true">';
  const seen = {};
  for (let i = 0; i < ids.length; i++) {
    if (seen[ids[i]]) continue;
    seen[ids[i]] = true;
    h += '<span id="' + ids[i] + '"></span>';
  }
  return h + '</div>';
}

const PLAY_IDS = ['hud-score', 'hud-level', 'hud-target', 'target-bar', 'hud-turns', 'hud-streak', 'compost-meter', 'hand', 'word-bar', 'feedback-line', 'message-line', 'keyboard', 'btn-submit', 'btn-pass', 'btn-finalcall'];

function tileClass(t) {
  const cls = ['tile', 'rot' + Math.max(0, Math.min(3, t.rot))];
  if (Game.usedTileIds.indexOf(t.id) !== -1) cls.push('used');
  if (t.letter === '?') cls.push('wild');
  if (t.justRotted || t.rot <= 0) cls.push('rotted');
  return cls.join(' ');
}

function tileHtml(t) {
  const badge = t.letter === '?' ? 'WILD' : String(Math.max(0, t.rot));
  const letter = t.letter === '?' ? '?' : t.letter;
  return '<button class="' + tileClass(t) + '" data-id="' + t.id + '" type="button">' +
    '<span class="tile-letter">' + esc(letter) + '</span>' +
    '<span class="rot-badge">' + esc(badge) + '</span></button>';
}

function keyboardHtml() {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  let html = '';
  for (let r = 0; r < rows.length; r++) {
    html += '<div class="kb-row">';
    for (let i = 0; i < rows[r].length; i++) {
      const ch = rows[r][i];
      html += '<button class="key" data-key="' + ch.toLowerCase() + '" type="button">' + ch + '</button>';
    }
    if (r === 2) {
      html += '<button class="key wide" data-key="BACK" type="button">BACK</button>';
      html += '<button class="key wide" data-key="ENTER" type="button">ENTER</button>';
    }
    html += '</div>';
  }
  return html;
}

function hudHtml() {
  const target = CONFIG.levelTargets[Game.level];
  const pct = Math.max(0, Math.min(100, Math.round((Game.levelScore / target) * 100)));
  let pips = '';
  for (let i = 0; i < CONFIG.turnsPerLevel; i++) {
    pips += '<span class="pip' + (i < Game.turnsLeft ? ' on' : '') + '"></span>';
  }
  let compost = '';
  for (let i = 0; i < CONFIG.compostMax; i++) {
    compost += '<span class="comp-seg' + (i < Game.compost ? ' on' : '') + '"></span>';
  }
  return '<div id="hud">' +
    '<div class="hud-cell"><span class="hud-label">SCORE</span><span id="hud-score">' + Game.score + '</span></div>' +
    '<div class="hud-cell"><span class="hud-label">LEVEL</span><span id="hud-level">' + (Game.level + 1) + '/5</span></div>' +
    '<div class="hud-cell"><span class="hud-label">TARGET</span><span id="hud-target">' + Game.levelScore + ' / ' + target + '</span></div>' +
    '<div class="hud-cell wide"><span class="hud-label">PROGRESS</span><div id="target-bar"><div id="target-fill" style="width:' + pct + '%"></div></div></div>' +
    '<div class="hud-cell"><span class="hud-label">TURNS</span><span id="hud-turns">' + pips + '</span></div>' +
    '<div class="hud-cell"><span class="hud-label">STREAK</span><span id="hud-streak">x' + Game.streak + '</span></div>' +
    '<div class="hud-cell"><span class="hud-label">COMPOST</span><span id="compost-meter">' + compost + '</span></div>' +
    '</div>';
}

function wordBarHtml(shake) {
  let slots = '';
  for (let i = 0; i < CONFIG.maxWord; i++) {
    const ch = Game.current[i] || '';
    slots += '<span class="word-slot' + (ch ? ' filled' : '') + '">' + esc(ch) + '</span>';
  }
  return '<div id="word-bar"' + (shake ? ' class="shake"' : '') + '>' + slots + '</div>';
}

function howtoInnerHtml() {
  return '<h2>HOW TO PLAY</h2>' +
    '<p><strong>The twist:</strong> every letter has a rot timer. Each turn the letters age; a letter at 0 rots away forever.</p>' +
    '<p><strong>Play:</strong> form a 3\u20137 letter word from your hand (click tiles or type, Enter to submit) and press SUBMIT, or PASS to skip. A dying letter (rot 1 or less) in your word saves it: +5 each. No word in your hand? It reshuffles itself \u2014 free.</p>' +
    '<p><strong>Compost:</strong> rotted letters fill the meter. At 5 compost your next fresh tile is a WILDCARD (?) that stands for any letter.</p>' +
    '<p><strong>Levels:</strong> 5 levels, 10 turns each \u2014 reach the target to advance. Once per run, FINAL CALL doubles the round points, or ends the round at 0 if the word fails.</p>';
}

function demoHandHtml() {
  return '<div id="demo-hand">' +
    '<span class="tile rot1"><span class="tile-letter">R</span><span class="rot-badge">1</span></span>' +
    '<span class="tile rot2"><span class="tile-letter">O</span><span class="rot-badge">2</span></span>' +
    '<span class="tile rot3"><span class="tile-letter">T</span><span class="rot-badge">3</span></span>' +
    '<span class="tile rot1"><span class="tile-letter">E</span><span class="rot-badge">1</span></span>' +
    '</div>' +
    '<p class="demo-caption">Each letter rots \u2014 the number is its turns left.</p>';
}

function coverHtml() {
  const stubs = ['btn-next', 'btn-again', 'end-screen', 'final-score', 'end-title'];
  if (!Game.showHowto) stubs.push('howto-panel');
  return '<div id="cover-screen">' +
    '<h1>ROT</h1>' +
    '<p class="tagline">Every letter rots. Use it before it dies.</p>' +
    demoHandHtml() +
    '<p class="best-line">Best score: <span id="cover-best">' + Game.best + '</span></p>' +
    '<button id="btn-start" class="btn big" type="button">START</button>' +
    '<button id="btn-cover-help" class="btn ghost" type="button">HOW TO PLAY</button>' +
    '</div>' +
    (Game.showHowto ? '<div id="howto-overlay"><div id="howto-panel">' + howtoInnerHtml() + '<button id="btn-help-close" class="btn" type="button">CLOSE</button></div></div>' : '') +
    hiddenStubs(PLAY_IDS.concat(stubs));
}

function endHtml() {
  const win = Game.screen === 'win';
  const title = win ? 'YOU WIN' : 'GAME OVER';
  const sub = win ? 'The garden is saved!' : 'Out of turns - the garden rotted.';
  const fcNote = Game.lastFinalCallExtra > 0 ? ' incl. FINAL CALL \u00d72, +' + Game.lastFinalCallExtra : '';
  const levelsCleared = win ? 5 : Game.level;
  return '<div id="end-screen">' +
    '<h2 id="end-title">' + title + '</h2>' +
    '<p class="end-sub">' + sub + fcNote + '</p>' +
    '<p class="end-line">Final score: <span id="final-score">' + Game.score + '</span></p>' +
    '<p class="end-line">Levels cleared: ' + levelsCleared + ' / 5</p>' +
    '<p class="end-line">Best score: ' + Game.best + '</p>' +
    '<div class="run-summary">' +
    '<p class="end-line">Letters rotted: ' + Game.rottedTotal + '</p>' +
    '<p class="end-line">Best streak: x' + Game.bestStreak + '</p>' +
    '</div>' +
    '<button id="btn-again" class="btn big" type="button">PLAY AGAIN</button>' +
    '</div>' +
    hiddenStubs(PLAY_IDS.concat(['btn-next', 'btn-start', 'howto-panel', 'cover-screen']));
}

function levelEndHtml() {
  return '<div id="end-screen">' +
    '<h2 id="end-title">LEVEL ' + (Game.level + 1) + ' COMPLETE</h2>' +
    '<p class="end-sub">' + esc(Game.message) + '</p>' +
    '<p class="end-line">Level ' + (Game.level + 2) + ' target: ' + CONFIG.levelTargets[Game.level + 1] + ' points in 10 turns (fresh score)</p>' +
    '<button id="btn-next" class="btn big" type="button">NEXT LEVEL</button>' +
    '</div>' +
    hiddenStubs(PLAY_IDS.concat(['btn-start', 'howto-panel', 'cover-screen', 'final-score', 'btn-again']));
}

function render() {
  const app = document.getElementById('app');
  if (!app) return;
  if (Game.screen === 'cover') { app.innerHTML = coverHtml(); return; }
  if (Game.screen === 'gameOver' || Game.screen === 'win') { app.innerHTML = endHtml(); return; }
  if (Game.screen === 'levelEnd') { app.innerHTML = levelEndHtml(); return; }
  const shake = Game.shake !== lastShakeSeen;
  lastShakeSeen = Game.shake;
  let handHtml = '';
  for (let i = 0; i < Game.hand.length; i++) handHtml += tileHtml(Game.hand[i]);
  const fc = Game.finalCallArmed ? ' armed' : '';
  const lastWord = (Game.current === '' && Game.lastScore)
    ? 'Last word: ' + esc(Game.lastScore.word) + ' +' + Game.lastScore.total
    : '';
  const stubIds = ['end-screen', 'final-score', 'end-title', 'cover-screen', 'feedback-line'];
  if (!Game.showHowto) stubIds.push('howto-panel');
  app.innerHTML =
    hudHtml() +
    '<div id="howto-hint">Click tiles or type to build your word \u2014 form 3\u20137 letters before they rot away</div>' +
    '<div id="hand">' + handHtml + '</div>' +
    '<div id="rot-legend">Number = turns left before the tile rots. Red = dies next turn. <button id="btn-help" type="button" title="How to play">?</button></div>' +
    wordBarHtml(shake) +
    '<div id="last-word-line">' + lastWord + '</div>' +
    '<div id="message-line">' + esc(Game.message || '') + '</div>' +
    '<div id="keyboard">' + keyboardHtml() + '</div>' +
    '<div class="actions">' +
    '<button id="btn-submit" class="btn" type="button">SUBMIT</button>' +
    '<button id="btn-pass" class="btn" type="button">PASS</button>' +
    '<button id="btn-finalcall" class="btn' + fc + '" type="button">FINAL CALL' + (Game.finalCallUsed ? ' (USED)' : '') + '</button>' +
    '<button id="btn-again" class="btn" type="button" hidden>PLAY AGAIN</button>' +
    '<button id="btn-next" class="btn" type="button" hidden>NEXT LEVEL</button>' +
    '<button id="btn-start" class="btn" type="button" hidden>START</button>' +
    '</div>' +
    (Game.showHowto ? '<div id="howto-overlay"><div id="howto-panel">' + howtoInnerHtml() + '<button id="btn-help-close" class="btn" type="button">CLOSE</button></div></div>' : '') +
    hiddenStubs(stubIds);
}
