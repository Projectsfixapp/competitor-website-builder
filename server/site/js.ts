/**
 * assets/site.js: vanilla, ohne Abhängigkeiten, ohne CDN, bewusst klein (Budget < 8 KB).
 *  (a) Reveal-on-scroll per IntersectionObserver
 *  (b) Scroll-Story: Fortschritt 0..1 aus der Scrollposition (rAF), gepinnt per CSS position:sticky,
 *      Szenen sind eine reine Funktion von p, also vorwärts und rückwärts identisch. Kein Scroll-Hijack.
 *  (c) Header-Schatten, mobiles Menü (aria-expanded, Escape, Klick außerhalb)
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
    },{rootMargin:"0px 0px -6% 0px",threshold:0});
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
})();
`;
