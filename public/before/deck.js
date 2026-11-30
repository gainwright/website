// The "Before our call" page: one slide at a time on a wide screen, a plain scroll on a phone.
(function(){
  var slides=Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var i=0, n=slides.length, stage=document.getElementById('stage'), prog=document.getElementById('prog'), hint=document.getElementById('hint');
  var vo=document.getElementById('vo'), dv=document.getElementById('donv'), msg=document.getElementById('donmsg');
  var mq=window.matchMedia('(max-width:820px), (orientation:portrait) and (max-width:1100px)');
  function fit(){ if(mq.matches){stage.style.setProperty('--s',1);return;} var s=Math.min(window.innerWidth/1600, window.innerHeight/900); stage.style.setProperty('--s', s); }
  function show(k){
    if(mq.matches) return;
    k=Math.max(0,Math.min(n-1,k)); if(k===i && slides[i].classList.contains('on')) return;
    if(dv && !dv.paused){ dv.pause(); }
    slides[i].classList.remove('on'); i=k; slides[i].classList.add('on');
    prog.style.width=((i+1)/n*100)+'%';
    if(i>0) hint.style.opacity=0;
    try{ history.replaceState(null,'','#'+(i+1)); }catch(e){}
  }
  function next(){show(i+1)} function prev(){show(i-1)}
  document.getElementById('next').addEventListener('click',next);
  document.getElementById('prev').addEventListener('click',prev);
  document.addEventListener('keydown',function(e){
    if(e.target.tagName==='VIDEO' || vo.classList.contains('on')) return;
    if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'||e.key==='Enter'){e.preventDefault();next();}
    else if(e.key==='ArrowLeft'||e.key==='PageUp'||e.key==='Backspace'){e.preventDefault();prev();}
    else if(e.key==='Home'){show(0)} else if(e.key==='End'){show(n-1)}
  });
  document.getElementById('stage-wrap').addEventListener('click',function(e){
    if(mq.matches) return;
    if(e.target.closest('a,button,video,.msg,#vo')) return;
    if(vo.classList.contains('on')) return;
    (e.clientX < window.innerWidth*0.22) ? prev() : next();
  });
  var tx=null;
  document.addEventListener('touchstart',function(e){tx=e.touches[0].clientX},{passive:true});
  document.addEventListener('touchend',function(e){ if(tx===null||mq.matches) return; var dx=e.changedTouches[0].clientX-tx; if(Math.abs(dx)>50){ dx<0?next():prev(); } tx=null; },{passive:true});
  window.addEventListener('resize',fit); fit();
  // A link such as /before/abc#6 opens on that slide.
  var start=parseInt((location.hash||'').slice(1),10); if(start>1) show(start-1);
  prog.style.width=((i+1)/n*100)+'%';
  // Don's message: open the overlay and play
  function openV(){ vo.classList.add('on'); vo.setAttribute('aria-hidden','false'); if(dv){ dv.muted=false; dv.currentTime=0; var p=dv.play(); if(p&&p.catch){p.catch(function(){});} } }
  function closeV(){ vo.classList.remove('on'); vo.setAttribute('aria-hidden','true'); if(dv){ dv.pause(); } }
  if(msg){ msg.addEventListener('click',function(e){ e.stopPropagation(); openV(); }); msg.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openV(); } }); }
  document.getElementById('voclose').addEventListener('click',closeV);
  vo.addEventListener('click',function(e){ if(e.target===vo) closeV(); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape' && vo.classList.contains('on')) closeV(); }, true);
  if(dv){ dv.addEventListener('ended',closeV); }
})();
