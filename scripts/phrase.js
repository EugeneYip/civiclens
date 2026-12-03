// Phrase-aware line breaking for Traditional Chinese.
// Browsers wrap CJK text between any two characters, which splits words such as 精神 or 非核家園
// across lines. This script segments text into words with Intl.Segmenter and inserts <wbr> only at
// word boundaries; CSS (html.phrase) then sets word-break:keep-all so lines break only there, at
// spaces, or (as a last resort) wherever overflow-wrap allows. Text content is unchanged: <wbr> adds
// no characters, so copying, searching and screen readers see the original text.
(()=>{
  if(typeof Intl==="undefined"||typeof Intl.Segmenter!=="function"||!window.MutationObserver)return;
  const seg=new Intl.Segmenter("zh-Hant",{granularity:"word"});
  const HAN=/[㐀-鿿豈-﫿]/, OPEN=/[「『（〔【《〈(“‘]/, CLOSE=/[，。、；：」』）〕】》〉！？…,.;:!?)”’]/;
  const SKIP=new Set(["SCRIPT","STYLE","TEXTAREA","OPTION","OPTGROUP","SELECT","INPUT","CODE","PRE","svg","TITLE","NOSCRIPT"]);
  // In links, buttons, summaries, labels and header cells the text becomes an accessible name, and a <wbr> there
  // made names read as 「本 選區 官方 …」. Their words are wrapped in <span class="pw"> instead; CSS puts a zero-width
  // space with empty alternative text between two such spans, so lines break between words and the name is unchanged.
  // Headings, captions and legends name their sections, tables and groups the same way.
  const NAMED=new Set(["A","BUTTON","SUMMARY","LABEL","TH","H1","H2","H3","H4","H5","H6","CAPTION","LEGEND"]),CONTROL=new Set(["A","BUTTON","SUMMARY","LABEL","TH"]);
  const done=new WeakSet();
  const LAT=/[A-Za-z]/;
  // An office name with a bracketed alternative (縣（市）長, 村（里）長, 鄉（鎮、市）民代表) is kept whole: browsers may break after a
  // closing bracket even under word-break:keep-all, which left 長 alone on the next line at larger text sizes (V0.1.177).
  // The name has no word boundary inside, and apply() sets it in a no-wrap span; the text itself is unchanged.
  // Words the dictionary keeps whole that are too long for a narrow column, with the break that reads naturally: as one
  // word, 中國國民黨 could only be split anywhere (中國國｜民黨) in a two-column seat list at a larger text size (V0.1.177).
  const SPLIT=new Map([["中國國民黨",["中國","國民黨"]]]);
  const GLUE=/[㐀-鿿豈-﫿][（(][㐀-鿿豈-﫿、]{1,3}[）)][㐀-鿿豈-﫿]/g;
  const breakable=(a,b)=>!CLOSE.test(b)&&!OPEN.test(a)&&(HAN.test(a)||CLOSE.test(a)||(LAT.test(a)&&HAN.test(b)))&&(HAN.test(b)||OPEN.test(b)||(LAT.test(b)&&HAN.test(a)));
  function skipped(n){for(let p=n.parentNode;p&&p.nodeType===1;p=p.parentNode)if(SKIP.has(p.nodeName)||p.isContentEditable)return true;return false}
  function named(n,set=NAMED){for(let p=n.parentNode;p&&p.nodeType===1;p=p.parentNode)if(set.has(p.nodeName))return true;return false}
  // Split a text node into word-sized runs separated by <wbr>. Inside a flex or grid container each
  // child would become its own item, so the runs are then kept together in one inline <span>. Text
  // styled not to wrap is left alone, because <wbr> would still add a break opportunity there.
  function pieces(t){
    if(done.has(t))return null;done.add(t);
    const s=t.nodeValue;if(!s||s.length<2||!HAN.test(s)||!t.parentNode||skipped(t))return null;
    const words=named(t);if(s.length<4&&!words)return null;
    // Text already set in word spans by the page (<span class="pw">) breaks only between those spans.
    if(t.parentNode.classList&&t.parentNode.classList.contains("pw"))return null;
    // A short quotation (up to six characters between 「 and 」, such as 「不同意」 or 「在本頁載入」) stays on one
    // line: the segmenter's dictionary lacks some words (載入 comes back as 載|入), and a split quoted term reads badly.
    const guard=new Set();for(const m of s.matchAll(/「[^「」\s]{2,6}」/g))for(let i=m.index+2;i<m.index+m[0].length-1;i++)guard.add(i);
    // Words the dictionary splits outside quotation marks too (逐筆 comes back as 逐|筆).
    for(const m of s.matchAll(/逐筆|載入/g))guard.add(m.index+1);
    for(const m of s.matchAll(GLUE))for(let i=m.index+1;i<m.index+m[0].length;i++)guard.add(i);
    const parts=[];let cur="",pos=0;
    for(const {segment:g} of seg.segment(s))for(const segment of SPLIT.get(g)||[g]){if(cur&&!guard.has(pos)&&breakable(cur[cur.length-1],segment[0])){parts.push(cur);cur=segment}else cur+=segment;pos+=segment.length}
    parts.push(cur);
    // A last word of one character (黨 in 「台灣麻將最大黨」, 法 in 「…自然法」, 稿 in 「新聞稿 ↗」; closing punctuation and arrows aside)
    // joins the word before it, so a wrapped name never ends with that character alone on its own line.
    if(parts.length>1){const last=parts[parts.length-1],core=last.replace(/[\s↗→↓←，。、；：」』）〕】》〉！？…,.;:!?)”’]+$/,"");if(core.length===1&&HAN.test(core))parts.splice(-2,2,parts[parts.length-2]+last)}
    // In a link, button or heading, a name that is a single word (「新聞稿 ↗」, 「公報」) is still set in one word span:
    // links break between any two characters (word-break:normal, for the flex ones left as they are), which split
    // 「新聞｜稿 ↗」 at a line end.
    if(parts.length<2)return words&&/[㐀-鿿豈-﫿]{2}/.test(s)||s.search(GLUE)>-1?parts:null;
    return parts;
  }
  // A run of text as nodes, with each bracketed office name (GLUE) in a no-wrap span; every new text node is marked done.
  function glue(s){const f=document.createDocumentFragment();let at=0;
    for(const m of s.matchAll(GLUE)){if(m.index>at)f.append(s.slice(at,m.index));const w=document.createElement("span");w.className="nw";w.append(m[0]);f.append(w);at=m.index+m[0].length}
    if(at<s.length)f.append(s.slice(at));for(const c of f.childNodes)done.add(c.nodeType===3?c:c.firstChild);return f}
  function apply(t,parts,boxed){
    if(!t.parentNode)return;
    const f=boxed?document.createElement("span"):document.createDocumentFragment(),words=named(t);
    // A closing arrow (「原始發言 ↗」) stays with the word before it: the space before it sits in a no-wrap span, so the
    // arrow never ends up alone on the last line. The text itself (and so the copied text and the name) is unchanged.
    parts.forEach((p,i)=>{const m=i===parts.length-1&&/^([\s\S]*\S)(\s+[↗→↓←])$/.exec(p),n=glue(m?m[1]:p);let tail=null;
      if(m){const a=document.createTextNode(m[2]);done.add(a);tail=document.createElement("span");tail.className="nw";tail.appendChild(a)}
      if(words){const w=document.createElement("span");w.className="pw";w.appendChild(n);if(tail)w.appendChild(tail);f.appendChild(w)}
      else{if(i)f.appendChild(document.createElement("wbr"));f.appendChild(n);if(tail)f.appendChild(tail)}});
    t.parentNode.replaceChild(f,t);
  }
  function process(nodes){
    const jobs=[],flex=new Map();
    for(const t of nodes){const parts=pieces(t);if(!parts)continue;const p=t.parentNode;
      if(!flex.has(p)){const cs=getComputedStyle(p),ws=cs.textWrapMode||cs.whiteSpace||"";let d=cs.display;if(d==="none"&&p.hidden){p.hidden=false;d=getComputedStyle(p).display;p.hidden=true}flex.set(p,/nowrap|^pre$/.test(ws)?null:/flex|grid/.test(d))}
      // A flex or grid link or button keeps its text as is: a wrapping span would become a flex item, and copied
      // text and innerText would gain line breaks around it.
      const boxed=flex.get(p);if(boxed!==null&&!(boxed&&named(t,CONTROL)))jobs.push([t,parts,boxed])}
    for(const [t,parts,boxed] of jobs)apply(t,parts,boxed);
  }
  function collect(root,list){
    if(root.nodeType===3){if(!done.has(root))list.push(root);return}
    if(root.nodeType!==1||SKIP.has(root.nodeName))return;
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(w.nextNode())if(!done.has(w.currentNode))list.push(w.currentNode);
  }
  document.documentElement.classList.add("phrase");
  function start(){
    const first=[];collect(document.body,first);process(first);
    new MutationObserver(rs=>{const list=[];for(const r of rs){if(r.type==="characterData"){done.delete(r.target);list.push(r.target)}else r.addedNodes.forEach(n=>collect(n,list))}if(list.length)process(list)}).observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  // Text is segmented before the first paint, so its lines do not change afterwards and push the page down (V0.1.172):
  // the reader pages load this file with defer and blocking="render" in <head>, and the home page runs it inline at
  // the end of <body>, where it starts at once instead of waiting for DOMContentLoaded (that waits for the deferred
  // explorer.js); anything parsed after it is handled by the observer.
  if(document.body)start();else document.addEventListener("DOMContentLoaded",start);
})();
