// Showcase pages: moves between screens and runs the demos. The 3D table is in table.js.
(function () {
  var screens = Array.prototype.slice.call(document.querySelectorAll(".screen"));
  var dots = Array.prototype.slice.call(document.querySelectorAll(".dots i"));
  var back = document.getElementById("back"), next = document.getElementById("next"), count = document.querySelector(".count");
  var id = document.body.getAttribute("data-id");
  var at = 0;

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
    var host = screens[at].querySelector(".table3d");
    if (host) startTable(screens[at], host);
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

  // The table: stage buttons light a seat. With no 3D (old phone, or motion turned off) the still
  // picture lights the same seat instead.
  function startTable(screen, host) {
    if (host.started) return;
    host.started = true;
    var stages = Array.prototype.slice.call(screen.querySelectorAll(".stage"));
    var seats = parseInt(host.getAttribute("data-seats"), 10);
    var rects = Array.prototype.slice.call(host.querySelectorAll(".still rect"));
    var seatFor = function (n) { return Math.round((n * seats) / stages.length) % seats; };
    var model = window.ShowTable ? window.ShowTable(host, { seats: seats, stages: stages.length, seatFor: seatFor }) : null;
    function pick(n) {
      stages.forEach(function (b, k) { b.classList.toggle("on", k === n); b.setAttribute("aria-selected", k === n ? "true" : "false"); });
      rects.forEach(function (r, k) { var lit = false; for (var j = 0; j <= n; j++) if (seatFor(j) === k) lit = true; r.classList.toggle("lit", lit); });
      if (model) model.setStage(n);
    }
    stages.forEach(function (b, n) { b.addEventListener("click", function () { pick(n); }); });
    pick(0);
  }

  // Demos. Every one sends what the visitor gave to our server, which holds the instructions.
  function ask(payload) {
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
    var box = demo.querySelector("textarea"), go = demo.querySelector(".go");
    go.addEventListener("click", function () {
      if (!box.value.trim()) { box.focus(); return; }
      run(demo, go, { demo: "boardroom", text: box.value }, "The chair is reading your recommendation…");
    });
  });

  document.querySelectorAll('[data-demo="healthcheck"]').forEach(function (demo) {
    demo.addEventListener("submit", function (e) {
      e.preventDefault();
      var groups = demo.querySelectorAll("fieldset"), answers = [], missing = null;
      groups.forEach(function (g) { var c = g.querySelector("input:checked"); if (c) answers.push(parseInt(c.value, 10)); else if (!missing) missing = g; });
      if (missing) { missing.scrollIntoView({ behavior: "smooth", block: "center" }); missing.querySelector("input").focus(); return; }
      run(demo, demo.querySelector(".go"), { demo: "healthcheck", answers: answers }, "Writing your readout…");
    });
  });

  document.querySelectorAll('[data-demo="chat"]').forEach(function (demo) {
    var msgs = demo.querySelector(".msgs"), form = demo.querySelector(".ask"), input = form.querySelector("input"), send = form.querySelector(".go"), wa = demo.querySelector(".wa");
    var history = [], asked = [];
    function add(who, text) { var m = document.createElement("div"); m.className = "msg " + who; write(m, text); msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; return m; }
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
