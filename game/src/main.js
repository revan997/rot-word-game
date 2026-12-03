// ROT - game state machine and window.ROT API (see wordgame-CONTRACT.md).
// Two additions beyond the contract, both needed to play the game end to end:
//   toggleFinalCall - FINAL CALL gamble, once per run. Arm it, then submit a
//     word: win doubles the whole round points (levelScore), lose (any invalid
//     submit while armed) ends the round at 0 immediately (game over, the
//     round points are wiped). Passing does not resolve an armed Final Call.
//   typeLetter - keyboard entry point (input.js should call this for typed
//     letters): adds the matching hand tile, or a wildcard tile standing in
//     for the typed letter when the letter is missing from the hand.
// Turn order on a valid submit (contract order): score, remove used tiles,
// refill, age tiles, remove rotted + compost, refill again to 7, turnsLeft--.
// Streak: +10 on every scoring turn after the first consecutive one.

const Game = {
  screen: 'cover',
  level: 0,
  score: 0,
  streak: 0,
  best: 0,
  turnsLeft: 10,
  compost: 0,
  wildcardPending: false,
  hand: [],
  current: '',
  usedTileIds: [],
  lastRotted: [],
  rottedTotal: 0,      // letters rotted over the whole run (Game Over summary)
  bestStreak: 0,       // best scoring streak over the whole run (Game Over summary)
  lastScore: null,
  lastFinalCallExtra: 0,
  showHowto: false,
  message: '',
  levelScore: 0,
  finalCallArmed: false,
  finalCallUsed: false,
  shake: 0
};

let bagState = [];

function loadBest() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const n = parseInt(localStorage.getItem('rot-best'), 10);
    return isNaN(n) ? 0 : n;
  } catch (e) { return 0; }
}

function saveBest() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('rot-best', String(Game.best));
  } catch (e) { /* storage unavailable */ }
}

Game.best = loadBest();

function refresh() {
  if (typeof render === 'function') render();
}

function targetForLevel() {
  return CONFIG.levelTargets[Game.level];
}

// Age every tile in hand by 1, remove the rotted ones, feed compost.
// Returns the rotted tiles. Sets wildcardPending when compost hits the max.
function ageStep() {
  const aged = ageTiles(Game.hand);
  const rotted = aged.rotted;
  if (rotted.length > 0) {
    const rottedIds = {};
    for (let i = 0; i < rotted.length; i++) rottedIds[rotted[i].id] = true;
    Game.hand = Game.hand.filter(function (t) { return !rottedIds[t.id]; });
    Game.compost += rotted.length;
    Game.rottedTotal += rotted.length;
    Game.lastRotted = rotted.map(function (t) { return t.letter; });
    if (Game.compost >= CONFIG.compostMax) Game.wildcardPending = true;
  } else {
    Game.lastRotted = [];
  }
  return rotted;
}


// True when at least one dictionary word (3-7 letters) can be formed from
// the hand, using the game's own WORDS + canForm (wildcard '?' fills any
// missing letter). A hand with no formable word is a dead hand.
function anyWordFormable(hand) {
  if (!hand || hand.length < CONFIG.minWord) return false;
  for (let i = 0; i < WORDS.length; i++) {
    if (canForm(WORDS[i], hand).ok) return true;
  }
  return false;
}

// Dead-hand fix: after a refill, if no word can be formed from the hand,
// replace the whole hand with 7 fresh tiles (rot 3) for free — no turn
// consumed. Shows the single feedback line 'No word possible - fresh hand!'.
function reshuffleDeadHand() {
  if (Game.screen !== 'play') return false;
  if (anyWordFormable(Game.hand)) return false;
  for (let attempt = 0; attempt < 10; attempt++) {
    Game.hand = [];
    Game.current = '';
    Game.usedTileIds = [];
    refillHand(Game.hand, bagState, Math.random, Game);
    if (anyWordFormable(Game.hand)) break;
  }
  if (!anyWordFormable(Game.hand)) return false;
  // Append to the existing feedback (score note) instead of replacing it,
  // so the "+N WORD - Saved..." breakdown of this turn is never lost.
  Game.message = (Game.message ? Game.message + ' \u2014 ' : '') + 'No word possible, fresh hand!';
  return true;
}

// True when the level target is reached; moves to levelEnd or win.
function checkLevelEnd() {
  if (Game.levelScore < targetForLevel()) return false;
  const fcNote = Game.lastFinalCallExtra > 0 ? ' incl. FINAL CALL \u00d72, +' + Game.lastFinalCallExtra : '';
  if (Game.level >= CONFIG.levelTargets.length - 1) {
    Game.screen = 'win';
    Game.message = 'YOU WIN - the garden is saved! Final score ' + Game.score + '.' + fcNote;
  } else {
    Game.screen = 'levelEnd';
    Game.message = 'Level complete! Target ' + targetForLevel() + ' reached.' + fcNote;
  }
  return true;
}

function startRun() {
  bagState = [];
  Game.screen = 'play';
  Game.level = 0;
  Game.score = 0;
  Game.streak = 0;
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.compost = 0;
  Game.wildcardPending = false;
  Game.hand = [];
  Game.current = '';
  Game.usedTileIds = [];
  Game.lastRotted = [];
  Game.rottedTotal = 0;
  Game.bestStreak = 0;
  Game.lastScore = null;
  Game.lastFinalCallExtra = 0;
  Game.showHowto = false;
  Game.message = 'Form a word from your hand. Letters rot every turn - use them or lose them.';
  Game.levelScore = 0;
  Game.finalCallArmed = false;
  Game.finalCallUsed = false;
  Game.shake = 0;
  refillHand(Game.hand, bagState, Math.random, Game);
  reshuffleDeadHand();
  refresh();
}

// Resolve '?' placeholders in the current word (from clicked wildcard tiles)
// to real letters: first dictionary word, a-z order, that is formable.
function resolveWildcards(pattern) {
  const chars = pattern.split('');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function attempt(pos) {
    if (pos === chars.length) {
      const word = chars.join('');
      if (!isValidWord(word.toLowerCase())) return null;
      const formed = canForm(word, Game.hand);
      if (!formed.ok) return null;
      return { word: word, used: formed.used };
    }
    if (chars[pos] !== '?') return attempt(pos + 1);
    for (let i = 0; i < 26; i++) {
      chars[pos] = letters[i];
      const hit = attempt(pos + 1);
      if (hit) return hit;
    }
    chars[pos] = '?';
    return null;
  }
  return attempt(0);
}

function invalidSubmit(text) {
  Game.shake += 1;
  if (Game.finalCallArmed) {
    Game.score -= Game.levelScore;
    if (Game.score < 0) Game.score = 0;
    Game.levelScore = 0;
    Game.finalCallArmed = false;
    Game.finalCallUsed = true;
    Game.current = '';
    Game.usedTileIds = [];
    Game.screen = 'gameOver';
    Game.message = 'FINAL CALL failed - round ends at 0. Final score ' + Game.score + '.';
    refresh();
    return;
  }
  Game.message = text;
  refresh();
}

function submitWord() {
  if (Game.screen !== 'play') return;
  Game.lastFinalCallExtra = 0;
  let word = Game.current.toUpperCase();
  if (word.indexOf('?') !== -1) {
    if (word.split('?').length - 1 > 2) { invalidSubmit('Too many wildcards in one word.'); return; }
    const resolved = resolveWildcards(word);
    if (!resolved) { invalidSubmit('No word fits the wildcard.'); return; }
    word = resolved.word;
    Game.current = word;
    Game.usedTileIds = resolved.used.map(function (t) { return t.id; });
  }
  if (word.length < CONFIG.minWord || word.length > CONFIG.maxWord) {
    invalidSubmit('Word must be 3 to 7 letters.');
    return;
  }
  if (!isValidWord(word.toLowerCase())) {
    invalidSubmit('Not in the dictionary.');
    return;
  }
  const formed = canForm(word, Game.hand);
  if (!formed.ok) {
    invalidSubmit('Those letters are not in your hand.');
    return;
  }
  const used = formed.used;
  const result = scoreWord(word, used);
  Game.streak += 1;
  if (Game.streak > Game.bestStreak) Game.bestStreak = Game.streak;
  let gained = result.total;
  let streakGain = 0;
  if (Game.streak >= 2) streakGain = CONFIG.streakBonus;
  gained += streakGain;
  Game.score += gained;
  Game.levelScore += gained;
  Game.lastScore = { word: word, total: gained, saves: result.saves };
  let note = '+' + gained + ' ' + word;
  if (result.saves > 0) note += ' - Saved ' + result.saves + ' dying tile' + (result.saves > 1 ? 's' : '') + '! +' + (result.saves * CONFIG.saveBonus);
  if (streakGain > 0) note += ' - Streak +' + streakGain;
  if (Game.finalCallArmed) {
    const extra = Game.levelScore;
    Game.score += extra;
    Game.levelScore += extra;
    Game.lastScore.total = gained + extra;
    Game.lastFinalCallExtra = extra;
    note += ' - FINAL CALL! Round points doubled (+' + extra + ')';
    Game.finalCallArmed = false;
    Game.finalCallUsed = true;
  }
  const usedIds = {};
  for (let i = 0; i < used.length; i++) usedIds[used[i].id] = true;
  Game.hand = Game.hand.filter(function (t) { return !usedIds[t.id]; });
  Game.current = '';
  Game.usedTileIds = [];
  refillHand(Game.hand, bagState, Math.random, Game);
  const rotted = ageStep();
  refillHand(Game.hand, bagState, Math.random, Game);
  if (rotted.length > 0) note += ' - ' + Game.lastRotted.join(', ') + ' rotted away';
  Game.turnsLeft -= 1;
  if (Game.score > Game.best) { Game.best = Game.score; saveBest(); }
  if (!checkLevelEnd()) {
    if (Game.turnsLeft <= 0) {
      Game.screen = 'gameOver';
      Game.message = 'Out of turns. Final score ' + Game.score + '.';
    } else {
      Game.message = note;
    }
  }
  if (Game.screen === 'play') reshuffleDeadHand();
  refresh();
}

function passTurn() {
  if (Game.screen !== 'play') return;
  Game.lastFinalCallExtra = 0;
  Game.streak = 0;
  Game.current = '';
  Game.usedTileIds = [];
  Game.lastScore = null;
  const rotted = ageStep();
  refillHand(Game.hand, bagState, Math.random, Game);
  Game.turnsLeft -= 1;
  if (!checkLevelEnd()) {
    if (Game.turnsLeft <= 0) {
      Game.screen = 'gameOver';
      Game.message = 'Out of turns. Final score ' + Game.score + '.';
    } else if (rotted.length > 0) {
      Game.message = 'Passed - ' + Game.lastRotted.join(', ') + ' rotted away.';
    } else {
      Game.message = 'Passed.';
    }
  }
  if (Game.screen === 'play') reshuffleDeadHand();
  refresh();
}

// Click a hand tile: add its letter to the current word, or remove it if it
// is already in the word. Clicking a wildcard adds a '?' placeholder, which
// submitWord resolves to a real letter (type a letter instead to choose it).
function clickTile(id) {
  if (Game.screen !== 'play') return;
  const tile = Game.hand.find(function (t) { return t.id === id; });
  if (!tile) return;
  const idx = Game.usedTileIds.indexOf(id);
  if (idx !== -1) {
    Game.usedTileIds.splice(idx, 1);
    Game.current = Game.current.slice(0, idx) + Game.current.slice(idx + 1);
    refresh();
    return;
  }
  if (Game.current.length >= CONFIG.maxWord) return;
  Game.usedTileIds.push(id);
  Game.current += tile.letter;
  refresh();
}

// Type a letter (physical or on-screen keyboard): use a matching hand tile,
// or a wildcard tile standing in for the typed letter when it is missing.
function typeLetter(letter) {
  if (Game.screen !== 'play') return;
  if (typeof letter !== 'string') return;
  const upper = letter.toUpperCase();
  if (upper.length !== 1 || upper < 'A' || upper > 'Z') return;
  if (Game.current.length >= CONFIG.maxWord) return;
  let tile = Game.hand.find(function (t) { return t.letter === upper && Game.usedTileIds.indexOf(t.id) === -1; });
  if (!tile) tile = Game.hand.find(function (t) { return t.letter === '?' && Game.usedTileIds.indexOf(t.id) === -1; });
  if (!tile) { Game.message = 'No ' + upper + ' in hand.'; refresh(); return; }
  Game.usedTileIds.push(tile.id);
  Game.current += upper;
  refresh();
}

function removeLastLetter() {
  if (Game.screen !== 'play') return;
  if (Game.current.length === 0) return;
  Game.current = Game.current.slice(0, -1);
  Game.usedTileIds.pop();
  refresh();
}

function clearWord() {
  if (Game.screen !== 'play') return;
  Game.current = '';
  Game.usedTileIds = [];
  refresh();
}

function toggleFinalCall() {
  if (Game.screen !== 'play') return;
  if (Game.finalCallUsed) {
    Game.message = 'Final Call already used this run.';
    refresh();
    return;
  }
  Game.finalCallArmed = !Game.finalCallArmed;
  Game.message = Game.finalCallArmed ? 'FINAL CALL armed - next word doubles the round or ends it at 0!' : 'Final Call disarmed.';
  refresh();
}

function setHowto(open) {
  Game.showHowto = !!open;
  refresh();
}

function nextLevel() {
  if (Game.screen !== 'levelEnd') return;
  Game.level += 1;
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.levelScore = 0;
  Game.current = '';
  Game.usedTileIds = [];
  Game.lastRotted = [];
  Game.lastScore = null;
  Game.lastFinalCallExtra = 0;
  Game.showHowto = false;
  Game.message = 'Level ' + (Game.level + 1) + ' - target ' + targetForLevel() + ' in 10 turns (fresh score).';
  Game.hand = [];
  refillHand(Game.hand, bagState, Math.random, Game);
  Game.screen = 'play';
  reshuffleDeadHand();
  refresh();
}

function playAgain() {
  Game.screen = 'cover';
  Game.level = 0;
  Game.score = 0;
  Game.streak = 0;
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.compost = 0;
  Game.wildcardPending = false;
  Game.hand = [];
  Game.current = '';
  Game.usedTileIds = [];
  Game.lastRotted = [];
  Game.rottedTotal = 0;
  Game.bestStreak = 0;
  Game.lastScore = null;
  Game.lastFinalCallExtra = 0;
  Game.showHowto = false;
  Game.message = '';
  Game.levelScore = 0;
  Game.finalCallArmed = false;
  Game.finalCallUsed = false;
  Game.shake = 0;
  bagState = [];
  refresh();
}

// Deterministic demo states for screenshots (?shot=cover|play|rot|end).
function setShotState(name) {
  if (name === 'cover') {
    playAgain();
    return;
  }
  if (name === 'play') {
    startRun();
    Game.score = 86;
    Game.levelScore = 86;
    Game.turnsLeft = 6;
    Game.streak = 2;
    Game.compost = 3;
    // Last word PICK (+23) is NOT in the staged hand: its letters left the
    // hand when played, so first-time viewers are not misled (fix round 3).
    // The '?' WILDCARD (purple) shows the compost reward visually: it was
    // drawn when compost hit 5, then 3 more letters rotted since.
    Game.lastScore = { word: 'PICK', total: 23, saves: 1 };
    Game.message = '+23 PICK - Saved 1 dying tile! +5';
    Game.hand = [
      newTile('R', 1), newTile('O', 2), newTile('T', 3),
      newTile('A', 2), newTile('U', 1), newTile('S', 3), newTile('?', 3)
    ];
    Game.usedTileIds = [Game.hand[0].id, Game.hand[1].id];
    Game.current = 'RO';
    Game.screen = 'play';
    refresh();
    return;
  }
  if (name === 'rot') {
    startRun();
    Game.level = 1;
    Game.score = 154;
    Game.levelScore = 154;
    Game.turnsLeft = 5;
    Game.compost = 4;
    Game.current = '';
    Game.usedTileIds = [];
    const husk = newTile('E', 0);
    husk.justRotted = true;
    Game.hand = [husk, newTile('R', 2), newTile('O', 3), newTile('T', 2), newTile('A', 3), newTile('S', 1), newTile('N', 2)];
    Game.lastRotted = ['E'];
    Game.message = 'E rotted away - compost 4/5';
    Game.screen = 'play';
    refresh();
    return;
  }
  if (name === 'end') {
    startRun();
    Game.level = 3;
    Game.score = 486;
    Game.levelScore = 0;
    Game.best = 486;
    saveBest();
    Game.turnsLeft = 0;
    Game.rottedTotal = 14;
    Game.bestStreak = 5;
    Game.current = '';
    Game.usedTileIds = [];
    Game.hand = [];
    Game.screen = 'gameOver';
    Game.message = 'Out of turns. Final score 486.';
    refresh();
    return;
  }
}

if (typeof window !== 'undefined') {
  window.ROT = {
    Game: Game,
    startRun: startRun,
    submitWord: submitWord,
    passTurn: passTurn,
    clickTile: clickTile,
    typeLetter: typeLetter,
    removeLastLetter: removeLastLetter,
    clearWord: clearWord,
    nextLevel: nextLevel,
    playAgain: playAgain,
    setShotState: setShotState,
    toggleFinalCall: toggleFinalCall,
    setHowto: setHowto,
    anyWordFormable: anyWordFormable,
    reshuffleDeadHand: reshuffleDeadHand
  };
  window.Game = Game;
}
