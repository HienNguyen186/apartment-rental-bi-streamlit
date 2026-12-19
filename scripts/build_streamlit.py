import base64, json, re, sys
from pathlib import Path
d = Path(sys.argv[1]); out = Path(sys.argv[2])
html = (d/'index.html').read_text(encoding='utf-8')
css = next((d/'assets').glob('*.css')).read_text(encoding='utf-8')
css = re.sub(r'url\(\./([^)]+\.woff2)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode((d/'assets'/m.group(1)).read_bytes()).decode() + ')', css)
js = next((d/'assets').glob('*.js')).read_text(encoding='utf-8')
png = 'data:image/png;base64,' + base64.b64encode((d/'data/oof-distribution.png').read_bytes()).decode()
assert js.count('"./data/oof-distribution.png"') == 1
js = js.replace('"./data/oof-distribution.png"', json.dumps(png))
data = {n: json.loads((d/'data'/f'{n}.json').read_text(encoding='utf-8')) for n in ['listings','raw','experiments','holdout-diagnostics','oof-diagnostics']}
blob = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
shim = ('<script>window.__RENT_DATA__=' + blob + ';(function(){var f=window.fetch;window.fetch=function(u,o){var m=String(u).match(/data\\/([\\w-]+)\\.json$/);'
        'if(m&&window.__RENT_DATA__[m[1]])return Promise.resolve(new Response(JSON.stringify(window.__RENT_DATA__[m[1]]),{headers:{"Content-Type":"application/json"}}));return f(u,o)}})();'
        'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href^=\\"#\\"]");'
        'if(!a||a.getAttribute("href")==="#main")return;e.preventDefault();location.hash=a.getAttribute("href").slice(1)},true);</script>')
html = re.sub(r'<script type="module" crossorigin src="[^"]+"></script>\s*', '', html)
html = re.sub(r'<link rel="stylesheet" crossorigin href="[^"]+">', lambda m: '<style>' + css + '</style>', html)
html = re.sub(r'<link rel="icon"[^>]*>', '', html)
html = html.replace('<body><div id="root"></div></body>', '<body><div id="root"></div>' + shim + '<script type="module">' + js.replace('</script', '<\\/script') + '</script></body>')
out.write_text(html, encoding='utf-8'); print(out, out.stat().st_size)
