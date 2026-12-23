"""
Frame cost in WebKitGTK at iPhone size (86-phone-lag-fixes.md, section 5).

Writes a scenario for go.sh that opens minigames with their bot playing
(#debug-minigame, demo=1) in Phone mode, and logs what each frame costs the
web process: a line `CPU {"name", "cpu_pct", "cpu_ms_per_frame"}` per window.
A frame needs to cost under about 16 ms for 60 fps. This machine draws in
software with no graphics chip, so the numbers are higher than a phone's:
compare runs with each other.

The bot plays differently each run (what's on screen changes, and so does the
cost), so try a few seeds and compare like with like.

  python3 lag.py dodge 5 --q '&animal=monster&hikers=6' --seeds 3,4,5,6 --sec 8 > /tmp/s.json
  T=400 ./go.sh /tmp/s.json | grep CPU

  # A/B: the same runs with a CSS rule added (here: no dark in the stations)
  python3 lag.py abandonedStation 3 --ab 'svg rect[opacity="0.94"] { display: none !important; }' > /tmp/ab.json

Needs `npm run build && npx vite preview` (http://localhost:4173/HITWO/) and
run.py's cpu-start / cpu-end marks.
"""
import argparse
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = 'http://localhost:4173/HITWO/?debug&device=phone'
# The test hike's setup (a pass, no How are you playing?), and no Home Screen tip over the game.
PREJS = json.load(open(os.path.join(HERE, 'biomes.json')))['prejs'] + \
    "\ntry { localStorage.setItem('hitwo.homeTip', 'never'); } catch (e) {}\n"


def measure(name, sec):
    """Counts frames for `sec` seconds between the cpu-start and cpu-end marks."""
    return {'do': 'js', 'wait': int(sec * 1000) + 1500, 'js': f"""
const sec = {sec};
window.webkit.messageHandlers.mark.postMessage('cpu-start:' + {json.dumps(name)});
const t0 = performance.now(); const d = []; let last = t0;
await new Promise((res) => {{ const f = (t) => {{ d.push(t - last); last = t; if (t - t0 < sec * 1000) requestAnimationFrame(f); else res(); }}; requestAnimationFrame(f); }});
window.webkit.messageHandlers.mark.postMessage('cpu-end:' + {json.dumps(name)} + '|' + d.length);
d.shift();
const s = [...d].sort((a, b) => a - b); const n = d.length;
const q = (p) => s[Math.min(n - 1, Math.floor(p * n))];
return 'FRAMES ' + JSON.stringify({{ name: {json.dumps(name)}, p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), worst: Math.round(s[n - 1]), frames: n }});
"""}


def css(rule):
    """Adds (or clears, with '') one style sheet on the page."""
    return {'do': 'js', 'wait': 200, 'js': f"""
let s = document.getElementById('lag-ab');
if (!s) {{ s = document.createElement('style'); s.id = 'lag-ab'; document.head.appendChild(s); }}
s.textContent = {json.dumps(rule)};
return 'css';"""}


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('game', help='a minigame id, as #debug-minigame takes it (comma-separate several)')
    a.add_argument('tier', type=int)
    a.add_argument('--q', default='&hikers=4', help="more of the address, e.g. '&animal=monster&hikers=6'")
    a.add_argument('--seeds', default='3,4')
    a.add_argument('--settle', type=float, default=10.5, help='seconds before measuring (the count-in and the start)')
    a.add_argument('--sec', type=float, default=6, help='seconds measured')
    a.add_argument('--ab', default='', help='a CSS rule: each run again with it added')
    a.add_argument('--shots', default='', help='a folder: a screenshot after each measure')
    o = a.parse_args()
    steps = []
    for game in o.game.split(','):
        for seed in o.seeds.split(','):
            for label, rule in [('', '')] + ([(' with --ab', o.ab)] if o.ab else []):
                name = f'{game} T{o.tier} seed {seed}{label}'
                steps += [
                    {'do': 'load', 'url': f'{BASE}#debug-minigame?game={game}&tier={o.tier}&demo=1&seed={seed}{o.q}', 'wait': 200},
                    css(rule),
                    {'do': 'js', 'wait': int(o.settle * 1000), 'js': "return '';"},
                    measure(name, o.sec),
                ]
                if o.shots:
                    steps.append({'do': 'shot', 'path': os.path.join(o.shots, name.replace(' ', '-') + '.png'), 'wait': 300})
    per = o.settle + o.sec + 3
    print(json.dumps({'timeout': int(len(steps) / 4 * per) + 60, 'prejs': PREJS, 'steps': steps}))


if __name__ == '__main__':
    main()
