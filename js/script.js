/* =========================================================
   Scroll-driven sideways cards (2D)
   Scroll progress (0 to 1)  ->  each card's translateX / translateY / scale
   ========================================================= */
(function () {
  "use strict";

  /* ---------- SETTINGS: change these to tune the effect ---------- */
  const SETTINGS = {
    gap: 1.04,            // distance between card centres, as a multiple of card width. Bigger = more space between cards.
    startOffset: 0,       // how far left of centre the group starts (in card spacings). 0 = Services starts dead centre.
    stairDrop: 0.18,      // each next card sits this fraction of a card height LOWER (the staircase).
    sideScale: 0.86,      // size of cards that are not in focus (1 = same size as the focused card).
    minOpacity: 0.62,     // opacity of cards that are not in focus.
    scrollPerPanel: 120,  // vh of scrolling for each card change. Bigger = slower movement.
    holdFraction: 0.2,    // 0 to 0.4. Share of each step where the focused card rests in place.
    minWidth: 1000        // px. Below this width the simple static layout is used.
  };

  const section = document.querySelector("[data-scroll-panels]");
  if (!section) return;
  const track  = section.querySelector("[data-track]");
  const stage  = section.querySelector(".stage");
  const panels = Array.from(section.querySelectorAll("[data-panel]"));
  const dots   = Array.from(section.querySelectorAll("[data-dots] button"));
  const catFrame = section.querySelector('[data-companion="cat"]');   // belongs to the Services card
  const dogFrame = section.querySelector('[data-companion="dog"]');   // belongs to the About Us card

  const count = panels.length;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let active = false;                   // is the sideways animation currently on?
  let ticking = false;                  // is a frame already scheduled?
  let cardW = 0, cardH = 0;             // measured card size (all cards are identical)

  /* ---------- Helpers ---------- */
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  // Turns the straight 0..1 number into a "move, then rest" curve (smoothstep).
  function easeStep(fraction) {
    const hold = SETTINGS.holdFraction;
    const t = clamp((fraction - hold) / (1 - 2 * hold), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // 0 at the top of the section, 1 at the end of the sticky scroll distance.
  function getProgress() {
    const rect = section.getBoundingClientRect();
    const scrollable = section.offsetHeight - window.innerHeight;
    return clamp(-rect.top / scrollable, 0, 1);
  }

  // An animal frame travels with its card, using the same x / y maths as the cards.
  // "slot" is how many staircase steps it sits away from that card:
  //   -1 = one step up and to the left,  +1 = one step down and to the right.
  // "visible" (0 to 1) fades it in or out so it only shows at its own stage.
  function placeFrame(frame, cardIndex, slot, visible, eased, spacing, drop, shift) {
    if (!frame) return;
    const d = cardIndex + slot - eased;
    const x = d * spacing + shift;
    const y = d * drop;
    frame.style.transform = "translate(" + x + "px, " + y + "px) scale(" + SETTINGS.sideScale + ")";
    frame.style.opacity = visible;
  }

  function measure() {
    cardW = panels[0].offsetWidth;
    cardH = panels[0].offsetHeight;
  }

  /* ---------- Main update (runs once per animation frame) ---------- */
  function update() {
    ticking = false;
    if (!active) return;

    const progress = getProgress();
    const position = progress * (count - 1);             // 0 to 2 for three cards
    const index    = Math.min(Math.floor(position), count - 2);
    const eased    = index + easeStep(position - index);  // still 0..2, but with rests

    const spacing = cardW * SETTINGS.gap;                 // horizontal distance between cards
    const drop    = cardH * SETTINGS.stairDrop;           // vertical step of the staircase

    // The whole group starts left of centre (so all three cards are visible)
    // and settles to the centre by the time the second card is focused.
    const shift = -SETTINGS.startOffset * spacing * Math.max(0, 1 - eased);

    panels.forEach(function (panel, i) {
      const d     = i - eased;                            // 0 = this card is the focused one
      const focus = clamp(1 - Math.abs(d), 0, 1);         // 1 = fully focused, 0 = not at all

      const x     = d * spacing + shift;                  // sideways position
      const y     = d * drop;                             // staircase: cards to the right sit lower
      const scale = SETTINGS.sideScale + (1 - SETTINGS.sideScale) * focus;

      panel.style.transform = "translate(" + x + "px, " + y + "px) scale(" + scale + ")";
      panel.style.opacity   = SETTINGS.minOpacity + (1 - SETTINGS.minOpacity) * focus;
      panel.style.zIndex    = Math.round(focus * 10);     // focused card is drawn on top
      panel.classList.toggle("is-front", Math.abs(d) < 0.5);
      if (dots[i]) dots[i].setAttribute("aria-current", Math.abs(d) < 0.5 ? "true" : "false");
    });

    // Cat: follows Services (card 0), up-left, visible at the start and gone by the Appointment stage.
    placeFrame(catFrame, 0, -1, clamp(1 - eased, 0, 1), eased, spacing, drop, shift);
    // Dog: follows About Us (card 2), down-right, fades in only on the way to the About Us stage.
    placeFrame(dogFrame, 2, +1, clamp(eased - 1, 0, 1), eased, spacing, drop, shift);
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  /* ---------- Jump to a card (dots and keyboard focus) ---------- */
  function scrollToPanel(i) {
    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    const scrollable = section.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: sectionTop + (i / (count - 1)) * scrollable,
      behavior: reducedMotion.matches ? "auto" : "smooth"
    });
  }

  dots.forEach(function (dot, i) {
    dot.addEventListener("click", function () { scrollToPanel(i); });
  });

  // If someone tabs to a button on a card that is not in focus, bring that card to the centre.
  panels.forEach(function (panel, i) {
    panel.addEventListener("focusin", function () {
      if (active && !panel.classList.contains("is-front")) scrollToPanel(i);
    });
  });

  /* ---------- Turn the animation on / off ---------- */
  function enable() {
    active = true;
    section.classList.add("is-animated");
    section.style.height = (100 + (count - 1) * SETTINGS.scrollPerPanel) + "vh";
    measure();
    requestUpdate();
  }

  function disable() {
    active = false;
    section.classList.remove("is-animated");
    section.style.height = "";
    panels.forEach(function (panel) {
      panel.style.transform = "";
      panel.style.opacity = "";
      panel.style.zIndex = "";
      panel.classList.remove("is-front");
    });
    [catFrame, dogFrame].forEach(function (frame) {
      if (frame) { frame.style.transform = ""; frame.style.opacity = ""; }
    });
  }

  // Animation only when the screen is wide enough and the user has not asked for reduced motion.
  function checkMode() {
    // Testing aid: add ?scroll=on to the URL to force the animation even if the OS asks for reduced motion.
    const forced = /[?&]scroll=on/.test(window.location.search);
    const shouldRun = forced || (window.innerWidth >= SETTINGS.minWidth && !reducedMotion.matches);
    if (shouldRun && !active) enable();
    else if (!shouldRun && active) disable();
    else if (active) { measure(); requestUpdate(); }
    if (!shouldRun) {
      console.info("Sideways card animation is off: window is narrower than " + SETTINGS.minWidth +
                   "px or 'reduce motion' is on. Add ?scroll=on to the URL to force it.");
    }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", checkMode);
  reducedMotion.addEventListener("change", checkMode);
  checkMode();
})();

/* =========================================================
   Services page: independent flip cards
   Each card tracks its own "is-flipped" state, so flipping one never affects the others.
   The homepage code above exits early on services.html, and this code exits early on the homepage.
   ========================================================= */
(function () {
  "use strict";

  const cards = Array.from(document.querySelectorAll("[data-flip-card]"));
  if (!cards.length) return;

  function setFlipped(card, flipped, moveFocus) {
    const front = card.querySelector(".flip-card__front");
    const back  = card.querySelector(".flip-card__back");
    card.classList.toggle("is-flipped", flipped);

    // Hide the side that is turned away from screen readers and the Tab key
    front.inert = flipped;
    back.inert  = !flipped;
    front.setAttribute("aria-hidden", flipped ? "true" : "false");
    back.setAttribute("aria-hidden", flipped ? "false" : "true");
    front.querySelector("button").setAttribute("aria-expanded", flipped ? "true" : "false");

    // Keep keyboard focus on a button that is still visible
    if (moveFocus) (flipped ? back : front).querySelector("button").focus({ preventScroll: true });
  }

  cards.forEach(function (card) {
    setFlipped(card, false, false);   // start on the front side

    // Click or tap anywhere on the card (the two small buttons also bubble up to here)
    card.addEventListener("click", function () {
      const usedKeyboardButton = document.activeElement && card.contains(document.activeElement);
      setFlipped(card, !card.classList.contains("is-flipped"), usedKeyboardButton);
    });
  });
})();
