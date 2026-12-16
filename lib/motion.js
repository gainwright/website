// Motion down the page, all small and all optional:
//  - sections rise into place as they scroll in, a beat apart
//  - the big numbers count up the first time they are seen
//  - the How we work bars draw out along the weeks
//  - cards carry a soft cobalt light that follows the pointer
//  - a thin cobalt line under the header shows how far down the page you are
// Nothing is hidden until this script runs, and things already on screen are left alone, so the page
// reads the same without JavaScript. Reduced motion turns all of it off apart from the progress line.

var REVEAL = [
  ".section-head > .mono",
  ".section-head h2.display",
  ".section-head > div > .lede",
  ".tile", ".stat", ".calc",
  ".offer", ".work", ".voice",
  ".tl-row", ".person", ".does li", ".spec", ".price-card",
  ".firstcall > *", ".plate", ".defn", ".band .quote", ".band .mini",
  ".crew-card", ".istep", ".audit-photo", ".report-mock", ".call-photo", ".call-steps li", ".bonnet", ".audit-facts"
].join(",");

var GLOW = ".offer, .tile, .voice, .price-card, .card, .calc .out, .istep";

export function initMotion(opts) {
  var reduce = opts.reduce;
  var root = document.documentElement;

  progressLine();
  if (reduce || !("IntersectionObserver" in window)) return;

  root.classList.add("mo");
  reveals();
  countUps();
  glow();
}

function progressLine() {
  var hdr = document.querySelector(".hdr");
  if (!hdr) return;
  var bar = document.createElement("div");
  bar.className = "hdr-progress"; bar.setAttribute("aria-hidden", "true");
  hdr.appendChild(bar);
  var queued = false;
  function draw() {
    queued = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
  }
  window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  window.addEventListener("resize", draw);
  draw();
}

function reveals() {
  var els = Array.prototype.slice.call(document.querySelectorAll(REVEAL));
  var vh = window.innerHeight;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add("in");
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  els.forEach(function (el) {
    // leave anything inside a closed fold alone; it is not on screen and would open hidden
    if (el.closest("details:not([open])")) return;
    var r = el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) return; // already in view: never hide what someone is reading
    // a beat between siblings, so a row of cards arrives left to right
    var sibs = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(REVEAL); }) : [];
    var i = Math.max(0, sibs.indexOf(el));
    el.style.setProperty("--rv-d", Math.min(i, 6) * 80 + "ms");
    el.classList.add("rv");
    io.observe(el);
  });
}

function countUps() {
  var nodes = [];
  document.querySelectorAll(".tile .num, .stat .num").forEach(function (el) {
    var tn = el.firstChild;
    if (!tn || tn.nodeType !== 3) return;
    var m = /^(\D*)(\d[\d,]*)([\s\S]*)$/.exec(tn.nodeValue);
    if (!m) return;
    var n = +m[2].replace(/,/g, "");
    if (n < 5) return; // "2½" and "1 in 3" read better left as they are
    nodes.push({ el: el, set: function (v) { tn.nodeValue = m[1] + Math.round(v).toLocaleString("en-GB") + m[3]; }, to: n });
  });
  // the calculator's answers count up from nothing the first time, then follow the sliders as before
  ["oHoursBig", "oCost", "oHalf"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    var tn = el.firstChild;
    if (!tn || tn.nodeType !== 3) return;
    var m = /^(\D*)(\d[\d,]*)([\s\S]*)$/.exec(tn.nodeValue);
    if (!m) return;
    var written = null;
    nodes.push({
      el: el.closest(".calc") || el,
      to: +m[2].replace(/,/g, ""),
      set: function (v, done) {
        // someone moved a slider: calc() owns the number now
        if (written !== null && tn.nodeValue !== written) return false;
        var text = m[1] + Math.round(v).toLocaleString("en-GB") + m[3];
        tn.nodeValue = text;
        written = done ? null : text;
        return true;
      }
    });
  });

  var vh = window.innerHeight;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      nodes.filter(function (n) { return n.el === e.target; }).forEach(run);
    });
  }, { threshold: 0.4 });
  var watched = [];
  nodes.forEach(function (n) {
    var r = n.el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) return;
    n.set(0);
    if (watched.indexOf(n.el) < 0) { watched.push(n.el); io.observe(n.el); }
  });

  function run(n) {
    var start = performance.now(), dur = 1100;
    function step(now) {
      var k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
      var ok = n.set(n.to * e, k >= 1);
      if (ok !== false && k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
}

function glow() {
  if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  document.addEventListener("pointermove", function (e) {
    var card = e.target && e.target.closest ? e.target.closest(GLOW) : null;
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  var hero = document.querySelector(".hero");
  if (hero) hero.addEventListener("pointermove", function (e) {
    var r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", (e.clientX - r.left) + "px");
    hero.style.setProperty("--my", (e.clientY - r.top) + "px");
    hero.classList.add("lit");
  }, { passive: true });
  if (hero) hero.addEventListener("pointerleave", function () { hero.classList.remove("lit"); });
}
