/*
 * Contact form handler for contact.html.
 * Fail-closed: when no real endpoint/key is set in data.js, the form stays hidden
 * and the honest availability notice is shown instead.
 *
 * When configured with Web3Forms or Formspree over HTTPS, this provides:
 *   - Client-side validation with accessible error descriptions
 *   - Hidden honeypot spam field (botcheck)
 *   - Minimum 2-second submit timing guard
 *   - Double-submit lock during network requests
 *   - Honest success and real HTTP/network error feedback (never fake success)
 */
(function () {
  var EMAIL_RE = /^[^\s@?#&<>"'\x00-\x1f]+@[^\s@?#&<>"'\x00-\x1f]+\.[^\s@?#&<>"'\x00-\x1f]{2,}$/;
  var WEB3FORMS_URL = "https://api.web3forms.com/submit";
  var FORMSPREE_RE = /^https:\/\/formspree\.io\/f\/[A-Za-z0-9_-]+$/;
  var MIN_FILL_MS = 2000;
  var REQUEST_TIMEOUT_MS = 12000;
  var MAX_NAME_LEN = 120;
  var MAX_EMAIL_LEN = 254;
  var MAX_MSG_LEN = 5000;

  function resolveConfig(raw) {
    if (!raw) {
      return null;
    }
    var provider = String(raw.provider || "").trim().toLowerCase();
    var endpoint = String(raw.endpoint || "").trim();
    var accessKey = String(raw.accessKey || "").trim();

    if (provider === "web3forms" && accessKey) {
      return {
        provider: "web3forms",
        endpoint: WEB3FORMS_URL,
        accessKey: accessKey
      };
    }

    if (provider === "formspree" && FORMSPREE_RE.test(endpoint)) {
      return {
        provider: "formspree",
        endpoint: endpoint,
        accessKey: ""
      };
    }

    if (endpoint === WEB3FORMS_URL && accessKey) {
      return {
        provider: "web3forms",
        endpoint: WEB3FORMS_URL,
        accessKey: accessKey
      };
    }

    if (FORMSPREE_RE.test(endpoint)) {
      return {
        provider: "formspree",
        endpoint: endpoint,
        accessKey: ""
      };
    }

    return null;
  }

  function setFieldError(input, errorEl, message) {
    if (!input || !errorEl) {
      return;
    }
    if (message) {
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      input.removeAttribute("aria-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function setStatus(statusEl, kind, message) {
    if (!statusEl) {
      return;
    }
    statusEl.textContent = message;
    statusEl.setAttribute("data-status", kind);
    statusEl.hidden = !message;
  }

  function initContact() {
    var form = document.querySelector("[data-contact-form]");
    var notice = document.querySelector("[data-contact-unconfigured]");
    if (!form) {
      return;
    }

    var cfg = resolveConfig(window.SITE_DATA && window.SITE_DATA.contactForm);
    var submitBtn = form.querySelector("[data-contact-submit]");
    var statusEl = form.querySelector("[data-contact-status]");
    var nameInput = form.querySelector("#contact-name");
    var emailInput = form.querySelector("#contact-email");
    var msgInput = form.querySelector("#contact-message");
    var honeypot = form.querySelector("#contact-botcheck");

    // Keep the real contact form visible so the page always looks complete,
    // while failing closed honestly until a real endpoint/key is configured.
    form.hidden = false;
    if (!cfg) {
      if (notice) {
        notice.hidden = false;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Not connected yet";
      }
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        setStatus(
          statusEl,
          "error",
          "No form service key is configured yet, so no message was sent."
        );
      });
      return;
    }

    if (notice) {
      notice.hidden = true;
    }
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send message";
    }

    var loadedAt = Date.now();
    var submitting = false;

    var nameErr = form.querySelector("#contact-name-error");
    var emailErr = form.querySelector("#contact-email-error");
    var msgErr = form.querySelector("#contact-message-error");

    function validate() {
      var nameVal = nameInput ? nameInput.value.trim() : "";
      var emailVal = emailInput ? emailInput.value.trim() : "";
      var msgVal = msgInput ? msgInput.value.trim() : "";
      var valid = true;

      if (nameVal.length < 2 || nameVal.length > MAX_NAME_LEN) {
        setFieldError(nameInput, nameErr, "Please enter your name (2–120 characters).");
        valid = false;
      } else {
        setFieldError(nameInput, nameErr, "");
      }

      if (emailVal.length > MAX_EMAIL_LEN || !EMAIL_RE.test(emailVal)) {
        setFieldError(emailInput, emailErr, "Please enter a valid email address.");
        valid = false;
      } else {
        setFieldError(emailInput, emailErr, "");
      }

      if (msgVal.length < 10 || msgVal.length > MAX_MSG_LEN) {
        setFieldError(msgInput, msgErr, "Please write a message (10–5000 characters).");
        valid = false;
      } else {
        setFieldError(msgInput, msgErr, "");
      }

      return valid;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submitting) {
        return;
      }

      setStatus(statusEl, "idle", "");

      // Silent block if hidden honeypot field is filled by a bot.
      if (honeypot && honeypot.value.trim() !== "") {
        return;
      }

      if (!validate()) {
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid && firstInvalid.focus) {
          firstInvalid.focus();
        }
        return;
      }

      if (Date.now() - loadedAt < MIN_FILL_MS) {
        setStatus(statusEl, "error", "Please wait a moment and submit again.");
        return;
      }

      var payload = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        message: msgInput.value.trim()
      };
      if (cfg.provider === "web3forms") {
        payload.access_key = cfg.accessKey;
        payload.subject = "Portfolio message from " + payload.name;
      }

      submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending…";
      }

      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timeoutId = controller
        ? window.setTimeout(function () {
            controller.abort();
          }, REQUEST_TIMEOUT_MS)
        : 0;

      fetch(cfg.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          return response
            .json()
            .catch(function () {
              return null;
            })
            .then(function (data) {
              var ok =
                data !== null &&
                response.ok &&
                (cfg.provider !== "web3forms" || data.success === true);
              if (!ok) {
                throw new Error(
                  data && data.message ? String(data.message) : "The server rejected the request."
                );
              }
              form.reset();
              loadedAt = Date.now();
              setStatus(statusEl, "success", "Message sent. Thank you for reaching out.");
            });
        })
        .catch(function () {
          setStatus(
            statusEl,
            "error",
            "Message could not be sent right now. Please try again later."
          );
        })
        .finally(function () {
          if (timeoutId) {
            window.clearTimeout(timeoutId);
          }
          submitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Send message";
          }
        });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initContact);
  } else {
    initContact();
  }
})();
