// The 3D table on a showcase page: an oval table and its seats. Each stage fills one more seat and
// turns the table to bring that seat to the front. Uses the colours of the screen it sits in.
// Needs THREE (vendor/three.min.js). Returns nothing, and leaves the still picture in place, when
// WebGL is missing or the visitor has asked for less motion.
window.ShowTable = function (host, opts) {
  if (typeof THREE === "undefined") return null;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }

  var css = getComputedStyle(host.closest(".screen") || document.body);
  var col = function (name, fallback) { return new THREE.Color((css.getPropertyValue(name) || fallback).trim() || fallback); };
  var paper = col("--paper", "#f3f1ec"), ink = col("--ink", "#1b1f3a"), accent = col("--accent", "#a13a63");
  var surface = paper.clone().lerp(ink, 0.06), filled = paper.clone().lerp(accent, 0.45);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  host.classList.add("live");

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(26, 4 / 3, 0.1, 100);
  camera.position.set(0, 7.4, 10.5); camera.lookAt(0, 0.1, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, paper.getHex(), 0.9));
  var sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(4, 9, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -6; sun.shadow.camera.right = 6; sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -6;
  scene.add(sun);
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  var rig = new THREE.Group(); scene.add(rig);
  var line = new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.55 });
  var edged = function (mesh, angle) { mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle || 30), line)); return mesh; };

  // The table: an oval top on a plinth, with the spoked disc from the middle.
  var RX = 2.5, RZ = 1.35;
  var top = edged(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 72), new THREE.MeshLambertMaterial({ color: surface })), 40);
  top.scale.set(RX, 1, RZ); top.position.y = 0.95; top.castShadow = true; top.receiveShadow = true; rig.add(top);
  var plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.9, 40), new THREE.MeshLambertMaterial({ color: surface.clone().lerp(ink, 0.08) }));
  plinth.scale.set(1.6, 1, 0.9); plinth.position.y = 0.45; plinth.castShadow = true; rig.add(plinth);
  var hub = new THREE.Group(); hub.position.y = 1.03; rig.add(hub);
  var ring = []; for (var a = 0; a <= 48; a++) ring.push(new THREE.Vector3(Math.cos((a / 48) * Math.PI * 2) * 0.34, 0, Math.sin((a / 48) * Math.PI * 2) * 0.34));
  hub.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), line));
  var spokes = []; for (var s = 0; s < 4; s++) { var t = (s / 4) * Math.PI; spokes.push(new THREE.Vector3(Math.cos(t) * 0.34, 0, Math.sin(t) * 0.34), new THREE.Vector3(-Math.cos(t) * 0.34, 0, -Math.sin(t) * 0.34)); }
  hub.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokes), line));

  // The seats, evenly round the oval. Seat 0 starts at the front.
  var seats = [];
  for (var i = 0; i < opts.seats; i++) {
    var ang = (i / opts.seats) * Math.PI * 2;
    var seat = new THREE.Group();
    var mat = new THREE.MeshLambertMaterial({ color: surface.clone() });
    var base = edged(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.56), mat)); base.position.y = 0.52; base.castShadow = true;
    var backRest = edged(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.09), mat)); backRest.position.set(0, 0.86, 0.27); backRest.castShadow = true;
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.46, 12), mat); leg.position.y = 0.23;
    seat.add(base, backRest, leg);
    seat.userData = { dir: new THREE.Vector3(Math.sin(ang) * (RX + 1.05), 0, Math.cos(ang) * (RZ + 1.05)), mat: mat, angle: ang, pull: 0, lit: 0 };
    seat.rotation.y = ang;
    rig.add(seat); seats.push(seat);
  }

  var stage = 0, turn = 0, wantTurn = 0, drag = 0, dragging = null;
  function setStage(n) {
    stage = n;
    // Turn by the shortest way round to bring this stage's seat to the front.
    var target = -seats[opts.seatFor(n)].userData.angle;
    wantTurn += Math.atan2(Math.sin(target - wantTurn), Math.cos(target - wantTurn));
  }
  function size() {
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // Narrow hosts need the camera further back to keep the whole table in view.
    camera.position.set(0, 7.4, w / h < 1.2 ? 13 : 10.5); camera.lookAt(0, 0.1, 0); camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", size);

  host.addEventListener("pointerdown", function (e) { dragging = { x: e.clientX, d: drag }; });
  window.addEventListener("pointermove", function (e) { if (dragging) drag = dragging.d + (e.clientX - dragging.x) * 0.008; });
  window.addEventListener("pointerup", function () { dragging = null; });

  var clock = new THREE.Clock(), on = true;
  function frame() {
    requestAnimationFrame(frame);
    if (!on || !host.offsetParent) return;
    var dt = Math.min(clock.getDelta(), 0.05), ease = 1 - Math.pow(0.002, dt);
    if (!dragging) drag += (0 - drag) * ease * 0.5;
    turn += (wantTurn - turn) * ease;
    rig.rotation.y = turn + drag + Math.sin(clock.elapsedTime * 0.35) * 0.04;
    var litNow = {}; for (var j = 0; j <= stage; j++) litNow[opts.seatFor(j)] = j === stage ? 2 : 1;
    seats.forEach(function (seat, k) {
      var u = seat.userData, want = litNow[k] || 0;
      u.lit += (want - u.lit) * ease;
      u.pull += ((want ? 1 : 0) - u.pull) * ease;
      // A filled seat is pulled up to the table; the current one is the full accent colour.
      var out = 1 - 0.2 * u.pull;
      seat.position.set(u.dir.x * out, 0, u.dir.z * out);
      u.mat.color.copy(surface).lerp(filled, Math.min(u.lit, 1)).lerp(accent, Math.max(u.lit - 1, 0));
    });
    renderer.render(scene, camera);
  }
  size(); setStage(0); turn = wantTurn; frame();
  return { setStage: setStage, stop: function () { on = false; } };
};
