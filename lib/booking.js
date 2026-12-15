// The copy button beside our email address on the home page. The call booking itself is the /book
// page (app/book/page.tsx and components/BookFlow.tsx).

let started = false;

export function initBooking() {
  if (started) return;
  started = true;

  /* copy email */
  function copyText(txt, btn){
    var done = function(){ var o=btn.textContent; btn.textContent="Copied"; setTimeout(function(){ btn.textContent=o; },1600); };
    if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(done, function(){ selectFallback(); }); } else { selectFallback(); }
    function selectFallback(){ var el=document.getElementById("emailText"); var r=document.createRange(); r.selectNodeContents(el); var s=window.getSelection(); s.removeAllRanges(); s.addRange(r); done(); }
  }
  var copyBtn=document.getElementById("copyEmail"); if (copyBtn) copyBtn.addEventListener("click", function(){ copyText("hello@gainwright.ai", this); });
}
