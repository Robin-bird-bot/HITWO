/**
 * The tutorial's lessons, in Full Tutorial's order
 * (49-tutorial-gallery-and-rewards.md, section 9.6). One file per lesson, so
 * the wording is easy to change; numbers are `{tokens}` (numbers.ts).
 */
import { LESSON_1 } from './lesson01';
import { LESSON_2 } from './lesson02';
import { LESSON_3 } from './lesson03';
import { LESSON_4 } from './lesson04';
import { LESSON_5 } from './lesson05';
import { LESSON_6 } from './lesson06';
import { LESSON_7 } from './lesson07';
import { LESSON_8 } from './lesson08';
import { LESSON_9 } from './lesson09';
import { LESSON_10 } from './lesson10';
import type { TutLesson } from './types';

export type {
  TutBox,
  TutEvent,
  TutLesson,
  TutScreen,
  TutStep,
  TutSubsection,
  TutWait,
} from './types';

export const LESSONS: readonly TutLesson[] = [
  LESSON_1,
  LESSON_2,
  LESSON_3,
  LESSON_4,
  LESSON_5,
  LESSON_6,
  LESSON_7,
  LESSON_8,
  LESSON_9,
  LESSON_10,
];
