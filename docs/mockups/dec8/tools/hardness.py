"""Custom mode's hardness (spec 56): each dial's value placed on the levels' scale
(Easy 0, Medium 1, Hard 2, Black Diamond 3), weighted, plus small modifiers.

Dec 8 (second pass): no Woods Monster dial (Wyatt); the tier dial gains
Black Diamond's III -> IV -> V; the party's starting level and the Nightmare
Lands are modifiers."""
import numpy as np
def interp(v, pts):
    xs, ys = zip(*sorted(pts))
    if v <= xs[0]:   # extrapolate gently below the lowest anchor
        return ys[0] + (v - xs[0]) * (ys[1] - ys[0]) / (xs[1] - xs[0])
    if v >= xs[-1]:
        return ys[-1] + (v - xs[-1]) * (ys[-1] - ys[-2]) / (xs[-1] - xs[-2])
    return float(np.interp(v, xs, ys))
TIER_FIXED = {'rise': 3, 'V': 3.5}   # III -> IV -> V (Black Diamond's), Always Tier V
DIALS = {   # dial: (weight, value -> points)
  'challengeShare': (3, lambda v: interp(v, [(0.4, 0), (0.5, 1), (0.7, 2), (1.0, 3)])),
  'tier':           (3, lambda v: TIER_FIXED[v] if v in TIER_FIXED else interp(v, [(-1, 0), (0, 1), (1, 2), (2, 2.6)])),
  'injuryLimit':    (2, lambda v: {4: 0, 3: 1, 2: 2, 1: 3}[v]),
  'nights':         (2, lambda v: -1 if v == 0 else 3 if v == 'every' else interp(v, [(0.7, 0), (1, 1), (1.2, 2), (1.5, 2.6)])),
  'storm':          (1.5, lambda v: {'off': 0.5, 'last': 2, 'every': 2.6, 'everyFast': 3}[v]),
  'luck':           (1, lambda v: interp(v, [(1, 0), (0, 1.5), (-1, 3)])),
  'rarity':         (1, lambda v: interp(v, [(1.2, 0), (1.0, 1), (0.9, 2), (0.8, 3)])),
  'prices':         (0.5, lambda v: interp(v, [(0.9, 0), (1.0, 1.5), (1.15, 3)])),
  'packing':        (1, lambda v: {2: -1, 1: 0, 0: 1.5, 'max3': 3, 'max2': 3.5}[v]),
}
MODS = {
  'appetitePerPhase': lambda v: 0.4 * v,      # each Appetite a phase
  'merchantOff':      lambda v: 0.15 if v else 0,
  'opportunities':    lambda v: -0.1 * v,     # each opportunity a biome
  'startLevel':       lambda v: -0.1 * v,     # each party level the hike starts with
  'nightmare':        lambda v: 0.15 * v,     # each Nightmare Lands biome
}
def hardness(c):
    tw = sum(w for w, _ in DIALS.values())
    h = sum(w * f(c[k]) for k, (w, f) in DIALS.items()) / tw
    h += sum(f(c.get(k, 0)) for k, f in MODS.items())
    return max(-1, min(3.5, h))
LEVELS = {
 'easy':   dict(challengeShare=.4, tier=-1, injuryLimit=4, nights=.7, storm='off', luck=1, rarity=1.2, prices=.9, packing=1),
 'medium': dict(challengeShare=.5, tier=0, injuryLimit=3, nights=1, storm='off', luck=0, rarity=1, prices=1, packing=0),
 'hard':   dict(challengeShare=.7, tier=1, injuryLimit=2, nights=1.2, storm='last', luck=0, rarity=.9, prices=1, packing=0),
 # Black Diamond, Dec 8: one long Nightmare Lands biome, III -> IV -> V, party level 3.
 'bd':     dict(challengeShare=1, tier='rise', injuryLimit=1, nights='every', storm='everyFast', luck=-1, rarity=.8, prices=1.15, packing='max3', appetitePerPhase=1, merchantOff=True, startLevel=3, nightmare=1),
}
if __name__ == '__main__':
    for k, c in LEVELS.items(): print(k, round(hardness(c), 2))
    # caps per biome at a hardness
    def per_biome(h): return interp(h, [(-1, 5), (0, 12.5), (1, 20), (2, 26.7), (3, 32)])
    for h in (-1, 0, 0.5, 1, 1.5, 2, 2.5, 3): print('h', h, 'per biome', round(per_biome(h), 1), 'half, 2 biomes, B:', round(per_biome(h) * 2 * .5))
    # Black Diamond's own dials in Custom: 3 Nightmare biomes of 7, III -> IV -> V
    print('bd in custom, 3 nightmare biomes', round(hardness({**LEVELS['bd'], 'nightmare': 3}), 2))
    print('always V instead', round(hardness({**LEVELS['bd'], 'tier': 'V'}), 2))
