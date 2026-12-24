# 本物のキーとマウスで1人目を遊び、手ほどきの順と決着を確かめる。最後に共有カードの絵も撮る
import http.server, threading, os
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 6382), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
EXE = 'C:/Users/pikac/AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EXE, args=['--mute-audio']); pg = b.new_page(viewport={'width': 1200, 'height': 630}); err = []; pg.on('pageerror', lambda e: err.append(str(e)))
    pg.goto('http://127.0.0.1:6382/'); pg.wait_for_timeout(3600); pg.add_style_tag(content='.menu,.origin,#tools{display:none!important}.title h1,.title h1::after{animation:none!important}.title h1::after{transform:translateX(.13em)}'); pg.wait_for_timeout(300); pg.screenshot(path='og.png')
    pg.reload(); pg.wait_for_timeout(400); pg.click('.main'); pg.wait_for_timeout(2400); seen = []
    def g():
        t = pg.evaluate("document.querySelector('#guide').hidden?'':document.querySelector('#guide').innerText"); 
        if not seen or seen[-1] != t: seen.append(t)
    g(); pg.keyboard.down('d'); pg.wait_for_timeout(1100); pg.keyboard.up('d'); g()
    for i in range(90):
        r = pg.evaluate('''()=>{const {sim,me,view}=__g,f=sim.ps[1];let x=f.x+f.vx*2,d=Math.sign(f.vx)||1;const a=sim.ps[0].ix;const lo=300,hi=900;if(x>hi)x=2*hi-x;if(x<lo)x=2*lo-x;return {s:view.toScreen(x,f.y),over:sim.over,hp:[me.hp,f.hp],n:me.ammo,t:sim.t,x:me.x}}''')
        g()
        if r['over']: break
        if r['n'] >= 1: pg.mouse.move(*r['s']); pg.mouse.down(); pg.mouse.up()
        k = 'a' if i % 4 < 2 else 'd'; pg.keyboard.down(k); pg.wait_for_timeout(450); pg.keyboard.up(k)
    pg.wait_for_timeout(2200); pg.screenshot(path='I:/ai-work/temp/oldworks/shots/played.png'); print(seen, r, err, pg.evaluate('[__g.sim.ps[0].own,__g.sim.ps[0].hitsN,__g.sim.ps[0].shotsN]')); b.close()
