// ROT — state machine + window.ROT API (game/src/main.js)
// Owns the single global Game object and every turn transition. All rot
// math lives in rot.js (newTile, scoreWord, canForm, ageTiles, refillHand)
// and all dictionary/bag work in words.js (isValidWord, drawLetter,
// fillBag); nothing from those files is redefined here.
//
// Turn order on a valid submit: score -> remove used tiles -> refill ->
// age tiles (rotted tiles feed compost) -> refill again to 7 -> turnsLeft--
// -> check level target / turns out. An invalid submit shakes, shows a
// message, and does NOT consume the turn. PASS resets the streak, ages and
// refills, and consumes a turn. FINAL CALL (once per run): arm it, and the
// next submit doubles the whole levelScore — or, if that submit is invalid,
// the round ends at 0.

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

// The draw bag lives outside Game: a mutable array of letters, shuffled
// once per run and refilled by drawLetter when it runs dry.
let bagState = [];

const Game = {
  screen: "cover", // cover | play | levelEnd | gameOver | win
  level: 0, // 0..4
  score: 0,
  streak: 0,
  best: 0, // localStorage "rot-best"
  turnsLeft: CONFIG.turnsPerLevel,
  compost: 0,
  wildcardPending: false,
  hand: [], // Tile[] { letter, rot, id, justRotted? }
  current: "", // word being formed (letters, uppercase; "?" = unassigned wildcard)
  usedTileIds: [], // tile ids consumed by current, in the order added
  lastRotted: [], // letters that rotted away on the last turn
  rottedTotal: 0, // letters rotted this run
  bestStreak: 0, // best streak this run
  lastScore: null, // { word, total, saves } | null
  lastFinalCallExtra: 0, // points added by the last FINAL CALL doubling
  showHowto: false,
  message: "",
  levelScore: 0, // score earned this level (for the target progress)
  finalCallArmed: false,
  finalCallUsed: false,
  shake: false,
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function renderGame() {
  if (typeof render === "function") render();
}

function targetForLevel(level) {
  const lv = typeof level === "number" ? level : Game.level;
  return CONFIG.levelTargets[lv];
}

function loadBest() {
  try {
    const raw = localStorage.getItem("rot-best");
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (e) {
    return 0;
  }
}

function saveBest() {
  try {
    if (Game.score > Game.best) Game.best = Game.score;
    localStorage.setItem("rot-best", String(Game.best));
  } catch (e) {
    // Storage unavailable (private mode, etc.) — best just stays in memory.
  }
  return Game.best;
}

// Rebuild Game.current from usedTileIds, in the order tiles were added.
// A wildcard tile contributes the letter the player assigned to it
// (tile.asLetter), or "?" while it is still unassigned.
function rebuildCurrent() {
  const byId = {};
  for (const tile of Game.hand) byId[tile.id] = tile;
  let word = "";
  for (const id of Game.usedTileIds) {
    const tile = byId[id];
    if (!tile) continue;
    word += tile.letter === "?" ? (tile.asLetter || "?") : tile.letter;
  }
  Game.current = word;
}

function clearWordSelection() {
  for (const tile of Game.hand) delete tile.asLetter;
  Game.usedTileIds = [];
  Game.current = "";
}

// Top the hand back up to CONFIG.handSize with fresh tiles (rot 3).
// rot.js decides the wildcard: when compost is full (or wildcardPending),
// the first refill draws a "?" and compost resets to 0.
function refill() {
  const refilled = refillHand(Game.hand, bagState, Math.random, Game);
  if (Array.isArray(refilled)) Game.hand = refilled;
  if (Game.compost < CONFIG.compostMax) Game.wildcardPending = false;
}

// Age every tile by 1; tiles at 0 rot away forever. Rotted tiles feed
// compost (+1 each) and the run rotted counter. Returns the rotted tiles.
function ageStep() {
  const result = ageTiles(Game.hand);
  const rotted = Array.isArray(result) ? result : (result && result.rotted) || [];
  if (rotted.length === 0) {
    Game.lastRotted = [];
    return [];
  }
  Game.lastRotted = rotted.map(function (t) { return t.letter; });
  Game.compost += rotted.length;
  Game.rottedTotal += rotted.length;
  if (Game.compost >= CONFIG.compostMax) Game.wildcardPending = true;
  const rottedSet = new Set(rotted);
  Game.hand = Game.hand.filter(function (t) { return !rottedSet.has(t); });
  return rotted;
}

function rottedLine(rotted) {
  if (!rotted || rotted.length === 0) return "";
  return " - " + rotted.map(function (t) { return t.letter; }).join(", ") + " rotted away";
}

// ---------------------------------------------------------------------------
// Dead hand: no dictionary word formable from the hand
// ---------------------------------------------------------------------------

function anyWordFormable(hand) {
  if (!hand || hand.length < CONFIG.minWord) return false;
  for (const word of WORDS) {
    const found = canForm(word.toUpperCase(), hand);
    if (found && found.ok) return true;
  }
  return false;
}

// Replace a dead hand with 7 fresh tiles (rot 3), free, no turn consumed.
// Only runs on the play screen, up to 10 attempts. The notice is APPENDED
// to the message already showing, never replacing it. Returns true when a
// fresh (formable) hand was dealt.
function reshuffleDeadHand() {
  if (Game.screen !== "play") return false;
  let attempts = 0;
  while (!anyWordFormable(Game.hand) && attempts < 10) {
    attempts++;
    const fresh = [];
    for (let i = 0; i < CONFIG.handSize; i++) {
      fresh.push(newTile(drawLetter(bagState, Math.random), CONFIG.rotStart));
    }
    Game.hand = fresh;
    clearWordSelection();
  }
  if (attempts > 0 && anyWordFormable(Game.hand)) {
    Game.message += " — No word possible, fresh hand!";
    return true;
  }
  return attempts > 0;
}

// ---------------------------------------------------------------------------
// Level end / game over / win
// ---------------------------------------------------------------------------

function checkLevelEnd() {
  const target = targetForLevel();
  if (Game.levelScore >= target) {
    if (Game.level >= CONFIG.levelTargets.length - 1) {
      Game.screen = "win";
      Game.message = "YOU WIN - the garden is saved! Final score " + Game.score + ".";
      saveBest();
    } else {
      Game.screen = "levelEnd";
      Game.message = "Level complete! Target " + target + " reached.";
      if (Game.lastFinalCallExtra > 0) {
        Game.message += " incl. FINAL CALL x2, +" + Game.lastFinalCallExtra;
      }
    }
    return true;
  }
  if (Game.turnsLeft <= 0) {
    Game.screen = "gameOver";
    Game.message = "Out of turns. Final score " + Game.score + ".";
    saveBest();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Run control
// ---------------------------------------------------------------------------

function freshHand() {
  Game.hand = [];
  refill();
}

function startRun() {
  bagState = [];
  fillBag(bagState, Math.random);
  Game.screen = "play";
  Game.level = 0;
  Game.score = 0;
  Game.streak = 0;
  Game.best = loadBest();
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.compost = 0;
  Game.wildcardPending = false;
  Game.lastRotted = [];
  Game.rottedTotal = 0;
  Game.bestStreak = 0;
  Game.lastScore = null;
  Game.lastFinalCallExtra = 0;
  Game.showHowto = false;
  Game.levelScore = 0;
  Game.finalCallArmed = false;
  Game.finalCallUsed = false;
  Game.shake = false;
  Game.message = "Form a word from your hand. Letters rot every turn - use them or lose them.";
  clearWordSelection();
  freshHand();
  reshuffleDeadHand();
  renderGame();
}

function nextLevel() {
  if (Game.screen !== "levelEnd") return;
  Game.level++;
  Game.levelScore = 0;
  Game.lastFinalCallExtra = 0;
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.compost = 0;
  Game.wildcardPending = false;
  Game.lastRotted = [];
  Game.lastScore = null;
  Game.finalCallArmed = false;
  Game.showHowto = false;
  Game.shake = false;
  Game.message = "Form a word from your hand. Letters rot every turn - use them or lose them.";
  clearWordSelection();
  freshHand();
  Game.screen = "play";
  reshuffleDeadHand();
  renderGame();
}

function playAgain() {
  Game.screen = "cover";
  Game.level = 0;
  Game.score = 0;
  Game.streak = 0;
  Game.best = loadBest();
  Game.turnsLeft = CONFIG.turnsPerLevel;
  Game.compost = 0;
  Game.wildcardPending = false;
  Game.hand = [];
  Game.lastRotted = [];
  Game.rottedTotal = 0;
  Game.bestStreak = 0;
  Game.lastScore = null;
  Game.lastFinalCallExtra = 0;
  Game.showHowto = false;
  Game.message = "";
  Game.levelScore = 0;
  Game.finalCallArmed = false;
  Game.finalCallUsed = false;
  Game.shake = false;
  clearWordSelection();
  renderGame();
}

// ---------------------------------------------------------------------------
// Word building
// ---------------------------------------------------------------------------

function clickTile(id) {
  if (Game.screen !== "play") return;
  const tile = Game.hand.find(function (t) { return t.id === id; });
  if (!tile) return;
  const at = Game.usedTileIds.indexOf(id);
  if (at !== -1) {
    // Already in the word: take it back out.
    Game.usedTileIds.splice(at, 1);
    delete tile.asLetter;
    rebuildCurrent();
    renderGame();
    return;
  }
  if (Game.current.length >= CONFIG.maxWord) return;
  Game.usedTileIds.push(id);
  if (tile.letter === "?") tile.asLetter = "?"; // letter assigned by typing
  rebuildCurrent();
  renderGame();
}

// Type one letter: use a matching unused tile, or an unused wildcard tile
// standing in for that letter. A clicked wildcard still waiting for its
// letter ("?" in current) takes the typed letter first.
function typeLetter(letter) {
  if (Game.screen !== "play") return;
  const ch = String(letter).toUpperCase();
  if (!/^[A-Z]$/.test(ch)) return;
  // A wildcard already in the word, still unassigned, takes this letter.
  for (const id of Game.usedTileIds) {
    const tile = Game.hand.find(function (t) { return t.id === id; });
    if (tile && tile.letter === "?" && tile.asLetter === "?") {
      tile.asLetter = ch;
      rebuildCurrent();
      renderGame();
      return;
    }
  }
  if (Game.current.length >= CONFIG.maxWord) return;
  const plain = Game.hand.find(function (t) {
    return t.letter === ch && Game.usedTileIds.indexOf(t.id) === -1;
  });
  if (plain) {
    Game.usedTileIds.push(plain.id);
    rebuildCurrent();
    renderGame();
    return;
  }
  const wild = Game.hand.find(function (t) {
    return t.letter === "?" && Game.usedTileIds.indexOf(t.id) === -1;
  });
  if (wild) {
    wild.asLetter = ch;
    Game.usedTileIds.push(wild.id);
    rebuildCurrent();
    renderGame();
    return;
  }
  Game.message = "No " + ch + " in hand.";
  renderGame();
}

function removeLastLetter() {
  if (Game.screen !== "play") return;
  const id = Game.usedTileIds.pop();
  if (id === undefined) return;
  const tile = Game.hand.find(function (t) { return t.id === id; });
  if (tile) delete tile.asLetter;
  rebuildCurrent();
  renderGame();
}

function clearWord() {
  if (Game.screen !== "play") return;
  clearWordSelection();
  renderGame();
}

// ---------------------------------------------------------------------------
// Submit / pass
// ---------------------------------------------------------------------------

function invalidSubmit(message) {
  // FINAL CALL armed + invalid word = the round ends at 0.
  if (Game.finalCallArmed) {
    Game.finalCallArmed = false;
    Game.finalCallUsed = true;
    Game.score = Math.max(0, Game.score - Game.levelScore);
    Game.levelScore = 0;
    Game.screen = "gameOver";
    Game.message = "FINAL CALL failed - round ends at 0. Final score " + Game.score + ".";
    saveBest();
    renderGame();
    return;
  }
  Game.message = message;
  Game.shake = true;
  renderGame();
  if (typeof setTimeout === "function") {
    setTimeout(function () {
      Game.shake = false;
      renderGame();
    }, 400);
  }
}

function submitWord() {
  if (Game.screen !== "play") return;
  const word = Game.current;

  if (word.length < CONFIG.minWord || word.length > CONFIG.maxWord) {
    invalidSubmit("Word must be 3 to 7 letters.");
    return;
  }
  if (word.indexOf("?") !== -1) {
    invalidSubmit("No word fits the wildcard.");
    return;
  }
  if (!isValidWord(word)) {
    invalidSubmit("Not in the dictionary.");
    return;
  }
  const formed = canForm(word, Game.hand);
  if (!formed || !formed.ok) {
    // Tell the player WHY the hand cannot make it: genuinely missing
    // letters, or more wildcards needed than the one-word limit allows.
    const avail = {};
    let wilds = 0;
    for (const tile of Game.hand) {
      if (tile.letter === "?") wilds++;
      else avail[tile.letter] = (avail[tile.letter] || 0) + 1;
    }
    let missing = 0;
    const need = {};
    for (const ch of word) need[ch] = (need[ch] || 0) + 1;
    for (const ch in need) missing += Math.max(0, need[ch] - (avail[ch] || 0));
    if (missing > wilds) invalidSubmit("Those letters are not in your hand.");
    else if (missing > 1) invalidSubmit("Too many wildcards in one word.");
    else invalidSubmit("No word fits the wildcard.");
    return;
  }

  const used = formed.used || [];
  const result = scoreWord(word, used);
  let total = result.total;

  // Streak: +10 on every consecutive scoring turn from the 2nd on.
  Game.streak++;
  let streakNote = "";
  if (Game.streak >= 2) {
    total += CONFIG.streakBonus;
    streakNote = " - Streak +10";
  }
  if (Game.streak > Game.bestStreak) Game.bestStreak = Game.streak;

  Game.score += total;
  Game.levelScore += total;
  Game.lastScore = { word: word, total: total, saves: result.saves };

  // FINAL CALL: double the WHOLE levelScore (this word included).
  let finalCallNote = "";
  Game.lastFinalCallExtra = 0;
  if (Game.finalCallArmed) {
    const extra = Game.levelScore;
    Game.levelScore += extra;
    Game.score += extra;
    Game.lastFinalCallExtra = extra;
    Game.finalCallArmed = false;
    Game.finalCallUsed = true;
    finalCallNote = " - FINAL CALL! Round points doubled (+" + extra + ")";
  }

  // Score -> remove used tiles -> refill -> age -> refill to 7.
  const usedIds = new Set(used.map(function (t) { return t.id; }));
  Game.hand = Game.hand.filter(function (t) { return !usedIds.has(t.id); });
  clearWordSelection();
  refill();
  const rotted = ageStep();
  refill();

  let message = "+" + total + " " + word;
  if (result.saves > 0) {
    message += " - Saved " + result.saves + " dying tile" +
      (result.saves > 1 ? "s" : "") + "! +" + (result.saves * CONFIG.saveBonus);
  }
  message += streakNote + finalCallNote + rottedLine(rotted);
  Game.message = message;

  Game.turnsLeft--;
  reshuffleDeadHand();
  checkLevelEnd();
  renderGame();
}

function passTurn() {
  if (Game.screen !== "play") return;
  // PASS never settles an armed FINAL CALL — it stays armed.
  Game.streak = 0;
  clearWordSelection();
  const rotted = ageStep();
  refill();
  Game.message = "Passed." + (rotted.length > 0
    ? " - " + rotted.map(function (t) { return t.letter; }).join(", ") + " rotted away."
    : "");
  Game.turnsLeft--;
  reshuffleDeadHand();
  checkLevelEnd();
  renderGame();
}

// ---------------------------------------------------------------------------
// FINAL CALL + how-to
// ---------------------------------------------------------------------------

function toggleFinalCall() {
  if (Game.screen !== "play") return;
  if (Game.finalCallUsed) {
    Game.message = "Final Call already used this run.";
    renderGame();
    return;
  }
  Game.finalCallArmed = !Game.finalCallArmed;
  Game.message = Game.finalCallArmed
    ? "FINAL CALL armed - next word doubles the round or ends it at 0!"
    : "Final Call disarmed.";
  renderGame();
}

function setHowto(open) {
  Game.showHowto = !!open;
  renderGame();
}

// ---------------------------------------------------------------------------
// Screenshot presets (?shot=cover|play|rot|end)
// ---------------------------------------------------------------------------

function setShotState(name) {
  if (name === "cover") {
    playAgain();
    renderGame();
    return;
  }
  if (name === "play") {
    startRun();
    Game.level = 1;
    Game.score = 86;
    Game.levelScore = 86;
    Game.turnsLeft = 6;
    Game.streak = 2;
    Game.compost = 3;
    Game.wildcardPending = false;
    Game.lastScore = { word: "PICK", total: 23, saves: 1 };
    Game.message = "+23 PICK - Saved 1 dying tile! +5";
    Game.hand = [
      newTile("R", 1), newTile("O", 2), newTile("T", 3), newTile("A", 2),
      newTile("U", 1), newTile("S", 3), newTile("?", 3),
    ];
    Game.usedTileIds = [Game.hand[0].id, Game.hand[1].id];
    Game.current = "RO";
    Game.screen = "play";
    renderGame();
    return;
  }
  if (name === "rot") {
    startRun();
    Game.level = 2;
    Game.score = 154;
    Game.levelScore = 154;
    Game.turnsLeft = 5;
    Game.compost = 4;
    Game.wildcardPending = false;
    Game.lastRotted = ["E"];
    Game.message = "E rotted away - compost 4/5";
    const husk = newTile("E", 0);
    husk.justRotted = true;
    Game.hand = [
      husk,
      newTile("R", 2), newTile("O", 3), newTile("T", 2),
      newTile("A", 3), newTile("S", 1), newTile("N", 2),
    ];
    Game.usedTileIds = [];
    Game.current = "";
    Game.screen = "play";
    renderGame();
    return;
  }
  if (name === "end") {
    startRun();
    Game.level = 3; // levels cleared 3/5
    Game.score = 486;
    Game.best = 486;
    saveBest();
    Game.turnsLeft = 0;
    Game.rottedTotal = 14;
    Game.bestStreak = 5;
    Game.hand = [];
    Game.screen = "gameOver";
    Game.message = "Out of turns. Final score 486.";
    renderGame();
    return;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

Game.best = loadBest();

if (typeof window !== "undefined") {
  window.Game = Game;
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
    reshuffleDeadHand: reshuffleDeadHand,
    loadBest: loadBest,
    saveBest: saveBest,
  };
}
