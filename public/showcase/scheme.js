// The 3D estate on a showcase page: a small scheme of homes on a plate. Each stage sells more of
// them; a sold home lifts a little and takes the accent colour, the newest ones brightest.
// Needs THREE (vendor/three.min.js). Returns nothing, and leaves the still picture in place, when
// WebGL is missing or the visitor has asked for less motion.
window.ShowScheme = function (host, opts) {
  if (typeof THREE === "undefined") return null;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }

  var css = getComputedStyle(host.closest(".screen") || document.body);
  var col = function (name, fallback) { return new THREE.Color((css.getPropertyValue(name) || fallback).trim() || fallback); };
  var paper = col("--paper", "#f3f1ec"), ink = col("--ink", "#1b1f3a"), accent = col("--accent", "#a13a63");
  var unsold = paper.clone().lerp(ink, 0.07), soldCol = paper.clone().lerp(accent, 0.5), roofUnsold = paper.clone().lerp(ink, 0.16);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  host.classList.add("live");

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(26, 4 / 3, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, paper.getHex(), 0.92));
  var sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(5, 9, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -7; sun.shadow.camera.right = 7; sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  scene.add(sun);

  var rig = new THREE.Group(); scene.add(rig);
  var line = new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.5 });
  var edged = function (mesh) { mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), line)); return mesh; };

  // Same rows and columns as the still picture (schemeGrid in lib/showcase/page.ts).
  var rows = opts.homes <= 10 ? 2 : opts.homes <= 24 ? 3 : 4, cols = Math.ceil(opts.homes / rows);
  var GAPX = 1.05, GAPZ = 1.5, W = cols * GAPX + 0.9, D = rows * GAPZ + 0.6;
  var plate = edged(new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), new THREE.MeshLambertMaterial({ color: paper.clone().lerp(ink, 0.03) })));
  plate.position.y = -0.06; plate.receiveShadow = true; rig.add(plate);
  // A road between each pair of rows.
  for (var r = 0; r < rows - 1; r++) {
    var road = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.01, 0.36), new THREE.MeshLambertMaterial({ color: paper.clone().lerp(ink, 0.12) }));
    road.position.set(0, 0.006, (r - (rows - 2) / 2) * GAPZ); road.receiveShadow = true; rig.add(road);
  }

  var bodyGeo = new THREE.BoxGeometry(0.7, 0.5, 0.78), roofGeo = new THREE.ConeGeometry(0.62, 0.36, 4);
  var homes = [];
  for (var i = 0; i < opts.homes; i++) {
    var home = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: unsold.clone() }), roofMat = new THREE.MeshLambertMaterial({ color: roofUnsold.clone() });
    var body = edged(new THREE.Mesh(bodyGeo, bodyMat)); body.position.y = 0.25; body.castShadow = true;
    var roof = edged(new THREE.Mesh(roofGeo, roofMat)); roof.position.y = 0.68; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 1.1); roof.castShadow = true;
    home.add(body, roof);
    var c = i % cols, rw = Math.floor(i / cols);
    home.position.set((c - (cols - 1) / 2) * GAPX, 0, (rw - (rows - 1) / 2) * GAPZ);
    home.userData = { body: bodyMat, roof: roofMat, rank: opts.order.indexOf(i), lit: 0 };
    rig.add(home); homes.push(home);
  }

  var stage = 0, drag = 0, dragging = null;
  function setStage(n) { stage = n; }
  function size() {
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    var back = Math.max(W, D * 1.5) * (w / h < 1.2 ? 2.05 : 1.75);
    camera.position.set(0, back * 0.72, back); camera.lookAt(0, 0.2, 0); camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", size);
  host.addEventListener("pointerdown", function (e) { dragging = { x: e.clientX, d: drag }; });
  window.addEventListener("pointermove", function (e) { if (dragging) drag = dragging.d + (e.clientX - dragging.x) * 0.008; });
  window.addEventListener("pointerup", function () { dragging = null; });

  var clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!host.offsetParent) return;
    var dt = Math.min(clock.getDelta(), 0.05), ease = 1 - Math.pow(0.004, dt);
    if (!dragging) drag += (0 - drag) * ease * 0.5;
    rig.rotation.y = -0.5 + drag + Math.sin(clock.elapsedTime * 0.3) * 0.07;
    var now = opts.sold[stage], before = stage ? opts.sold[stage - 1] : 0;
    homes.forEach(function (home) {
      var u = home.userData, want = u.rank < now ? (u.rank >= before ? 2 : 1) : 0;
      u.lit += (want - u.lit) * ease;
      home.position.y = 0.14 * Math.min(u.lit, 1);
      u.body.color.copy(unsold).lerp(soldCol, Math.min(u.lit, 1)).lerp(accent, Math.max(u.lit - 1, 0) * 0.6);
      u.roof.color.copy(roofUnsold).lerp(accent, Math.min(u.lit, 1) * 0.6 + Math.max(u.lit - 1, 0) * 0.3);
    });
    renderer.render(scene, camera);
  }
  size(); frame();
  return { setStage: setStage };
};
