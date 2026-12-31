// Runs before first paint, so nothing flashes or jumps.
(function () {
  var root = document.documentElement;
  var saved = null;
  var still = false;
  try {
    saved = localStorage.getItem('lamp');
    still = localStorage.getItem('still') === 'on';
  } catch (e) {
    // Storage can be blocked; the system settings still apply.
  }
  // In high contrast mode the drawings must match the colours the system has chosen.
  var own = saved && !matchMedia('(forced-colors: active)').matches;
  var dark = own ? saved === 'on' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.lamp = dark ? 'on' : 'off';
  root.dataset.motion = still || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on';
  // If the page's own scripts cannot load, fall back to the plain layout.
  addEventListener(
    'error',
    function (e) {
      if (!e.target || e.target.tagName !== 'SCRIPT') return;
      root.dataset.motion = 'off';
      root.dataset.failed = '';
    },
    true,
  );

  // A question shown on both pages stays in place during the change.
  function slug(url) {
    var found = /\/work\/([\w-]+)\//.exec(url || '');
    return found && found[1];
  }
  function lift(name) {
    var el = name && document.querySelector('.q-' + name);
    if (el) el.style.viewTransitionName = 'question';
    return Boolean(el);
  }
  addEventListener('pageswap', function (e) {
    var to = e.viewTransition && e.activation && e.activation.entry.url;
    if (!to) return;
    var name = slug(to) || (new URL(to).pathname === '/' && slug(location.href));
    try {
      sessionStorage.setItem('question', lift(name) ? name : '');
    } catch (error) {
      // Without storage the next page would not know, so nothing is lifted there.
    }
  });
  addEventListener('pagereveal', function (e) {
    var old = document.querySelector('[style*="view-transition-name"]');
    if (old) old.style.viewTransitionName = '';
    var name = null;
    try {
      name = sessionStorage.getItem('question');
      sessionStorage.removeItem('question');
    } catch (error) {
      // See above.
    }
    if (!e.viewTransition || !lift(name)) return;
    var clear = function () {
      document.querySelector('.q-' + name).style.viewTransitionName = '';
    };
    e.viewTransition.finished.then(clear, clear);
  });
})();
