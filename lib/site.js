// The page's interactive behaviour, carried over unchanged from the original single-file site.
// It works directly on the server-rendered markup, so the section components stay plain markup.
import { initBooking } from "./booking";
import { initMotion } from "./motion";

let started = false;

export function initSite() {
  if (started) return;
  started = true;

  // React does not write the muted attribute into server HTML, so make sure the band film can autoplay.
  var film = document.querySelector(".band video");
  if (film) { film.muted = true; var p = film.play(); if (p && p.catch) p.catch(function(){}); }

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* theme */
  var themeBtn = document.getElementById("themeBtn");
  function isDark(){ var t=root.getAttribute("data-theme"); if(t) return t==="dark"; return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function setTheme(d){ root.setAttribute("data-theme", d?"dark":"light"); try{localStorage.setItem("gw-theme", d?"dark":"light");}catch(e){} window.dispatchEvent(new Event("gw-theme")); }
  try{ var saved=localStorage.getItem("gw-theme"); if(saved) root.setAttribute("data-theme", saved); }catch(e){}
  themeBtn.addEventListener("click", function(){ setTheme(!isDark()); });

  /* menu */
  var hdr = document.querySelector(".hdr"), menuBtn = document.getElementById("menuBtn");
  menuBtn.addEventListener("click", function(){ var o = hdr.getAttribute("data-open")==="true"; hdr.setAttribute("data-open", o?"false":"true"); menuBtn.setAttribute("aria-expanded", o?"false":"true"); });
  document.querySelectorAll(".nav a").forEach(function(a){ a.addEventListener("click", function(){ hdr.setAttribute("data-open","false"); menuBtn.setAttribute("aria-expanded","false"); }); });

  /* current section in nav */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var secs = navLinks.map(function(a){ return document.querySelector(a.getAttribute("href")); });
  if ("IntersectionObserver" in window){
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ navLinks.forEach(function(a){ a.removeAttribute("aria-current"); }); var i = secs.indexOf(e.target); if(i>-1) navLinks[i].setAttribute("aria-current","true"); } }); }, {rootMargin:"-40% 0px -55% 0px"});
    secs.forEach(function(s){ if(s) io.observe(s); });
  }

  /* the copy button beside our email address */
  initBooking();

  /* detail layer */
  var folds=Array.prototype.slice.call(document.querySelectorAll("details.fold"));
  var detailBtn=document.getElementById("detailBtn");
  if (detailBtn) {
  function label(){ detailBtn.querySelector("span").textContent = detailBtn.getAttribute("aria-pressed")==="true" ? "Hide all detail" : "Show all detail"; }
  function setAll(open){ folds.forEach(function(d){ d.open=open; }); detailBtn.setAttribute("aria-pressed", open?"true":"false"); label(); }
  detailBtn.addEventListener("click", function(){ setAll(detailBtn.getAttribute("aria-pressed")!=="true"); });
  folds.forEach(function(d){ d.addEventListener("toggle", function(){ var allOpen=folds.every(function(x){ return x.open; }); detailBtn.setAttribute("aria-pressed", allOpen?"true":"false"); label(); }); });
  }

  /* the hours calculator */
  var hrs=document.getElementById("cHours"), rate=document.getElementById("cRate");
  var whose=Array.prototype.slice.call(document.querySelectorAll(".whose button"));
  if (hrs && rate) {
  function gbp(n){ return "£"+Math.round(n).toLocaleString("en-GB"); }
  function calc(){
    var h=+hrs.value, r=+rate.value;
    document.getElementById("vHours").textContent=h+" hrs";
    document.getElementById("vRate").textContent="£"+r+" an hour";
    var yearH=h*48, days=Math.round(yearH/8), weeks=Math.round(yearH/40);
    document.getElementById("oHoursBig").textContent=yearH.toLocaleString("en-GB")+" hrs";
    document.getElementById("oHours").textContent=days+" working days · "+weeks+" week"+(weeks===1?"":"s")+" of one person";
    document.getElementById("oCost").textContent=gbp(yearH*r);
    document.getElementById("oHalf").textContent=gbp(yearH*r/2);
    whose.forEach(function(b){ b.setAttribute("aria-pressed", (+b.getAttribute("data-rate")===r)?"true":"false"); });
  }
  [hrs,rate].forEach(function(el){ el.addEventListener("input", calc); });
  whose.forEach(function(b){ b.addEventListener("click", function(){ rate.value=b.getAttribute("data-rate"); calc(); }); });
  calc();
  }

  /* footer wordmark: fit to the container width so it never clips */
  (function(){ var el=document.getElementById("ftrWord"); if(!el) return; function fit(){ var parent=el.parentElement; var avail=parent.clientWidth; if(!avail) return; el.style.fontSize=""; var fs=parseFloat(getComputedStyle(el).fontSize); var w=el.scrollWidth; if(w>avail){ el.style.fontSize=(fs*avail/w*0.985)+"px"; } } fit(); window.addEventListener("resize", fit); if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit); })();
  /* scroll motion: reveals, count-ups, timeline bars, card glow */
  initMotion({ reduce: reduce });

  /* 3D model: three.js is only fetched once the hero is close to the screen */
  var host=document.getElementById("model");
  if (!host) return;
  var gl = (function(){ try{ var c=document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2")||c.getContext("webgl"))); }catch(e){ return false; } })();
  if (!gl){ host.setAttribute("data-fallback","true"); return; }
  var loading=false;
  function load(){
    if (loading) return; loading=true;
    Promise.all([import("three"), import("./hero3d")]).then(function(m){
      m[1].initHero(m[0], host, { reduce: reduce, isDark: isDark });
    }).catch(function(){ host.setAttribute("data-fallback","true"); });
  }
  /* The model waits until the page itself has loaded and the browser has a quiet moment, so it never
     competes with the text and buttons for a phone's first seconds. A touch, click, key or scroll starts it at once. */
  function whenQuiet(fn){
    var done=false, evs=["pointerdown","keydown","touchstart","wheel","scroll"];
    function go(){ if(done) return; done=true; evs.forEach(function(e){ window.removeEventListener(e, go); }); fn(); }
    evs.forEach(function(e){ window.addEventListener(e, go, { passive:true }); });
    function idle(){ if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1200); }
    if (document.readyState==="complete") idle(); else window.addEventListener("load", idle, { once:true });
  }
  if ("IntersectionObserver" in window){
    var near=new IntersectionObserver(function(es){ if(es.some(function(e){ return e.isIntersecting; })){ near.disconnect(); whenQuiet(load); } }, {rootMargin:"300px 0px"});
    near.observe(host);
  } else whenQuiet(load);
}
