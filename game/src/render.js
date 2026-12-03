// render.js — ROT: re-renders #app from Game after every state change.
// Plain script, no framework. Called by main.js / input.js after each mutation.
'use strict';

var lastShakeSeen = 0;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function levelTarget(level) {
  if (typeof CONFIG !== 'undefined' && CONFIG.levelTargets) {
    return CONFIG.levelTargets[level] || 0;
  }
  return 0;
}

function tileHtml(t) {
  var used = Game.usedTileIds && Game.usedTileIds.indexOf(t.id) !== -1;
  var wild = t.letter === '?';
  var rotted = t.justRotted || t.rot <= 0;
  var cls = 'tile rot' + Math.max(0, Math.min(3, t.rot));
  if (used) cls += ' used';
  if (wild) cls += ' wild';
  if (rotted) cls += ' rotted';
  var badge = wild ? 'WILD' : String(Math.max(0, t.rot));
  return '<button type="button" class="' + cls + '" data-id="' + t.id + '">' +
    '<span class="tile-letter">' + esc(t.letter) + '</span>' +
    '<span class="rot-badge">' + esc(badge) + '</span>' +
    '</button>';
}

function demoTileHtml(letter, rot) {
  return '<span class="tile rot' + rot + '"><span class="tile-letter">' + esc(letter) +
    '</span><span class="rot-badge">' + rot + '</span></span>';
}

function demoHandHtml() {
  return '<div id="demo-hand">' +
    demoTileHtml('R', 1) + demoTileHtml('O', 2) +
    demoTileHtml('T', 3) + demoTileHtml('E', 1) +
    '</div>' +
    '<p class="demo-caption">Each letter rots &mdash; the number is its turns left.</p>';
}

function howtoInnerHtml() {
  return '<h2>HOW TO PLAY</h2>' +
    '<ul>' +
    '<li>Every letter has a rot timer. Each turn it ages, and at 0 it rots away forever.</li>' +
    '<li>Build a word of 3&ndash;7 letters from your hand &mdash; click tiles or type, Enter to submit &mdash; or PASS. A dying letter (rot 1 or less) in your word scores +5 each. Stuck with no word? The hand reshuffles itself &mdash; free.</li>' +
    '<li>Rotted letters feed compost. At 5 compost, the next fresh tile is a WILDCARD (?) that counts as any letter.</li>' +
    '<li>5 levels, 10 turns each &mdash; reach the target to advance. Once per run, FINAL CALL doubles the round&rsquo;s points &mdash; or ends the round at 0 if the word fails.</li>' +
    '</ul>' +
    '<button type="button" id="btn-help-close" class="btn">CLOSE</button>';
}

function howtoOverlayHtml() {
  if (!Game.showHowto) return '';
  return '<div id="howto-overlay">' +
    '<div id="howto-panel">' + howtoInnerHtml() + '</div></div>';
}

// Hidden stubs for the IDs of other screens, so every CONTRACT id is in the
// DOM at all times. `present` lists the ids already rendered visibly.
function hiddenStubs(present) {
  var all = [
    ['hud-score', 'span'], ['hud-level', 'span'], ['hud-target', 'span'],
    ['target-bar', 'div'], ['hud-turns', 'div'], ['hud-streak', 'span'],
    ['compost-meter', 'div'], ['hand', 'div'], ['word-bar', 'div'],
    ['feedback-line', 'div'], ['message-line', 'div'], ['keyboard', 'div'],
    ['btn-start', 'button'], ['btn-submit', 'button'], ['btn-pass', 'button'],
    ['btn-finalcall', 'button'], ['btn-next', 'button'], ['btn-again', 'button'],
    ['btn-help', 'button'], ['btn-cover-help', 'button'], ['howto-panel', 'div'],
    ['cover-screen', 'div'], ['end-screen', 'div'],
    ['final-score', 'span'], ['end-title', 'h2']
  ];
  var out = '';
  for (var i = 0; i < all.length; i++) {
    if (present.indexOf(all[i][0]) !== -1) continue;
    var tag = all[i][1];
    if (tag === 'button') {
      out += '<button type="button" id="' + all[i][0] + '" hidden></button>';
    } else if (tag === 'h2') {
      out += '<h2 id="' + all[i][0] + '" hidden></h2>';
    } else {
      out += '<' + tag + ' id="' + all[i][0] + '" hidden></' + tag + '>';
    }
  }
  if (!out) return '';
  return '<div class="hidden-stubs" hidden aria-hidden="true">' + out + '</div>';
}

function hudHtml() {
  var target = levelTarget(Game.level);
  var pct = target > 0 ? Math.min(100, Math.round((Game.levelScore / target) * 100)) : 0;
  var turns = typeof CONFIG !== 'undefined' ? CONFIG.turnsPerLevel : 10;
  var pips = '';
  for (var i = 0; i < turns; i++) {
    pips += '<span class="pip' + (i < Game.turnsLeft ? ' on' : '') + '"></span>';
  }
  var segs = '';
  var max = typeof CONFIG !== 'undefined' ? CONFIG.compostMax : 5;
  for (var j = 0; j < max; j++) {
    segs += '<span class="comp-seg' + (j < Game.compost ? ' on' : '') + '"></span>';
  }
  return '<div id="hud">' +
    '<div class="hud-cell"><span class="hud-label">SCORE</span>' +
    '<span id="hud-score">' + Game.score + '</span></div>' +
    '<div class="hud-cell"><span class="hud-label">LEVEL</span>' +
    '<span id="hud-level">' + (Game.level + 1) + '/5</span></div>' +
    '<div class="hud-cell wide"><span class="hud-label">TARGET</span>' +
    '<span id="hud-target">' + Game.levelScore + '/' + target + '</span>' +
    '<div id="target-bar"><div id="target-fill" style="width:' + pct + '%"></div></div></div>' +
    '<div class="hud-cell"><span class="hud-label">TURNS</span>' +
    '<div id="hud-turns">' + pips + '</div></div>' +
    '<div class="hud-cell"><span class="hud-label">STREAK</span>' +
    '<span id="hud-streak">x' + Game.streak + '</span></div>' +
    '<div class="hud-cell"><span class="hud-label">COMPOST</span>' +
    '<div id="compost-meter">' + segs + '</div></div>' +
    '</div>';
}

function keyboardHtml() {
  var rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  var out = '<div id="keyboard">';
  for (var r = 0; r < rows.length; r++) {
    out += '<div class="kb-row">';
    for (var i = 0; i < rows[r].length; i++) {
      var ch = rows[r][i];
      out += '<button type="button" class="key" data-key="' + ch.toLowerCase() + '">' + ch + '</button>';
    }
    if (r === 2) out += '<button type="button" class="key wide" data-key="BACK">BACK</button>';
    if (r === 2) out += '<button type="button" class="key wide" data-key="ENTER">ENTER</button>';
    out += '</div>';
  }
  return out + '</div>';
}

function wordBarHtml() {
  var max = typeof CONFIG !== 'undefined' ? CONFIG.maxWord : 7;
  var shake = Game.shake !== lastShakeSeen;
  lastShakeSeen = Game.shake;
  var out = '<div id="word-bar"' + (shake ? ' class="shake"' : '') + '>';
  for (var i = 0; i < max; i++) {
    var ch = Game.current && Game.current[i] ? Game.current[i] : '';
    out += '<span class="word-slot' + (ch ? ' filled' : '') + '">' + esc(ch) + '</span>';
  }
  return out + '</div>';
}

function coverHtml() {
  var present = ['cover-screen', 'btn-start', 'btn-cover-help'];
  return '<div id="cover-screen">' +
    '<h1>ROT</h1>' +
    '<p class="tagline">Every letter rots. Use it before it dies.</p>' +
    demoHandHtml() +
    '<p class="best-line">Best score: ' + Game.best + '</p>' +
    '<button type="button" id="btn-start" class="btn big">START</button>' +
    '<button type="button" id="btn-cover-help" class="btn ghost">HOW TO PLAY</button>' +
    '</div>' +
    howtoOverlayHtml() + hiddenStubs(present);
}

function playHtml() {
  var hand = '';
  for (var i = 0; i < Game.hand.length; i++) hand += tileHtml(Game.hand[i]);
  var lastWord = '';
  if (Game.lastScore) {
    lastWord = 'Last word: ' + esc(Game.lastScore.word) + ' +' + Game.lastScore.total;
    if (Game.lastScore.saves) lastWord += ' &mdash; Saved ' + Game.lastScore.saves + ' dying tile(s)!';
  }
  var fcLabel = 'FINAL CALL' + (Game.finalCallUsed ? ' (USED)' : '');
  var fcCls = 'btn' + (Game.finalCallArmed ? ' armed' : '');
  var present = ['hud-score', 'hud-level', 'hud-target', 'target-bar', 'hud-turns',
    'hud-streak', 'compost-meter', 'hand', 'word-bar', 'feedback-line', 'message-line',
    'keyboard', 'btn-submit', 'btn-pass', 'btn-finalcall', 'btn-help'];
  return '<div id="play-screen">' +
    hudHtml() +
    '<p id="howto-hint">Click tiles or type to build your word &mdash; form 3&ndash;7 letters before they rot away</p>' +
    '<div id="hand">' + hand + '</div>' +
    '<p id="rot-legend">Number = turns left before the tile rots. Red = dies next turn.' +
    ' <button type="button" id="btn-help" title="How to play">?</button></p>' +
    wordBarHtml() +
    '<div id="last-word-line">' + lastWord + '</div>' +
    '<div id="feedback-line"></div>' +
    '<div id="message-line">' + esc(Game.message || '') + '</div>' +
    keyboardHtml() +
    '<div class="actions">' +
    '<button type="button" id="btn-submit" class="btn btn-primary">SUBMIT</button>' +
    '<button type="button" id="btn-pass" class="btn">PASS</button>' +
    '<button type="button" id="btn-finalcall" class="' + fcCls + '">' + fcLabel + '</button>' +
    '</div></div>' +
    howtoOverlayHtml() + hiddenStubs(present);
}

function levelEndHtml() {
  var next = levelTarget(Game.level + 1);
  var present = ['end-screen', 'end-title', 'btn-next'];
  return '<div id="end-screen">' +
    '<h2 id="end-title">LEVEL ' + (Game.level + 1) + ' COMPLETE</h2>' +
    '<p class="level-end-sub">Target reached! Well played.</p>' +
    '<p class="level-end-next">Next level target: ' + next + '</p>' +
    '<button type="button" id="btn-next" class="btn btn-primary">NEXT LEVEL</button>' +
    '</div>' +
    howtoOverlayHtml() + hiddenStubs(present);
}

function endHtml() {
  var won = Game.screen === 'win';
  var title = won ? 'YOU WIN' : 'GAME OVER';
  var sub = won ? 'The garden is saved!' : 'Out of turns - the garden rotted.';
  var cleared = won ? 5 : Game.level;
  var present = ['end-screen', 'end-title', 'final-score', 'btn-again'];
  return '<div id="end-screen">' +
    '<h2 id="end-title">' + title + '</h2>' +
    '<p class="end-sub">' + sub + '</p>' +
    '<p class="end-line">Final score: <span id="final-score">' + Game.score + '</span></p>' +
    '<p class="end-line">Levels cleared: ' + cleared + '/5</p>' +
    '<p class="end-line">Best score: ' + Game.best + '</p>' +
    '<div class="run-summary">' +
    '<p class="end-line">Letters rotted: ' + (Game.rottedTotal || 0) + '</p>' +
    '<p class="end-line">Best streak: x' + (Game.bestStreak || 0) + '</p>' +
    '</div>' +
    '<button type="button" id="btn-again" class="btn btn-primary">PLAY AGAIN</button>' +
    '</div>' +
    howtoOverlayHtml() + hiddenStubs(present);
}

function render() {
  var app = document.getElementById('app');
  if (!app) return;
  if (typeof Game === 'undefined') return;
  if (Game.screen === 'cover') app.innerHTML = coverHtml();
  else if (Game.screen === 'play') app.innerHTML = playHtml();
  else if (Game.screen === 'levelEnd') app.innerHTML = levelEndHtml();
  else if (Game.screen === 'gameOver' || Game.screen === 'win') app.innerHTML = endHtml();
  else app.innerHTML = coverHtml();
}
