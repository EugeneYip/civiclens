import unittest,re
from pathlib import Path
R=Path(__file__).resolve().parents[1]
PARTIES=['中國國民黨','民主進步黨','台灣民眾黨','無']
def lum(h):
 h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
 c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c];return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def contrast(a,b):
 x,y=sorted([lum(a),lum(b)],reverse=True);return (x+0.05)/(y+0.05)
class PartyColourTests(unittest.TestCase):
 # Party colours are written out in five places (home map, home seat blocks, results page, 2024 page, the static 2024
 # summary); they must stay the same everywhere, and each must keep 3:1 against the card in both display modes
 # (WCAG 1.4.11), since map fills, swatches and seat bars sit directly on the card. V0.1.158 moved the KMT blue
 # from #2f5ea8 (2.52:1 on the dark card) to #3f6fc9.
 def palettes(self):
  out={}
  for f in ['scripts/app.js','scripts/explorer.js','scripts/history.js','scripts/results.js','scripts/build.py']:
   s=(R/f).read_text();m=re.search(r"(?:PC|SEATCOL)=\{([^}]*)\}",s);self.assertIsNotNone(m,f)
   out[f]={k:v.lower() for k,v in re.findall(r"""['"]([^'"]+)['"]\s*:\s*['"](#[0-9a-fA-F]{6})['"]""",m.group(1))}
  return out
 def test_same_everywhere(self):
  p=self.palettes();ref={k:p['scripts/app.js'][k] for k in PARTIES}
  for f,pal in p.items():self.assertEqual({k:pal[k] for k in PARTIES},ref,f)
  self.assertEqual(p['scripts/build.py'].get('無黨籍'),ref['無'])
  for f in ['scripts/app.js','scripts/explorer.js','scripts/history.js','scripts/results.js','scripts/build.py']:self.assertIn('#9c7f55',(R/f).read_text(),f+' other-party colour')
 def test_contrast_on_both_cards(self):
  css=(R/'scripts/style.css').read_text()
  light=re.search(r':root\{[^}]*--card:(#[0-9a-fA-F]{3,6})',css).group(1);dark=re.search(r':root\[data-theme="dark"\]\{[^}]*--card:(#[0-9a-fA-F]{6})',css).group(1)
  light='#ffffff' if light.lower() in ('#fff','#ffffff') else light
  for k,v in list(self.palettes()['scripts/app.js'].items())+[('其他','#9c7f55')]:
   for bg in (light,dark):self.assertGreaterEqual(round(contrast(v,bg),2),3.0,k+' '+v+' on '+bg)
