/*
 * Editable site details for Ujjwal Ghimire's portfolio.
 * Leave any unsupplied field as "" so zero fake links or placeholders render.
 */
window.SITE_DATA = Object.freeze({
  owner: Object.freeze({
    name: "Ujjwal Ghimire",
    email: "",
    githubUrl: "",
    linkedinUrl: "",
    cvUrl: ""
  }),
  projects: Object.freeze([
    Object.freeze({
      id: "animated-birthday-website",
      title: "Animated Birthday Website",
      imageUrl: "",
      liveUrl: "",
      repoUrl: ""
    }),
    Object.freeze({
      id: "python-typographic-flower-art",
      title: "Python Typographic Flower Art",
      imageUrl: "",
      liveUrl: "",
      repoUrl: ""
    })
  ]),
  contactForm: Object.freeze({
    // Supported providers: "web3forms" or "formspree".
    // Leave empty ("") until a real key or endpoint is added.
    provider: "",
    endpoint: "",
    accessKey: ""
  })
});
