import subprocess, numpy as np, wave, sys, json
SR = 44100
def load(f):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def save(name, a):
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16)
    w = wave.open(f'/tmp/{name}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'/tmp/{name}.wav','-codec:a','libmp3lame','-q:a','3',f'sfx/{name}.mp3'])
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'/tmp/{name}.wav','-codec:a','libvorbis','-q:a','4',f'sfx/{name}.ogg'])
def clip(src, t0, t1, fin=0.004, fout=0.03, target_rms_db=-20, peak_db=-2):
    a = load('sfx_in/' + src)[int(t0*SR):int(t1*SR)].copy()
    a -= a.mean()
    n = len(a); fi = int(fin*SR); fo = int(fout*SR)
    a[:fi] *= np.linspace(0, 1, fi); a[-fo:] *= np.linspace(1, 0, fo)
    rms = np.sqrt(np.mean(a**2)); g = 10**(target_rms_db/20) / max(rms, 1e-9)
    g = min(g, 10**(peak_db/20) / max(np.abs(a).max(), 1e-9))
    return a * g
CUTS = json.loads(sys.argv[1])
for name, src, t0, t1, rmsdb in CUTS:
    a = clip(src, t0, t1, target_rms_db=rmsdb); save(name, a)
    print(name, round(len(a)/SR, 2), 's', 'peak', round(20*np.log10(np.abs(a).max()), 1), 'rms', round(20*np.log10(np.sqrt(np.mean(a**2))), 1))
