/**
 * assets/site.js: vanilla, ohne Abhängigkeiten, ohne CDN, bewusst klein (Budget < 12 KB, siehe DECISIONS D-010).
 *  (a) Reveal-on-scroll per IntersectionObserver
 *  (b) Scroll-Story: Fortschritt 0..1 aus der Scrollposition (rAF), gepinnt per CSS position:sticky,
 *      Szenen sind eine reine Funktion von p, also vorwärts und rückwärts identisch. Kein Scroll-Hijack.
 *  (c) Header-Schatten/Schrumpfen, mobiles Menü (aria-expanded, Escape, Klick außerhalb)
 *  (d) Parallax, seitlich driftende Bildstrecke, hochzählende Kennzahlen (nur bei erlaubter Bewegung)
 *  (e) Scroll-Fortschritt, Hintergrund-Motiv-Parallax, Hero-Ausblenden beim Scrollen (eine rAF-Schleife mit (d))
 *  (f) Zeiger-Effekte nur bei feinem Zeiger: Hero-Licht, 3D-Karten-Neigung, magnetische Buttons
 * FAQ ist natives <details> und braucht kein JS. Bei prefers-reduced-motion bleibt alles statisch.
 */
export const SITE_JS = `(function(){
"use strict";
var d=document,w=window,root=d.documentElement;
var mq=function(q){return w.matchMedia?w.matchMedia(q):{matches:false,addEventListener:function(){}}};
var reduce=mq("(prefers-reduced-motion: reduce)");
var raf=w.requestAnimationFrame||function(f){return setTimeout(f,16)};
var qa=function(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s))};
var on=function(t,e,f){t.addEventListener(e,f,{passive:true})};

/* Header-Schatten */
var header=d.querySelector("[data-header]");
if(header){
  var hp=false;
  var hs=function(){hp=false;header.classList.toggle("is-scrolled",(w.pageYOffset||root.scrollTop)>8)};
  on(w,"scroll",function(){if(!hp){hp=true;raf(hs)}});
  hs();
}

/* Mobiles Menü */
var btn=d.querySelector("[data-nav-toggle]"),nav=d.querySelector("[data-nav]");
if(btn&&nav){
  var open=function(o){btn.setAttribute("aria-expanded",o?"true":"false");nav.classList.toggle("is-open",o)};
  var isOpen=function(){return btn.getAttribute("aria-expanded")==="true"};
  btn.addEventListener("click",function(){open(!isOpen())});
  d.addEventListener("keydown",function(e){if(e.key==="Escape"&&isOpen()){open(false);btn.focus()}});
  d.addEventListener("click",function(e){
    var t=e.target;
    if(isOpen()&&t.closest&&(t.closest("a")&&nav.contains(t)||!t.closest("[data-header]")))open(false);
  });
  var wide=mq("(min-width: 960px)");
  if(wide.addEventListener)wide.addEventListener("change",function(){open(false)});
}

/* Reveal-on-scroll */
var rev=qa(".reveal");
if(rev.length){
  if(reduce.matches||!("IntersectionObserver" in w)){
    rev.forEach(function(el){el.classList.add("is-in")});
  }else{
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("is-in");io.unobserve(e.target)}});
    },{rootMargin:"0px 0px 20% 0px",threshold:0});
    rev.forEach(function(el){io.observe(el)});
  }
}

/* Scroll-Story */
function story(el){
  var track=el.querySelector(".story__track"),sticky=el.querySelector(".story__sticky");
  var scenes=qa("[data-scene]",el),dots=qa("[data-dot]",el),n=scenes.length;
  var live=false,last=-1,busy=false;
  if(!track||!sticky||!n)return;
  function update(){
    busy=false;
    var r=track.getBoundingClientRect();
    var top=parseFloat(getComputedStyle(sticky).top)||0;
    var range=r.height-sticky.offsetHeight;
    var p=range>0?Math.min(1,Math.max(0,(top-r.top)/range)):0;
    if(p===last)return;
    last=p;
    el.style.setProperty("--p",p.toFixed(4));
    var x=p*n,act=Math.min(n-1,Math.floor(x));
    scenes.forEach(function(s,i){
      var dd=x-(i+.5);
      if((i===0&&dd<0)||(i===n-1&&dd>0))dd=0;
      var a=Math.abs(dd),v=a<=.3?1:Math.max(0,1-(a-.3)/.2);
      s.style.setProperty("--sv",v.toFixed(3));
      s.style.setProperty("--so",(-Math.max(-1,Math.min(1,dd*2))).toFixed(3));
      s.setAttribute("data-on",i===act?"1":"0");
    });
    dots.forEach(function(dt,i){dt.classList.toggle("is-active",i===act)});
  }
  function tick(){if(!busy){busy=true;raf(update)}}
  function resize(){last=-1;tick()}
  function enable(){
    if(live)return;
    live=true;el.classList.add("story--live");
    on(w,"scroll",tick);on(w,"resize",resize);
    last=-1;update();
  }
  function disable(){
    if(!live)return;
    live=false;el.classList.remove("story--live");
    w.removeEventListener("scroll",tick);w.removeEventListener("resize",resize);
    el.style.removeProperty("--p");
    scenes.forEach(function(s){s.style.removeProperty("--sv");s.style.removeProperty("--so");s.removeAttribute("data-on")});
  }
  function sync(){reduce.matches?disable():enable()}
  if(reduce.addEventListener)reduce.addEventListener("change",sync);
  sync();
}
qa("[data-story]").forEach(story);

/* Parallax (Bild im Rahmen), Bildstrecke (seitlicher Drift) und Kennzahlen-Zähler. Nur bei erlaubter Bewegung. */
var clamp=function(v,a,b){return Math.min(b,Math.max(a,v))};
var par=qa("[data-parallax]").map(function(el){return{el:el,f:parseFloat(el.getAttribute("data-parallax"))||.06}});
var gals=qa("[data-gallery]").map(function(el){
  var vp=el.querySelector(".gallery__viewport");
  return{el:el,vp:vp,track:el.querySelector("[data-gallery-track]")};
});
var prog=d.querySelector("[data-progress]"),bgfx=d.querySelector("[data-bgfx]"),hero=d.querySelector("[data-hero]");
var fxLive=false,fxBusy=false;
function fx(){
  fxBusy=false;
  var vh=w.innerHeight||root.clientHeight;
  var sh=root.scrollHeight-vh,sp=sh>0?clamp((w.pageYOffset||root.scrollTop)/sh,0,1).toFixed(4):"0";
  if(prog)prog.style.setProperty("--sp",sp);
  if(bgfx)bgfx.style.setProperty("--sp",sp);
  if(hero){var hr=hero.getBoundingClientRect();hero.style.setProperty("--hp",clamp(-hr.top/(hr.height||1),0,1).toFixed(3))}
  par.forEach(function(o){
    var r=o.el.getBoundingClientRect();
    if(r.bottom<-80||r.top>vh+80)return;
    var off=r.top+r.height/2-vh/2;
    o.el.style.setProperty("--py",clamp(-off*o.f,-r.height*.06,r.height*.06).toFixed(1)+"px");
  });
  gals.forEach(function(g){
    if(!g.track)return;
    var r=g.el.getBoundingClientRect();
    if(r.bottom<-80||r.top>vh+80)return;
    var p=clamp((vh-r.top)/(vh+r.height),0,1);
    var pad=parseFloat(getComputedStyle(g.vp).paddingLeft)||0;
    var max=Math.max(0,g.track.scrollWidth+pad*2-g.vp.clientWidth);
    g.el.style.setProperty("--gp",p.toFixed(3));
    g.el.style.setProperty("--gx",(-clamp((p-.12)/.76,0,1)*max).toFixed(1)+"px");
  });
}
function fxTick(){if(!fxBusy){fxBusy=true;raf(fx)}}
function fxSync(){
  var want=!reduce.matches&&(par.length||gals.length||prog||bgfx||hero);
  gals.forEach(function(g){
    g.el.classList.toggle("gallery--live",!reduce.matches);
    if(g.vp){if(reduce.matches)g.vp.setAttribute("tabindex","0");else g.vp.removeAttribute("tabindex")}
  });
  if(want&&!fxLive){fxLive=true;on(w,"scroll",fxTick);on(w,"resize",fxTick);fx()}
  else if(!want&&fxLive){fxLive=false;w.removeEventListener("scroll",fxTick);w.removeEventListener("resize",fxTick)}
}
gals.forEach(function(g){if(g.vp){g.vp.setAttribute("role","group");g.vp.setAttribute("aria-label","Bildergalerie")}});
if(reduce.addEventListener)reduce.addEventListener("change",fxSync);
fxSync();

/* Zeiger-Effekte (nur feiner Zeiger, nur erlaubte Bewegung): Hero-Licht, Karten-Neigung, magnetische Buttons */
var fine=mq("(hover: hover) and (pointer: fine)");
function pt(el,f,out){
  el.addEventListener("pointermove",function(e){
    if(reduce.matches||!fine.matches)return;
    var r=el.getBoundingClientRect();
    f((e.clientX-r.left)/(r.width||1),(e.clientY-r.top)/(r.height||1),r);
  },{passive:true});
  el.addEventListener("pointerleave",out,{passive:true});
}
var sv=function(el,k,v){el.style.setProperty(k,v)};
if(hero)pt(hero,function(x,y){sv(hero,"--hx",(x*100).toFixed(1)+"%");sv(hero,"--hy",(y*100).toFixed(1)+"%");hero.classList.add("is-lit")},function(){hero.classList.remove("is-lit")});
qa(".card").forEach(function(c){
  pt(c,function(x,y){
    sv(c,"--mx",(x*100).toFixed(1)+"%");sv(c,"--my",(y*100).toFixed(1)+"%");
    sv(c,"--rx",((.5-y)*8).toFixed(2)+"deg");sv(c,"--ry",((x-.5)*10).toFixed(2)+"deg");
    c.classList.add("is-tilt");
  },function(){c.classList.remove("is-tilt");sv(c,"--rx","0deg");sv(c,"--ry","0deg")});
});
qa(".btn--primary,.btn--accent,.btn--light").forEach(function(b){
  pt(b,function(x,y,r){sv(b,"--bx",((x-.5)*r.width*.16).toFixed(1)+"px");sv(b,"--by",((y-.5)*r.height*.32).toFixed(1)+"px")},
  function(){sv(b,"--bx","0px");sv(b,"--by","0px")});
});

/* Motiv-Animation im Hero pausiert, solange der Hero nicht sichtbar ist (spart Rechenzeit) */
var ml=qa("[data-motif-layer]");
if(ml.length&&"IntersectionObserver" in w){
  var mio=new IntersectionObserver(function(es){es.forEach(function(e){e.target.classList.toggle("is-paused",!e.isIntersecting)})});
  ml.forEach(function(el){mio.observe(el)});
}

/* Kennzahlen zählen hoch; der endgültige Text ist immer exakt der belegte Wert */
var cnt=qa("[data-count]");
if(cnt.length&&!reduce.matches&&"IntersectionObserver" in w){
  var cio=new IntersectionObserver(function(es){
    es.forEach(function(e){
      if(!e.isIntersecting)return;
      cio.unobserve(e.target);
      var el=e.target,orig=el.textContent,m=/^(\\D{0,4}?)(\\d{1,6})(\\D*)$/.exec(orig);
      if(!m||/[.,]\\d/.test(orig)||(m[2].length===4&&+m[2]>=1900&&+m[2]<=2100))return;
      var n=+m[2],t0=0;
      el.style.minWidth=el.offsetWidth+"px";
      (function step(t){
        t0=t0||t;
        var k=Math.min(1,(t-t0)/1400),v=Math.round(n*(1-Math.pow(1-k,3)));
        el.textContent=k<1?m[1]+v+m[3]:orig;
        if(k<1)raf(step);
      })(0);
    });
  },{threshold:.5});
  cnt.forEach(function(el){cio.observe(el)});
}
})();
`;
