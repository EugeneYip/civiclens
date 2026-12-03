// Display mode (淺色／深色) for every page. Load it in <head> before the stylesheets apply, so the chosen mode is set
// before the first paint and the page does not flash light first.
//  - The setting is 自動 (follow the device), 淺色 or 深色, kept in localStorage under "civiclens-theme"; private
//    browsing or blocked storage simply falls back to 自動.
//  - <html data-theme="light|dark"> carries the resolved mode, and data-theme-setting the choice; the stylesheets
//    switch their colour variables on :root[data-theme="dark"].
//  - Any element with data-theme-toggle becomes a one-tap 淺色／深色 switch (for headers); any element with
//    data-theme-choice gets the three-way 自動／淺色／深色 group (for footers). Changes fire "civiclens-theme" on window.
(()=>{
  let printing=false;
  const KEY="civiclens-theme",root=document.documentElement,media=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;
  const COLOR={light:"#f6f7f5",dark:"#121719"},LABEL={auto:"自動",light:"淺色",dark:"深色"};
  // The icon shows the mode a tap switches to: a moon in light mode, a sun in dark mode.
  const MOON='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const SUN='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const read=()=>{try{const v=localStorage.getItem(KEY);return v==="light"||v==="dark"?v:"auto"}catch{return "auto"}};
  const write=v=>{try{v==="auto"?localStorage.removeItem(KEY):localStorage.setItem(KEY,v)}catch{}};
  const resolve=s=>s==="auto"?(media&&media.matches?"dark":"light"):s;
  function meta(mode){let m=document.querySelector('meta[name="theme-color"]');if(!m&&document.head){m=document.createElement("meta");m.name="theme-color";document.head.append(m)}if(m)m.content=COLOR[mode]}
  function apply(setting){const mode=printing?"light":resolve(setting);root.dataset.theme=mode;root.dataset.themeSetting=setting;meta(mode);render();window.dispatchEvent(new CustomEvent("civiclens-theme",{detail:{setting,mode}}))}
  function render(){
    if(!document.body)return;
    const setting=root.dataset.themeSetting||"auto",mode=root.dataset.theme||"light";
    for(const b of document.querySelectorAll("[data-theme-toggle]")){
      if(!b.dataset.ready){b.dataset.ready="1";b.type="button";b.addEventListener("click",()=>{const next=(root.dataset.theme==="dark")?"light":"dark";write(next);apply(next)})}
      const to=mode==="dark"?"light":"dark";b.setAttribute("aria-label","改為"+LABEL[to]+"顯示（目前"+LABEL[mode]+(setting==="auto"?"，依裝置設定":"")+"）");
      b.title="改為"+LABEL[to]+"顯示";b.dataset.mode=mode;b.innerHTML=to==="dark"?MOON:SUN;
    }
    for(const box of document.querySelectorAll("[data-theme-choice]")){
      if(!box.dataset.ready){box.dataset.ready="1";box.setAttribute("role","group");box.setAttribute("aria-label","顯示模式");
        const lab=document.createElement("span");lab.className="theme-label";lab.textContent="顯示";lab.setAttribute("aria-hidden","true");box.append(lab);
        for(const v of ["auto","light","dark"]){const b=document.createElement("button");b.type="button";b.dataset.value=v;b.textContent=LABEL[v];b.addEventListener("click",()=>{write(v);apply(v)});box.append(b)}}
      for(const b of box.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.value===setting));
    }
  }
  apply(read());
  if(media){const on=()=>{if((root.dataset.themeSetting||"auto")==="auto")apply("auto")};media.addEventListener?media.addEventListener("change",on):media.addListener(on)}
  // Printing always uses the light palette: dark-mode text and fills are meant for a dark screen and would come out
  // pale grey on white paper. Only the resolved mode changes for the print run; the stored choice is untouched.
  // On paper a link cannot be followed, so each outside source also prints its address after the link (decoded, so a
  // Chinese path reads as text, not %E9%81%B8…, and a slash in a query as 「/」, not %2F, which is the same query). The
  // address goes beside the link, not inside it, so link names and layouts stay as they are; links in tables, menus and
  // maps are left out, where addresses would crowd names and numbers. In a row of links laid out as flex items (the home
  // page's source list, the gazette reader's tools) an address on its own would be an item of its own and could wrap to
  // the next line, away from its link and next to another; there the link and its address are held together in one
  // span.print-pair for the print run, and the link is put back where it was afterwards.
  const urls=on=>{for(const g of document.querySelectorAll(".print-pair"))g.replaceWith(g.firstChild);for(const s of document.querySelectorAll(".print-url"))s.remove();if(!on)return;
    // A link inside a closed fold is not printed; current Chromium still gives it client rects, so the fold is checked too.
    for(const a of document.querySelectorAll('main a[href^="http"]')){const shut=a.closest("details:not([open])");if(a.closest("table,nav,svg,.toc")||!a.getClientRects().length||shut&&a.closest("summary")?.parentElement!==shut)continue;
      let u=a.href;try{u=decodeURI(u)}catch{}u=u.replace(/^https?:\/\//,"").replace(/\/$/,"").replace(/\?[^#]*/,q=>q.replace(/%2F/gi,"/"));if(a.textContent.includes(u))continue;
      const s=document.createElement("span");s.className="print-url";s.textContent="（"+u+"）";
      if(/flex|grid/.test(getComputedStyle(a.parentElement).display)){const g=document.createElement("span");g.className="print-pair";a.before(g);g.append(a,s)}else a.after(s)}};
  // Short notes on method, sources and limits (details[data-print-open]) print open, as a reader would want them on
  // paper; each closes again afterwards unless the reader had opened it.
  const folds=on=>{for(const d of document.querySelectorAll(on?"details[data-print-open]:not([open])":"details[data-print-opened]")){d.open=on;if(on)d.dataset.printOpened="";else delete d.dataset.printOpened}};
  const print=on=>{if(on===printing)return;printing=on;const mode=on?"light":resolve(root.dataset.themeSetting||"auto");root.dataset.theme=mode;meta(mode);folds(on);urls(on)};
  addEventListener("beforeprint",()=>print(true));addEventListener("afterprint",()=>print(false));
  // On a slow connection the header arrives long before the end of the page: draw (and arm) each switch as soon as the
  // parser creates it, instead of leaving an empty, inert box until DOMContentLoaded.
  if(document.readyState==="loading"){const mo=new MutationObserver(()=>{if(document.querySelector("[data-theme-toggle]:not([data-ready]),[data-theme-choice]:not([data-ready])"))render()});mo.observe(root,{childList:true,subtree:true});document.addEventListener("DOMContentLoaded",()=>{mo.disconnect();render()})}else render();
  // Keeping the reader's place when the width changes (a phone turned sideways, a tablet's split view, a desktop
  // window resized): the page reflows, and the browser's scroll anchoring may hold a different element in place, so the
  // reader lost their line (on the home page by about 1,080 px going into a tablet's split view). The element at the
  // top of the screen is noted after each scroll and put back at the same height after the change, before the frame is
  // drawn, and again as the page's own scripts finish their reflow (0.3 and 0.8 s), unless the reader scrolls first.
  // The same element stays noted until the reader scrolls, so turning a phone and turning it back returns to it; a
  // table cell stands for its row, as narrow tables stack their cells.
  // A change of height alone (a phone's address bar) is left alone; sticky and fixed elements are not used.
  let mark=null,lastW=innerWidth,noteT=0,holdT=0,holding=false;
  const pinned=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){const p=getComputedStyle(n).position;if(p==="sticky"||p==="fixed")return true}return false};
  const note=()=>{mark=null;if(scrollY<1||!document.body)return;const w=root.clientWidth;
    for(const y of [16,56,112])for(const x of [w*.5,w*.25,w*.75]){let e=document.elementFromPoint(x,y);
      while(e&&e!==document.body&&getComputedStyle(e).display.startsWith("inline"))e=e.parentElement;if(e&&e.closest("tr"))e=e.closest("tr");
      // An item of a row of figures (dt, a card in a grid) stands for the block that starts at the same height, which
      // wraps into more rows when narrower.
      for(let q=e&&e.parentElement;e&&q&&q!==document.body&&q!==root;q=q.parentElement){const a=q.getBoundingClientRect();if(Math.abs(a.top-e.getBoundingClientRect().top)>4||a.height>innerHeight*1.5)break;e=q}
      if(!e||e===document.body||e===root||pinned(e))continue;const r=e.getBoundingClientRect();
      if(r.height&&r.height<innerHeight*1.5){mark={e,top:r.top};return}}};
  const place=()=>{if(!mark||!mark.e.isConnected)return;const r=mark.e.getBoundingClientRect();if(r.height&&Math.abs(r.top-mark.top)>1)scrollTo(0,scrollY+r.top-mark.top)};
  const release=()=>{holding=false;clearTimeout(holdT)};
  addEventListener("scroll",()=>{if(holding)return;clearTimeout(noteT);noteT=setTimeout(note,150)},{passive:true});
  for(const ev of ["wheel","touchstart","keydown","mousedown"])addEventListener(ev,()=>{if(holding){release();note()}},{passive:true});
  addEventListener("resize",()=>{if(innerWidth===lastW)return;lastW=innerWidth;clearTimeout(noteT);holding=true;place();clearTimeout(holdT);
    holdT=setTimeout(()=>{place();holdT=setTimeout(()=>{place();holding=false},500)},300)});
  window.civiclensTheme={get:()=>({setting:root.dataset.themeSetting,mode:root.dataset.theme}),set:v=>{if(LABEL[v]){write(v);apply(v)}}};
})();
