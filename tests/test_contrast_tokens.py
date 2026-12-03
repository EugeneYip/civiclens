import unittest,re
from pathlib import Path
R=Path(__file__).resolve().parents[1]
def lum(h):
 h=h.lstrip('#')
 if len(h)==3:h=''.join(c*2 for c in h)
 c=[int(h[i:i+2],16)/255 for i in (0,2,4)];c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c];return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def contrast(a,b):
 x,y=sorted([lum(a),lum(b)],reverse=True);return (x+0.05)/(y+0.05)
def tokens(css):
 light=dict(re.findall(r'(--[\w-]+):(#[0-9a-fA-F]{3,6})\b',re.search(r':root\{([^}]*)\}',css).group(1)))
 dark=dict(re.findall(r'(--[\w-]+):(#[0-9a-fA-F]{3,6})\b',re.search(r':root\[data-theme="dark"\]\{([^}]*)\}',css).group(1)))
 return light,dark
class ContrastTokenTests(unittest.TestCase):
 # Borders that are the only edge of a control or a legend swatch need 3:1 against the surfaces they sit on, in both
 # display modes (WCAG 1.4.11). V0.1.158 raised the light menu border from #aab8b8 (2.05:1 on white) and the tie
 # swatch border from #b5bec1 (1.89:1).
 def check(self,f,names):
  light,dark=tokens((R/f).read_text())
  for mode,t in (('light',light),('dark',dark)):
   for n in names:
    for bg in ('--card','--paper'):
     self.assertGreaterEqual(round(contrast(t[n],t[bg]),2),3.0,f+' '+mode+' '+n+' '+t[n]+' on '+bg+' '+t[bg])
 def test_reader_pages(self):self.check('assets/reader.css',['--field-line','--cm-tie-line'])
 def test_home(self):self.check('scripts/style.css',['--field'])
 # Controls whose only edge is their border take the menu border, not the faint card line (1.22:1 in light mode): the
 # gazette reader's 「在本頁載入」 and the header's mode switch on every page (V0.1.162).
 def test_control_borders(self):
  r=(R/'assets/reader.css').read_text();h=(R/'scripts/style.css').read_text()
  self.assertIn('#load{background:var(--card);color:var(--ink);border-color:var(--field-line)',r)
  self.assertRegex(r,r'\.theme-toggle\{[^}]*border:1px solid var\(--field-line\)')
  self.assertRegex(h,r'\.theme-toggle\{[^}]*border:1px solid var\(--field\)')
 # The compare bar is dark (#20343e) in both modes; the light-mode focus colour is 2.47:1 on it, so focus inside the bar
 # takes its own colour, 3:1 or more on the bar (WCAG 1.4.11; V0.1.165).
 def test_compare_bar_focus(self):
  h=(R/'scripts/style.css').read_text();light,dark=tokens(h)
  bar=re.search(r'\.compare-bar\{[^}]*background:(#[0-9a-fA-F]{6})',h).group(1)
  self.assertIn('.compare-bar :focus-visible{outline-color:var(--bar-focus)}',h)
  for t in (light,dark):self.assertGreaterEqual(round(contrast(t.get('--bar-focus',light['--bar-focus']),bar),2),3.0)
