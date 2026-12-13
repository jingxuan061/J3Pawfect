/* =========================================================
   About page: circular orbit portrait carousel (vanilla JavaScript)

   The big idea
   - One number, "offset", says which member is in the centre (0 = Member A, 1 = Member B, 2 = Member C).
     It can be a decimal while things move, e.g. 1.5 = halfway between B and C.
   - For each portrait we work out how far it is from the centre (d), turn that into an
     angle on an invisible circle, and then into x position, size, opacity and layer.
   - Only the front of the circle is used for the left / centre / right spots.
     A portrait that changes sides travels round the BACK of the circle, so it looks like a real orbit.
   ========================================================= */
(function () {
  "use strict";

  const root = document.querySelector("[data-team]");
  if (!root) return;

  const stage    = root.querySelector("[data-stage]");
  const items    = Array.from(root.querySelectorAll("[data-orbit-item]"));
  const panels   = Array.from(root.querySelectorAll("[data-member-panel]"));
  const prevBtn  = root.querySelector("[data-orbit-prev]");
  const nextBtn  = root.querySelector("[data-orbit-next]");
  const counter  = root.querySelector("[data-orbit-current]");
  const COUNT    = items.length;                 // 3 members
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- SETTINGS: change these to tune the look ---------- */
  const SETTINGS = {
    sideAngle: 40,        // degrees on the circle for the left and right portraits (bigger = further apart and smaller)
    radius: 0.46,         // circle width as a fraction of the stage width (bigger = wider spread)
    lift: 0.10,           // how much side portraits rise, as a fraction of portrait height
    tilt: 0.5,            // how much side portraits turn towards the viewer (0 = flat)
    dragSign: 1,          // 1: dragging or swiping RIGHT brings the NEXT member to the centre. Use -1 to reverse.
    smoothing: 90         // bigger = slower, softer movement (milliseconds)
  };

  let offset = 1;         // current (animated) position. Starts with Member B in the centre.
  let target = 1;         // where we are heading
  let activeIndex = -1;   // which member is currently selected
  let dragging = false;
  let moved = false;      // did the pointer actually move? (tells a drag apart from a click)
  let animating = false;
  let lastTime = 0;

  /* ---------- Maths helpers ---------- */
  const half = COUNT / 2;
  const clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  const mod = function (n) { return ((n % COUNT) + COUNT) % COUNT; };

  // Shortest signed distance between a portrait and the centre: always between -1.5 and +1.5
  function wrap(value) {
    return mod(value + half) - half;
  }

  // Turn that distance into an angle on the circle.
  // Distance 0 = front centre. Distance +/-1 = the left/right spot. Beyond that, round the back (180 degrees).
  function angleFor(d) {
    const sign = d < 0 ? -1 : 1;
    const a = Math.abs(d);
    if (a <= 1) return d * SETTINGS.sideAngle;
    return sign * (SETTINGS.sideAngle + ((a - 1) / (half - 1)) * (180 - SETTINGS.sideAngle));
  }

  /* ---------- Draw all three portraits for the current offset ---------- */
  function render() {
    const width  = stage.clientWidth;
    const height = items[0].offsetHeight;
    const radius = width * SETTINGS.radius;
    const lift   = height * SETTINGS.lift;

    items.forEach(function (item, i) {
      const d     = wrap(i - offset);
      const angle = angleFor(d);                       // degrees on the circle
      const rad   = angle * Math.PI / 180;
      const front = (Math.cos(rad) + 1) / 2;           // 1 = facing us, 0 = at the very back

      const x     = radius * Math.sin(rad);            // position along the circle
      const y     = -(1 - Math.cos(rad)) * lift;       // further round = a little higher
      const scale = 0.38 + 0.62 * Math.pow(front, 4);  // front = full size, sides smaller, back smallest
      const fade  = 0.2 + 0.8 * Math.pow(front, 2);

      // Turn side portraits slightly; ease the turn back to zero at the back so nothing flips suddenly
      const absAngle = Math.abs(angle);
      const side = SETTINGS.sideAngle;
      const turn = absAngle <= side
        ? angle * SETTINGS.tilt
        : Math.sign(angle) * side * SETTINGS.tilt * (1 - (absAngle - side) / (180 - side));

      item.style.transform = "translate3d(" + x + "px, " + y + "px, 0) rotateY(" + turn + "deg) scale(" + scale + ")";
      item.style.opacity   = fade;
      item.style.zIndex    = Math.round(front * 100);   // the front portrait is drawn on top
    });

    // Keep the selected member and the information below in sync, even while moving
    const nearest = mod(Math.round(offset));
    if (nearest !== activeIndex) setActive(nearest);
  }

  /* ---------- Selected member: portrait state + information panel + counter ---------- */
  function setActive(index) {
    activeIndex = index;
    items.forEach(function (item, i) {
      if (i === index) item.setAttribute("aria-current", "true");
      else item.removeAttribute("aria-current");
    });
    panels.forEach(function (panel, i) {
      panel.classList.toggle("is-active", i === index);
      panel.setAttribute("aria-hidden", i === index ? "false" : "true");
    });
    if (counter) counter.textContent = String(index + 1).padStart(2, "0");
  }

  /* ---------- Smooth movement towards the target ---------- */
  function frame(time) {
    const dt = Math.min(time - lastTime, 50);
    lastTime = time;

    if (!dragging) {
      const diff = target - offset;
      if (reducedMotion.matches || Math.abs(diff) < 0.0008) {
        offset = target;
      } else {
        offset += diff * (1 - Math.exp(-dt / SETTINGS.smoothing));   // ease-out that does not depend on frame rate
      }
    }
    render();

    if (dragging || offset !== target) requestAnimationFrame(frame);
    else animating = false;
  }

  function startAnimation() {
    if (animating) return;
    animating = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  function goTo(newTarget) {
    target = newTarget;
    startAnimation();
  }

  /* ---------- Arrows, keyboard and clicking a portrait ---------- */
  prevBtn.addEventListener("click", function () { goTo(Math.round(target) - 1); });
  nextBtn.addEventListener("click", function () { goTo(Math.round(target) + 1); });

  root.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft")  { event.preventDefault(); goTo(Math.round(target) - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); goTo(Math.round(target) + 1); }
  });

  items.forEach(function (item, i) {
    item.addEventListener("click", function () {
      if (moved) return;                                    // this "click" was really the end of a drag
      const here = Math.round(target);
      goTo(here + wrap(i - here));                          // take the shortest way round to that member
    });
  });

  /* ---------- Mouse dragging and touch swiping (pointer events handle both) ---------- */
  let startX = 0, startOffset = 0, lastX = 0, lastMoveTime = 0, velocity = 0;

  function dragDistance() {            // how many pixels of dragging equal one full step
    return stage.clientWidth * 0.3;
  }

  stage.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragging = true;
    moved = false;
    startX = lastX = event.clientX;
    startOffset = offset;
    lastMoveTime = performance.now();
    velocity = 0;
    target = offset;
    stage.classList.add("is-dragging");
    startAnimation();
  });

  window.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;

    const now = performance.now();
    const dt = now - lastMoveTime;
    if (dt > 0) velocity = (event.clientX - lastX) / dt;    // pixels per millisecond
    lastX = event.clientX;
    lastMoveTime = now;

    offset = startOffset + SETTINGS.dragSign * dx / dragDistance();
    target = offset;
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");

    // A quick flick counts for a bit extra, but we never skip more than one member
    const flick = clamp(SETTINGS.dragSign * velocity * 160 / dragDistance(), -0.6, 0.6);
    const here  = Math.round(startOffset);
    target = clamp(Math.round(offset + flick), here - 1, here + 1);
    startAnimation();

    setTimeout(function () { moved = false; }, 0);          // allow normal clicks again after this event finishes
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  window.addEventListener("resize", render);

  /* ---------- Start ---------- */
  root.classList.add("is-ready");   // switches on the circular layout in about.css
  render();
})();
