(function () {
  var saved = null;
  try { saved = localStorage.getItem('campusfix-theme'); } catch (e) { /* storage blocked */ }
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
