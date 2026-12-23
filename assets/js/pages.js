/*
 * Safe dynamic DOM helpers powered by window.SITE_DATA.
 * Uses only textContent and DOM node creation; validates URLs before setting href/src.
 * Unsupplied fields ("") cleanly stay hidden with zero dead links.
 */
(function () {
  var EMAIL_RE = /^[^\s@?#&<>"'\x00-\x1f]+@[^\s@?#&<>"'\x00-\x1f]+\.[^\s@?#&<>"'\x00-\x1f]{2,}$/;

  function isValidEmail(raw) {
    var value = String(raw || "").trim();
    return value.length <= 254 && EMAIL_RE.test(value);
  }

  function safeUrl(raw, allowMailto) {
    var value = String(raw || "").trim();
    if (!value || value === "#") {
      return "";
    }
    if (allowMailto && value.toLowerCase().indexOf("mailto:") === 0) {
      var addr = value.slice(7).trim();
      return isValidEmail(addr) ? "mailto:" + addr : "";
    }
    if (value.indexOf("./") === 0 || value.indexOf("assets/") === 0) {
      if (value.indexOf("..") !== -1 || value.indexOf("\\") !== -1) {
        return "";
      }
      return value;
    }
    try {
      var parsed = new URL(value);
      if (parsed.protocol === "https:") {
        return parsed.href;
      }
      if (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
        return parsed.href;
      }
    } catch (_err) {
      return "";
    }
    return "";
  }

  function appendExternalLink(parent, label, href, className, isMailto) {
    var anchor = document.createElement("a");
    anchor.className = className || "link-item";
    anchor.href = href;
    anchor.textContent = label;
    if (!isMailto) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
    parent.appendChild(anchor);
  }

  function getConfiguredLinks(owner) {
    var links = [];
    var email = String(owner.email || "").trim();
    if (isValidEmail(email)) {
      links.push({ label: email, kind: "Email", href: "mailto:" + email, mailto: true });
    }
    var github = safeUrl(owner.githubUrl, false);
    if (github) {
      links.push({ label: "GitHub", kind: "Profile", href: github, mailto: false });
    }
    var linkedin = safeUrl(owner.linkedinUrl, false);
    if (linkedin) {
      links.push({ label: "LinkedIn", kind: "Profile", href: linkedin, mailto: false });
    }
    var cv = safeUrl(owner.cvUrl, false);
    if (cv) {
      links.push({ label: "Download CV", kind: "Document", href: cv, mailto: false });
    }
    return links;
  }

  function hydrateProfileLinks(owner) {
    var containers = document.querySelectorAll("[data-profile-links]");
    var links = getConfiguredLinks(owner);
    containers.forEach(function (container) {
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
      if (!links.length) {
        container.hidden = true;
        return;
      }
      links.forEach(function (item) {
        var row = document.createElement("li");
        row.className = "detail-row";
        var key = document.createElement("span");
        key.className = "detail-key";
        key.textContent = item.kind;
        var val = document.createElement("span");
        val.className = "detail-val";
        appendExternalLink(val, item.label, item.href, "text-link", item.mailto);
        row.appendChild(key);
        row.appendChild(val);
        container.appendChild(row);
      });
      container.hidden = false;
    });

    var cvSlots = document.querySelectorAll("[data-cv-slot]");
    var cvUrl = safeUrl(owner.cvUrl, false);
    cvSlots.forEach(function (slot) {
      while (slot.firstChild) {
        slot.removeChild(slot.firstChild);
      }
      if (!cvUrl) {
        slot.hidden = true;
        return;
      }
      appendExternalLink(slot, "Download CV", cvUrl, "btn btn-secondary", false);
      slot.hidden = false;
    });

    var emptyNotes = document.querySelectorAll("[data-links-empty]");
    emptyNotes.forEach(function (note) {
      note.hidden = links.length > 0;
    });
  }

  function hydrateProjects(projects) {
    if (!Array.isArray(projects)) {
      return;
    }
    var cards = document.querySelectorAll("[data-project-id]");
    projects.forEach(function (proj) {
      var targetId = String(proj.id || "");
      var card = null;
      for (var i = 0; i < cards.length; i++) {
        if (cards[i].getAttribute("data-project-id") === targetId) {
          card = cards[i];
          break;
        }
      }
      if (!card) {
        return;
      }

      var imgSlot = card.querySelector("[data-project-media]");
      var realImg = safeUrl(proj.imageUrl, false);
      if (imgSlot && realImg) {
        var img = imgSlot.querySelector("img");
        if (img) {
          img.setAttribute("src", realImg);
          img.setAttribute("alt", proj.title + " screenshot");
        }
        var caption = card.querySelector("[data-project-media-caption]");
        if (caption) {
          caption.textContent = proj.title + " · Screenshot";
        }
      }

      var actionsSlot = card.querySelector("[data-project-actions]");
      if (actionsSlot) {
        while (actionsSlot.firstChild) {
          actionsSlot.removeChild(actionsSlot.firstChild);
        }
        var live = safeUrl(proj.liveUrl, false);
        var repo = safeUrl(proj.repoUrl, false);
        if (live) {
          appendExternalLink(actionsSlot, "Live site", live, "btn btn-primary", false);
        }
        if (repo) {
          appendExternalLink(actionsSlot, "Source code", repo, "btn btn-secondary", false);
        }
        actionsSlot.hidden = !(live || repo);
      }

      var statusNote = card.querySelector("[data-project-status]");
      if (statusNote) {
        var hasExtras = Boolean(realImg && (safeUrl(proj.liveUrl, false) || safeUrl(proj.repoUrl, false)));
        statusNote.hidden = hasExtras;
      }
    });
  }

  function hydrateEducation(edu) {
    if (!edu) {
      return;
    }
    var campusRow = document.querySelector("[data-edu-campus-row]");
    var campusVal = document.querySelector("[data-edu-campus]");
    if (campusRow && campusVal) {
      var campus = String(edu.campus || "").trim();
      campusVal.textContent = campus;
      campusRow.hidden = !campus;
    }

    var timelineRow = document.querySelector("[data-edu-timeline-row]");
    var timelineVal = document.querySelector("[data-edu-timeline]");
    if (timelineRow && timelineVal) {
      var timeline = String(edu.timeline || "").trim();
      timelineVal.textContent = timeline;
      timelineRow.hidden = !timeline;
    }
  }

  function initPages() {
    var data = window.SITE_DATA;
    if (!data) {
      return;
    }
    hydrateProfileLinks(data.owner || {});
    hydrateProjects(data.projects || []);
    hydrateEducation(data.education || null);
  }

  window.PORTFOLIO_SAFE_URL = safeUrl;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPages);
  } else {
    initPages();
  }
})();
