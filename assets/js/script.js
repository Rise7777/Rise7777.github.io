/**
 * Portfolio Interactions — Ujjwal Ghimire
 * Vanilla JavaScript (zero external dependencies, safe for mobile & desktop)
 */

document.addEventListener("DOMContentLoaded", function () {
  var prefersReducedMotion = Boolean(
    window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  safeInit(initThemeToggle);
  safeInit(initMobileMenu);
  safeInit(function () {
    initTypingAnimation(prefersReducedMotion);
  });
  safeInit(function () {
    initHeroParticles(prefersReducedMotion);
  });
  safeInit(function () {
    initScrollReveal(prefersReducedMotion);
  });
  safeInit(initNavbarScrollAndProgress);
  safeInit(function () {
    initCardSpotlights(prefersReducedMotion);
  });
  safeInit(initFooterYear);
});

function safeInit(fn) {
  try {
    fn();
  } catch (err) {
    console.warn("Portfolio module skipped:", err);
  }
}

/* 1. DARK / LIGHT THEME TOGGLE */
function initThemeToggle() {
  var html = document.documentElement;
  var toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) {
    return;
  }

  function syncThemeMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "light" ? "#f6f3ee" : "#121110");
    }
    toggleBtn.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  syncThemeMeta(html.getAttribute("data-theme") || "dark");

  toggleBtn.addEventListener("click", function () {
    var current = html.getAttribute("data-theme") || "dark";
    var next = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    html.style.colorScheme = next;
    syncThemeMeta(next);
    try {
      window.localStorage.setItem("ujjwal-portfolio-theme", next);
    } catch (_e) {
      /* Ignore storage restrictions */
    }
  });
}

/* 2. MOBILE NAVIGATION DRAWER & BACKDROP */
function initMobileMenu() {
  var menuBtn = document.getElementById("menu-toggle");
  var navMenu = document.getElementById("nav-menu");
  var backdrop = document.getElementById("nav-backdrop");
  if (!menuBtn || !navMenu) {
    return;
  }

  function setOpen(open) {
    navMenu.classList.toggle("is-open", open);
    if (backdrop) {
      backdrop.classList.toggle("is-open", open);
    }
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute(
      "aria-label",
      open ? "Close navigation menu" : "Open navigation menu"
    );
    document.body.style.overflow = open ? "hidden" : "";
  }

  menuBtn.addEventListener("click", function () {
    setOpen(!navMenu.classList.contains("is-open"));
  });

  if (backdrop) {
    backdrop.addEventListener("click", function () {
      setOpen(false);
    });
  }

  navMenu.querySelectorAll(".nav-link").forEach(function (link) {
    link.addEventListener("click", function () {
      setOpen(false);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && navMenu.classList.contains("is-open")) {
      setOpen(false);
      menuBtn.focus();
    }
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 820 && navMenu.classList.contains("is-open")) {
      setOpen(false);
    }
  });
}

/* 3. HERO TYPING ANIMATION */
function initTypingAnimation(prefersReducedMotion) {
  var textEl = document.getElementById("typing-text");
  if (!textEl) {
    return;
  }

  var roles = [
    "BCA Student",
    "UI/UX & Graphics Designer",
    "Networking Learner"
  ];

  if (prefersReducedMotion) {
    textEl.textContent = roles.join(" · ");
    return;
  }

  var roleIndex = 0;
  var charIndex = roles[0].length;
  var isDeleting = true;

  var typingSpeed = 80;
  var deletingSpeed = 42;
  var pauseAfterType = 1800;
  var pauseAfterDelete = 380;

  function tick() {
    var currentRole = roles[roleIndex];

    if (isDeleting) {
      charIndex--;
      textEl.textContent = currentRole.slice(0, charIndex);

      if (charIndex === 0) {
        isDeleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        window.setTimeout(tick, pauseAfterDelete);
        return;
      }
      window.setTimeout(tick, deletingSpeed);
    } else {
      charIndex++;
      textEl.textContent = currentRole.slice(0, charIndex);

      if (charIndex === currentRole.length) {
        isDeleting = true;
        window.setTimeout(tick, pauseAfterType);
        return;
      }
      window.setTimeout(tick, typingSpeed);
    }
  }

  window.setTimeout(tick, pauseAfterType);
}

/* 4. SUBTLE FLOATING WARM DUST PARTICLES IN HERO */
function initHeroParticles(prefersReducedMotion) {
  var container = document.getElementById("hero-particles");
  if (!container || prefersReducedMotion) {
    return;
  }

  var count = window.innerWidth < 600 ? 10 : 18;
  var fragment = document.createDocumentFragment();

  for (var i = 0; i < count; i++) {
    var dot = document.createElement("span");
    dot.className = "dust-particle";

    var size = (Math.random() * 2.5 + 1.5).toFixed(1);
    dot.style.width = size + "px";
    dot.style.height = size + "px";
    dot.style.left = (Math.random() * 94 + 3).toFixed(1) + "%";
    dot.style.top = (Math.random() * 82 + 12).toFixed(1) + "%";
    dot.style.setProperty("--dur", (Math.random() * 10 + 10).toFixed(1) + "s");
    dot.style.setProperty("--delay", (Math.random() * -14).toFixed(1) + "s");
    dot.style.setProperty("--drift-x", (Math.random() * 34 - 17).toFixed(0) + "px");
    dot.style.setProperty("--max-op", (Math.random() * 0.22 + 0.12).toFixed(2));

    fragment.appendChild(dot);
  }

  container.appendChild(fragment);
}

/* 5. PROGRESSIVE SCROLL REVEAL (With Mobile Failsafe) */
function initScrollReveal(prefersReducedMotion) {
  var revealElements = document.querySelectorAll(".reveal");
  if (!revealElements.length) {
    return;
  }

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealElements.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  document.documentElement.classList.add("js-reveal");

  var observer = new IntersectionObserver(
    function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) {
          return;
        }
        var delay = Number(entry.target.dataset.delay) || 0;
        entry.target.style.transitionDelay = delay + "ms";
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
  );

  revealElements.forEach(function (el) {
    observer.observe(el);
  });

  window.setTimeout(function () {
    var viewHeight = window.innerHeight || 800;
    revealElements.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < viewHeight * 1.05) {
        el.classList.add("is-visible");
      }
    });
  }, 700);
}

/* 6. STICKY NAVBAR, SCROLLSPY, TOP PROGRESS BAR & TIMELINE LINE */
function initNavbarScrollAndProgress() {
  var navbar = document.getElementById("navbar");
  var progressBar = document.getElementById("scroll-progress");
  var timeline = document.getElementById("timeline");
  var timelineProgress = document.getElementById("timeline-progress");
  var sections = document.querySelectorAll("main section[id]");
  var navLinks = document.querySelectorAll(".nav-link");

  var ticking = false;

  function updateOnScroll() {
    var scrollTop = window.scrollY || window.pageYOffset;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;

    if (navbar) {
      navbar.classList.toggle("scrolled", scrollTop > 20);
    }

    if (progressBar && docHeight > 0) {
      var ratio = Math.min(Math.max(scrollTop / docHeight, 0), 1);
      progressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }

    if (timeline && timelineProgress) {
      var rect = timeline.getBoundingClientRect();
      var triggerPoint = window.innerHeight * 0.65;
      var filled = rect.height > 0 ? (triggerPoint - rect.top) / rect.height : 0;
      var clamped = Math.min(Math.max(filled, 0), 1);
      timelineProgress.style.transform = "scaleY(" + clamped.toFixed(4) + ")";
    }

    ticking = false;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        window.requestAnimationFrame(updateOnScroll);
        ticking = true;
      }
    },
    { passive: true }
  );
  updateOnScroll();

  if (!sections.length || !navLinks.length || !("IntersectionObserver" in window)) {
    return;
  }

  function setActiveLink(sectionId) {
    navLinks.forEach(function (link) {
      var isMatch = link.getAttribute("href") === "#" + sectionId;
      link.classList.toggle("active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  var spyObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          setActiveLink(entry.target.id);
        }
      });
    },
    { rootMargin: "-32% 0px -55% 0px", threshold: 0 }
  );

  sections.forEach(function (section) {
    spyObserver.observe(section);
  });
}

/* 7. SUBTLE POINTER SPOTLIGHT ON GLASS CARDS (Desktop Only) */
function initCardSpotlights(prefersReducedMotion) {
  if (prefersReducedMotion) {
    return;
  }
  var supportsFinePointer =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!supportsFinePointer) {
    return;
  }

  var cards = document.querySelectorAll(".spotlight-card");
  cards.forEach(function (card) {
    card.addEventListener("pointermove", function (event) {
      var rect = card.getBoundingClientRect();
      var x = event.clientX - rect.left;
      var y = event.clientY - rect.top;
      card.style.setProperty("--mx", x.toFixed(1) + "px");
      card.style.setProperty("--my", y.toFixed(1) + "px");
    });
  });
}

/* 8. AUTOMATIC FOOTER YEAR */
function initFooterYear() {
  var yearEl = document.getElementById("current-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}
