// ROT - tile ageing, scoring, hand refill.
// Tile: { letter: string (A-Z or '?' for wildcard), rot: number, id: number, justRotted?: boolean }
let nextTileId = 1;

function newTile(letter, rot) {
  return { letter: letter, rot: rot, id: nextTileId++ };
}

// base = sum of letter values (a wildcard counts as the letter it stands for, value 1).
// mult = CONFIG.lengthMult[word.length]; total = round(base * mult) + saves * saveBonus.
// saves = count of used tiles with rot <= 1.
function scoreWord(word, usedTiles) {
  let base = 0;
  for (let i = 0; i < word.length; i++) {
    const tile = usedTiles[i];
    if (tile && tile.letter === '?') { base += 1; continue; }
    const letter = tile ? tile.letter : word[i];
    base += CONFIG.letterValues[letter] || 1;
  }
  const mult = CONFIG.lengthMult[word.length] || 1;
  let saves = 0;
  for (let i = 0; i < usedTiles.length; i++) {
    if (usedTiles[i].rot <= 1) saves++;
  }
  const total = Math.round(base * mult) + saves * CONFIG.saveBonus;
  return { base: base, mult: mult, saves: saves, total: total };
}

// Multiset check: can this word be formed from the hand? A '?' wildcard tile
// fills any missing letter. Returns the tiles used, in word order.
function canForm(word, hand) {
  const target = word.toUpperCase();
  const pool = hand.slice();
  const used = [];
  for (let i = 0; i < target.length; i++) {
    const letter = target[i];
    let found = -1;
    for (let j = 0; j < pool.length; j++) {
      if (pool[j].letter === letter) { found = j; break; }
    }
    if (found === -1) {
      for (let j = 0; j < pool.length; j++) {
        if (pool[j].letter === '?') { found = j; break; }
      }
    }
    if (found === -1) return { ok: false, used: [] };
    used.push(pool[found]);
    pool.splice(found, 1);
  }
  return { ok: true, used: used };
}

// Decrement rot of every tile by 1 (mutates). Returns tiles now at rot <= 0.
// Rotted tiles are marked justRotted; the caller removes them from the hand.
function ageTiles(hand) {
  const rotted = [];
  for (let i = 0; i < hand.length; i++) {
    hand[i].rot -= 1;
    if (hand[i].rot <= 0) {
      hand[i].justRotted = true;
      rotted.push(hand[i]);
    }
  }
  return { rotted: rotted };
}

// Top the hand back up to CONFIG.handSize with fresh tiles (rot CONFIG.rotStart).
// If compost >= compostMax (or wildcardPending), the first refill draws a
// wildcard '?' instead and compost resets to 0. game is the Game object (or a
// { compost } holder); returns the tiles added.
function refillHand(hand, bagState, rng, game) {
  const added = [];
  const needsWild = game && (game.compost >= CONFIG.compostMax || game.wildcardPending);
  if (hand.length < CONFIG.handSize && needsWild) {
    const wild = newTile('?', CONFIG.rotStart);
    hand.push(wild);
    added.push(wild);
    game.compost = 0;
    game.wildcardPending = false;
  }
  while (hand.length < CONFIG.handSize) {
    const tile = newTile(drawLetter(bagState, rng), CONFIG.rotStart);
    hand.push(tile);
    added.push(tile);
  }
  return added;
}
