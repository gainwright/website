// The lead board. Every request needs the editor's sign-in cookie; without it the server answers
// 401 and this shows the sign-in box. Cards are built with textContent throughout, so nothing typed
// into a lead is ever read as HTML.
(function(){
  var app=document.getElementById("app");
  var leads=[], statuses=[], channels=[], notice="";

  function h(tag, attrs, kids){
    var el=document.createElement(tag);
    Object.keys(attrs||{}).forEach(function(k){ var v=attrs[k];
      if(k==="text") el.textContent=v; else if(k.slice(0,2)==="on") el.addEventListener(k.slice(2), v);
      else if(v===true) el.setAttribute(k,""); else if(v!==false && v!=null) el.setAttribute(k, v); });
    (kids||[]).forEach(function(c){ if(c) el.appendChild(typeof c==="string" ? document.createTextNode(c) : c); });
    return el;
  }
  function api(method, path, body){
    var opt={method:method, credentials:"same-origin", headers:{}};
    if(body!==undefined){ opt.body=JSON.stringify(body); opt.headers["Content-Type"]="application/json"; }
    return fetch(path, opt).then(function(r){ return r.json().catch(function(){ return {ok:false, error:"The server did not answer properly."}; }).then(function(j){ j.status=r.status; return j; }); },
      function(){ return {ok:false, status:0, error:"No connection."}; });
  }
  function show(nodes){ app.textContent=""; nodes.forEach(function(n){ if(n) app.appendChild(n); }); }
  var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function dayText(v){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||""); return m ? (+m[3])+" "+MONTHS[+m[2]-1]+(+m[1]!==new Date().getFullYear()?" "+m[1]:"") : ""; }
  function today(){ var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
  // A follow-up date only nags while there is still someone to chase.
  function isLate(l){ return !!l.followUp && l.followUp<today() && l.status!=="Client" && l.status!=="No / closed"; }

  /* sign in */
  function login(note){
    var key=h("input",{type:"password", placeholder:"Editor key", autocomplete:"current-password", "aria-label":"Editor key"}), err=h("p",{class:"err", text:note||""});
    var form=h("form",{class:"card narrow", onsubmit:function(e){ e.preventDefault(); err.textContent="";
      api("POST","/api/before/login",{key:key.value}).then(function(j){ if(j.ok) load(); else err.textContent=j.error||"That did not work."; }); }},
      [h("h1",{text:"Sign in"}), h("p",{class:"muted", text:"The same key as the Before our call editor: PREPITCH_KEY in the hosting settings."}), key, h("button",{class:"btn", type:"submit", text:"Sign in"}), err]);
    show([form]); key.focus();
  }

  function load(){
    api("GET","/api/leads").then(function(j){
      if(j.status===401) return login();
      if(!j.ok) return show([h("p",{class:"err", text:j.error||"Could not load."})]);
      leads=j.leads; statuses=j.statuses; channels=j.channels; draw();
    });
  }
  function failed(r){
    if(r.status===401){ login("Signed out. Sign in and try again."); return; }
    notice=r.error||"That did not save."; load();
  }

  /* the board */
  var dragging=null;
  function card(l){
    var tags=h("span",{class:"tags"},[
      l.followUp ? h("span",{class:"tag"+(isLate(l)?" late":""), text:(isLate(l)?"Overdue ":"Follow up ")+dayText(l.followUp)}) : null,
      l.channel ? h("span",{class:"tag", text:l.channel}) : null]);
    var who=[l.company, l.relationship].filter(Boolean).join(" · ");
    var el=h("button",{class:"lead", type:"button", draggable:"true", onclick:function(){ edit(l); },
      ondragstart:function(e){ dragging=l.id; el.classList.add("drag"); e.dataTransfer.effectAllowed="move"; e.dataTransfer.setData("text/plain", l.id); },
      ondragend:function(){ dragging=null; el.classList.remove("drag"); }},
      [h("b",{text:l.name||"No name"}), who?h("span",{class:"who", text:who}):null, l.notes?h("span",{class:"notes", text:l.notes}):null, tags]);
    return el;
  }
  function column(status){
    var mine=leads.filter(function(l){ return l.status===status; }).sort(function(a,b){
      // Overdue first, then the soonest follow-up, then the newest.
      return (isLate(b)-isLate(a)) || (a.followUp||"9999").localeCompare(b.followUp||"9999") || b.createdAt.localeCompare(a.createdAt); });
    var col=h("section",{class:"col", "data-status":status, "aria-label":status,
      ondragover:function(e){ if(dragging){ e.preventDefault(); col.classList.add("over"); } },
      ondragleave:function(e){ if(!col.contains(e.relatedTarget)) col.classList.remove("over"); },
      ondrop:function(e){ e.preventDefault(); col.classList.remove("over"); var id=dragging; dragging=null; move(id, status); }},
      [h("h2",{},[h("span",{text:status}), h("i",{text:String(mine.length)})])].concat(mine.length?mine.map(card):[h("p",{class:"none", text:"No one here"})]));
    return col;
  }
  function move(id, status){
    var l=leads.filter(function(x){ return x.id===id; })[0];
    if(!l || l.status===status) return;
    l.status=status; draw();
    api("PUT","/api/leads/"+id,{status:status}).then(function(r){ if(!r.ok) failed(r); });
  }
  function draw(){
    var late=leads.filter(isLate).length;
    var file=h("input",{type:"file", accept:"application/json,.json", hidden:true, onchange:function(){
      var f=file.files[0]; if(!f) return;
      f.text().then(function(t){ var data; try{ data=JSON.parse(t); }catch(e){ notice="That file is not valid JSON."; return draw(); }
        api("POST","/api/leads/import", data).then(function(r){ if(!r.ok) return failed(r);
          notice="Added "+r.added+(r.skipped?", left out "+r.skipped+" already here or without a name":"")+"."; load(); }); }); }});
    var note=h("p",{class:"muted", role:"status", text:notice}); notice="";
    show([
      h("div",{class:"head"},[
        h("h1",{text:"Leads"}),
        h("div",{class:"bar"},[
          h("button",{class:"btn", type:"button", text:"Add lead", onclick:function(){ edit(null); }}),
          h("button",{class:"btn ghost", type:"button", text:"Import a file", onclick:function(){ file.click(); }}),
          h("button",{class:"btn ghost", type:"button", text:"Download a copy", onclick:download}), file])]),
      h("p",{class:"muted", text:leads.length+(leads.length===1?" person":" people")+(late?", "+late+" overdue for a follow-up":"")+". Drag a card to change its status, or open it to edit."}),
      note,
      h("div",{class:"board"}, statuses.map(column))
    ]);
  }
  function download(){
    var a=h("a",{href:URL.createObjectURL(new Blob([JSON.stringify({leads:leads}, null, 1)],{type:"application/json"})), download:"gainwright-leads-"+today()+".json"});
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
  }

  /* one lead */
  function edit(l){
    var isNew=!l; l=l||{name:"", company:"", relationship:"", status:statuses[0], channel:"", notes:"", dateSent:"", followUp:""};
    function input(key, label, type, hint){ var el=h("input",{type:type||"text", value:l[key]||""}); f[key]=el; return h("label",{class:"f"},[h("span",{text:label}), el, hint?h("small",{text:hint}):null]); }
    function select(key, label, options){ var el=h("select",{}, options.map(function(o){ var op=h("option",{value:o, text:o||"Not set"}); if(o===l[key]) op.selected=true; return op; })); f[key]=el; return h("label",{class:"f"},[h("span",{text:label}), el]); }
    var f={}, err=h("p",{class:"err"}), notes=h("textarea",{rows:"6"}); notes.value=l.notes||""; f.notes=notes;
    var save=h("button",{class:"btn", type:"submit", text:isNew?"Add lead":"Save"});
    var dlg=h("dialog",{"aria-label":isNew?"Add lead":"Edit lead", onclose:function(){ dlg.remove(); }},[
      h("form",{onsubmit:function(e){ e.preventDefault(); err.textContent="";
        if(!f.name.value.trim()){ err.textContent="Enter a name."; return f.name.focus(); }
        var v={}; Object.keys(f).forEach(function(k){ v[k]=f[k].value; });
        save.disabled=true;
        api(isNew?"POST":"PUT", isNew?"/api/leads":"/api/leads/"+l.id, v).then(function(r){ save.disabled=false;
          if(r.status===401){ dlg.close(); return login("Signed out. Sign in and try again."); }
          if(!r.ok){ err.textContent=r.error||"That did not save."; return; }
          if(isNew) leads.push(r.lead); else leads=leads.map(function(x){ return x.id===r.lead.id?r.lead:x; });
          dlg.close(); draw(); }); }},[
        h("h2",{text:isNew?"Add lead":l.name}),
        h("div",{class:"row2"},[input("name","Name"), input("company","Business")]),
        input("relationship","How we know them","text","Or who sent them."),
        h("div",{class:"row2"},[select("status","Status",statuses), select("channel","Channel",channels)]),
        h("div",{class:"row2"},[input("dateSent","First message sent","date"), input("followUp","Follow up on","date")]),
        h("label",{class:"f"},[h("span",{text:"Notes"}), notes]),
        err,
        h("div",{class:"bar"},[
          h("span",{class:"bar"},[save, h("button",{class:"btn ghost", type:"button", text:"Cancel", onclick:function(){ dlg.close(); }})]),
          isNew?null:h("button",{class:"link danger", type:"button", text:"Delete this lead", onclick:function(){
            if(!confirm("Delete "+l.name+"? This cannot be undone.")) return;
            api("DELETE","/api/leads/"+l.id).then(function(r){ dlg.close(); if(!r.ok) return failed(r); leads=leads.filter(function(x){ return x.id!==l.id; }); draw(); }); }})])
      ])]);
    document.body.appendChild(dlg); dlg.showModal(); f.name.focus();
  }

  load();
})();
