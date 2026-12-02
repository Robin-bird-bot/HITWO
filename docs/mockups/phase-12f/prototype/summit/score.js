/*
 * The hike's score (43-phase-12f.md, section 12): the reference math for the
 * Summit Reached and Hike Abandoned screens. Every number in SCORE is a first
 * guess (TODO(wyatt)). Plain JS so the prototype and Claude Code read the same rules.
 *
 *   const card = scoreHike(tally, { trailRows, challengeShare, partySize, reachedSummit });
 *
 * tally: { attempts, passes, faced, capsGained, crafted, partyLevel, days, injuries, abandoned }
 * trailRows: the hike's middle rows (Medium 3 × 5 = 15). On a hike that ended early, the rows
 *   the party crossed, so every target shrinks to how far it got.
 */
(function (global) {
  'use strict';

  const SCORE = {
    /** A row's letter from its points (100 = perfect). Below D is F. */
    letters: [['A+', 90], ['A', 80], ['B', 70], ['C', 55], ['D', 40]],
    /** Challenges: pass rate × Z, Z = faced ÷ the straight route's challenges, at most ×2. */
    challenges: { zCap: 2, perfect: 1.6, plus: 1.9 },
    /** Per trail row (Medium has 15). */
    caps: { perfect: 5, plus: 7 },
    crafted: { perfect: 1, plus: 1.4 },
    /** Party level: perfect at 2/3 of the rows (Medium 10), P+ two levels past it. */
    level: { perfect: 2 / 3, plusExtra: 2 },
    /** Days: fewer is better. Perfect within 1.2 days a row (Medium 18), P+ within 1. */
    days: { perfect: 1.2, plus: 1.0 },
    /** Injuries for the whole party, per hiker: at most this many for each letter. */
    injuries: { 'P+': 0, P: 0.5, 'A+': 0.75, A: 1, B: 1.5, C: 2, D: 2.75 },
    /** Hikers who left the hike. Nothing beats P here. */
    abandoned: { 0: 'P', 1: 'B', 2: 'D' },
    /** Each letter's points, for the rows that count letters rather than a ratio. */
    letterPoints: { 'P+': 100, P: 100, 'A+': 95, A: 85, B: 75, C: 62, D: 47, F: 20 },
    /** Hike Abandoned: always F, by the average. Below F is F-. */
    failed: [['F++', 80], ['F+', 60], ['F', 35]],
  };

  const letterFor = (pts) => {
    for (const [l, at] of SCORE.letters) if (pts >= at) return l;
    return 'F';
  };
  /** A row where more is better: points from value ÷ perfect target. */
  function ratioRow(value, perfect, plus) {
    const pts = (100 * value) / perfect;
    const letter = value >= plus ? 'P+' : value >= perfect ? 'P' : letterFor(pts);
    return { pts, letter };
  }

  function scoreHike(t, o) {
    const rows = Math.max(1, o.trailRows);
    const route = Math.max(1, o.challengeShare * rows);
    const out = [];

    // Challenges: X/Y × Z
    const rate = t.attempts ? t.passes / t.attempts : 0;
    const z = Math.min(SCORE.challenges.zCap, t.faced / route);
    const cv = rate * z;
    out.push({ id: 'challenges', name: 'Challenges passed', shown: `${t.passes}/${t.attempts} ×${z.toFixed(1)}`,
      ...ratioRow(cv, SCORE.challenges.perfect, SCORE.challenges.plus) });

    const capsP = Math.round(SCORE.caps.perfect * rows), capsPlus = Math.round(SCORE.caps.plus * rows);
    out.push({ id: 'caps', name: 'Caps collected', shown: `${t.capsGained} / ${capsP}`, ...ratioRow(t.capsGained, capsP, capsPlus) });

    const craftP = Math.round(SCORE.crafted.perfect * rows), craftPlus = Math.round(SCORE.crafted.plus * rows);
    out.push({ id: 'crafted', name: 'Items crafted', shown: `${t.crafted} / ${craftP}`, ...ratioRow(t.crafted, craftP, craftPlus) });

    const lvP = Math.max(1, Math.round(SCORE.level.perfect * rows));
    out.push({ id: 'level', name: 'Party level', shown: `${t.partyLevel} / ${lvP}`, ...ratioRow(t.partyLevel, lvP, lvP + SCORE.level.plusExtra) });

    if (o.reachedSummit) {
      const dP = Math.round(SCORE.days.perfect * rows), dPlus = Math.round(SCORE.days.plus * rows);
      const pts = (100 * dP) / Math.max(1, t.days);
      out.push({ id: 'days', name: 'Days', shown: `${t.days} / ${dP}`, pts,
        letter: t.days <= dPlus ? 'P+' : t.days <= dP ? 'P' : letterFor(pts) });
    } else {
      // A hike that ended early: how long it lasted, with no letter and not counted.
      out.push({ id: 'days', name: 'Days on the trail', shown: `${t.days}`, pts: null, letter: null });
    }

    const per = t.injuries / Math.max(1, o.partySize);
    let inj = 'F';
    for (const l of ['P+', 'P', 'A+', 'A', 'B', 'C', 'D']) if (per <= SCORE.injuries[l]) { inj = l; break; }
    out.push({ id: 'injuries', name: 'Injuries sustained', shown: t.injuries ? `−${t.injuries}` : '0', pts: SCORE.letterPoints[inj], letter: inj, penalty: true });

    const ab = SCORE.abandoned[t.abandoned] || 'F';
    out.push({ id: 'abandoned', name: 'Hikers abandoned', shown: t.abandoned ? `−${t.abandoned}` : '0', pts: SCORE.letterPoints[ab], letter: ab, penalty: true });

    // Overall: the average of the rows, each counted at most at 100.
    const counted = out.filter((r) => r.pts !== null);
    const avg = counted.reduce((s, r) => s + Math.min(100, r.pts), 0) / counted.length;
    let overall;
    if (!o.reachedSummit) {
      overall = 'F-';
      for (const [l, at] of SCORE.failed) if (avg >= at) { overall = l; break; }
    } else if (counted.every((r) => r.letter === 'P' || r.letter === 'P+')) {
      overall = counted.some((r) => r.letter === 'P+') ? 'P+' : 'P';
    } else {
      // Better than perfect somewhere can't make up for less than perfect elsewhere: A+ at most.
      overall = letterFor(avg);
    }
    return { rows: out, average: avg, overall };
  }

  global.HikeScore = { SCORE, scoreHike };
})(typeof window !== 'undefined' ? window : globalThis);
