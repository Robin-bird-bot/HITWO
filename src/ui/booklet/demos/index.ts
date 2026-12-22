/**
 * The booklet's live demos (78-the-booklet.md, section 6), by id: each its
 * one-line prompt and its component. A page whose demo isn't here yet shows
 * its words across the whole page (section 6.1).
 */
import type { ComponentType } from 'react';
import type { BookDemoId } from '../../../content/booklet/sections';
import { BuilderDemo } from './BuilderDemo';
import { CardDemo } from './CardDemo';
import { ChallengeDemo } from './ChallengeDemo';
import { ClassesDemo } from './ClassesDemo';
import { ItemsDemo } from './ItemsDemo';
import { LevelsDemo } from './LevelsDemo';
import { MoveDemo } from './MoveDemo';
import { ScavengeDemo } from './ScavengeDemo';
import { SettingsDemo } from './SettingsDemo';
import { TilesDemo } from './TilesDemo';
import { WheelDemo } from './WheelDemo';

export interface DemoProps {
  phone: boolean;
  /** To another page of the booklet, with its BACK chip (the wheel's links). */
  onLink(page: string): void;
}

export interface BookDemo {
  /** The line above the demo (section 6.1). */
  prompt: string;
  Demo: ComponentType<DemoProps>;
  /** Its box stops above the art in the page's bottom corner, rather than running behind it. */
  keepClear?: true;
}

/**
 * The demos with no TRY IT box (81, section 5.1's `words` pages): their
 * headings' icons are the demo (`HeadingIcons.tsx`).
 */
export const HEADING_DEMOS: readonly BookDemoId[] = ['rest', 'modes'];

/** The demos built so far, with their prompts (78, section 6.1). */
export const BOOK_DEMOS: Partial<Record<BookDemoId, BookDemo>> = {
  move: {
    prompt: 'Drag Wyatt to a tile next to him. Each line costs something different.',
    Demo: MoveDemo,
  },
  tiles: { prompt: 'Tap a tile to read it.', Demo: TilesDemo },
  wheel: { prompt: 'Tap a button to see what it does.', Demo: WheelDemo },
  scavenge: { prompt: 'Open the window, flip the cards, and keep one.', Demo: ScavengeDemo },
  items: { prompt: 'Tap a card to turn it over.', Demo: ItemsDemo },
  challenge: { prompt: 'Tap the card, then play a round.', Demo: ChallengeDemo },
  card: { prompt: 'Tap the card to lift it, then tap a side.', Demo: CardDemo },
  classes: { prompt: 'Tap a class to see who has it.', Demo: ClassesDemo },
  levels: { prompt: 'Tap a level.', Demo: LevelsDemo },
  builder: { prompt: 'Drag a class onto a spot, then PICK MY TEAM.', Demo: BuilderDemo },
  settings: { prompt: 'The same Settings as the menu button.', Demo: SettingsDemo },
};
