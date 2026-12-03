from pathlib import Path
import json, html, re
root=Path(__file__).resolve().parents[1]
d=json.loads((root/'data/election.json').read_text())
esc=html.escape
cards=''.join(f'<div class="county" role="listitem" data-name="{esc(c["name"])}" data-region="{esc(c["region"])}"><a href="{esc(c["url"],quote=True)}" target="_blank" rel="noopener noreferrer" aria-label="{esc(c["name"])}官方電子公報（另開視窗）">{esc(c["name"])} <span aria-hidden="true">↗</span></a></div>' for c in d['counties'])
rows=''.join(f'<tr><th scope="row">{esc(x["office"])}</th><td>{x["seats"]:,}</td><td>{x["registered"]:,}</td><td>{x["candidates"]:,}</td></tr>' for x in d['offices'])
sources=''.join(f'<article class="source"><div><span class="eyebrow">{esc(s["agency"])} · {esc(s["type"])}</span><h3>{esc(s["title"])}</h3><p>{esc(s["description"])}</p></div><a href="{esc(s["url"],quote=True)}" target="_blank" rel="noopener noreferrer" aria-label="原始來源 ↗（{esc(s["title"],quote=True)}）">原始來源 ↗</a></article>' for s in d['sources'])
electors=json.loads((root/'data/electors.json').read_text())
elector_json=json.dumps(electors,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
national=''.join(f'<div><span>{esc(label)}</span><strong>{n:,}</strong></div>' for label,n in zip(electors['labels'],electors['totals']))
chief=json.loads((root/'data/chief-sources.json').read_text())
chief_json=json.dumps(chief,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')

ref=json.loads((root/'data/referendum.json').read_text())
refres=json.loads((root/'data/referendum-result.json').read_text())
def announcement_no(no):
    """「（中選務字第1153150284號）」 is wider than a phone at 200% zoom; it may break after the issuing office's word, nowhere else."""
    m=re.fullmatch(r'(.+?字)(第\d+號)',no)
    if not m: return '<span class="nw">（'+esc(no)+'）</span>'
    return '<span class="nw">（'+esc(m[1])+'</span><span class="nw">'+esc(m[2])+'）</span>'


def render_ref(r):
    E=lambda x:esc(str(x))
    import re as _re
    def C(x):  # keep each clause together: break preferably after ，；
        parts=[p for p in _re.split(r'(?<=[，；。])(?=.)',str(x)) if p]
        return E(x) if len(parts)<2 else ''.join('<span class="clause">'+E(p)+'</span>' for p in parts)
    # 「· 第22案」 stays with 公投 (no-break spaces), so a narrow screen breaks after 全國性 and the dot never ends a line.
    o=['<div class="sectionhead"><h2>全國性公投\u00a0·\u00a0第'+E(r['case'])+'案</h2></div>']
    x=refres  # outcome as the CEC count site marks it (data/referendum-result.json); omitted until counting is complete
    if x.get('status')=='complete' and x.get('cec_result') in ('通過','不通過') and x['agree']+x['disagree']==x['valid']>0:
        pct=lambda n:f"{n/x['valid']*100:.2f}%"
        t=x['published_at'][5:16].replace('-','/').replace('T',' ')
        o.append('<p class="ref-outcome"><strong>投票結果：'+E(x['cec_result'])+'</strong><span><span class="nw">同意 '+f"{x['agree']:,}"+' 票</span><span class="nw">（'+pct(x['agree'])+'）</span></span><span><span class="nw">不同意 '+f"{x['disagree']:,}"+' 票</span><span class="nw">（'+pct(x['disagree'])+'）</span></span><span class="small">中選會計票網站標示（資料時間 '+E(t)+'）；開票明細見<a href="#results">本頁「'+E(r['vote']['date'][:3])+'年地方選舉結果」</a>。</span></p>')
    o.append('<div class="ref-main"><p class="eyebrow">主文</p><p class="ref-question">'+C(r['question'])+'</p>')
    o.append('<dl class="ref-facts">')
    facts=[('投票日',r['vote']['date']+' '+r['vote']['time']),('公投票',r['vote']['ballot_color']+'，於「同意」或「不同意」上方圈選欄擇一圈選'),('提案',r['proposer']['body']+'（'+r['proposer']['basis']+'）'),('投票權人',f"{r['electorate']['count']:,}\u00a0人"),('通過門檻',f"有效同意票多於不同意票，且達 {r['threshold']['votes_needed']:,}\u00a0票以上")]
    for k,v in facts: o.append('<div><dt>'+E(k)+'</dt><dd>'+C(v).replace('擇一圈選','<span class="nw">擇一圈選</span>')+'</dd></div>')  # keep 擇一 together
    o.append('</dl><p class="small">'+C(r['age_note'])+'</p></div>')
    def note(x):
        if isinstance(x,str): return '<li>'+E(x)+'</li>'
        return '<li>'+E(x['text'])+'<ol class="ref-sub">'+''.join('<li>'+E(i)+'</li>' for i in x['items'])+'</ol></li>'
    # reason
    o.append('<details class="ref-block"><summary><span>理由書全文（'+E(r['reason']['by'])+'提出）</span></summary><div class="ref-reason">')
    for p in r['reason']['paragraphs']:
        tag={'heading':'h3','item':'p','para':'p'}[p['kind']]; cls={'heading':'ref-h','item':'ref-item','para':''}[p['kind']]
        o.append(f'<{tag}'+(f' class="{cls}"' if cls else '')+'>'+E(p['text'])+f'</{tag}>')
    o.append('<p class="small">出處：<span class="nw">中選會'+E(r['announcement']['date'])+'公告</span>'+announcement_no(r['announcement']['no'])+'</p><p class="small">本案由立法院提出，公報未載政府機關意見書；正反雙方意見見「正反方意見發表會」。</p></div></details>')
    # hearings
    o.append('<details class="ref-block"><summary><span>正反方意見發表會（'+str(len(r['hearings']))+' 場）</span></summary><p class="small">'+C(r['hearings_note'])+'</p><div class="ref-hearings">')
    for h in r['hearings']:
        o.append('<article class="ref-hearing"><div class="ref-hmeta"><strong>第'+E(h['no'])+'場</strong><span>'+E(h['date'])+'・'+E(h['channel'])+'</span></div>')
        o.append('<dl class="ref-sides"><div><dt>正方</dt><dd>'+E(h['pro'])+'</dd></div><div><dt>反方</dt><dd>'+E(h['con'])+'</dd></div><div><dt>主持</dt><dd>'+E(h['host'])+'</dd></div></dl>')
        o.append('<div class="video-slot"><button type="button" class="video-play ref-play" data-video="'+E(h['video'])+'" data-title="'+E(r['title']+'意見發表會第'+str(h['no'])+'場')+'" aria-label="站內播放：第'+E(h['no'])+'場意見發表會"><img class="video-thumb" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/'+E(h['video'])+'/mqdefault.jpg"><span class="video-play-icon" aria-hidden="true">▶</span></button></div></article>')
    o.append('</div></details>')
    # threshold
    o.append('<details class="ref-block"><summary><span>通過門檻與通過後效果</span></summary>')
    o.append('<p><strong>'+E(r['threshold']['law'])+'</strong>：'+E(r['threshold']['text'])+'<strong>'+E(r['threshold']['fail_law'])+'</strong>：'+E(r['threshold']['fail_text'])+'</p>')
    o.append(f"<p>投票權人 {r['electorate']['count']:,} 人之四分之一為 {r['electorate']['count']/4:,.2f}，故有效同意票須達 {r['threshold']['votes_needed']:,} 票以上。"+E(r['threshold']['note'])+'</p>')
    o.append('<p><strong>'+E(r['effect']['law'])+'</strong>：'+E(r['effect']['text'])+'</p></details>')
    # how to vote
    o.append('<details class="ref-block"><summary><span>誰可以投、怎麼投（投票日規定紀錄）</span></summary><p class="small">以下為投票日前中選會公告之投票規定，保留作為紀錄。</p><h3 class="ref-h">投票權人資格</h3><p>'+E(r['eligibility'])+'</p><h3 class="ref-h">投票地點與攜帶證件</h3><p>投票地點：'+E(r['vote']['place'])+'。'+E(r['bring'])+'</p>')
    o.append('<h3 class="ref-h">投票流程</h3><ol class="ref-steps">'+''.join('<li><strong>'+E(a)+'</strong>'+E(b)+'</li>' for a,b in r['steps'])+'</ol>')
    o.append('<h3 class="ref-h">公投票式樣與圈選</h3><div class="ref-ballot-row"><figure class="ref-ballot"><div class="rb" aria-hidden="true"><div class="rb-box"></div><div class="rb-box"></div><div class="rb-opt">同意</div><div class="rb-opt">不同意</div><div class="rb-no">'+E(r['case'])+'</div><div class="rb-q">'+E(r['question'])+'</div></div><figcaption class="small">公投票'+E(r['vote']['ballot_color'])+'。使用選舉委員會製備之圈選工具，於「同意」或「不同意」上方圈選欄擇一圈蓋（依公投公報第五項式樣簡化重繪）。</figcaption></figure>')
    o.append('<div><p class="ref-label">下列情形之一者，公投票無效：</p><ul class="profile-list">'+''.join('<li>'+E(x)+'</li>' for x in r['invalid'])+'</ul></div></div>')
    o.append('<h3 class="ref-h">投票所內注意事項</h3><ul class="profile-list">'+''.join(note(x) for x in r['notes'])+'</ul>')
    o.append('<h3 class="ref-h">罰則摘錄</h3><ul class="profile-list">'+''.join('<li><strong>'+E(x['law'])+'</strong>：'+E(x['text'])+'</li>' for x in r['penalties'])+'</ul><p class="small">'+E(r['penalties_note'])+'</p></details>')
    # The source links are flex boxes (44px targets), which scripts/phrase.js leaves alone; their titles sit in one span
    # so they break between words (公民投票｜公報) rather than anywhere (案公民投票｜公報 at a larger text size, V0.1.177).
    o.append('<div class="ref-sources"><p class="small">資料來源（'+'{}年{}月{}日'.format(*(int(x) for x in r['checked_on'][:10].split('-')))+'核對）</p><ul>'+''.join('<li><a href="'+esc(s['url'],quote=True)+'" target="_blank" rel="noopener noreferrer"><span>'+E(s['title'])+'\u00a0↗</span></a></li>' for s in r['sources'])+'</ul></div>')
    return ''.join(o)
referendum_html=render_ref(ref)

# Home page summaries of both elections, rendered here so they need no fetch and cause no layout shift.
# Every number comes from the data files; only the labels are written here.
PC={'中國國民黨':'#3f6fc9','民主進步黨':'#2e9a5a','台灣民眾黨':'#23a3a6','無':'#7b848b','無黨籍':'#7b848b'}  # same colours as app.js and history.js
col=lambda p:PC.get(p,'#9c7f55')
pname=lambda p:'無推薦政黨' if p=='無' else p  # 「無」 = 無黨籍及未經政黨推薦, written as on the results pages
def ymd(s):
    y,m,d=(int(x) for x in s[:10].split('-'));return f'{y}年{m}月{d}日'
roc=lambda s:int(s[:4])-1911
def sw(p): return '<span class="rm-sw" style="background:'+col(p)+'" aria-hidden="true"></span>'
def seat_bar(parts,total):
    assert sum(n for _,n in parts)==total>0
    return '<div class="cs-bar" aria-hidden="true">'+''.join(f'<span style="width:{n/total*100:.3f}%;background:{col(p)}"></span>' for p,n in parts)+'</div>'
def party_line(parts): return '<ul class="ov-parties">'+''.join('<li>'+sw(p)+E(pname(p))+' <b>'+f'{n:,}'+'</b></li>' for p,n in parts)+'</ul>'
E=lambda x:esc(str(x))
hist=json.loads((root/'data/history-2024.json').read_text())
t11=json.loads((root/'data/term11-status.json').read_text())
ly11=json.loads((root/'data/legislators-term11.json').read_text())
rmap=json.loads((root/'data/results-map.json').read_text())
def cec(u): return u.startswith('https://vote.cec.gov.tw/')
def render_overview():
    o=['<div class="sectionhead"><h2 id="overview-h">選舉結果</h2><span class="tag">歷史紀錄</span></div><div class="ov-grid">']
    # 2026: mayors by party, council seats and the referendum, as the CEC count site marks them
    cs=rmap['counties'];c=rmap['council'];x=refres;d26=t11['election_2026']
    final=len(cs)==22 and all(k['status']=='final' and k.get('leader') and cec(k['source']) for k in cs)
    whole=c['final_races']==c['races'] and c['elected']==c['seats']==sum(p['seats'] for p in c['parties'])
    o.append('<article class="ov-card" aria-labelledby="ov26-h"><p class="ov-date">'+ymd(d26)+'</p><h3 id="ov26-h">'+f'{roc(d26)}年地方公職人員選舉暨公投第{x["case"]}案</h3><dl class="ov-facts">')
    if final:
        n={}
        for k in cs: n[k['leader']['party']]=n.get(k['leader']['party'],0)+1
        parts=sorted(n.items(),key=lambda kv:-kv[1])
        o.append(f'<div><dt>縣市長 {len(cs)} 席</dt><dd>'+seat_bar(parts,len(cs))+party_line(parts)+'</dd></div>')
    else: o.append('<div><dt>縣市長</dt><dd>尚未完成全部當選標示</dd></div>')
    if whole: o.append('<div><dt>縣市議員</dt><dd><b class="ov-big">'+f'{c["seats"]:,}'+'</b> 席・'+f'{c["races"]:,}'+' 個選區</dd></div>')
    if x.get('status')=='complete' and x.get('cec_result') in ('通過','不通過') and x['agree']+x['disagree']==x['valid']>0:
        pct=lambda v:f"{v/x['valid']*100:.2f}%"
        o.append(f'<div><dt>全國性公投第{x["case"]}案</dt><dd><b class="ov-big">'+E(x['cec_result'])+'</b>　<span class="nw">同意 '+pct(x['agree'])+'</span>・<span class="nw">不同意 '+pct(x['disagree'])+'</span></dd></div>')
    o.append('</dl>')
    if final and whole:
        t=rmap['published_at'];o.append('<p class="small">中選會計票網站已標示全部 '+f'{len(cs)+c["seats"]:,}'+' 席當選（縣市長 '+str(len(cs))+' 席、縣市議員 '+f'{c["seats"]:,}'+' 席；'+E(f'{int(t[5:7])}/{int(t[8:10])} {t[11:16]}')+'）；正式當選以中選會審定公告為準。</p>')
    o.append('<p class="ov-links"><a href="#results">地方選舉結果 ↓</a><a href="results.html">完整結果（含議員）→</a></p></article>')
    # 2024: the winning ticket, Legislative Yuan seats, and the 11th Legislative Yuan today
    p=hist['president']['national'];w=[t for t in p['tickets'] if t['elected']];comp=hist['legislators']['composition'];seats=hist['legislators']['seats']
    assert len(w)==1 and sum(r['total'] for r in comp)==seats
    w=w[0];d24=hist['vote_date'];parts=[(r['party'],r['total']) for r in comp]
    o.append('<article class="ov-card" aria-labelledby="ov24-h"><p class="ov-date">'+ymd(d24)+'</p><h3 id="ov24-h">'+f'{roc(d24)}年總統副總統及立法委員選舉</h3><dl class="ov-facts">')
    o.append('<div><dt>總統副總統</dt><dd>'+sw(w['party'])+'<b>'+E(w['president'])+'・'+E(w['vice'])+'</b>（'+E(pname(w['party']))+'）<span class="nw">當選｜得票率 '+f"{w['percent']:.2f}%"+'</span></dd></div>')
    o.append(f'<div><dt>立法委員 {seats} 席</dt><dd>'+seat_bar(parts,seats)+party_line(parts)+'</dd></div>')
    cur=t11['current']['by_party'];same=all(r['seats']==r['elected_2024'] for r in cur)
    o.append('<div><dt>第11屆立法委員現況</dt><dd>'+('各政黨席次與選舉結果相同' if same else '各政黨席次見下方')+'；'+str(len(t11['elected_2026']))+' 位現任區域立委經中選會標示當選 '+str(int(d26[:4]))+' 年縣市長</dd></div>')
    o.append('</dl><p class="small">'+E(hist['notice'])+'</p><p class="ov-links"><a href="#y2024">總統立委選舉結果 ↓</a><a href="history-2024.html">歷屆紀錄頁 →</a></p></article></div>')
    return ''.join(o)
def render_2024():
    p=hist['president']['national'];L=hist['legislators'];comp=L['composition'];d24=hist['vote_date']
    o=['<div class="sectionhead"><h2 id="y2024-h">'+f'{roc(d24)}年總統副總統及立法委員選舉結果</h2><a class="reader-link" href="history-2024.html"><span>完整紀錄 →</span></a></div>']
    o.append('<p class="archive-note"><strong>歷史紀錄</strong>'+ymd(d24)+'投票；票數與當選取自中選會選舉資料庫正式結果，本站未作任何估算或補值。</p><div class="y24-grid">')
    # president: tickets in ballot order, neutral bars
    assert sum(t['votes'] for t in p['tickets'])==p['valid'] and p['valid']+p['invalid']==p['ballots']
    o.append('<div class="y24-box"><div class="rl-title"><h3>'+E(hist['president']['name'])+'</h3><a class="small" href="history-2024.html#president">各縣市得票 →</a></div><ol class="y24-tickets">')
    for t in sorted(p['tickets'],key=lambda t:t['number']):
        o.append('<li><div class="rl-top"><span class="rl-label"><span class="y24-no">'+str(t['number'])+'號</span>'+E(t['president'])+'・'+E(t['vice'])+('<span class="elected-tag">當選</span>' if t['elected'] else '')+'</span><span class="rl-num">'+f"{t['percent']:.2f}%"+'</span></div>')
        o.append('<div class="y24-sub">'+sw(t['party'])+'<span>'+E(pname(t['party']))+'</span><span class="rl-num">'+f"{t['votes']:,}"+'\u00a0票</span></div><div class="rl-track" aria-hidden="true"><span class="rl-fill" style="width:'+f"{t['percent']:.2f}"+'%"></span></div></li>')
    o.append('</ol><p class="small">有效票 '+f"{p['valid']:,}"+'・無效票 '+f"{p['invalid']:,}"+'・投票率 '+f"{p['turnout']:.2f}%"+'</p></div>')
    # Legislative Yuan: seat bar with a text list
    seats=L['seats'];assert sum(r['regional']+r['indigenous']+r['party_list'] for r in comp)==seats==sum(r['total'] for r in comp)
    o.append('<div class="y24-box"><div class="rl-title"><h3>'+E(L['name'])+f' {seats} 席</h3><a class="small" href="history-2024.html#legislators">席次與當選人 →</a></div>'+seat_bar([(r['party'],r['total']) for r in comp],seats)+'<ul class="y24-seats">')
    for r in comp: o.append('<li>'+sw(r['party'])+'<span class="cs-p">'+E(pname(r['party']))+'</span><span class="cs-n">'+str(r['total'])+' 席</span><small>區域 '+str(r['regional'])+'・原住民 '+str(r['indigenous'])+'・不分區 '+str(r['party_list'])+'</small></li>')
    o.append('</ul><p class="small">區域 '+str(len(L['regional']))+' 席、平地及山地原住民各 '+str(L['lowland']['seats'])+' 席、全國不分區及僑居國外國民 '+str(L['party_list']['seats'])+' 席。</p></div></div>')
    # 11th Legislative Yuan today (data/term11-status.json)
    S=t11;cur=S['current']['by_party'];assert sum(r['seats'] for r in cur)==S['current']['total']==seats
    area={m['name']:m['area'] for m in ly11['members']}
    left=[c for c in S['changes'] if c['kind']=='離職'];join=[c for c in S['changes'] if c['kind']=='遞補']
    pl=all(area.get(c['name'])=='全國不分區及僑居國外國民' for c in S['changes'])
    unit=lambda xs:'位' if len({c['name'] for c in xs})==len(xs) else '人次'
    o.append('<div class="y24-box t11" id="term11" aria-labelledby="t11-h"><div class="rl-title"><h3 id="t11-h">第11屆立法委員現況</h3><span class="small">資料日期 '+ymd(S['as_of'])+'</span></div>')
    same=all(r['seats']==r['elected_2024'] for r in cur)
    o.append('<p>現有 '+str(S['current']['total'])+' 席依立法院資料之黨籍：'+'、'.join('<span class="nw">'+E(r['party'])+' '+str(r['seats'])+' 席'+('' if same else '（'+str(int(d24[:4]))+' 年當選 '+str(r['elected_2024'])+' 席）')+'</span>' for r in cur)+('，與 '+str(int(d24[:4]))+' 年選舉結果相同'+('（無黨籍於選舉結果為「無推薦政黨」）' if any(r['party']=='無黨籍' for r in cur) else '')+'。' if same else '。')+'</p>')
    if left or join: o.append('<p>選後'+('全國不分區立委 ' if pl else '立委 ')+str(len(left))+' '+unit(left)+'離職、'+str(len(join))+' '+unit(join)+('依政黨登記名單遞補' if pl else '遞補')+'；異動明細見<a href="history-2024.html#term11">歷屆紀錄頁「立委現況」</a>。</p>')
    el=S['elected_2026']
    if el:
        assert all(area.get(e['name'])==e['ly_area'] and '不分區' not in e['ly_area'] and '原住民' not in e['ly_area'] and cec(e['source']) for e in el)
        t=max(e['published_at'] for e in el);d26=S['election_2026']
        o.append('<p>'+str(int(d26[:4]))+' 年地方選舉中，下列 '+str(len(el))+' 位現任區域立委經中選會計票網站標示當選縣市長（'+E(f'{int(t[5:7])}/{int(t[8:10])} {t[11:16]}')+'）：</p>')
        # The scroll box holds the table at 195px (a phone at 200% zoom), where its three columns need about 200px; it takes
        # the table's margins, so the layout is unchanged where the table fits, and scripts/app.js drops its tab stop then.
        o.append('<div class="t11-wrap" tabindex="0" role="region" aria-label="現任區域立委經標示當選縣市長，可橫向捲動"><table class="t11-table"><caption class="sr-only">現任區域立委經標示當選縣市長</caption><thead><tr><th scope="col">姓名</th><th scope="col">現任立委選區</th><th scope="col">'+str(int(d26[:4]))+' 年當選</th></tr></thead><tbody>')
        for e in el: o.append('<tr><th scope="row" class="t11-n">'+E(e['name'])+'</th><td>'+E(e['ly_area'])+'</td><td><a href="'+esc(e['source'],quote=True)+'" target="_blank" rel="noopener noreferrer">'+E(e['office'])+'<span class="sr-only">（中選會計票網站，另開視窗）</span></a></td></tr>')
        o.append('</tbody></table></div>')
        law=S['law'];assert '三個月內完成補選投票' in law['text'] and '不足一年時，不予補選' in law['text'] and law['url'].startswith('https://law.moj.gov.tw/')
        o.append('<p>如其立委職務出缺，依公職人員選舉罷免法第73條，區域立委應於出缺之日起三個月內完成補選；所遺任期不足一年時不予補選。補選日期以中選會公告為準，本站將於公告後更新。</p>')
        # The article itself folds away on the home page (the 2024 page shows the same text); the summary above states the rule.
        o.append('<details class="t11-law-d"><summary><span>'+E(law['name'])+'條文</span></summary><blockquote class="t11-law" cite="'+esc(law['url'],quote=True)+'"><p>'+E(law['text'])+'</p><p class="small"><a href="'+esc(law['url'],quote=True)+'" target="_blank" rel="noopener noreferrer">'+E(law['name'])+'<span class="nw">（全國法規資料庫）↗</span></a></p></blockquote></details>')
    for b in S['by_elections']:  # filled only from a CEC announcement (district, date, source; checked by build_term11_status.py)
        y,m,d=(int(x) for x in b['date'].split('-'))
        o.append('<p class="t11-by"><b>'+E(b['district'])+'</b>：<time datetime="'+E(b['date'])+'">'+f'{y}年{m}月{d}日'+'</time> 投票（<a href="'+esc(b['source'],quote=True)+'" target="_blank" rel="noopener noreferrer">中選會公告 ↗</a>）</p>')
    o.append('<p class="small">'+E(S['notice'])+'</p></div>')
    o.append('<p class="y24-links"><span>歷屆紀錄頁：</span><a href="history-2024.html#president">總統副總統</a><a href="history-2024.html#regional">區域立委</a><a href="history-2024.html#indigenous">原住民立委</a><a href="history-2024.html#party-list">全國不分區</a><a href="history-2024.html#term11">立委現況</a><a href="history-2024.html#media">影音與公投</a></p>')
    return ''.join(o)
def render_dir_pick():
    d26=t11['election_2026'];d24=hist['vote_date']
    return ('<div class="dir-pick"><div class="dir-tile dir-here"><h3><span class="ov-date">'+ymd(d26)+'</span>'+f'{roc(d26)}年地方公職人員選舉</h3><p class="small">縣市長、縣市議員等候選人名冊、學經歷與官方公報政見；於下方選擇縣市或搜尋姓名。</p><p class="dir-links"><a href="districts.html">完整選區索引 →</a><span class="tag" id="count">'+str(len(d['counties']))+' 縣市</span></p></div>'
        '<div class="dir-tile"><h3><span class="ov-date">'+ymd(d24)+'</span>'+f'{roc(d24)}年總統副總統及立法委員選舉</h3><p class="small">選舉公報所載政見、學歷、經歷（逐字轉錄），收錄於歷屆紀錄頁：</p><p class="dir-links"><a href="history-2024.html#president">總統副總統 →</a><a href="history-2024.html#regional">區域立委 →</a><a href="history-2024.html#party-list">全國不分區 →</a></p></div></div>')
overview_html=render_overview();y2024_html=render_2024();dir_pick_html=render_dir_pick()
page=(root/'scripts/template.html').read_text().replace('<!--COUNTIES-->',cards).replace('<!--ROWS-->',rows).replace('<!--SOURCES-->',sources).replace('<!--ELECTORS-->',elector_json).replace('<!--NATIONAL-->',national).replace('<!--REFERENDUM-->',referendum_html).replace('<!--OVERVIEW-->',overview_html).replace('<!--Y2024-->',y2024_html).replace('<!--DIR_PICK-->',dir_pick_html).replace('<!--CHIEF_SOURCES-->',chief_json).replace('<!--THEME-->',(root/'scripts/theme.js').read_text()).replace('<!--CSS-->',(root/'scripts/style.css').read_text()).replace('<!--JS-->',(root/'scripts/app.js').read_text()+'\n'+(root/'scripts/phrase.js').read_text()).replace('<!--VERSION-->',(root/'VERSION').read_text().strip())
(root/'index.html').write_text(page)
