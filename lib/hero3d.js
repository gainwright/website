// The hero model: the business as blocks on a plan, before and after Claude.
//  - As found: "you" stand in the middle and walk every job to every system yourself.
//  - As fitted: you step to the front and deal only with Claude, which deals with everything else.
// three.js is passed in, so the page only downloads it once the hero is near the screen.
//
// What moves, and why:
//  - On first sight the blocks drop onto the plate one by one and the model plays as found for a few
//    seconds. Then you step out, the agent rises in your place and the conduits run out to each system.
//  - Small packets run along the conduits, and a block flashes when one arrives: the agent at work.
//  - A ring pulses out from the agent across the plan.
//  - The camera leans a little toward the pointer, a block lifts when you point at it, and the
//    model turns a little further as the hero scrolls away.
// With reduced motion the model is drawn as fitted, with no intro, packets, rings or lean.

export function initHero(THREE, host, opts) {
  var root = document.documentElement;
  var reduce = opts.reduce;
  var isDark = opts.isDark;
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }

  var small = window.matchMedia && window.matchMedia("(max-width: 700px)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  host.setAttribute("data-ready", "true");

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(20, 4 / 3, 0.1, 100);
  var CAM = { x: 11.5, y: 9.2, z: 11.5 };
  camera.position.set(CAM.x, CAM.y, CAM.z);
  camera.lookAt(0, 0.35, 0);
  var rig = new THREE.Group();
  scene.add(rig);

  // Lights are in physical units since three r155, so these are the old values times pi.
  var PI = Math.PI;
  var hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.85 * PI);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffffff, 0.9 * PI);
  sun.position.set(6, 10, 4);
  sun.castShadow = true;
  var sm = small ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.camera.left = -7; sun.shadow.camera.right = 7; sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 30;
  // The model turns under a fixed light, so every face meets it at a changing angle. A bias along the
  // face's normal keeps a lit face from shadowing itself in bands that crawl as it turns.
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun);

  var matGround = new THREE.ShadowMaterial({ opacity: 0.18 });
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), matGround);
  // The shadow layer sits a hair above the plate's top and writes no depth. Level with it, the two
  // surfaces took turns being drawn as the model turned, and the shadows on the plate flickered.
  matGround.depthWrite = false; matGround.polygonOffset = true; matGround.polygonOffsetFactor = -2; matGround.polygonOffsetUnits = -2;
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.004; ground.receiveShadow = true; rig.add(ground);
  var plateGeo = new THREE.BoxGeometry(7.2, 0.12, 5.6);
  var plate = new THREE.Mesh(plateGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
  plate.position.y = -0.06; plate.receiveShadow = true; rig.add(plate);
  var matPlateEdge = new THREE.LineBasicMaterial({ color: 0x1d2124, transparent: true, opacity: 0.5 });
  plate.add(new THREE.LineSegments(new THREE.EdgesGeometry(plateGeo), matPlateEdge));

  // faint plan grid drawn on the plate as thin lines
  var gridMat = new THREE.LineBasicMaterial({ color: 0x1f4fd1, transparent: true, opacity: 0.10 });
  (function () {
    var pts = [];
    for (var x = -3.2; x <= 3.2001; x += 0.8) pts.push(new THREE.Vector3(x, 0.002, -2.8), new THREE.Vector3(x, 0.002, 2.8));
    for (var z = -2.4; z <= 2.4001; z += 0.8) pts.push(new THREE.Vector3(-3.6, 0.002, z), new THREE.Vector3(3.6, 0.002, z));
    rig.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
  })();

  var matBlock = new THREE.MeshLambertMaterial({ color: 0xffffff });
  var matAgent = new THREE.MeshLambertMaterial({ color: 0x1f4fd1 });
  var matEdge = new THREE.LineBasicMaterial({ color: 0x1d2124, transparent: true, opacity: 0.35 });
  var matPacket = new THREE.MeshBasicMaterial({ color: 0x1f4fd1 });
  var accent = new THREE.Color(0x1f4fd1);

  // systems: name, x, z, w, h, d
  var systems = [
    // the front of the plate is kept clear: that is where "you" stand as fitted
    ["Accounts", -2.35, -0.95, 1.4, 1.15, 1.1],
    ["Inbox", -2.35, 1.35, 1.3, 0.75, 1.2],
    ["CRM", -0.78, -1.85, 1.2, 0.9, 1.0],
    ["Files", 0.78, -1.85, 1.2, 0.7, 1.0],
    ["Sheets", 2.35, -0.95, 1.4, 0.6, 1.1],
    ["Calendar", 2.35, 1.35, 1.1, 0.5, 1.1]
  ];
  var blocks = [], labels = [];
  systems.forEach(function (s, i) {
    var g = new THREE.BoxGeometry(s[3], s[4], s[5]);
    var mat = matBlock.clone(); mat.transparent = true;
    var m = new THREE.Mesh(g, mat);
    m.position.set(s[1], s[4] / 2, s[2]); m.castShadow = true; m.receiveShadow = true; rig.add(m);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), matEdge));
    m.userData.i = i;
    blocks.push({ mesh: m, base: { x: s[1], z: s[2] }, found: { x: s[1] * 1.22, z: s[2] * 1.22 }, h: s[4], d: s[5], lift: 0, flash: 0, landed: false });
    var l = document.createElement("div"); l.className = "lbl"; l.textContent = s[0]; host.appendChild(l); labels.push(l);
  });
  var agentH = 1.7;
  var agent = new THREE.Mesh(new THREE.BoxGeometry(0.95, agentH, 0.95), matAgent);
  agent.castShadow = true; agent.position.set(0, agentH / 2, 0); rig.add(agent);
  var agentLbl = document.createElement("div"); agentLbl.className = "lbl ac"; agentLbl.textContent = "Claude"; host.appendChild(agentLbl);

  // conduits: cobalt channels on the plate from the agent to each block, run x first then z, like services on a plan
  // and the same routes in ink, from you to each block, for the business as found
  var matHand = new THREE.MeshLambertMaterial({ color: 0x8a9298 });
  function makeLink(mat) {
    var grp = new THREE.Group(); rig.add(grp);
    var mx = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.09), mat); mx.position.y = 0.03; grp.add(mx);
    var mz = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1), mat); mz.position.y = 0.03; grp.add(mz);
    var pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), mat); pad.position.y = 0.03; grp.add(pad);
    return { grp: grp, mx: mx, mz: mz, pad: pad };
  }
  var links = blocks.map(function () { return makeLink(matAgent); });
  var handLinks = blocks.map(function () { return makeLink(matHand); });
  // from: how far out from the middle the run starts (the agent's face, or the middle itself)
  function layLink(L, x, z, t, from) {
    var sx = x > 0 ? 1 : -1, sz = z > 0 ? 1 : -1;
    var x0 = sx * from, lenX = Math.max(0.001, Math.abs(x) - from);
    L.mx.scale.x = Math.max(0.001, lenX * t); L.mx.position.set(x0 + sx * lenX * t / 2, 0.03, 0);
    var lenZ = Math.max(0.001, Math.abs(z)), tz = Math.max(0, (t - 0.5) * 2);
    L.mz.scale.z = Math.max(0.001, lenZ * tz); L.mz.position.set(x, 0.03, sz * lenZ * tz / 2);
    L.pad.position.set(x, 0.03, z); L.pad.visible = t > 0.95;
    L.grp.visible = t > 0.02;
  }

  // you: a plain scale figure, the sort an architect stands on a model
  var FRONT = 2.05, WALK = 2.7;
  var matYou = new THREE.MeshLambertMaterial({ color: 0x2b3136 });
  var you = new THREE.Group(); rig.add(you);
  function limb(radius, len, x, y) {
    // hung from its top, so it swings from the hip or the shoulder
    var g = new THREE.Group(); g.position.set(x, y, 0);
    var m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 4, 12), matYou);
    m.position.y = -(len / 2 + radius * 0.6); m.castShadow = true; g.add(m); you.add(g); return g;
  }
  var legL = limb(0.068, 0.42, -0.085, 0.54), legR = limb(0.068, 0.42, 0.085, 0.54);
  var armL = limb(0.048, 0.32, -0.225, 0.98), armR = limb(0.048, 0.32, 0.225, 0.98);
  var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 20), matYou);
  torso.position.y = 0.77; torso.scale.set(1.15, 1, 0.75); torso.castShadow = true; you.add(torso);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 18), matYou);
  head.position.y = 1.24; head.castShadow = true; you.add(head);
  var parcel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.2), matBlock.clone());
  parcel.position.set(0, 0.76, 0.32); parcel.castShadow = true; you.add(parcel);
  parcel.add(new THREE.LineSegments(new THREE.EdgesGeometry(parcel.geometry), matEdge));
  var youLbl = document.createElement("div"); youLbl.className = "lbl you"; youLbl.textContent = "You"; host.appendChild(youLbl);

  // where you are, the points still to walk to, and which system is next on the round
  var me = { x: 0, z: 0, face: 0, stride: 0, wait: 0, route: [], next: 0, home: false };
  var ROUND = [1, 4, 2, 5, 0, 3];
  function roundTrip() {
    var i = ROUND[me.next++ % ROUND.length], b = blocks[i];
    var stop = (b.found.z > 0 ? 1 : -1) * (Math.abs(b.found.z) - b.d / 2 - 0.26);
    me.route = [[b.found.x, 0], [b.found.x, stop, i], [b.found.x, 0], [0, 0]];
  }
  function walkHome() {
    me.route = me.z > 0.01 && Math.abs(me.x) < 0.01 ? [] : [[me.x, 0], [0, 0]];
    me.route.push([0, FRONT]);
  }
  function stepYou(dt, toFitted, free) {
    if (reduce) { me.x = 0; me.z = toFitted ? FRONT : 0; me.face = toFitted ? Math.PI : 0; return false; }
    if (toFitted && !me.home) { me.home = true; me.wait = 0; walkHome(); }
    if (!toFitted && me.home && free) { me.home = false; me.route = [[0, 0]]; }
    if (!me.home && !me.route.length && free) roundTrip();
    if (me.wait > 0) { me.wait -= dt; return false; }
    var left = dt * WALK * (me.home ? 1.5 : 1), moved = false;
    while (left > 0 && me.route.length) {
      var p = me.route[0], dx = p[0] - me.x, dz = p[1] - me.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.001) { me.want = Math.atan2(dx, dz); moved = true; }
      if (d > left) { me.x += dx / d * left; me.z += dz / d * left; me.stride += left; break; }
      me.x = p[0]; me.z = p[1]; me.stride += d; left -= d; me.route.shift();
      if (p.length > 2) { blocks[p[2]].flash = 1; me.wait = 0.3; break; }
    }
    if (me.home && !me.route.length) me.want = Math.PI;
    var turn = (me.want || 0) - me.face;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    me.face += turn * Math.min(1, dt * 14);
    return moved;
  }
  var youLink = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1), matAgent); youLink.position.y = 0.03; rig.add(youLink);

  // packets: two per conduit, one going out to the system and one coming back to the agent
  var packetGeo = new THREE.BoxGeometry(0.17, 0.13, 0.17);
  var packets = [];
  if (!reduce) blocks.forEach(function (b, i) {
    [0, 1].forEach(function (k) {
      var p = new THREE.Mesh(packetGeo, matPacket); p.visible = false; rig.add(p);
      packets.push({ mesh: p, link: i, out: k === 0, s: (i * 0.37 + k * 0.5) % 1, speed: 0.32 + (i % 3) * 0.06 });
    });
  });
  // and two between you and the agent: what you ask for, and what comes back
  var youPackets = [];
  if (!reduce) [true, false].forEach(function (out, k) {
    var p = new THREE.Mesh(packetGeo, matPacket); p.visible = false; rig.add(p);
    youPackets.push({ mesh: p, out: out, s: k * 0.5 });
  });
  function along(x, z, s, out) {
    // position at fraction s of the path agent -> block, or back again
    var u = out ? s : 1 - s;
    var sx = x > 0 ? 1 : -1, lenX = Math.max(0, Math.abs(x) - 0.48), lenZ = Math.abs(z), tot = lenX + lenZ;
    var d = u * tot;
    if (d <= lenX) return [sx * (0.48 + d), 0];
    return [x, (z > 0 ? 1 : -1) * (d - lenX)];
  }

  // rings that pulse out from the agent across the plan
  var rings = [];
  if (!reduce) for (var r = 0; r < 2; r++) {
    var rm = new THREE.MeshBasicMaterial({ color: 0x1f4fd1, transparent: true, opacity: 0, depthWrite: false });
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 64), rm);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; rig.add(ring);
    rings.push({ mesh: ring, phase: r * 0.5 });
  }

  // theme colours
  function hex(v) { return new THREE.Color(v); }
  function applyTheme() {
    var dark = isDark();
    var blockC = hex(css("--model-block") || "#f7f8f9"), edgeC = dark ? 0xeaf1ff : 0x1d2124;
    accent.copy(hex(css("--accent") || "#1f4fd1"));
    blocks.forEach(function (b) { b.mesh.material.color.copy(blockC); });
    plate.material.color.copy(hex(dark ? "#0f2d66" : "#ffffff"));
    matEdge.color.setHex(edgeC); matEdge.opacity = dark ? 0.45 : 0.35;
    matPlateEdge.color.setHex(edgeC); matPlateEdge.opacity = dark ? 0.5 : 0.45;
    matAgent.color.copy(accent); matPacket.color.copy(dark ? hex("#ffffff") : accent);
    matHand.color.copy(hex(dark ? "#8fa9dc" : "#8a9298")); matYou.color.copy(hex(dark ? "#ffffff" : "#2b3136"));
    parcel.material.color.copy(blockC);
    rings.forEach(function (R) { R.mesh.material.color.copy(accent); });
    gridMat.color.copy(accent); gridMat.opacity = dark ? 0.16 : 0.10;
    matGround.opacity = parseFloat(css("--model-shadow") || "0.18");
    hemi.intensity = (dark ? 0.65 : 0.85) * PI; sun.intensity = (dark ? 0.7 : 0.9) * PI;
  }
  applyTheme();
  window.addEventListener("gw-theme", applyTheme);
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  // As found / As fitted. It opens as found and moves on by itself, unless someone has chosen.
  var FOUND_FOR = 6;
  var fitted = reduce ? 1 : 0, target = fitted, chosen = reduce;
  var stateBtns = document.querySelectorAll(".seg button[data-state]"), figure = host.closest(".hero-fig");
  function setState(state) {
    stateBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-state") === state ? "true" : "false"); });
    if (figure) figure.setAttribute("data-shows", state);
    target = state === "fitted" ? 1 : 0;
  }
  stateBtns.forEach(function (b) {
    b.addEventListener("click", function () { chosen = true; setState(b.getAttribute("data-state")); });
  });
  setState(target ? "fitted" : "found");

  // spin and drag
  var spin = !reduce, spinBtn = document.getElementById("spinBtn");
  function spinLabel() { spinBtn.setAttribute("aria-pressed", spin ? "true" : "false"); spinBtn.querySelector("span").textContent = spin ? "Turning · drag to look" : "Paused · drag to look"; }
  spinLabel();
  spinBtn.addEventListener("click", function () { spin = !spin; spinLabel(); });
  var rotY = -0.35, rotTargetY = -0.35, dragging = false, lastX = 0;
  var cv = renderer.domElement;
  cv.addEventListener("pointerdown", function (e) { dragging = true; lastX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", function (e) { if (!dragging) return; var dx = e.clientX - lastX; lastX = e.clientX; rotTargetY += dx * 0.008; rotY = rotTargetY; });
  function endDrag() { dragging = false; }
  cv.addEventListener("pointerup", endDrag); cv.addEventListener("pointercancel", endDrag);

  // lean toward the pointer, and lift the block under it
  var lean = { x: 0, y: 0 }, leanT = { x: 0, y: 0 }, hovered = -1;
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pointerIn = false;
  var hero = host.closest(".hero") || host;
  if (fine && !reduce) {
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      leanT.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      leanT.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      var c = cv.getBoundingClientRect();
      ndc.set(((e.clientX - c.left) / c.width) * 2 - 1, -((e.clientY - c.top) / c.height) * 2 + 1);
      pointerIn = e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom;
    });
    hero.addEventListener("pointerleave", function () { leanT.x = 0; leanT.y = 0; pointerIn = false; });
  }

  // how far the hero has scrolled away, 0 to 1
  var scrollAway = 0;
  function onScroll() { var r = hero.getBoundingClientRect(); scrollAway = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height))); }
  if (!reduce) { window.addEventListener("scroll", onScroll, { passive: true }); onScroll(); }

  function resize() { var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  resize(); window.addEventListener("resize", resize);
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(host);

  var v = new THREE.Vector3();
  function place(label, x, y, z) {
    v.set(x, y, z); rig.localToWorld(v); v.project(camera);
    label.style.transform = "translate(" + ((v.x * 0.5 + 0.5) * host.clientWidth) + "px," + ((-v.y * 0.5 + 0.5) * host.clientHeight - 6) + "px) translate(-50%,-100%)";
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeOutBack(x) { var c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function easeInOut(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  var visible = false, introClock = reduce ? 99 : -1;
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; if (visible && introClock < 0) introClock = 0; }); }).observe(host);
  else { visible = true; introClock = 0; }

  var last = performance.now(), clock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    clock += dt;
    if (introClock >= 0) introClock += dt;
    var ic = Math.max(0, introClock);

    if (spin && !dragging) rotTargetY += dt * 0.10;
    rotY += (rotTargetY - rotY) * 0.12;
    rig.rotation.y = rotY + scrollAway * 0.7;

    lean.x += (leanT.x - lean.x) * 0.05; lean.y += (leanT.y - lean.y) * 0.05;
    camera.position.set(CAM.x + lean.x * 0.9, CAM.y - lean.y * 0.7 - scrollAway * 1.5, CAM.z - lean.x * 0.9);
    camera.lookAt(0, 0.35, 0);

    // pick the block under the pointer
    var want = -1;
    if (pointerIn && !dragging && ic > 2.2) {
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(blocks.map(function (b) { return b.mesh; }), false)[0];
      if (hit) want = hit.object.userData.i;
    }
    if (want !== hovered) {
      if (hovered > -1) labels[hovered].classList.remove("ac");
      if (want > -1) labels[want].classList.add("ac");
      hovered = want;
    }

    if (!chosen && ic > FOUND_FOR) { chosen = true; setState("fitted"); }
    // you only set off once the blocks are down and the agent is out of the way
    var walking = stepYou(dt, target === 1, ic > 1.7 && fitted < 0.08);
    // and the agent only rises once you have stepped out of the middle
    if (reduce) fitted = target;
    else if (target === 0 || me.z > 0.95) fitted += (target - fitted) * 0.06;
    var t = fitted;
    // the ink lines draw back in before the cobalt ones run out
    var handT = (reduce ? 1 : easeInOut(clamp01((ic - 1.0) / 0.7))) * (1 - clamp01(t / 0.35));
    var linkT = clamp01((t - 0.4) / 0.58);
    var pulseOn = !reduce && linkT > 0.99;

    blocks.forEach(function (b, i) {
      var x = b.found.x + (b.base.x - b.found.x) * fitted, z = b.found.z + (b.base.z - b.found.z) * fitted;
      var drop = reduce ? 1 : clamp01((ic - 0.1 - i * 0.12) / 0.65);
      var e = easeOutBack(drop);
      b.lift += ((hovered === i ? 0.22 : 0) - b.lift) * 0.15;
      b.mesh.position.set(x, b.h / 2 + (1 - e) * 3.2 + b.lift, z);
      b.mesh.material.opacity = Math.min(1, drop * 2.5);
      b.mesh.material.transparent = b.mesh.material.opacity < 1;
      b.flash *= Math.pow(0.04, dt);
      b.mesh.material.emissive.copy(accent).multiplyScalar(b.flash * 0.45 + (hovered === i ? 0.12 : 0));
      if (!b.landed && drop >= 1) { b.landed = true; labels[i].classList.add("on"); }
      layLink(links[i], x, z, linkT, 0.48);
      layLink(handLinks[i], x, z, handT, 0);
      place(labels[i], x, b.h + 0.05 + b.lift, z);
    });
    var ay = (agentH / 2) - (1 - t) * (agentH + 0.4);
    agent.position.y = ay; agent.visible = t > 0.02;
    matAgent.emissive.copy(accent).multiplyScalar(pulseOn ? 0.08 + 0.06 * Math.sin(clock * 2.4) : 0);
    place(agentLbl, 0, Math.max(0, ay + agentH / 2) + 0.32, 0);
    agentLbl.classList.toggle("on", t > 0.6);

    var arrive = reduce ? 1 : easeInOut(clamp01((ic - 0.75) / 0.5));
    var swing = walking ? Math.sin(me.stride * 5.2) * 0.62 : 0, carrying = target === 0 && !reduce;
    you.visible = arrive > 0.01; you.scale.setScalar(Math.max(0.001, arrive));
    you.position.set(me.x, 0.03 + (walking ? Math.abs(Math.cos(me.stride * 5.2)) * 0.035 : 0), me.z); you.rotation.y = me.face;
    legL.rotation.x += (swing - legL.rotation.x) * 0.35; legR.rotation.x += (-swing - legR.rotation.x) * 0.35;
    armL.rotation.x += ((carrying ? -1.05 : -swing * 0.8) - armL.rotation.x) * 0.25;
    armR.rotation.x += ((carrying ? -1.05 : me.home && !walking ? -0.95 : swing * 0.8) - armR.rotation.x) * 0.25;
    parcel.visible = carrying;
    place(youLbl, me.x, 1.42, me.z);
    youLbl.classList.toggle("on", arrive > 0.9);
    var runLen = (FRONT - 0.3 - 0.48) * linkT;
    youLink.visible = linkT > 0.02; youLink.scale.z = Math.max(0.001, runLen); youLink.position.z = 0.48 + runLen / 2;
    youPackets.forEach(function (P) {
      P.mesh.visible = pulseOn;
      if (!pulseOn) return;
      P.s = (P.s + dt * 0.55) % 1;
      P.mesh.position.set(0, 0.1, 0.48 + (FRONT - 0.3 - 0.48) * (P.out ? 1 - P.s : P.s));
    });

    packets.forEach(function (P) {
      P.mesh.visible = pulseOn;
      if (!pulseOn) return;
      var b = blocks[P.link];
      P.s += dt * P.speed;
      if (P.s >= 1) { P.s -= 1; if (P.out) b.flash = 1; }
      var xz = along(b.mesh.position.x, b.mesh.position.z, P.s, P.out);
      P.mesh.position.set(xz[0], 0.1, xz[1]);
    });
    rings.forEach(function (R) {
      R.mesh.visible = pulseOn;
      if (!pulseOn) return;
      var k = ((clock / 3.2) + R.phase) % 1;
      R.mesh.scale.setScalar(1 + k * 4.2);
      R.mesh.material.opacity = 0.45 * (1 - k) * (1 - k);
    });

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
