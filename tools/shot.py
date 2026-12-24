# 見たい場面を呼び出して撮る: python tools/shot.py [title|first|foe N|brawl|res|all] [m]
import sys, http.server, threading, functools, os
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 6381), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = [a for a in sys.argv[1:] if a not in ('m', 'l')] or ['all']; m = 'm' in sys.argv; l = 'l' in sys.argv
out = 'I:/ai-work/temp/oldworks/shots'; os.makedirs(out, exist_ok=True); tag = 'm' if m else 'l' if l else 'pc'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Users/pikac/AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe', args=['--mute-audio'])
    c = b.new_context(viewport={'width': 390, 'height': 780} if m else {'width': 844, 'height': 390} if l else {'width': 1440, 'height': 860}, has_touch=m or l, is_mobile=m or l, device_scale_factor=2 if m or l else 1)
    pg = c.new_page(); err = []; pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda e: err.append(e.text) if e.type == 'error' else None)
    pg.goto('http://127.0.0.1:6381/'); pg.wait_for_timeout(500)
    snap = lambda n: pg.screenshot(path=f'{out}/{n}-{tag}.png')
    # 自分の代わりに動かす CPU を付けて、時間を進める
    auto = '''async (sec)=>{const g=__g;const {Bot}=await import('/js/bots.js');if(!g.sim.live){document.querySelector('.card')?.dispatchEvent(new Event('pointerdown'))}
      if(!g._b||g._b.p!==g.me){g._b=new Bot(g.me,{move:'roam',aim:'shadow',every:[0.8,1.3],dodge:0.8,react:0.25,miss:0.04,wait:0.2});g.bots.push(g._b)} for(let i=0;i<sec*60&&!g.sim.over;i++)g.step(1/60)}'''
    def run(sec): pg.evaluate(auto, sec)
    if 'title' in what or 'all' in what: pg.wait_for_timeout(2500); snap('title')
    if 'first' in what or 'all' in what:
        pg.evaluate("__g.duel(0)"); pg.wait_for_timeout(600); snap('card'); pg.wait_for_timeout(1900); snap('teach'); run(5); snap('teach2')
    if 'foe' in what or 'all' in what:
        for n in ([int(what[what.index('foe') + 1])] if 'foe' in what else [1, 3, 5, 6]):
            pg.evaluate("n=>{__g.store.done=3;__g.duel(n)}", n); pg.wait_for_timeout(200); run(4.5); snap(f'foe{n}a'); run(1.1); snap(f'foe{n}b'); run(1.3); snap(f'foe{n}c')
    if 'brawl' in what or 'all' in what: pg.evaluate("__g.brawl()"); pg.wait_for_timeout(200); run(14); snap('brawl')
    if 'res' in what or 'all' in what:
        run(20); pg.evaluate("__g.duel(2)"); pg.wait_for_timeout(100); run(15); pg.evaluate("__g.ending()"); pg.wait_for_timeout(5000); snap('ending'); pg.evaluate("__g.result(2,true)"); pg.wait_for_timeout(600); snap('res'); pg.evaluate("__g.store.done=3;__g.title()"); pg.wait_for_timeout(1500); snap('title2')
    print('errors', err[:8]); b.close()
