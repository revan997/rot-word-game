// ROT - screenshot presets: reads ?shot=cover|play|rot|end on load and
// calls setShotState(name) after boot (see wordgame-CONTRACT.md).
(function () {
  function boot() {
    try {
      const params = new URLSearchParams(window.location.search);
      const shot = params.get('shot');
      if (shot && window.ROT && typeof window.ROT.setShotState === 'function') {
        window.ROT.setShotState(shot);
      } else if (typeof render === 'function') {
        render();
      }
    } catch (e) { /* no shot param */ }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
