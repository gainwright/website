// Tells the server when the CRM or an editor breaks in the browser, so it can be mended. What the error said
// is never sent, since it could quote someone's details: only its kind, and where in our own scripts it was.
(function(){
  var sent=0;
  function where(stack){
    var out=[];
    String(stack||"").split("\n").forEach(function(line){
      // Chrome: "at name (address:1:2)". Safari and Firefox: "name@address:1:2".
      var m=/^\s*at (?:(.+?) \()?(https?:\/\/.+?):(\d+):(\d+)\)?$/.exec(line) || /^(.*?)@(https?:\/\/.+?):(\d+):(\d+)$/.exec(line);
      if(!m || m[2].indexOf(location.origin+"/")!==0) return;
      out.push({fn:(m[1]||"").slice(0,60), file:m[2].slice(location.origin.length).split(/[?#]/)[0], line:+m[3], col:+m[4]});
    });
    return out.slice(0,30);
  }
  function tell(error){
    if(sent>=5 || !(error instanceof Error) || error.name==="AbortError") return;
    var frames=where(error.stack);
    // None of it in our scripts: something added to the browser broke, not the page.
    if(!frames.length) return;
    sent++;
    fetch("/api/crm/crash", {method:"POST", credentials:"same-origin", keepalive:true, headers:{"Content-Type":"application/json"},
      body:JSON.stringify({page:location.pathname, type:error.name, frames:frames})}).catch(function(){});
  }
  window.addEventListener("error", function(e){ tell(e.error); });
  window.addEventListener("unhandledrejection", function(e){ tell(e.reason); });
})();
