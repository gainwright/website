// The CRM. Every request needs its sign-in; without it the server answers 401 and says what is needed.
// Everything is built with textContent, so nothing typed in or logged is ever read as HTML.
(function(){
  var app=document.getElementById("app");
  var D=null, notice="", search="", turn=0;
  var TZ="Europe/London";
  var COLOURS={Email:"#1f4fd1", Call:"#c2410c", Meeting:"#6d3fc4", WhatsApp:"#17663a", LinkedIn:"#0a66c2", Note:"#5d656b"};
  var BOARDS=[
    {id:"sales", key:"status", name:"Sales", colours:["#9aa2a8","#1f4fd1","#a15c00","#c2410c","#6d3fc4","#0f766e","#17663a","#b3261e"]},
    {id:"clients", key:"clientStage", name:"Client work", colours:["#9aa2a8","#1f4fd1","#a15c00","#17663a"]},
    {id:"partners", key:"partnerStage", name:"Partners and intros", colours:["#9aa2a8","#1f4fd1","#6d3fc4","#17663a"]}];

  function h(tag, attrs, kids){
    var el=document.createElement(tag);
    Object.keys(attrs||{}).forEach(function(k){ var v=attrs[k];
      if(k==="text") el.textContent=v; else if(k==="colour") el.style.setProperty("--c", v); else if(k.slice(0,2)==="on") el.addEventListener(k.slice(2), v);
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
  function said(){ var n=h("p",{class:"muted note", role:"status", text:notice}); notice=""; return n; }

  /* dates, always London's */
  function day(d){ return new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(d); }
  function today(){ return day(new Date()); }
  function words(iso, withTime){
    var d=new Date(iso), key=day(d), diff=Math.round((Date.parse(key)-Date.parse(today()))/864e5);
    var name=diff===0?"Today":diff===-1?"Yesterday":diff===1?"Tomorrow":
      new Intl.DateTimeFormat("en-GB",{timeZone:TZ, weekday:"short", day:"numeric", month:"short", year:key.slice(0,4)!==today().slice(0,4)&&Math.abs(diff)>90?"numeric":undefined}).format(d).replace(",","");
    var time=new Intl.DateTimeFormat("en-GB",{timeZone:TZ, hour:"2-digit", minute:"2-digit"}).format(d);
    // An entry logged with a date and no time sits at midnight.
    return name+(withTime && !/T00:00:00/.test(iso) ? ", "+time : "");
  }
  function late(p){ return !!p.followUp && p.followUp<today() && p.status!=="No / closed"; }
  function standing(p){ return D.standings[p.id]||{count:0,last:null,next:null,waiting:null}; }
  function who(p){ return [p.company, p.relationship].filter(Boolean).join(" · "); }
  function person(id){ return D.people.filter(function(p){ return p.id===id; })[0]; }
  function face(name, big){ var w=(name||"?").trim().split(/\s+/); return h("span",{class:"face"+(big?" big":""), "aria-hidden":"true", text:((w[0]||"?")[0]+(w.length>1?w[w.length-1][0]:"")).toUpperCase()}); }
  function link(text, fn, danger){ return h("button",{class:"link"+(danger?" danger":""), type:"button", text:text, onclick:fn}); }

  /* sign in */
  function gate(needs, note){
    var err=h("p",{class:"err", role:"alert", text:note||""});
    function box(title, text, inputs, button, send){
      var b=h("button",{class:"btn", type:"submit", text:button});
      show([h("form",{class:"card narrow", onsubmit:function(e){ e.preventDefault(); err.textContent=""; b.disabled=true;
        send().then(function(j){ b.disabled=false; if(!j) return; if(j.ok) load(); else err.textContent=j.error||"That did not work."; }); }},
        [h("h1",{text:title}), h("p",{class:"muted", text:text})].concat(inputs,[b, err]))]);
      inputs[0].querySelector("input").focus();
    }
    function field(label, auto){ return h("label",{class:"f"},[h("span",{text:label}), h("input",{type:"password", autocomplete:auto, required:true})]); }
    var val=function(f){ return f.querySelector("input").value; };
    if(needs==="key"){ var k=field("Editor key","off");
      return box("Set up your CRM","First, the same key as the Before our call editor. You only need it here once.",[k],"Next",function(){ return api("POST","/api/before/login",{key:val(k)}); }); }
    if(needs==="setup"){ var a=field("New password","new-password"), c=field("The same again","new-password");
      return box("Choose a password","The CRM holds what people have written to you, so it gets a password of its own. Use 10 characters or more, and keep it in your password manager.",[a,c],"Open the CRM",function(){
        if(val(a)!==val(c)) return Promise.resolve({ok:false, error:"Those two are not the same."});
        return api("POST","/api/crm/password",{password:val(a)}); }); }
    var p=field("Password","current-password");
    box("Sign in","Your CRM password.",[p],"Sign in",function(){ return api("POST","/api/crm/login",{password:val(p)}); });
  }
  function failed(r){
    if(r.status===401) return gate(r.needs||"password","You were signed out. Sign in and try again.");
    notice=r.error||"That did not save."; return load();
  }
  function load(){
    return api("GET","/api/crm").then(function(j){
      if(j.status===401) return gate(j.needs||"password");
      if(!j.ok) return show([h("p",{class:"err", text:j.error||"Could not load."})]);
      D=j; draw();
    });
  }
  function save(id, body){ return api("PUT","/api/leads/"+id, body).then(function(r){
    if(!r.ok){ failed(r); return null; }
    D.people=D.people.map(function(p){ return p.id===id?r.lead:p; }); return r.lead; }); }

  /* today */
  function panel(kind, title, rows, none){ return h("section",{class:"panel "+kind},[h("h2",{},[h("span",{text:title}), h("i",{text:String(rows.length)})])].concat(rows.length?rows:[h("p",{class:"none", text:none})])); }
  function row(p, when, isLate, text, acts){
    return h("div",{class:"row"},[face(p.name), h("div",{class:"body"},[h("a",{class:"who", href:"#/person/"+p.id, text:p.name+(p.company?", "+p.company:"")}),
      when?h("span",{class:"when"+(isLate?" late":""), text:when}):null, text?h("p",{text:text}):null, acts&&acts.length?h("div",{class:"acts"},acts):null])]);
  }
  function short(s, n){ s=(s||"").replace(/\s+/g," "); return s.length>n ? s.slice(0,n-1).trim()+"…" : s; }
  function later(p, days){ var d=new Date(Date.now()+days*864e5); return save(p.id,{followUp:day(d)}).then(function(ok){ if(ok) draw(); }); }
  function drawToday(){
    var ps=D.people, soon=new Date(Date.now()+14*864e5).toISOString();
    var waiting=ps.filter(function(p){ return standing(p).waiting && p.status!=="No / closed"; }).sort(function(a,b){ return standing(a).waiting.at.localeCompare(standing(b).waiting.at); });
    var chase=ps.filter(function(p){ return p.followUp && p.followUp<=today() && p.status!=="No / closed"; }).sort(function(a,b){ return a.followUp.localeCompare(b.followUp); });
    var next=ps.filter(function(p){ var n=standing(p).next; return n && n.at<=soon; }).sort(function(a,b){ return standing(a).next.at.localeCompare(standing(b).next.at); });
    var open=["Sent","Replied","Call booked","Intro made","Awaiting payment"];
    var loose=ps.filter(function(p){ return open.indexOf(p.status)>=0 && !p.followUp && !standing(p).next && !standing(p).waiting; });
    show([h("div",{class:"head"},[h("h1",{text:"Today"}), h("div",{class:"bar"},[h("button",{class:"btn", type:"button", text:"Add person", onclick:function(){ edit(null); }})])]), said(),
      h("div",{class:"today"},[
        panel("wait","Waiting on you",waiting.map(function(p){ var w=standing(p).waiting; return row(p, w.kind+", "+words(w.at,true), false, w.title||short(w.summary,140),
          [w.link?h("a",{href:w.link, target:"_blank", rel:"noopener noreferrer", text:"Open"}):null, link("Dealt with",function(){ api("PUT","/api/crm/conversations/"+w.id,{needsReply:false}).then(function(r){ r.ok?load():failed(r); }); })]); }),"Nobody is waiting for a reply."),
        panel("late","Chase",chase.map(function(p){ var l=standing(p).last; return row(p, p.followUp===today()?"Due today":"Due "+words(p.followUp), late(p), l?"Last: "+(l.title||short(l.summary,100)):short(p.notes,140),
          [link("In 3 days",function(){ later(p,3); }), link("Next week",function(){ later(p,7); }), link("Done",function(){ save(p.id,{followUp:""}).then(function(ok){ if(ok) draw(); }); })]); }),"No one to chase today."),
        panel("","Coming up",next.map(function(p){ var n=standing(p).next; return row(p, words(n.at,true), false, n.title, n.link?[h("a",{href:n.link, target:"_blank", rel:"noopener noreferrer", text:"Open"})]:[]); }),"Nothing booked in the next two weeks."),
        loose.length?panel("quiet","No next step",loose.map(function(p){ return row(p, p.status, false, "", [link("Chase in 3 days",function(){ later(p,3); }), link("Next week",function(){ later(p,7); })]); }),""):null,
        D.suggestions.length?panel("new","New names",D.suggestions.map(function(s){
          function act(a){ return function(){ api("POST","/api/crm/suggestions/"+s.id,{action:a}).then(function(r){ if(!r.ok) return failed(r); if(r.person) notice=s.name+" is in your CRM."; load(); }); }; }
          return h("div",{class:"row"},[face(s.name), h("div",{class:"body"},[h("b",{text:s.name+(s.company?", "+s.company:"")}), h("p",{text:[s.why,s.email].filter(Boolean).join(" · ")}), h("div",{class:"acts"},[link("Add",act("add")), link("Ignore",act("ignore"))])])]); }),""):null])]);
  }

  /* boards */
  var dragging=null;
  function card(p, board){
    var s=standing(p), last=s.last;
    var el=h("a",{class:"lead", href:"#/person/"+p.id, draggable:"true",
      ondragstart:function(e){ dragging=p.id; el.classList.add("drag"); e.dataTransfer.effectAllowed="move"; e.dataTransfer.setData("text/plain", p.id); },
      ondragend:function(){ dragging=null; el.classList.remove("drag"); }},
      [h("b",{text:p.name||"No name"}), who(p)?h("span",{class:"sub", text:who(p)}):null, last?h("span",{class:"said", text:words(last.at)+": "+(last.title||last.summary)}):p.notes?h("span",{class:"said", text:p.notes}):null,
       h("span",{class:"tags"},[s.waiting?h("span",{class:"tag warn", text:"Waiting on you"}):null, s.next?h("span",{class:"tag next", text:words(s.next.at,true)}):null,
         p.followUp?h("span",{class:"tag"+(late(p)?" late":""), text:(late(p)?"Overdue ":"Chase ")+words(p.followUp)}):null])]);
    return el;
  }
  function drawBoard(id){
    var b=BOARDS.filter(function(x){ return x.id===id; })[0]||BOARDS[0];
    var cols=D.stages[b.key].map(function(stage,i){
      var mine=D.people.filter(function(p){ return p[b.key]===stage; }).sort(function(x,y){
        return (late(y)-late(x)) || (x.followUp||"9999").localeCompare(y.followUp||"9999") || y.createdAt.localeCompare(x.createdAt); });
      var col=h("section",{class:"col", colour:b.colours[i], "aria-label":stage,
        ondragover:function(e){ if(dragging){ e.preventDefault(); col.classList.add("over"); } },
        ondragleave:function(e){ if(!col.contains(e.relatedTarget)) col.classList.remove("over"); },
        ondrop:function(e){ e.preventDefault(); col.classList.remove("over"); var p=person(dragging); dragging=null; if(!p||p[b.key]===stage) return;
          var body={}; body[b.key]=stage; p[b.key]=stage; draw(); save(p.id, body).then(function(ok){ if(ok) draw(); }); }},
        [h("h2",{},[h("span",{text:stage}), h("i",{text:String(mine.length)})])].concat(mine.length?mine.map(function(p){ return card(p,b); }):[h("p",{class:"none", text:"No one here"})]));
      return col;
    });
    var start={}; start[b.key]=D.stages[b.key][0]; if(b.key!=="status") start.status="";
    show([h("div",{class:"head"},[h("nav",{class:"tabs", "aria-label":"Boards"},BOARDS.map(function(x){ return h("a",{href:"#/boards/"+x.id, "aria-current":x===b?"page":null, text:x.name}); })),
      h("div",{class:"bar"},[h("button",{class:"btn", type:"button", text:"Add person", onclick:function(){ edit(null,start); }})])]), said(), h("div",{class:"board"},cols)]);
  }

  /* people */
  function drawPeople(){
    var box=h("div",{class:"people"});
    function fill(){
      var q=search.trim().toLowerCase();
      var list=D.people.filter(function(p){ return !q || [p.name,p.company,p.relationship,p.notes].concat(p.emails).join(" ").toLowerCase().indexOf(q)>=0; }).sort(function(a,b){ return a.name.localeCompare(b.name); });
      box.textContent="";
      list.forEach(function(p){ var l=standing(p).last;
        box.appendChild(h("a",{class:"pick", href:"#/person/"+p.id},[face(p.name), h("div",{},[h("b",{text:p.name}), h("span",{text:who(p)})]), h("span",{class:"said", text:l?words(l.at)+": "+(l.title||l.summary):"Nothing logged yet"}), h("span",{class:"end", text:p.status||p.clientStage||p.partnerStage||""})])); });
      if(!list.length) box.appendChild(h("p",{class:"row muted", text:"No one matches that."}));
    }
    var find=h("input",{type:"search", placeholder:"Find someone", "aria-label":"Find someone", oninput:function(){ search=find.value; fill(); }}); find.value=search;
    var file=h("input",{type:"file", accept:"application/json,.json", hidden:true, onchange:function(){ var f=file.files[0]; if(!f) return;
      f.text().then(function(t){ var data; try{ data=JSON.parse(t); }catch(e){ notice="That file is not valid JSON."; return draw(); }
        api("POST","/api/leads/import", data).then(function(r){ if(!r.ok) return failed(r); notice="Added "+r.added+(r.skipped?", left out "+r.skipped+" already here or without a name":"")+"."; load(); }); }); }});
    fill();
    show([h("div",{class:"head"},[h("h1",{text:"People"}), h("div",{class:"bar"},[find, h("button",{class:"btn", type:"button", text:"Add person", onclick:function(){ edit(null); }})])]), said(), box,
      h("div",{class:"bar", style:"margin-top:16px"},[h("a",{href:"/api/crm/backup", text:"Download a copy"}), link("Import a file",function(){ file.click(); }), link("Change password",password), file])]);
  }

  /* one person */
  function drawPerson(id){
    var p=person(id), mine=++turn;
    if(!p) return show([h("p",{text:"That person is not in the CRM."}), h("a",{href:"#/people", text:"Everyone"})]);
    api("GET","/api/crm/people/"+id).then(function(r){
      if(mine!==turn) return;
      if(!r.ok) return r.status===401 ? failed(r) : show([h("p",{class:"err", text:r.error||"Could not load."})]);
      p=r.person;
      function select(key, label, none){ var el=h("select",{onchange:function(){ var b={}; b[key]=el.value; save(id,b).then(function(ok){ if(ok) draw(); }); }}, [""].concat(D.stages[key]).map(function(o){ var op=h("option",{value:o, text:o||none}); if(o===p[key]) op.selected=true; return op; })); return h("label",{class:"f"},[h("span",{text:label}), el]); }
      var chase=h("input",{type:"date", onchange:function(){ save(id,{followUp:chase.value}).then(function(ok){ if(ok) draw(); }); }}); chase.value=p.followUp;
      function fact(label, node){ return node ? h("div",{},[h("dt",{text:label}), h("dd",{},[].concat(node))]) : null; }
      var now=new Date().toISOString();
      show([said(), h("div",{class:"person"},[
        h("div",{class:"card"},[
          h("div",{class:"id"},[face(p.name,true), h("div",{},[h("h1",{text:p.name}), p.company?h("p",{text:p.company}):null, p.relationship?h("p",{class:"muted", text:p.relationship}):null])]),
          h("dl",{class:"facts"},[
            fact("Email", p.emails.length?p.emails.map(function(e){ return h("div",{},[h("a",{href:"mailto:"+encodeURIComponent(e).replace("%40","@"), text:e})]); }):null),
            fact("Phone", p.phone?h("a",{href:"tel:"+p.phone.replace(/[^\d+]/g,""), text:p.phone}):null),
            fact("LinkedIn", p.linkedin?h("a",{href:p.linkedin, target:"_blank", rel:"noopener noreferrer", text:"Profile"}):null),
            fact("Notes", p.notes||null)]),
          h("label",{class:"f"},[h("span",{text:"Chase on"}), chase]),
          select("status","Sales","Not on this board"), select("clientStage","Client work","Not on this board"), select("partnerStage","Partners and intros","Not on this board"),
          h("button",{class:"btn ghost", type:"button", text:"Edit details", onclick:function(){ edit(p); }})]),
        h("div",{},[h("div",{class:"head"},[h("h2",{style:"margin:0;font-size:22px", text:"Conversations"}), h("button",{class:"btn", type:"button", text:"Log one", onclick:function(){ talk(p); }})]),
          r.conversations.length ? h("ol",{class:"line"}, r.conversations.map(function(c){ var ahead=c.at>now;
            return h("li",{colour:COLOURS[c.kind]},[h("article",{class:"talk"+(ahead?" ahead":"")},[
              h("div",{class:"top"},[h("b",{text:c.kind+(c.direction==="in"?" from them":c.direction==="out"?" from you":"")+(ahead?", booked":"")}), h("span",{text:words(c.at,true)})]),
              c.title?h("h3",{text:c.title}):null, c.summary?h("p",{text:c.summary}):null,
              h("div",{class:"acts"},[c.needsReply?h("span",{class:"tag warn", text:"Needs a reply"}):null, c.link?h("a",{href:c.link, target:"_blank", rel:"noopener noreferrer", text:"Open"}):null, link("Edit",function(){ talk(p,c); })])])]); }))
          : h("p",{class:"card muted", text:"Nothing logged yet. Claude adds emails and calls. Paste a WhatsApp or LinkedIn message with Log one."})])])]);
    });
  }

  /* dialogs */
  function dialog(title, body, onsave, button, onremove, removeText){
    var err=h("p",{class:"err", role:"alert"}), b=h("button",{class:"btn", type:"submit", text:button||"Save"});
    var dlg=h("dialog",{"aria-label":title, onclose:function(){ dlg.remove(); }},[h("form",{onsubmit:function(e){ e.preventDefault(); err.textContent=""; b.disabled=true;
      onsave().then(function(r){ b.disabled=false; if(r.ok){ dlg.close(); if(r.id) location.hash="#/person/"+r.id; return load(); }
        if(r.status===401 && r.needs){ dlg.close(); return failed(r); } err.textContent=r.error||"That did not save."; }); }},
      [h("h2",{text:title})].concat(body,[err, h("div",{class:"bar"},[h("span",{class:"bar"},[b, h("button",{class:"btn ghost", type:"button", text:"Cancel", onclick:function(){ dlg.close(); }})]), onremove?link(removeText,function(){
        if(!confirm(removeText+"? This cannot be undone.")) return; onremove().then(function(r){ dlg.close(); r.ok?load():failed(r); }); },true):null])]))]);
    document.body.appendChild(dlg); dlg.showModal(); var first=dlg.querySelector("input,textarea"); if(first) first.focus();
  }
  function field(f, key, label, value, type, hint){ var el=h(type==="textarea"?"textarea":"input", type==="textarea"?{rows:"5"}:{type:type||"text"}); el.value=value||""; f[key]=el; return h("label",{class:"f"},[h("span",{text:label}), el, hint?h("small",{text:hint}):null]); }
  function choice(f, key, label, options, value){ var el=h("select",{}, options.map(function(o){ var op=h("option",{value:o[0], text:o[1]}); if(o[0]===value) op.selected=true; return op; })); f[key]=el; return h("label",{class:"f"},[h("span",{text:label}), el]); }
  function same(o){ return [o, o]; }

  function edit(p, start){
    var isNew=!p, f={}; p=p||{emails:[], channel:""};
    dialog(isNew?"Add person":"Edit "+p.name,[
      h("div",{class:"row2"},[field(f,"name","Name",p.name), field(f,"company","Business",p.company)]),
      field(f,"relationship","How you know them",p.relationship,"text","Or who sent them."),
      field(f,"emails","Email",p.emails.join(", "),"text","Their emails are matched by this. Put a comma between two."),
      h("div",{class:"row2"},[field(f,"phone","Phone",p.phone,"tel"), field(f,"linkedin","LinkedIn address",p.linkedin,"url")]),
      h("div",{class:"row2"},[choice(f,"channel","Best way to reach them",D.channels.map(function(c){ return [c, c||"Not set"]; }),p.channel), field(f,"dateSent","First message sent",p.dateSent,"date")]),
      field(f,"notes","Notes",p.notes,"textarea")],
      function(){ var v={}; Object.keys(f).forEach(function(k){ v[k]=f[k].value; }); v.emails=v.emails.split(/[,;\s]+/).filter(Boolean);
        if(!v.name.trim()) return Promise.resolve({ok:false, error:"Enter a name."});
        if(isNew) Object.keys(start||{}).forEach(function(k){ v[k]=start[k]; });
        return api(isNew?"POST":"PUT", isNew?"/api/leads":"/api/leads/"+p.id, v).then(function(r){ if(r.ok && isNew) r.id=r.lead.id; return r; }); },
      isNew?"Add person":"Save", isNew?null:function(){ return api("DELETE","/api/leads/"+p.id).then(function(r){ if(r.ok) location.hash="#/people"; return r; }); },"Delete this person and everything logged with them");
  }
  function local(iso){ var d=iso?new Date(iso):new Date(); return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16); }
  function talk(p, c){
    var isNew=!c, f={}, was=local(c&&c.at); c=c||{kind:p.channel==="LinkedIn"?"LinkedIn":"WhatsApp", direction:"in", needsReply:false};
    var tick=h("input",{type:"checkbox"}); tick.checked=c.needsReply;
    dialog(isNew?"Log a conversation":"Edit conversation",[
      h("div",{class:"row2"},[choice(f,"kind","What",D.kinds.map(same),c.kind), choice(f,"direction","Who",[["in","From them"],["out","From you"],["","Both of you"]],c.direction)]),
      field(f,"at","When",was,"datetime-local"), field(f,"title","In a few words",c.title), field(f,"summary","What was said",c.summary,"textarea"),
      field(f,"link","Link",c.link,"url"), h("label",{class:"check"},[tick, "They are waiting for a reply"])],
      function(){ var v={kind:f.kind.value, direction:f.direction.value, title:f.title.value, summary:f.summary.value, link:f.link.value, needsReply:tick.checked};
        if(!f.at.value) return Promise.resolve({ok:false, error:"Say when it was."});
        // Left alone, the time stays exactly as logged.
        if(isNew || f.at.value!==was) v.at=new Date(f.at.value).toISOString();
        if(isNew) v.personId=p.id;
        return api(isNew?"POST":"PUT", isNew?"/api/crm/conversations":"/api/crm/conversations/"+c.id, v); },
      isNew?"Log it":"Save", isNew?null:function(){ return api("DELETE","/api/crm/conversations/"+c.id); },"Delete this entry");
  }
  function password(){
    var f={};
    dialog("Change password",[field(f,"current","Current password","","password"), field(f,"password","New password","","password","10 characters or more. Every other browser is signed out.")],
      function(){ return api("POST","/api/crm/password",{current:f.current.value, password:f.password.value}).then(function(r){ if(r.ok) notice="Password changed."; return r; }); },"Change it");
  }

  function draw(){
    if(!D) return;
    turn++;
    var at=(location.hash.replace(/^#\/?/,"")||"today").split("/");
    [].forEach.call(document.querySelectorAll("header nav a"), function(a){ var on=a.getAttribute("href")==="#/"+(at[0]==="person"?"people":at[0]); on?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"); });
    if(at[0]==="boards") drawBoard(at[1]); else if(at[0]==="people") drawPeople(); else if(at[0]==="person") drawPerson(at[1]); else drawToday();
  }
  window.addEventListener("hashchange", function(){ draw(); window.scrollTo(0,0); });
  // Left open overnight, it catches up when looked at again. Not while a form is open.
  document.addEventListener("visibilitychange", function(){ if(!document.hidden && D && !document.querySelector("dialog[open]")) load(); });
  load();
})();
