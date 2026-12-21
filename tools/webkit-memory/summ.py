import sys, re, statistics
lines=sys.stdin.read().split('\n'); t0=None; samples=[]; peak=0
for l in lines:
    m=re.match(r'\[\s*([\d.]+)s\] (.*)', l)
    if not m: continue
    t=float(m.group(1)); body=m.group(2)
    if 'MARK' in body and 'continue hike' in body: t0=t
    r=re.match(r'rss (\d+)MB', body)
    if r and t0 is not None and t>=t0:
        v=int(r.group(1)); peak=max(peak,v)
        if t>=t0+10: samples.append(v)
print(f"after Continue: peak {peak} MB, settled median {int(statistics.median(samples)) if samples else '-'} MB ({len(samples)} samples)")
