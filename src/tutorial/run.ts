/**
 * Running the tutorial (49-tutorial-gallery-and-rewards.md, sections 9.4 and
 * 9.5): where it is (lesson, subsection, step, box), NEXT and BACK, jumping
 * from the rail, and moving on when what a box waits for happens. Pure.
 *
 * - Full Tutorial runs every lesson in order; a single lesson runs just that
 *   one (the rail can still jump anywhere).
 * - A new subsection bumps `setupKey`, so its setup builds its start again,
 *   unless it carries on from the one before (`carry`) and was reached by
 *   finishing that one.
 * - BACK goes to the box before, passing over boxes that waited for
 *   something done (it's done already); from a subsection's first box it
 *   goes to the start of the one before.
 */
import type { TutBox, TutEvent, TutLesson, TutWait } from '../content/tutorial/types';
import type { Action } from '../engine';

export interface TutPos {
  lesson: number;
  sub: number;
  step: number;
  box: number;
}

export interface TutRun {
  pos: TutPos;
  /** A single lesson's index, or null for Full Tutorial. */
  only: number | null;
  /** Lessons finished in this run, by id. */
  finished: string[];
  /** After a single lesson: its end box. After Full Tutorial: the last box. */
  end: null | 'lesson' | 'all';
  /** Goes up each time a subsection starts (or starts again): its setup runs. */
  setupKey: number;
}

/** What happened: a game action (and whose), or something done on a screen. */
export type TutSignal =
  | { kind: 'action'; action: Action['type']; hiker?: string }
  | { kind: 'event'; event: TutEvent; hiker?: string };

export function startRun(only: number | null): TutRun {
  return {
    pos: { lesson: only ?? 0, sub: 0, step: 0, box: 0 },
    only,
    finished: [],
    end: null,
    setupKey: 1,
  };
}

export const lessonAt = (lessons: readonly TutLesson[], run: TutRun) => lessons[run.pos.lesson]!;
export const subAt = (lessons: readonly TutLesson[], run: TutRun) =>
  lessonAt(lessons, run).subsections[run.pos.sub]!;
export const stepAt = (lessons: readonly TutLesson[], run: TutRun) =>
  subAt(lessons, run).steps[run.pos.step]!;
export const boxAt = (lessons: readonly TutLesson[], run: TutRun): TutBox =>
  stepAt(lessons, run)[run.pos.box]!;

/** Does this box wait for NEXT? */
export const waitsForNext = (box: TutBox): boolean => !box.wait || box.wait.kind === 'next';

/** Does what happened match what the box waits for? */
export function matches(wait: TutWait | undefined, signal: TutSignal): boolean {
  if (!wait || wait.kind === 'next') return false;
  if (wait.kind === 'event') {
    return (
      signal.kind === 'event' &&
      signal.event === wait.event &&
      (!wait.hiker || signal.hiker === wait.hiker)
    );
  }
  return (
    signal.kind === 'action' &&
    actionsOf(wait).includes(signal.action) &&
    (!wait.hiker || signal.hiker === wait.hiker)
  );
}

/** The game actions a box waits for: one, or any of a list. */
export const actionsOf = (wait: Extract<TutWait, { kind: 'action' }>): readonly Action['type'][] =>
  typeof wait.action === 'string' ? [wait.action] : wait.action;

/** The next box: in the step, the next step, the next subsection, or the end of the lesson. */
export function advance(lessons: readonly TutLesson[], run: TutRun): TutRun {
  if (run.end) return run;
  const { lesson, sub, step, box } = run.pos;
  const L = lessons[lesson]!;
  const S = L.subsections[sub]!;
  if (box + 1 < S.steps[step]!.length) return { ...run, pos: { ...run.pos, box: box + 1 } };
  if (step + 1 < S.steps.length) return { ...run, pos: { ...run.pos, step: step + 1, box: 0 } };
  if (sub + 1 < L.subsections.length) {
    const carry = L.subsections[sub + 1]!.carry;
    return {
      ...run,
      pos: { lesson, sub: sub + 1, step: 0, box: 0 },
      setupKey: carry ? run.setupKey : run.setupKey + 1,
    };
  }
  // The lesson's last box: it's finished.
  const finished = run.finished.includes(L.id) ? run.finished : [...run.finished, L.id];
  if (run.only !== null) return { ...run, finished, end: 'lesson' };
  if (lesson + 1 >= lessons.length) return { ...run, finished, end: 'all' };
  return {
    ...run,
    finished,
    pos: { lesson: lesson + 1, sub: 0, step: 0, box: 0 },
    setupKey: run.setupKey + 1,
  };
}

/** NEXT: only on a box that waits for it. */
export const next = (lessons: readonly TutLesson[], run: TutRun): TutRun =>
  !run.end && waitsForNext(boxAt(lessons, run)) ? advance(lessons, run) : run;

/** SKIP THIS STEP: on a box that waits for something done. */
export const skip = (lessons: readonly TutLesson[], run: TutRun): TutRun =>
  !run.end && !waitsForNext(boxAt(lessons, run)) ? advance(lessons, run) : run;

/** Something happened: the box moves on if it was waiting for it. */
export const hear = (lessons: readonly TutLesson[], run: TutRun, signal: TutSignal): TutRun =>
  !run.end && matches(boxAt(lessons, run).wait, signal) ? advance(lessons, run) : run;

/** The boxes of a subsection, in order, as positions. */
function boxesOf(lessons: readonly TutLesson[], lesson: number, sub: number): TutPos[] {
  const S = lessons[lesson]!.subsections[sub]!;
  return S.steps.flatMap((st, step) => st.map((_, box) => ({ lesson, sub, step, box })));
}

/** Can BACK go anywhere? Not from the run's very first box. */
export function canBack(run: TutRun): boolean {
  if (run.end) return false;
  const { lesson, sub, step, box } = run.pos;
  const first = run.only ?? 0;
  return !(lesson === first && sub === 0 && step === 0 && box === 0);
}

/** ← BACK. */
export function back(lessons: readonly TutLesson[], run: TutRun): TutRun {
  if (!canBack(run)) return run;
  const { lesson, sub } = run.pos;
  const here = boxesOf(lessons, lesson, sub);
  const at = here.findIndex((p) => p.step === run.pos.step && p.box === run.pos.box);
  for (let i = at - 1; i >= 0; i--) {
    const p = here[i]!;
    const b = lessons[p.lesson]!.subsections[p.sub]!.steps[p.step]![p.box]!;
    if (waitsForNext(b)) return { ...run, pos: p };
  }
  // The subsection's first box: the start of the one before (its setup runs again).
  if (sub > 0) return jump(run, lesson, sub - 1);
  if (lesson > 0) return jump(run, lesson - 1, lessons[lesson - 1]!.subsections.length - 1);
  return run;
}

/** The rail: to the start of a subsection, forward or back. */
export const jump = (run: TutRun, lesson: number, sub: number): TutRun => ({
  ...run,
  pos: { lesson, sub, step: 0, box: 0 },
  end: null,
  setupKey: run.setupKey + 1,
});

/** NEXT LESSON, after a single lesson ends. */
export function nextLesson(lessons: readonly TutLesson[], run: TutRun): TutRun {
  const n = run.pos.lesson + 1;
  if (n >= lessons.length) return run;
  return { ...jump(run, n, 0), only: n };
}

/** The dots: how many boxes in this step, and which one is showing. */
export const dotsOf = (lessons: readonly TutLesson[], run: TutRun) => ({
  count: stepAt(lessons, run).length,
  at: run.pos.box,
});
