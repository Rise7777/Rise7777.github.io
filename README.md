# Ujjwal Ghimire — Portfolio

Static single-page portfolio built with HTML, CSS, and vanilla JavaScript. Features a looping full upper-body Canvas ASCII portrait (`assets/profile.jpeg`), warm matte charcoal & sand-bronze dark theme with warm alabaster light mode, scroll progress bar, typing role cycle, spotlight cards, and a scroll-filling timeline.

Live site: https://rise7777.github.io/

## Updating your real details
Edit `assets/js/data.js`:
- `owner.email`, `owner.githubUrl`, `owner.linkedinUrl`, `owner.cvUrl` — leave `""` to keep hidden.
- `projects[*].imageUrl`, `liveUrl`, `repoUrl` — add real screenshots under `assets/` and HTTPS URLs.
- `contactForm.provider` (`"web3forms"` or `"formspree"`), `accessKey` (Web3Forms) or `endpoint` (`https://formspree.io/f/...`).

> When you enable a contact form endpoint in `data.js`, also allowlist that exact HTTPS origin in the `connect-src` directive of `<meta http-equiv="Content-Security-Policy">` in `index.html`.
