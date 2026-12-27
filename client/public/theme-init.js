/* global window, document */
(function () {
  var STORAGE_KEY = "spendify-theme";
  var preference = "dark";
  try {
    var stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      preference = stored;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  var resolved = preference;
  if (preference === "system") {
    try {
      resolved =
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    } catch {
      resolved = "dark";
    }
  }

  var root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  root.classList.toggle("dark", resolved === "dark");

  var colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta) {
    colorSchemeMeta.setAttribute("content", resolved);
  }

  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute(
      "content",
      resolved === "dark" ? "#060914" : "#FBF7F1",
    );
  }
})();
