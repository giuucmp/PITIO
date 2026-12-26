"""Crea l'indice offline nella cartella estratta delle schermate di P.I.T.I.O."""
from base64 import b64encode
from hashlib import sha256
from html import escape
from pathlib import Path
import re
from sys import argv
from urllib.parse import quote

root = Path(__file__).resolve().parents[2]


def album(images):
    """Le foto di ingresso sono coppie di percorsi relativi e byte PNG."""
    chapters = {}
    seen = set()
    for path, data in sorted(images):
        assert re.fullmatch(r'\d\d [^/]+/\d\d [^/]+\.png', path)
        assert data[:8] == b'\x89PNG\r\n\x1a\n'
        digest = sha256(data).digest()
        assert digest not in seen, path
        seen.add(digest)
        group, name = path.split('/')
        chapters.setdefault(group, []).append((name[:2], name[3:-4], quote(path)))
    assert chapters
    links = []
    sections = []
    for group, items in chapters.items():
        chapter = escape(group[3:])
        links.append(f'<a href="#cap{group[:2]}">{chapter}</a>')
        frames = ''.join(
            f'<a class="still" href="{url}" data-chapter="{chapter}">'
            f'<img loading="lazy" decoding="async" alt="" src="{url}">'
            f'<span><em>{n}</em> {escape(title)}</span></a>' for n, title, url in items)
        sections.append(f'<section id="cap{group[:2]}"><h2><em>{group[:2]}</em> {chapter}</h2><div>{frames}</div></section>')

    fonts = []
    ofl = []
    for family, weight in [('anton', 400), ('barlow-condensed', 700)]:
        path = root / 'node_modules/@fontsource' / family
        font = path / 'files' / f'{family}-latin-{weight}-normal.woff2'
        binary = b64encode(font.read_bytes()).decode('ascii')
        fonts.append('@font-face{font-family:' + family + ';font-weight:' + str(weight) +
                     ';src:url(data:font/woff2;base64,' + binary + ') format("woff2")}')
        ofl.append(escape((root / 'licenses' / (family + '.txt')).read_text()))

    return (PAGE.replace('<!--FONTS-->', '\n'.join(fonts)).replace('<!--COUNT-->', str(len(seen)))
            .replace('<!--NAV-->', ''.join(links)).replace('<!--INDEX-->', ''.join(sections))
            .replace('<!--LICENSES-->', '\n\n'.join(ofl)))


PAGE = r"""<!doctype html>
<html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>P.I.T.I.O · Diario di bordo</title>
<style>
<!--FONTS-->
*{box-sizing:border-box}html{color-scheme:dark;scroll-padding-top:12px}
body{margin:0 auto;padding:24px max(16px,4vw) 44px;max-width:1700px;background:#081428;color:#fff4d5;font:700 18px barlow-condensed,sans-serif}
a,button{cursor:pointer;color:inherit;text-decoration:none}a:focus-visible,button:focus-visible{outline:3px solid #ffe164;outline-offset:3px}
a:hover,button:hover{color:#ff904c}h1,h2{font:400 2rem anton,sans-serif;text-transform:uppercase;margin:0}
header{display:flex;align-items:end;justify-content:space-between;gap:12px;flex-wrap:wrap}
h1{font-size:clamp(34px,6.6vw,80px);line-height:1.15;letter-spacing:.015em}
header b,em{font-style:normal;color:#ff8945;letter-spacing:.06em}
header b{font-size:1.1rem;display:block;margin-bottom:6px;letter-spacing:.16em}
header a{padding:10px 24px;color:#0a1a2e;background:#55e2ce;transform:skew(-6deg);font:20px anton,sans-serif}
header a:hover{background:#ff904c;color:#081428}
nav{display:flex;gap:0 20px;flex-wrap:wrap;margin:26px 0 36px;border-block:1px solid #405069;color:#6fe6d5}
nav a{display:flex;align-items:center;min-height:44px}
section{margin-bottom:40px}h2{font-size:1.45rem;margin-bottom:14px}h2 em{font-size:.85em;margin-right:6px}
section div{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,238px),1fr));gap:22px 14px}
.still{min-width:0;display:grid;gap:6px}
.still img{display:block;width:100%;aspect-ratio:1.77;object-fit:contain;background:#030a16;border-top:2px solid #254b60}
.still:hover img{border-color:currentColor}span em{margin-right:5px;font-variant-numeric:tabular-nums}
details{font:13px system-ui;color:#aec2d5}summary{cursor:pointer;padding:12px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}
body:has(dialog[open]){overflow:hidden}
dialog{background:#040b17;color:inherit;position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;overflow:hidden;border:0;margin:0;padding:max(4px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
dialog::backdrop{background:#040b17}
dialog img{width:100%;height:100%;object-fit:contain;touch-action:pan-y pinch-zoom}
dialog div{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px}
button{color:#fef2d4;background:#142b45;border:0;min-width:46px;min-height:44px;font:700 19px barlow-condensed,sans-serif}
dialog a,dialog strong{color:#65dfcf;padding:10px 6px}
#caption{line-height:1.15;text-align:center;padding:3px 0}
</style>
<body>
<header><div><b>P.I.T.I.O</b><h1>Diario di bordo</h1></div><a href="https://pitio-production.up.railway.app">GIOCA ↗</a></header>
<nav aria-label="Capitoli"><!--NAV--></nav>
<main><!--INDEX--></main>
<footer><!--COUNT--> schermate di gioco · Porto Empedocle / Linosa / Lampedusa</footer>
<details><summary>Licenze dei caratteri</summary><pre><!--LICENSES--></pre></details>
<dialog aria-labelledby="caption">
 <div><strong id="counter"></strong><a id="raw" target="_blank" rel="noopener">Apri PNG ↗</a><button type="button" aria-label="Chiudi" id="close">×</button></div>
 <img alt="" id="picture">
 <div><button id="prev" aria-label="Precedente">←</button><span id="caption" aria-live="polite"></span><button id="next" aria-label="Successiva">→</button></div>
</dialog>
<script>
const $=s=>document.querySelector(s), frames=[...document.querySelectorAll('.still')], panel=$('dialog'), photo=$('#picture')
let at=0, finger=null
function show(n){
 at=(n+frames.length)%frames.length
 const link=frames[at], label=link.querySelector('span').textContent.slice(3)
 photo.src=link.href
 photo.alt=link.dataset.chapter+' · '+label
 $('#caption').textContent=label
 $('#counter').textContent=String(at+1).padStart(2,'0')+' / '+frames.length
 $('#raw').href=link.href
 if(!panel.open)panel.showModal()
}
if(panel.showModal)frames.forEach((frame,n)=>frame.onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 e.preventDefault();show(n)
})
$('#prev').onclick=()=>show(at-1)
$('#next').onclick=()=>show(at+1)
$('#close').onclick=()=>panel.close()
panel.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight')show(at+1)
 if(e.key==='ArrowLeft')show(at-1)
})
photo.ontouchstart=e=>finger=e.touches.length===1?e.touches[0]:null
photo.ontouchend=e=>{
 if(!finger)return
 const dx=e.changedTouches[0].clientX-finger.clientX, dy=e.changedTouches[0].clientY-finger.clientY
 finger=null
 if(Math.abs(dx)>45&&Math.abs(dx)>1.4*Math.abs(dy))show(at+(dx<0?1:-1))
}
photo.ontouchcancel=()=>finger=null
</script></body></html>"""

if __name__ == '__main__':
    folder = Path(argv[1]).resolve()
    content = album([(p.relative_to(folder).as_posix(), p.read_bytes()) for p in folder.glob('[0-9][0-9] */*.png')])
    (folder / 'Album.html').write_text(content, encoding='utf-8')

