// ROT - dictionary, letter bag, word validation.
// WORDS_34 / WORDS_5 / WORDS_67 come from the dictionary files loaded before this one.
const WORDS = [...WORDS_34, ...WORDS_5, ...WORDS_67].sort();

// Scrabble-like letter frequencies, 98 tiles in a full bag.
const BAG = { E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4, D: 4, G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2, K: 1, J: 1, X: 1, Q: 1, Z: 1 };

function isValidWord(word) {
  if (typeof word !== 'string') return false;
  return WORDS.includes(word.toLowerCase());
}

// Fill an empty bag from BAG frequencies and shuffle it once (Fisher-Yates).
function fillBag(bagState, rng) {
  const random = rng || Math.random;
  const letters = Object.keys(BAG);
  for (let i = 0; i < letters.length; i++) {
    for (let n = 0; n < BAG[letters[i]]; n++) bagState.push(letters[i]);
  }
  for (let i = bagState.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = bagState[i];
    bagState[i] = bagState[j];
    bagState[j] = tmp;
  }
}

// Draw one letter. bagState is a mutable array, shuffled once; pop one per
// draw; when empty, refill from BAG and reshuffle. rng returns [0, 1).
function drawLetter(bagState, rng) {
  if (bagState.length === 0) fillBag(bagState, rng);
  return bagState.pop();
}
