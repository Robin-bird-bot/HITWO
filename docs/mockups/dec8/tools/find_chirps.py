# Finds single chirps in a recording: frames louder than the floor, grouped into events.
import sys, numpy as np, scipy.io.wavfile as w, scipy.signal as sg
def events(path):
    sr, x = w.read(path); x = x.astype(np.float32) / 32768
    # band-pass to bird range to ignore rumble
    b, a = sg.butter(4, [1500, 10000], btype='band', fs=sr); y = sg.filtfilt(b, a, x)
    hop = int(sr * 0.005); env = np.sqrt(np.convolve(y**2, np.ones(hop)/hop, mode='same'))[::hop]
    floor = np.percentile(env, 30); peak = np.percentile(env, 99.5)
    th = floor + (peak - floor) * 0.18
    on = env > th; ev = []; i = 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and (on[j] or (j + 16 < len(on) and on[j:j+16].any())): j += 1
            ev.append((i*hop/sr, j*hop/sr, float(env[i:j].max())))
            i = j
        else: i += 1
    return sr, x, y, ev, floor, peak
if __name__ == '__main__':
    for p in sys.argv[1:]:
        sr, x, y, ev, floor, peak = events(p)
        print(p, 'events', len(ev), 'floor %.4f peak %.4f' % (floor, peak))
        for s, e, m in ev:
            seg = y[int(s*sr):int(e*sr)]
            if len(seg) < 256: continue
            f, P = sg.welch(seg, sr, nperseg=min(2048, len(seg)))
            print('  %6.2f-%6.2f  %4d ms  peak %.3f  f0 %5d Hz  snr %.1f' % (s, e, (e-s)*1000, m, f[P.argmax()], m/floor))
