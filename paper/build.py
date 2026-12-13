# Fill the paper template (brand, signal-chain figure, references) and write paper.html.
import json, html
from chain import svg
# Needs next to it: img/ (simulation/figures/*.png, the cup and board renders), the FANG Display and
# Atkinson Hyperlegible Next woff2 files. The logo and the sources come straight from the site.
import re
site = open('../web/index.html').read()
b = {'mark': re.search(r'<g id="fang-mark">(.*?)</g>', site, re.S).group(1), 'word': re.search(r'<g id="fang-word">(.*?)</g>', site, re.S).group(1)}
src = []
for it in re.findall(r'<li id="s\d+">(.*?)</li>', site, re.S):
    links = re.findall(r'href="([^"]+)"[^>]*>(.*?)</a>', it, re.S)
    src.append({'text': html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', it))).strip(), 'links': links})
refs = []
for it in src:
    links = it['links']
    txt = html.escape(it['text'].rstrip('.'))
    urls = ' '.join(f'<a href="{html.escape(u)}">{html.escape(u)}</a>' for u, _ in links)
    refs.append(f'<li>{txt}. {urls}</li>')
GH = 'https://github.com/shaunakbuche/fang/blob/main/design/'
refs.append(f'<li>Buche S, Sood V. FANG rev A bench-test plan. 2026. <a href="{GH}bench-test-plan.md">{GH}bench-test-plan.md</a></li>')
refs.append(f'<li>Buche S, Sood V. FANG originality search: 19 patents and products checked. December 2026. <a href="{GH}originality-search.md">{GH}originality-search.md</a></li>')
refs.append(f'<li>Buche S, Sood V. FANG validation report, design stage. 2026. <a href="{GH}validation-report.md">{GH}validation-report.md</a></li>')
s = open('paper.src.html').read()
s = s.replace('{{MARK}}', b['mark']).replace('{{WORD}}', b['word']).replace('{{CHAIN}}', svg()).replace('{{REFS}}', '\n'.join(refs))
assert '{{' not in s
open('paper.html', 'w').write(s)
print(len(refs), 'references')
