// The editor for "Before our call" pages (/before/admin) and for proposals (/proposals/admin): one script,
// and the page says which section it is in. Each section lists and opens only its own kind. Every request needs the sign-in cookie; without it the
// server answers 401 and this shows the sign-in box.
(function(){
  var app=document.getElementById("app");
  var id=new URLSearchParams(location.search).get("id");
  var KIND=document.body.getAttribute("data-kind")==="proposal"?"proposal":"before";
  var PATHS={before:"/before/admin", proposal:"/proposals/admin"}, BASE=PATHS[KIND];

  function h(tag, attrs, kids){
    var el=document.createElement(tag);
    Object.keys(attrs||{}).forEach(function(k){ var v=attrs[k];
      if(k==="text") el.textContent=v; else if(k.slice(0,2)==="on") el.addEventListener(k.slice(2), v);
      else if(v===true) el.setAttribute(k,""); else if(v!==false && v!=null) el.setAttribute(k, v); });
    (kids||[]).forEach(function(c){ if(c) el.appendChild(typeof c==="string" ? document.createTextNode(c) : c); });
    return el;
  }
  function api(method, path, body, raw){
    var opt={method:method, credentials:"same-origin", headers:{}};
    if(raw){ opt.body=body; opt.headers["Content-Type"]="application/octet-stream"; }
    else if(body!==undefined){ opt.body=JSON.stringify(body); opt.headers["Content-Type"]="application/json"; }
    return fetch(path, opt).then(function(r){ return r.json().catch(function(){ return {ok:false, error:"The server did not answer properly."}; }).then(function(j){ j.status=r.status; return j; }); },
      function(){ return {ok:false, status:0, error:"No connection."}; });
  }
  function show(nodes){ app.textContent=""; nodes.forEach(function(n){ if(n) app.appendChild(n); }); }
  var DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function callText(v){ var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v||""); if(!m) return "No call yet"; var d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3])); return DAYS[d.getUTCDay()]+" "+(+m[3])+" "+MONTHS[+m[2]-1]+", "+m[4]+":"+m[5]; }
  function dateText(iso){ var d=new Date(iso); return isNaN(d) ? "" : d.getDate()+" "+MONTHS[d.getMonth()]+", "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); }

  /* sign in */
  function login(note){
    var key=h("input",{type:"password", placeholder:"Editor key", autocomplete:"current-password", "aria-label":"Editor key"}), err=h("p",{class:"err", text:note||""});
    var form=h("form",{class:"card narrow", onsubmit:function(e){ e.preventDefault(); err.textContent="";
      api("POST","/api/before/login",{key:key.value}).then(function(j){ if(j.ok) start(); else err.textContent=j.error||"That did not work."; }); }},
      [h("h1",{text:"Sign in"}), h("p",{class:"muted", text:"The key is in the hosting settings, under PREPITCH_KEY."}), key, h("button",{class:"btn", type:"submit", text:"Sign in"}), err]);
    show([form]); key.focus();
  }

  /* the list */
  function listView(){
    api("GET","/api/before/records").then(function(j){
      if(j.status===401) return login();
      if(!j.ok) return show([h("p",{class:"err", text:j.error||"Could not load."})]);
      var name=h("input",{placeholder:"Their name"}), email=h("input",{type:"email", placeholder:"Their email"}), company=h("input",{placeholder:"Their business"});
      var add=h("form",{class:"card", onsubmit:function(e){ e.preventDefault(); if(!name.value.trim()) return name.focus();
        api("POST","/api/before/records",{name:name.value, email:email.value, company:company.value}).then(function(r){ if(r.ok) location.href=BASE+"?id="+r.id; }); }},
        [h("h2",{text:"Start a page by hand"}), h("p",{class:"muted", text:"For someone who has not filled in the booking form. Pages for people who have are started for you and listed below."}),
         h("div",{class:"row3"},[name,email,company]), h("button",{class:"btn", type:"submit", text:"Start the page"})]);
      var rows=j.records.filter(function(r){ return (r.kind==="proposal"?"proposal":"before")===KIND; }).map(function(r){
        return h("a",{class:"item", href:BASE+"?id="+r.id},[
          h("span",{},[h("b",{text:r.name||"No name"}), h("i",{text:r.company||""})]),
          KIND==="proposal" ? h("span",{class:"muted", text:r.cover==="ready"?"Own cover film":"Standard cover"}) : h("span",{class:"muted", text:callText(r.callAt)}),
          h("span",{class:"tag "+(r.video==="ready"?"good":""), text:r.video==="ready"?"Video in":r.video==="processing"?"Video preparing":r.video==="failed"?"Video failed":"No video"}),
          h("span",{class:"tag "+(r.sentAt?"good":"warn"), text:r.sentAt?"Sent "+dateText(r.sentAt):"Not sent"})]);
      });
      if(KIND==="proposal") return show([h("h1",{text:"Proposals"}), h("div",{class:"card list"}, rows.length?rows:[h("p",{class:"muted", text:"Nothing yet. A proposal appears here each time Claude writes one from a call."})])]);
      show([h("h1",{text:"Before our call"}), h("div",{class:"card list"}, rows.length?rows:[h("p",{class:"muted", text:"Nothing yet. A page appears here each time someone answers the seven questions."})]), add]);
    });
  }

  /* one page */
  function editView(){
    api("GET","/api/before/records/"+id).then(function(j){
      if(j.status===401) return login();
      if(!j.ok) return show([h("p",{class:"err", text:j.error||"Could not load."}), h("a",{href:BASE, text:"Back to the list"})]);
      // Opened in the other section (an old link, say): go to the one this page belongs in.
      var own=j.record.kind==="proposal" && j.record.proposal ? "proposal" : "before";
      if(own!==KIND){ location.replace(PATHS[own]+"?id="+id); return; }
      var rec=j.record, url=j.url, msgEdited=false, fields={}, isProposal=rec.kind==="proposal" && !!rec.proposal;
      // A proposal's words are edited as one block. Asking Claude to change them is easier; this is for a quick fix.
      var words=h("textarea",{rows:"22", spellcheck:"false", class:"code"}); if(isProposal) words.value=JSON.stringify(rec.proposal,null,2);
      function field(key, label, opt){ opt=opt||{};
        var input=h("input",{type:opt.type||"text", value:rec[key]||"", placeholder:opt.placeholder||""}); fields[key]=input;
        input.addEventListener("input", function(){ status.textContent="Not saved yet"; });
        return h("label",{class:"f"},[h("span",{text:label}), input, opt.hint?h("small",{text:opt.hint}):null]);
      }
      var status=h("span",{class:"muted", text:""});
      words.addEventListener("input", function(){ status.textContent="Not saved yet"; });
      var withLee=h("input",{type:"checkbox"}); withLee.checked=!!rec.withLee; withLee.addEventListener("change", function(){ status.textContent="Not saved yet"; });
      var subject=h("input",{type:"text", value:j.message.subject}), body=h("textarea",{rows:"18"}); body.value=j.message.body;
      [subject, body].forEach(function(el){ el.addEventListener("input", function(){ msgEdited=true; }); });
      // The preview is the wide-screen page, drawn at full size and scaled down to fit its box.
      var frame=h("iframe",{src:"/for/"+id, title:"The page as they will see it"}), frameBox=h("div",{class:"frame"},[frame]);
      function fitFrame(){ frame.style.transform="scale("+(frameBox.clientWidth/1600)+")"; }
      window.addEventListener("resize", fitFrame);
      var sendNote=h("p",{class:rec.sentAt?"good":"muted", text:rec.sentAt?"Sent "+dateText(rec.sentAt)+" to "+rec.email+".":"Not sent yet."});
      var videoBox=h("div",{});

      function values(){ var v=isProposal?{}:{withLee:withLee.checked}; Object.keys(fields).forEach(function(k){ v[k]=fields[k].value; }); return v; }
      function saveAll(){ var v=values();
        if(isProposal){ try{ v.proposal=JSON.parse(words.value); }catch(e){ status.textContent="Not saved: the words are not valid JSON ("+e.message+")."; return Promise.resolve(false); } }
        status.textContent="Saving…";
        return api("PUT","/api/before/records/"+id, v).then(function(r){
          if(r.status===401){ login("Signed out. Sign in and try again."); return false; }
          if(!r.ok){ status.textContent=r.error||"Not saved."; return false; }
          rec=r.record; status.textContent="Saved"; if(isProposal) words.value=JSON.stringify(rec.proposal,null,2);
          if(!msgEdited){ subject.value=r.message.subject; body.value=r.message.body; }
          frame.src="/for/"+id+"?t="+Date.now(); return true; });
      }

      /* video */
      var poll=null;
      function drawVideo(){
        videoBox.textContent=""; clearTimeout(poll);
        var file=h("input",{type:"file", accept:"video/*"}), bar=h("progress",{max:"100", value:"0", hidden:true}), note=h("p",{class:"muted"});
        if(rec.video==="ready"){ note.textContent="A video is on the page.";
          videoBox.appendChild(h("video",{src:"/for/"+id+"/video?v="+rec.videoV, controls:true, playsinline:true, preload:"metadata"}));
          videoBox.appendChild(h("button",{class:"btn ghost", type:"button", text:"Take the video off", onclick:function(){ if(!confirm("Take the video off this page?")) return; api("DELETE","/api/before/records/"+id+"/video").then(function(){ rec.video=""; drawVideo(); frame.src="/for/"+id+"?t="+Date.now(); refreshMsg(); }); }}));
        } else if(rec.video==="processing"){ note.textContent="Preparing the video so it plays on every phone. This takes about a minute; you can leave this page.";
          poll=setTimeout(function(){ api("GET","/api/before/records/"+id).then(function(r){ if(r.ok){ rec.video=r.record.video; rec.videoV=r.record.videoV; if(rec.video!=="processing"){ frame.src="/for/"+id+"?t="+Date.now(); refreshMsg(); } } drawVideo(); }); }, 4000);
        } else if(rec.video==="failed"){ note.textContent="That video could not be prepared. Try another file."; note.className="err"; }
        else note.textContent="No video yet. Without one the page still works; it just leaves the video card off the first slide.";
        videoBox.appendChild(note);
        if(rec.video!=="processing"){
          videoBox.appendChild(h("label",{class:"f"},[h("span",{text:rec.video==="ready"?"Replace it":"Add your video"}), file, h("small",{text:"45 to 60 seconds, phone held upright. Any phone recording works."})]));
          videoBox.appendChild(bar);
          file.addEventListener("change", function(){ var f=file.files[0]; if(!f) return; upload(f, bar, note); });
        }
      }
      function refreshMsg(){ if(msgEdited) return; api("GET","/api/before/records/"+id).then(function(r){ if(r.ok && !msgEdited){ subject.value=r.message.subject; body.value=r.message.body; } }); }
      function upload(f, bar, note, what, done){
        var SIZE=4*1024*1024, at=0, fails=0; bar.hidden=false; note.className="muted"; note.textContent="Uploading…";
        function next(){
          var end=Math.min(at+SIZE, f.size), last=end>=f.size;
          api("POST","/api/before/records/"+id+"/"+(what||"video")+"?offset="+at+(last?"&done=1":""), f.slice(at,end), true).then(function(r){
            if(r.ok){ fails=0; at=end; bar.value=Math.round(at/f.size*100); if(last){ if(done) done(r); else { rec.video="processing"; drawVideo(); } } else next(); }
            else if(r.status===409 && typeof r.have==="number"){ at=r.have; next(); }
            else if((r.status===0 || r.status>=500) && ++fails<5){ note.textContent="Connection dropped, trying again…"; setTimeout(next, 2000); }
            else { note.className="err"; note.textContent=r.error||"The upload failed."; bar.hidden=true; }
          });
        }
        next();
      }
      drawVideo();

      /* cover film (proposals) */
      var coverBox=h("div",{});
      function drawCover(){
        coverBox.textContent="";
        var file=h("input",{type:"file", accept:"video/mp4"}), bar=h("progress",{max:"100", value:"0", hidden:true}), note=h("p",{class:"muted"});
        if(rec.cover==="ready"){ note.textContent="This proposal has its own cover film.";
          coverBox.appendChild(h("video",{src:"/for/"+id+"/cover?v="+rec.coverV, muted:true, loop:true, autoplay:true, playsinline:true, class:"wide"}));
          coverBox.appendChild(h("button",{class:"btn ghost", type:"button", text:"Take the film off", onclick:function(){ if(!confirm("Go back to the shared cover picture?")) return; api("DELETE","/api/before/records/"+id+"/cover").then(function(){ rec.cover=""; drawCover(); frame.src="/for/"+id+"?t="+Date.now(); }); }}));
        } else note.textContent="None. The first slide shows the shared cover picture, with both firms' names beside it.";
        coverBox.appendChild(note);
        coverBox.appendChild(h("label",{class:"f"},[h("span",{text:rec.cover==="ready"?"Replace it":"Add a cover film"}), file, h("small",{text:"A short, silent MP4, 16:9, made for this person (Claude can make one with both logos on the drawing). It plays on a loop behind the first slide."})]));
        coverBox.appendChild(bar);
        file.addEventListener("change", function(){ var f=file.files[0]; if(!f) return; upload(f, bar, note, "cover", function(r){ rec.cover=r.cover; rec.coverV=r.coverV; drawCover(); frame.src="/for/"+id+"?t="+Date.now(); }); });
      }
      if(isProposal) drawCover();

      var copyBtn=h("button",{class:"btn ghost", type:"button", text:"Copy the link", onclick:function(){ navigator.clipboard.writeText(url).then(function(){ copyBtn.textContent="Copied"; setTimeout(function(){ copyBtn.textContent="Copy the link"; },1600); }); }});
      var sendBtn=h("button",{class:"btn", type:"button", text:rec.sentAt?"Send again":"Send to "+(rec.first||"them"), onclick:function(){
        saveAll().then(function(ok){ if(!ok) return;
          if(!rec.email){ sendNote.className="err"; sendNote.textContent="Add their email address first."; return; }
          if(!confirm("Email this to "+rec.email+" now?")) return;
          sendBtn.disabled=true;
          api("POST","/api/before/records/"+id+"/send",{subject:subject.value, body:body.value}).then(function(r){ sendBtn.disabled=false;
            if(r.ok){ rec.sentAt=r.sentAt; sendNote.className="good"; sendNote.textContent="Sent "+dateText(r.sentAt)+" to "+rec.email+"."; sendBtn.textContent="Send again"; }
            else { sendNote.className="err"; sendNote.textContent=r.error||"The email did not send."; } });
        }); }});

      var testBtn=h("button",{class:"btn ghost", type:"button", text:"Send a test to me", onclick:function(){
        saveAll().then(function(ok){ if(!ok) return;
          testBtn.disabled=true;
          api("POST","/api/before/records/"+id+"/send",{subject:subject.value, body:body.value, test:true}).then(function(r){ testBtn.disabled=false;
            if(r.ok){ sendNote.className="good"; sendNote.textContent="Test sent to "+r.to+". Nothing has gone to "+(rec.first||"them")+"."; }
            else { sendNote.className="err"; sendNote.textContent=r.error||"The test did not send."; } });
        }); }});

      show([
        h("p",{},[h("a",{href:BASE, text:KIND==="proposal"?"← All proposals":"← All pages"})]),
        h("h1",{text:(rec.name||"New page")+(rec.company?", "+rec.company:"")}),
        h("div",{class:"cols"},[
          isProposal ? h("div",{},[
            h("section",{class:"card"},[h("h2",{text:"1. Your video"}), h("p",{class:"muted", text:"Say what you agreed, in your own words. It plays from the first slide."}), videoBox]),
            h("section",{class:"card"},[h("h2",{text:"2. Who it is for"}),
              h("div",{class:"row2"},[field("name","Full name"), field("first","First name, as used on the page")]),
              h("div",{class:"row2"},[field("email","Email"), field("company","Business")])]),
            h("section",{class:"card"},[h("h2",{text:"Cover film (optional)"}), coverBox]),
            h("section",{class:"card"},[h("h2",{text:"3. The words"}), h("p",{class:"muted", text:"Written by Claude from the call. To change them, ask Claude (\"update Sam's proposal: …\"), or edit the text between the quotes here. Check every figure and promise against what was said."}), words]),
            h("div",{class:"bar"},[h("button",{class:"btn", type:"button", text:"Save and refresh the preview", onclick:saveAll}), status])
          ]) : h("div",{},[
            h("section",{class:"card"},[h("h2",{text:"1. The call"}),
              field("callAt","Day and time of the call",{type:"datetime-local", hint:"From the Calendly booking. Every mention of the day on the page comes from this. Leave it empty and the page ends on a link to pick a time."}),
              h("label",{class:"check"},[withLee, h("span",{text:"Lee is joining the call"})]),
              field("rescheduleUrl","Their link to change the time",{placeholder:"https://calendly.com/reschedulings/…", hint:"Optional. Without it, Change the time opens an email to us."})]),
            h("section",{class:"card"},[h("h2",{text:"2. Your video"}), videoBox]),
            h("section",{class:"card"},[h("h2",{text:"3. Who it is for"}),
              h("div",{class:"row2"},[field("name","Full name"), field("first","First name, as used on the page")]),
              h("div",{class:"row2"},[field("email","Email"), field("company","Business")])]),
            h("section",{class:"card"},[h("h2",{text:"4. What they told us"}), h("p",{class:"muted", text:"Filled in from their answers. Tidy the wording; an empty row is left off the page."}),
              field("business","The business",{hint:"One line: what they do, how many people."}), field("never","Never again"), field("hours","Hours a week"), field("systems","Runs on"), field("tried","Tried so far"),
              h("p",{class:"muted", text:"The first thing we bring reads: How we would take [job] off your desk, built into [where]."}),
              h("div",{class:"row2"},[field("bringJob","Job"), field("bringWhere","Where")])]),
            h("div",{class:"bar"},[h("button",{class:"btn", type:"button", text:"Save and refresh the preview", onclick:saveAll}), status])
          ]),
          h("div",{},[
            h("section",{class:"card"},[h("h2",{text:"Preview"}), frameBox, h("p",{},[h("a",{href:"/for/"+id, target:"_blank", rel:"noopener", text:"Open it full size"})])]),
            h("section",{class:"card"},[h("h2",{text:isProposal?"4. Send it":"5. Send it"}), h("label",{class:"f"},[h("span",{text:"Subject"}), subject]), h("label",{class:"f"},[h("span",{text:"Message"}), body]),
              h("div",{class:"bar"},[sendBtn, testBtn, copyBtn]), sendNote]),
            rec.answers && rec.answers.length ? h("section",{class:"card"},[h("h2",{text:"Their answers, as sent"}), h("pre",{text:rec.answers.join("\n")})]) : null,
            h("p",{},[h("button",{class:"link danger", type:"button", text:"Delete this page", onclick:function(){ if(!confirm("Delete this page? Its link will stop working.")) return; api("DELETE","/api/before/records/"+id).then(function(){ location.href=BASE; }); }})])
          ])
        ])
      ]);
      fitFrame();
    });
  }

  function start(){ if(id) editView(); else listView(); }
  start();
})();
