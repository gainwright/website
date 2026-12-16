// The hero model: the business as blocks on a plan, with the Gainwright agent in the middle.
// three.js is passed in, so the page only downloads it once the hero is near the screen.
//
// What moves, and why:
//  - On first sight the blocks drop onto the plate one by one, then the agent rises and the
//    conduits run out to each system. It shows "fitted into what you already run" in two seconds.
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
    ["Accounts", -2.3, -1.4, 1.5, 1.15, 1.1],
    ["Inbox", -2.3, 1.1, 1.3, 0.75, 1.3],
    ["CRM", 0.0, -1.75, 1.3, 0.9, 1.0],
    ["Sheets", 2.3, -1.3, 1.4, 0.6, 1.2],
    ["Calendar", 2.3, 1.2, 1.1, 0.5, 1.1],
    ["Files", 0.1, 1.75, 1.6, 0.7, 0.9]
  ];
  var blocks = [], labels = [];
  systems.forEach(function (s, i) {
    var g = new THREE.BoxGeometry(s[3], s[4], s[5]);
    var mat = matBlock.clone(); mat.transparent = true;
    var m = new THREE.Mesh(g, mat);
    m.position.set(s[1], s[4] / 2, s[2]); m.castShadow = true; m.receiveShadow = true; rig.add(m);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), matEdge));
    m.userData.i = i;
    blocks.push({ mesh: m, base: { x: s[1], z: s[2] }, found: { x: s[1] * 1.22, z: s[2] * 1.22 }, h: s[4], lift: 0, flash: 0, landed: false });
    var l = document.createElement("div"); l.className = "lbl"; l.textContent = s[0]; host.appendChild(l); labels.push(l);
  });
  var agentH = 1.7;
  var agent = new THREE.Mesh(new THREE.BoxGeometry(0.95, agentH, 0.95), matAgent);
  agent.castShadow = true; agent.position.set(0, agentH / 2, 0); rig.add(agent);
  var agentLbl = document.createElement("div"); agentLbl.className = "lbl ac"; agentLbl.textContent = "Gainwright agent"; host.appendChild(agentLbl);

  // conduits: cobalt channels on the plate from the agent to each block, run x first then z, like services on a plan
  var links = [];
  blocks.forEach(function () {
    var grp = new THREE.Group(); rig.add(grp);
    var mx = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.09), matAgent); mx.position.y = 0.03; grp.add(mx);
    var mz = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1), matAgent); mz.position.y = 0.03; grp.add(mz);
    var pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), matAgent); pad.position.y = 0.03; grp.add(pad);
    links.push({ grp: grp, mx: mx, mz: mz, pad: pad });
  });
  function layLink(L, x, z, t) {
    var sx = x > 0 ? 1 : -1, sz = z > 0 ? 1 : -1;
    var x0 = sx * 0.48, lenX = Math.max(0.001, Math.abs(x) - 0.48);
    L.mx.scale.x = lenX * t; L.mx.position.set(x0 + sx * lenX * t / 2, 0.03, 0);
    var lenZ = Math.max(0.001, Math.abs(z)), tz = Math.max(0, (t - 0.5) * 2);
    L.mz.scale.z = lenZ * tz; L.mz.position.set(x, 0.03, sz * lenZ * tz / 2);
    L.pad.position.set(x, 0.03, z); L.pad.visible = t > 0.95;
    L.grp.visible = t > 0.02;
  }

  // packets: two per conduit, one going out to the system and one coming back to the agent
  var packetGeo = new THREE.BoxGeometry(0.17, 0.13, 0.17);
  var packets = [];
  if (!reduce) blocks.forEach(function (b, i) {
    [0, 1].forEach(function (k) {
      var p = new THREE.Mesh(packetGeo, matPacket); p.visible = false; rig.add(p);
      packets.push({ mesh: p, link: i, out: k === 0, s: (i * 0.37 + k * 0.5) % 1, speed: 0.32 + (i % 3) * 0.06 });
    });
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
    rings.forEach(function (R) { R.mesh.material.color.copy(accent); });
    gridMat.color.copy(accent); gridMat.opacity = dark ? 0.16 : 0.10;
    matGround.opacity = parseFloat(css("--model-shadow") || "0.18");
    hemi.intensity = (dark ? 0.65 : 0.85) * PI; sun.intensity = (dark ? 0.7 : 0.9) * PI;
  }
  applyTheme();
  window.addEventListener("gw-theme", applyTheme);
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  // As found / As fitted
  var fitted = 1, target = 1;
  document.querySelectorAll(".seg button[data-state]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".seg button[data-state]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", "true");
      target = b.getAttribute("data-state") === "fitted" ? 1 : 0;
    });
  });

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

    fitted += (target - fitted) * (reduce ? 1 : 0.06);
    // the intro holds the agent and conduits back until the blocks are down
    var agentIn = reduce ? 1 : easeInOut(clamp01((ic - 1.05) / 0.9));
    var t = Math.min(fitted, agentIn);
    var linkT = clamp01((t - 0.15) / 0.85);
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
      layLink(links[i], x, z, linkT);
      place(labels[i], x, b.h + 0.05 + b.lift, z);
    });
    var ay = (agentH / 2) - (1 - t) * (agentH + 0.4);
    agent.position.y = ay; agent.visible = t > 0.02;
    matAgent.emissive.copy(accent).multiplyScalar(pulseOn ? 0.08 + 0.06 * Math.sin(clock * 2.4) : 0);
    place(agentLbl, 0, Math.max(0, ay + agentH / 2) + 0.32, 0);
    agentLbl.classList.toggle("on", t > 0.6);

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
