"use strict";
// Reload, back/forward, and a phone reopening a tab it had set aside: the reader pages (results, districts, gazettes,
// 2024) draw their tables and maps only once the data arrive, and the browser restored the scroll position before
// that, on a page still too short for it, so the reader landed up to 1,000 px above where they had been. The page
// now remembers the element at the top of the screen when it is left, and returns to it while the page grows back,
// in the same frame as each change of height, until the reader scrolls, taps or presses a key, or for ten seconds.
// window.civiclensRestoring tells the page's own script not to move to a #fragment or a county meanwhile. The home
// page keeps its own version in scripts/app.js. Load this deferred, after phrase.js and before the page's script.
(()=>{
  // The pages keep their selections in the address (history.replaceState), so the key is read when it is used.
  const KEY=()=>"civiclens-pos:"+location.pathname+location.search;
  try{history.scrollRestoration="manual"}catch{return}
  // An element is found again by the nearest ancestor with an id and the child positions below it; the address keeps
  // the page's selections (county, office, district), so a reload draws the same tables in the same order.
  const SEL="h2,h3,h4,caption,tr,p,li,dt,dd,figure,summary,label,legend,svg,iframe";
  const locate=e=>{const path=[];let n=e;while(n.parentElement&&n!==document.body&&!n.id){let i=0,s=n;while((s=s.previousElementSibling))i++;path.unshift(i);n=n.parentElement}return {id:n.id||"",path,tag:e.tagName}};
  const find=a=>{let n=a.id?document.getElementById(a.id):document.body;for(const i of a.path)n=n&&n.children[i];return n&&n.tagName===a.tag?n:null};
  // Saved when the page is left, and also when it is hidden: a phone may discard a tab in the background without a
  // pagehide, and reopens it as a reload.
  const save=()=>{let a=null;
    if(scrollY>0)for(const e of document.querySelectorAll("main :is("+SEL+")")){const r=e.getBoundingClientRect();if(!r.height||r.bottom<=0||e.closest("[hidden],details:not([open])>:not(summary)"))continue;a={...locate(e),top:Math.round(r.top)};if(r.top>=0)break}
    try{sessionStorage.setItem(KEY(),JSON.stringify({y:Math.round(scrollY),a}))}catch{}};
  addEventListener("pagehide",save);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")save()});
  const nav=performance.getEntriesByType?.("navigation")?.[0]?.type;if(nav!=="back_forward"&&nav!=="reload")return;
  let saved=null;try{saved=JSON.parse(sessionStorage.getItem(KEY())||"null")}catch{}if(!saved||!(saved.y>0))return;
  window.civiclensRestoring=saved;let stop=false,ro=null;
  const go=()=>{if(stop)return;const e=saved.a&&find(saved.a),r=e&&e.getBoundingClientRect();
    if(r&&r.height)scrollTo(0,r.top+scrollY-saved.a.top);else if(document.documentElement.scrollHeight>=saved.y+innerHeight)scrollTo(0,saved.y)};
  const quit=()=>{stop=true;if(ro)ro.disconnect()};
  for(const ev of ["wheel","touchstart","keydown","mousedown"])addEventListener(ev,quit,{once:true,passive:true});
  setTimeout(quit,10000);go();
  if(window.ResizeObserver){ro=new ResizeObserver(go);ro.observe(document.documentElement)}else addEventListener("load",go);
})();
