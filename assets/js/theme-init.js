/* Applies saved theme immediately before first paint (matches ujjwal-portfolio). */
(function () {
  var STORAGE_KEY = "ujjwal-portfolio-theme";
  var theme = "dark";
  try {
    var saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      theme = saved;
    }
  } catch (_err) {
    theme = "dark";
  }
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
})();
