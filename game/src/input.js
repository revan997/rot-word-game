// ROT - input: physical keyboard, on-screen keyboard, hand-tile clicks,
// buttons. Every handler calls render() after mutating state.

function handleKey(key) {
  if (!window.ROT || !window.Game) return;
  if (Game.screen !== 'play') return;
  if (key === 'ENTER') { window.ROT.submitWord(); render(); return; }
  if (key === 'BACK') { window.ROT.removeLastLetter(); render(); return; }
  if (/^[a-z]$/.test(key)) { window.ROT.typeLetter(key); render(); return; }
}

document.addEventListener('keydown', function (e) {
  if (!window.ROT || !window.Game) return;
  if (Game.screen !== 'play') return;
  if (e.key === 'Escape' && Game.showHowto) { e.preventDefault(); window.ROT.setHowto(false); render(); return; }
  if (e.key === 'Enter') { e.preventDefault(); window.ROT.submitWord(); render(); return; }
  if (e.key === 'Backspace') { e.preventDefault(); window.ROT.removeLastLetter(); render(); return; }
  if (/^[a-zA-Z]$/.test(e.key)) { window.ROT.typeLetter(e.key.toLowerCase()); render(); return; }
});

document.addEventListener('click', function (e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const tile = t.closest('.tile');
  if (tile) {
    const id = parseInt(tile.getAttribute('data-id'), 10);
    if (!isNaN(id) && window.ROT) { window.ROT.clickTile(id); render(); }
    return;
  }
  const keyBtn = t.closest('[data-key]');
  if (keyBtn) { handleKey(keyBtn.getAttribute('data-key')); return; }
  const btn = t.closest('button');
  if (!btn || !window.ROT) return;
  const id = btn.id;
  if (id === 'btn-start') { window.ROT.startRun(); render(); }
  else if (id === 'btn-submit') { window.ROT.submitWord(); render(); }
  else if (id === 'btn-pass') { window.ROT.passTurn(); render(); }
  else if (id === 'btn-next') { window.ROT.nextLevel(); render(); }
  else if (id === 'btn-again') { window.ROT.playAgain(); render(); }
  else if (id === 'btn-finalcall') { window.ROT.toggleFinalCall(); render(); }
  else if (id === 'btn-help') { window.ROT.setHowto(true); render(); }
  else if (id === 'btn-cover-help') { window.ROT.setHowto(true); render(); }
  else if (id === 'btn-help-close') { window.ROT.setHowto(false); render(); }
});

// First paint is done by shots.js after boot (Game exists by then).
