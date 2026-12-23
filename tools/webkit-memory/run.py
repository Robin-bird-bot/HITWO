# Drive the game in WebKitGTK (the engine behind Safari) at iPhone size and watch the web
# process's memory. Usage: python3.12 run.py <scenario.json> [limitMB]
import gi, json, os, sys, time, glob
gi.require_foreign('cairo')
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, WebKit2, GLib

scen = json.load(open(sys.argv[1]))
limit = int(sys.argv[2]) if len(sys.argv) > 2 else 0
W, H = scen.get('w', 852), scen.get('h', 393)
t0 = time.time()
peak = {'rss': 0}
seg = {'name': 'load', 'peak': 0}

def web_pids():
    me = os.getpid(); out = []
    for d in glob.glob('/proc/[0-9]*'):
        try:
            st = open(d + '/status').read()
            if 'WebKitWebProces' in st.split('\n')[0]: out.append(int(d.split('/')[-1]))
        except Exception: pass
    return out

def rss_mb():
    tot = 0
    for pid in web_pids():
        try:
            for line in open(f'/proc/{pid}/status'):
                if line.startswith('VmRSS:'): tot += int(line.split()[1])
        except Exception: pass
    return tot / 1024

def log(*a): print(f'[{time.time()-t0:6.1f}s]', *a, flush=True)

last_trace = [0]
def poll():
    r = rss_mb()
    if os.environ.get('TRACE') and time.time() - last_trace[0] > 1.0:
        last_trace[0] = time.time(); log(f'rss {r:.0f}MB')
    seg['peak'] = max(seg['peak'], r); peak['rss'] = max(peak['rss'], r)
    return True

dm = WebKit2.WebsiteDataManager(base_data_directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'), base_cache_directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache'))
ctx_props = dict(website_data_manager=dm)
if limit:
    mps = WebKit2.MemoryPressureSettings.new(); mps.set_memory_limit(limit)
    ctx_props['memory_pressure_settings'] = mps
ctx = WebKit2.WebContext(**ctx_props)
ucm = WebKit2.UserContentManager()
view = WebKit2.WebView(web_context=ctx, user_content_manager=ucm)
s = view.get_settings()
s.set_enable_developer_extras(True); s.set_enable_webgl(True); s.set_enable_write_console_messages_to_stdout(True)
s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
s.set_user_agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
ucm.register_script_message_handler('mark')
if scen.get('css'):
    ucm.add_style_sheet(WebKit2.UserStyleSheet(scen['css'], WebKit2.UserContentInjectedFrames.ALL_FRAMES, WebKit2.UserStyleLevel.USER, None, None))
if scen.get('prejs'):
    ucm.add_script(WebKit2.UserScript(scen['prejs'], WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
CLK = os.sysconf('SC_CLK_TCK')
def cpu_ticks():
    tot = 0
    for pid in web_pids():
        try:
            f = open(f'/proc/{pid}/stat').read().rsplit(')', 1)[1].split()
            tot += int(f[11]) + int(f[12])
        except Exception: pass
    return tot
cpu0 = {}
def on_mark(_m, res):
    try: msg = res.get_js_value().to_string()
    except Exception:
        try: msg = res.to_string()
        except Exception: msg = str(res)
    if msg.startswith('cpu-start:'):
        cpu0[msg[10:]] = (cpu_ticks(), time.time()); return
    if msg.startswith('cpu-end:'):
        name, frames = msg[8:].rsplit('|', 1)
        t, w = cpu0.pop(name, (cpu_ticks(), time.time()))
        cpu_s = (cpu_ticks() - t) / CLK; wall = time.time() - w
        log(f'CPU {json.dumps({"name": name, "cpu_pct": round(100 * cpu_s / wall), "cpu_ms_per_frame": round(1000 * cpu_s / max(1, int(frames)), 1)})}')
        return
    r = rss_mb()
    log(f'MARK {msg}  rss={r:.0f}MB  (segment "{seg["name"]}" peak {seg["peak"]:.0f}MB)')
    seg['name'] = msg; seg['peak'] = r
ucm.connect('script-message-received::mark', on_mark)
def on_term(_v, reason):
    log(f'*** WEB PROCESS TERMINATED: {reason.value_nick}  (peak so far {peak["rss"]:.0f}MB, segment "{seg["name"]}" peak {seg["peak"]:.0f}MB)')
    finish()
view.connect('web-process-terminated', on_term)
win = Gtk.Window(); win.set_default_size(W, H); win.add(view); win.show_all()

steps = list(scen['steps'])
def finish():
    log(f'END peak={peak["rss"]:.0f}MB'); Gtk.main_quit()

def run_next():
    if not steps: finish(); return False
    st = steps.pop(0)
    kind = st.get('do')
    if kind == 'load':
        view.load_uri(st['url'])
    elif kind == 'reload':
        view.reload()
    elif kind == 'shot':
        def done(v, res):
            try:
                surf = v.get_snapshot_finish(res); surf.write_to_png(st['path']); log('shot', st['path'])
            except Exception as e: log('shot failed', e)
        view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done)
    elif kind == 'js':
        def done(v, res):
            try:
                val = v.call_async_javascript_function_finish(res)
                out = val.to_string() if val and not val.is_undefined() else ''
                if out: log('js:', out[:5000])
            except Exception as e: log('js error:', str(e)[:300])
        body = st['js']
        view.call_async_javascript_function(body, -1, None, None, None, None, done)
    GLib.timeout_add(st.get('wait', 1000), run_next)
    return False

GLib.timeout_add(250, poll)
GLib.timeout_add(100, run_next)
GLib.timeout_add(scen.get('timeout', 600) * 1000, lambda: (log('TIMEOUT'), finish()))
Gtk.main()
