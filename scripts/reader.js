"use strict";
(()=>{
const $=id=>document.getElementById(id), county=$("county"), office=$("office"), doc=$("doc"), frame=$("pdf"), viewer=$("viewer"), original=$("original"), load=$("load"), readerStatus=$("status"), directory=$("directory");
const officialURL=(value,pdf=false)=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='eebulletin.cec.gov.tw'&&!u.username&&!u.password&&!u.port&&(pdf?u.pathname.startsWith('/115/')&&u.pathname.endsWith('.pdf'):u.searchParams.get('dir')?.startsWith('115'))?u.href:null}catch{return null}};
const archiveURL=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='bulletin.cec.gov.tw'&&!u.username&&!u.password&&!u.port&&['/01選舉公報/04縣市長/115年/臺東縣縣長.pdf','/01選舉公報/04縣市長/115年/澎湖縣縣長.pdf'].includes(decodeURIComponent(u.pathname))&&!u.search&&!u.hash?u.href:null}catch{return null}};
const councilArchiveURL=value=>{try{const u=new URL(value)
return u.protocol==='https:'&&u.hostname==='bulletin.cec.gov.tw'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/01選舉公報\/0[56](直轄市議員|縣市議員)\/115年\/[^/]+\/[^/]+\.pdf$/.test(decodeURIComponent(u.pathname))?u.href:null}catch{return null}}

const effective=x=>['not_found','fetch_limit'].includes(x?.status)&&x.fallback?.status==='fetch_limit'&&archiveURL(x.fallback.url)?{...x,url:x.fallback.url,status:'fetch_limit',usingFallback:true}:x;
const pdfURL=value=>officialURL(value,true)||archiveURL(value)||councilArchiveURL(value);
let data,current=null,subject='',notice='';
function options(el,items,key,label){el.replaceChildren(...items.map(x=>{const o=document.createElement('option');o.value=x[key];o.textContent=x[label];return o}));el.disabled=!items.length}
const phone=()=>navigator.pdfViewerEnabled===false||matchMedia('(max-width:699px)').matches;
function stop(){frame.removeAttribute('src');viewer.hidden=true;load.textContent='在本頁載入'}
function syncURL(){const u=new URL(location.href);u.searchParams.set('county',county.value);u.searchParams.set('office',office.value);if(doc.value)u.searchParams.set('doc',doc.value);else u.searchParams.delete('doc');history.replaceState(null,'',u.pathname+u.search+u.hash)}
// The districts a gazette covers, one line per district: the district number, then its places, each kept on one line,
// with continuation lines under the places rather than under the number. A note in the label such as
// 「（縣長、縣議員合併公報）」 is repeated here, since the menu clips long labels on phones.
function scopeLines(box,text,note){const span=(c,t)=>{const s=document.createElement('span');if(c)s.className=c;if(t!==undefined)s.textContent=t;return s};box.replaceChildren();
 for(const line of text.split('\n')){if(!line)continue;const m=line.match(/^(第\d+選舉區)　(.*)$/),row=span('ds-line'),places=span('ds-places');
  for(const p of (m?m[2]:line).match(/[^、及]+[、及]?/g)||[])places.append(span('nw',p));
  if(m)row.append(span('ds-no',m[1]),' ');row.append(places);box.append(row)}
 if(note)box.append(span('ds-note',note))}
function selectDocument(auto=true){stop();const c=data.counties.find(x=>x.code===county.value),o=c.offices.find(x=>x.id===office.value);directory.href=officialURL(o.directory)||officialURL(c.directory);const districtDirectory=$('district-directory');districtDirectory.hidden=o.id!=='council';districtDirectory.href='districts.html?county='+c.code;current=effective(o.documents.find(x=>x.id===doc.value)||null);const u=current&&pdfURL(current.url);original.hidden=!u||current.status==='not_found';if(!original.hidden)original.href=u;else original.removeAttribute('href');load.disabled=!u||current.status==='not_found';subject=c.name+o.label+(current&&o.documents.length>1?'・'+current.label.split('｜')[0]:'');say(!current?'此職務請使用官方目錄選擇公報。':current.status==='not_found'?'原始連結回傳 404；請改用官方目錄。':current.usingFallback?'原入口無法取用，改提供中選會另一官方公報；檔案較大，載入可能較久。':current.status==='fetch_limit'?'中選會原始 PDF；檔案較大，載入可能較久。':'中選會原始 PDF。',!!current);const correction=$('correction'),scope=$('district-scope');correction.hidden=current?.correction?.url!=='https://web.cec.gov.tw/mect/article/66035';scope.hidden=!current?.district_scope;scopeLines(scope,current?.district_scope||'',(current?.label||'').match(/（[^（）]*合併公報）$/)?.[0]);const policy=$('policy-link'),role=['chief','council'].includes(o.id)?o.id:null,dn=current?.district_numbers?.[0];policy.hidden=!role||(role==='council'&&!Number.isInteger(dn));if(!policy.hidden)policy.href='./?county='+c.code+'&office='+role+(role==='council'?'&district='+dn:'')+'#directory';else policy.removeAttribute('href');const hint=$('pdf-hint');hint.hidden=load.disabled||!phone();$('pdf-why').textContent=matchMedia('(max-width:699px)').matches?'手機瀏覽器多無法在頁內翻閱 PDF':'此瀏覽器無法在頁內顯示 PDF';original.classList.toggle('primary',!load.disabled&&phone());syncURL();if(auto&&!load.disabled&&!phone())openPDF()}
function selectOffice(preferredDoc,auto=true){const c=data.counties.find(x=>x.code===county.value),o=c.offices.find(x=>x.id===office.value);options(doc,o.documents,'id','label');$('doc-row').hidden=o.documents.length<=1;if(o.documents.some(x=>x.id===preferredDoc))doc.value=preferredDoc;selectDocument(auto)}
function selectCounty(preferredOffice,preferredDoc,auto=true,anyOffice=false){const c=data.counties.find(x=>x.code===county.value);options(office,c.offices,'id','label');const known=c.offices.some(x=>x.id===preferredOffice);if(known)office.value=preferredOffice;
 if(preferredOffice&&!known){const other=data.counties.flatMap(x=>x.offices).find(x=>x.id===preferredOffice);notice+=(other?c.name+'無'+other.label+'選舉':'網址所指定之職務無法辨識')+'，改顯示'+c.offices[0].label+'公報。'}
 selectOffice(preferredDoc,auto&&(anyOffice||!preferredOffice||known))}
// The PDF frame fills the viewport below its own top edge (reader.css, at least 360px tall), so the page does not
// scroll around a scrolling frame. Its top is measured again whenever the text above it can change height.
function fitViewer(){if(!viewer.hidden)viewer.style.setProperty('--pdf-top',Math.round(viewer.getBoundingClientRect().top+scrollY)+'px')}
addEventListener('resize',fitViewer);document.fonts?.ready.then(fitViewer);
// The status names the gazette (a 縣市 change replaces it without a word otherwise) and is set once per document. The
// frame's load event cannot tell a PDF from an error page (both fire it, and the frame's content is another origin's),
// so nothing is announced as loaded: the line says from the start what to do if the frame stays blank.
function say(text,named=true){readerStatus.textContent=notice+(named&&subject?subject+'：':'')+text}
function openPDF(){if(load.disabled||!current)return;const u=pdfURL(current.url);if(!u)return;viewer.hidden=false;load.textContent='重新載入';$('pdf-hint').hidden=true;frame.title='中選會原始選舉公報：'+current.label;frame.src=u+'#view=FitH';say((current.usingFallback?'原入口無法取用，改載入中選會另一官方公報，檔案較大，內容尚未完整查核；':current.status==='fetch_limit'?'大型官方 PDF，載入可能較久，內容尚未完整查核；':'官方 PDF；')+'若畫面空白或無法翻頁，請開啟原始 PDF。');fitViewer()}
load.addEventListener('click',openPDF);
// A 縣市 change keeps the 職務 when the new 縣市 has it, so council gazettes can be compared county by county; otherwise
// it says so and opens the first gazette, as for any 縣市 change (an address asking for a missing 職務 opens nothing).
county.addEventListener('change',()=>{notice='';selectCounty(office.value,null,true,true)});office.addEventListener('change',()=>{notice='';selectOffice()});doc.addEventListener('change',()=>{notice='';selectDocument()});
// Until the index arrives, the page holds the space a 縣市長 or 議員 gazette will take, so the 2024 link and notes below
// do not jump when it loads: on phones, and at any width in a browser without a PDF viewer, the link to the PDF and
// the hint about opening it (and on narrow phones a second row of links); on other desktops the in-page viewer (its
// empty frame unpainted); for 議員 also the 公報／選區 menu and a line for the district's area. An inline script at
// the top of <main> decides before the first paint (main[data-pending] = chief or council, none for other offices,
// most of which have no gazette of their own; main[data-viewer=none] without a PDF viewer). Here the
// space is only released, in the same task in which selectDocument() shows or hides each part for the real document.
// Everything from the district line down stays invisible until then (its height depends on the document), and the
// empty 縣市 menu reads 「讀取中…」 meanwhile, so nothing visible moves; without JavaScript nothing is held.
const settled=()=>{delete $('main').dataset.pending};
fetch('data/gazettes.json').then(r=>{if(!r.ok)throw Error('catalog HTTP '+r.status);return r.json()}).then(d=>{
 if(!Array.isArray(d.counties)||d.counties.length!==22||new Set(d.counties.map(c=>c.code)).size!==22)throw Error('catalog identity');
 data={...d,counties:d.counties.map(c=>{
  if(!officialURL(c.directory)||!Array.isArray(c.offices)||!c.offices.length)throw Error('county '+c.code);
  return {...c,offices:c.offices.map(o=>{
   if(!officialURL(o.directory)||!Array.isArray(o.documents))throw Error('office '+c.code+' '+o.id);
   const documents=o.documents.filter(x=>(officialURL(x.url,true)||o.id==='council'&&councilArchiveURL(x.url))&&['retrieved_pdf','fetch_limit','not_found'].includes(x.status)).map(x=>{if(x.fallback&&(!archiveURL(x.fallback.url)||x.fallback.status!=='fetch_limit')){const y={...x};delete y.fallback;console.warn('Invalid PDF fallback',x.id);return y}return x});
   return {...o,documents};
  })};
 })};
 options(county,data.counties,'code','name');const p=new URLSearchParams(location.search),c=p.get('county');if(data.counties.some(x=>x.code===c))county.value=c;else if(c)notice='網址所指定之縣市代碼無法辨識，改顯示'+data.counties[0].name+'。';selectCounty(p.get('office'),p.get('doc'),true);settled();
}).catch(e=>{console.error('Gazette reader:',e);settled();$('pdf-hint').hidden=$('doc-row').hidden=$('district-scope').hidden=viewer.hidden=true;readerStatus.textContent='公報索引讀取失敗，請使用中選會官方目錄。';county.replaceChildren();county.disabled=office.disabled=doc.disabled=load.disabled=true});
})();
