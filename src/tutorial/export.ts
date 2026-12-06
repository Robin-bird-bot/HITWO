/**
 * The tutorial's script as one readable page (49-tutorial-gallery-and-rewards.md,
 * section 9): every lesson, subsection and box, numbers filled from balance.ts,
 * with what each box highlights and waits for. `npm run tutorial:script`
 * writes it to docs/design/49-tutorial-script.md; a test fails when that file
 * is stale. Pure.
 */
import type { TutBox, TutLesson, TutWait } from '../content/tutorial/types';
import { fillNumbers } from './numbers';
import { actionsOf } from './run';

const code = (s: string) => `\`${s}\``;

function waitLine(wait: TutWait | undefined): string {
  if (!wait || wait.kind === 'next') return 'NEXT';
  const who = wait.hiker ? ` (${wait.hiker})` : '';
  if (wait.kind === 'event') return `on screen: ${code(wait.event)}${who}`;
  return `the game action ${actionsOf(wait).map(code).join(' or ')}${who}`;
}

function boxLines(box: TutBox, n: number): string[] {
  const out = [`${n}. ${fillNumbers(box.text)}`];
  if (box.targets?.length) {
    out.push(`   - Highlights: ${box.targets.map(code).join(', ')}${box.arrow ? ' (arrow)' : ''}`);
  }
  out.push(`   - Waits for: ${waitLine(box.wait)}`);
  const notes = [
    box.free ? 'every click goes to the screen' : '',
    box.view === 'slots' ? 'Pick a Trail Slot shows' : '',
    box.fresh ? 'every hiker has their action again first' : '',
  ].filter(Boolean);
  if (notes.length) out.push(`   - Also: ${notes.join('; ')}`);
  return out;
}

export function scriptMarkdown(lessons: readonly TutLesson[]): string {
  const out = [
    '# Hike in the Woods: the tutorial script',
    '',
    'Made from the lessons in `src/content/tutorial/` by `npm run tutorial:script`.',
    'Don’t edit this file: change a lesson file and run the script again. Numbers',
    'are filled from `balance.ts`. Highlights are `data-tut` ids on the screen',
    '(`next-tiles:<hiker>` and `line:<hiker>` are worked out from where the hiker',
    'stands). Each subsection starts fresh from its setup (`src/tutorial/setups.ts`).',
    '',
    'Full Tutorial plays every lesson in order and ends on the end box, with',
    'START A HIKE and BACK TO MENU.',
  ];
  for (const l of lessons) {
    out.push('', `## Lesson ${l.n}. ${l.name}`, '', `${l.line} (id ${code(l.id)})`);
    for (const s of l.subsections) {
      out.push('', `### ${s.id} ${s.title}`, '', `Screen: ${s.screen}. Setup: ${code(s.setup)}.`);
      s.steps.forEach((step, i) => {
        if (s.steps.length > 1) out.push('', `**Step ${i + 1}**`);
        out.push('');
        step.forEach((box, j) => out.push(...boxLines(box, j + 1)));
      });
    }
  }
  return `${out.join('\n')}\n`;
}
