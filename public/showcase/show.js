// Showcase pages: moves between screens and runs the demos. The 3D table is in table.js.
(function () {
  var screens = Array.prototype.slice.call(document.querySelectorAll(".screen"));
  var dots = Array.prototype.slice.call(document.querySelectorAll(".dots i"));
  var back = document.getElementById("back"), next = document.getElementById("next"), count = document.querySelector(".count");
  var id = document.body.getAttribute("data-id");
  var at = 0;

  // Tells our server how the page is used: opened, screens reached, demos tried. Nothing the visitor
  // types is sent and nothing is kept on their device. Opening the page once with ?me=1 marks this
  // device as ours, and it is not counted from then on; nor is a browser driven by a test.
  var mine = false;
  try {
    if (/[?&]me=1/.test(location.search)) localStorage.setItem("gw_show_mine", "1");
    if (/[?&]me=0/.test(location.search)) localStorage.removeItem("gw_show_mine");
    mine = localStorage.getItem("gw_show_mine") === "1";
  } catch (e) {}
  var told = {};
  function tell(event, once) {
    if (mine || navigator.webdriver) return;
    if (once) { if (told[once]) return; told[once] = true; }
    try { fetch("/api/show/" + id + "/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event), keepalive: true }).catch(function () {}); } catch (e) {}
  }
  tell({ type: "open" }, "open");
  document.addEventListener("showcase:screen", function (e) { if (e.detail.index > 0) tell({ type: "screen", screen: e.detail.index + 1 }, "s" + e.detail.index); });
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var cta = t.closest(".ctas a"); if (cta) tell({ type: "press", label: cta.textContent.trim().slice(0, 60) });
    var screen = t.closest(".screen"); if (!screen) return;
    var kind = screen.getAttribute("data-kind");
    if (t.closest(".stage") && (kind === "scheme3d" || kind === "table3d")) tell({ type: "try", demo: kind }, "try-" + kind + screens.indexOf(screen));
    if (t.closest(".node")) tell({ type: "try", demo: "wheel" }, "wheel" + screens.indexOf(screen));
  });

  function show(i, quiet) {
    at = Math.max(0, Math.min(screens.length - 1, i));
    screens.forEach(function (s, n) { s.classList.toggle("on", n === at); });
    dots.forEach(function (d, n) { d.classList.toggle("on", n === at); });
    // The page takes the colours of the screen that is showing.
    document.body.style.cssText = screens[at].style.cssText;
    count.textContent = (at + 1) + " of " + screens.length;
    back.disabled = at === 0;
    next.style.visibility = at === screens.length - 1 ? "hidden" : "visible";
    if (!quiet) { history.replaceState(null, "", "#" + (at + 1)); window.scrollTo(0, 0); }
    var host = screens[at].querySelector(".model");
    if (host) startModel(screens[at], host);
    document.dispatchEvent(new CustomEvent("showcase:screen", { detail: { index: at } }));
  }
  back.addEventListener("click", function () { show(at - 1); });
  next.addEventListener("click", function () { show(at + 1); });
  document.addEventListener("keydown", function (e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
    if (e.key === "ArrowRight") show(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
  });
  window.addEventListener("hashchange", function () { show((parseInt(location.hash.slice(1), 10) || 1) - 1, true); });

  // The 3D models: stage buttons light a seat at the table, or fill homes on the estate. With no 3D
  // (old phone, or motion turned off) the still picture is lit the same way instead.
  function sellOrder(n) {
    // Homes fill in a scattered order, the same every time: step round by a number that shares no factor with n.
    var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
    var step = [7, 5, 11, 13, 3, 1].filter(function (k) { return gcd(k, n) === 1; })[0];
    var order = []; for (var i = 0; i < n; i++) order.push((i * step + 2) % n);
    return order;
  }
  function startModel(screen, host) {
    if (host.started) return;
    host.started = true;
    var stages = Array.prototype.slice.call(screen.querySelectorAll(".stage"));
    var marks = Array.prototype.slice.call(host.querySelectorAll(".still rect, .still path"));
    var isLit, model;
    if (host.classList.contains("scheme3d")) {
      var homes = parseInt(host.getAttribute("data-homes"), 10), order = sellOrder(homes);
      var sold = stages.map(function (b) { return Math.round(parseFloat(b.getAttribute("data-sold")) * homes); });
      isLit = function (k, n) { return order.indexOf(k) < sold[n]; };
      model = window.ShowScheme ? window.ShowScheme(host, { homes: homes, order: order, sold: sold }) : null;
    } else {
      var seats = parseInt(host.getAttribute("data-seats"), 10);
      var seatFor = function (n) { return Math.round((n * seats) / stages.length) % seats; };
      isLit = function (k, n) { for (var j = 0; j <= n; j++) if (seatFor(j) === k) return true; return false; };
      model = window.ShowTable ? window.ShowTable(host, { seats: seats, stages: stages.length, seatFor: seatFor }) : null;
    }
    function pick(n) {
      stages.forEach(function (b, k) { b.classList.toggle("on", k === n); b.setAttribute("aria-selected", k === n ? "true" : "false"); });
      marks.forEach(function (r, k) { r.classList.toggle("lit", isLit(k, n)); });
      if (model) model.setStage(n);
    }
    stages.forEach(function (b, n) { b.addEventListener("click", function () { pick(n); }); });
    pick(0);
  }

  // Demos. Every one sends what the visitor gave to our server, which holds the instructions.
  function ask(payload) {
    tell({ type: "try", demo: payload.demo });
    return fetch("/api/show/" + id + "/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.text) || "Something went wrong. Please try again."; })
      .catch(function () { return "Something went wrong. Please try again."; });
  }
  function write(el, text) {
    el.textContent = "";
    String(text).split(/\n{2,}/).forEach(function (para) {
      if (!para.trim()) return;
      var p = document.createElement("p");
      p.textContent = para.trim();
      el.appendChild(p);
    });
  }
  function run(demo, button, payload, waiting) {
    var out = demo.querySelector(".reply");
    out.hidden = false; out.classList.add("wait"); write(out, waiting); out.scrollIntoView({ behavior: "smooth", block: "nearest" });
    button.disabled = true;
    return ask(payload).then(function (text) { out.classList.remove("wait"); write(out, text); button.disabled = false; out.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
  }

  document.querySelectorAll('[data-demo="boardroom"]').forEach(function (demo) {
    var box = demo.querySelector("textarea"), go = demo.querySelector(".go"), err = demo.querySelector(".err");
    box.addEventListener("input", function () { err.hidden = true; });
    go.addEventListener("click", function () {
      if (!box.value.trim()) { err.textContent = "Write a sentence or two first, then put it to the chair."; err.hidden = false; box.focus(); return; }
      err.hidden = true;
      demo.classList.remove("spoken"); demo.classList.add("thinking");
      run(demo, go, { demo: "boardroom", text: box.value }, "The chair is reading your recommendation…").then(function () { demo.classList.remove("thinking"); demo.classList.add("spoken"); });
    });
  });

  // The health check: counts answers as they are given, says plainly when some are missing, and
  // draws a score and a bar for each question beside the written readout.
  document.querySelectorAll('[data-demo="healthcheck"]').forEach(function (demo) {
    var groups = Array.prototype.slice.call(demo.querySelectorAll("fieldset"));
    var progress = demo.querySelector(".progress"), err = demo.querySelector(".err"), score = demo.querySelector(".score"), go = demo.querySelector(".go");
    var chosen = function (g) { var c = g.querySelector("input:checked"); return c ? parseInt(c.value, 10) : -1; };
    function count() {
      var done = groups.filter(function (g) { return chosen(g) >= 0; }).length;
      progress.textContent = done + " of " + groups.length + " answered";
      groups.forEach(function (g) { if (chosen(g) >= 0) g.classList.remove("missing"); });
      if (done === groups.length) err.hidden = true;
      return done;
    }
    demo.addEventListener("change", count);
    function draw(answers) {
      var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
      var strength = answers.map(function (a, i) { return 1 - a / (groups[i].querySelectorAll("input").length - 1); });
      var total = Math.round((strength.reduce(function (x, y) { return x + y; }, 0) / strength.length) * 100);
      var level = function (v) { return v >= 0.99 ? "good" : v >= 0.5 ? "ok" : "weak"; };
      score.textContent = "";
      var dial = el("div", "dial " + level(total / 100));
      dial.style.setProperty("--pct", total);
      dial.appendChild(el("b", "", String(total)));
      dial.appendChild(el("span", "", "out of 100"));
      var bars = el("div", "bars");
      strength.forEach(function (v, i) {
        var row = el("div", "hbar " + level(v));
        row.appendChild(el("span", "", groups[i].getAttribute("data-short")));
        var track = el("i"); var fill = el("u"); fill.style.width = Math.max(8, Math.round(v * 100)) + "%"; track.appendChild(fill);
        row.appendChild(track);
        bars.appendChild(row);
      });
      score.appendChild(dial); score.appendChild(bars);
      score.hidden = false;
    }
    demo.addEventListener("submit", function (e) {
      e.preventDefault();
      var missing = groups.filter(function (g) { return chosen(g) < 0; });
      if (missing.length) {
        missing.forEach(function (g) { g.classList.add("missing"); });
        err.textContent = missing.length === 1 ? "One question still needs an answer. It is marked above." : missing.length + " questions still need an answer. They are marked above.";
        err.hidden = false;
        missing[0].scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      var answers = groups.map(chosen);
      draw(answers);
      run(demo, go, { demo: "healthcheck", answers: answers }, "Writing your readout…");
    });
    count();
  });

  // A wheel of cards: pick a node to show its card. It turns by itself until someone picks one.
  document.querySelectorAll(".wheel").forEach(function (wheel) {
    var nodes = Array.prototype.slice.call(wheel.querySelectorAll(".node")), panes = Array.prototype.slice.call(wheel.querySelectorAll(".pane"));
    var at = 0, timer = null;
    function pick(i) {
      at = i;
      nodes.forEach(function (n, k) { n.classList.toggle("on", k === i); n.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      panes.forEach(function (p, k) { p.classList.toggle("on", k === i); });
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    nodes.forEach(function (n, i) { n.addEventListener("click", function () { stop(); pick(i); }); });
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.addEventListener("showcase:screen", function () {
      stop();
      if (!still && wheel.closest(".screen").classList.contains("on") && !wheel.touched) timer = setInterval(function () { pick((at + 1) % nodes.length); }, 3200);
    });
    wheel.addEventListener("pointerdown", function () { wheel.touched = true; });
  });

  document.querySelectorAll('[data-demo="chat"]').forEach(function (demo) {
    var msgs = demo.querySelector(".msgs"), form = demo.querySelector(".ask"), input = form.querySelector("input"), send = form.querySelector(".go"), wa = demo.querySelector(".wa");
    var history = [], asked = [];
    var face = demo.querySelector(".chathead .bot");
    // The assistant's messages carry its face; the visitor's do not.
    function add(who, text) {
      var m = document.createElement("div"); m.className = "msg " + who; write(m, text);
      if (who.indexOf("them") === 0) {
        var row = document.createElement("div"); row.className = "row";
        var small = face.cloneNode(true); small.setAttribute("class", "bot sm");
        row.appendChild(small); row.appendChild(m); msgs.appendChild(row);
      } else msgs.appendChild(m);
      msgs.scrollTop = msgs.scrollHeight; return m;
    }
    function say(text) {
      text = text.trim();
      if (!text || send.disabled) return;
      add("you", text); history.push({ role: "user", text: text }); asked.push(text);
      input.value = ""; send.disabled = true;
      var wait = add("them wait", "Typing…");
      ask({ demo: "chat", messages: history.slice(-8) }).then(function (reply) {
        wait.classList.remove("wait"); write(wait, reply); history.push({ role: "assistant", text: reply });
        send.disabled = false; demo.classList.add("asked");
        // WhatsApp opens with what was asked already written, so nobody has to explain twice.
        var summary = "Hi, I've been on the " + demo.getAttribute("data-brand") + " website. I asked: " + asked.slice(-3).map(function (q) { return "“" + q + "”"; }).join(", ") + ". Could we talk?";
        wa.href = "https://wa.me/" + demo.getAttribute("data-wa") + "?text=" + encodeURIComponent(summary);
        msgs.scrollTop = msgs.scrollHeight;
      });
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); say(input.value); });
    demo.querySelectorAll(".chip").forEach(function (c) { c.addEventListener("click", function () { say(c.textContent); }); });
  });

  show((parseInt(location.hash.slice(1), 10) || 1) - 1, true);
})();
