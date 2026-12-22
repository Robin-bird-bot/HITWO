/**
 * The booklet's live demos (78-the-booklet.md, section 6), by id: each its
 * one-line prompt and its component. A page whose demo isn't here yet shows
 * its words across the whole page (section 6.1).
 */
import type { ComponentType } from 'react';
import type { BookDemoId } from '../../../content/booklet/sections';
import { AbundanceDemo } from './AbundanceDemo';
import { BagDemo } from './BagDemo';
import { BarsDemo } from './BarsDemo';
import { BiomesDemo } from './BiomesDemo';
import { BuilderDemo } from './BuilderDemo';
import { CardDemo } from './CardDemo';
import { ChallengeDemo } from './ChallengeDemo';
import { ClassesDemo } from './ClassesDemo';
import { BlueprintCards, CraftDemo } from './CraftDemo';
import { DayDemo } from './DayDemo';
import { ItemsDemo } from './ItemsDemo';
import { LevelsDemo } from './LevelsDemo';
import { LevelUpDemo } from './LevelUpDemo';
import { MoraleDemo } from './MoraleDemo';
import { MoveDemo } from './MoveDemo';
import { OpportunityDemo } from './OpportunityDemo';
import { PassDemo } from './PassDemo';
import { PhasesDemo } from './PhasesDemo';
import { ScavengeDemo } from './ScavengeDemo';
import { ScoreDemo } from './ScoreDemo';
import { SelectDemo } from './SelectDemo';
import { SettingsDemo } from './SettingsDemo';
import { SlotsDemo } from './SlotsDemo';
import { StationDemo } from './StationDemo';
import { TilesDemo } from './TilesDemo';
import { TrailsDemo } from './TrailsDemo';
import { TraitsDemo } from './TraitsDemo';
import { UnlockDemo } from './UnlockDemo';
import { WeatherDemo } from './WeatherDemo';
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
  /**
   * It doesn't fit a phone's box: there it's a still, with TRY IT ⤢ to open it
   * full screen (81, section 9; `PhoneDemo.tsx`).
   */
  full?: true;
  /** Its box stops above the art in the page's bottom corner, rather than running behind it. */
  keepClear?: true;
  /** A part of it at the end of the page's words (Crafting's blueprints). */
  Words?: ComponentType;
}

/**
 * The demos with no TRY IT box (81, section 5.1's `words` pages): their
 * headings' icons are the demo (`HeadingIcons.tsx`).
 */
export const HEADING_DEMOS: readonly BookDemoId[] = ['rest', 'modes'];

/** The demos built so far, with their prompts (78, section 6.1). */
export const BOOK_DEMOS: Partial<Record<BookDemoId, BookDemo>> = {
  // Gameplay (81, section 7).
  day: { prompt: 'End the phase with the button, or let everyone act.', Demo: DayDemo },
  bars: { prompt: 'Raise and lower Wyatt’s bars. Watch what happens.', Demo: BarsDemo },
  morale: { prompt: 'Raise and lower Wyatt’s Morale.', Demo: MoraleDemo, full: true },
  move: { prompt: 'Drag Wyatt to a tile, or tap him.', Demo: MoveDemo, full: true },
  tiles: { prompt: 'Tap a tile to read it.', Demo: TilesDemo, full: true },
  abundance: { prompt: 'Tap a node. Drag the Abundance bar.', Demo: AbundanceDemo, full: true },
  wheel: { prompt: 'Tap a button to see what it does.', Demo: WheelDemo, full: true },
  scavenge: {
    prompt: 'Pick what’s on Wyatt’s tile, then open the window.',
    Demo: ScavengeDemo,
  },
  craft: { prompt: 'Tap a recipe.', Demo: CraftDemo, full: true, Words: BlueprintCards },
  bag: { prompt: 'Use, give and drop.', Demo: BagDemo, full: true },
  items: { prompt: 'Tap a card to turn it over.', Demo: ItemsDemo },
  phases: { prompt: 'Change the time of day, then open a trailcam.', Demo: PhasesDemo, full: true },
  score: { prompt: 'Two example hikes.', Demo: ScoreDemo, full: true },
  station: { prompt: 'Buy something, or sell something.', Demo: StationDemo, full: true },
  challenge: { prompt: 'Tap the card, then play a round.', Demo: ChallengeDemo },
  opportunity: { prompt: 'Tap the card, then play a round.', Demo: OpportunityDemo },
  weather: { prompt: 'Tap a weather.', Demo: WeatherDemo },
  biomes: { prompt: 'Tap a box to see another biome.', Demo: BiomesDemo },
  // Hikers, Getting Started and Advanced.
  card: { prompt: 'Tap the card to lift it, then tap a side.', Demo: CardDemo, full: true },
  traits: { prompt: 'Tap a trait to read it.', Demo: TraitsDemo },
  classes: { prompt: 'Tap a class to see who has it.', Demo: ClassesDemo },
  levelup: { prompt: 'Pick a level, then watch it.', Demo: LevelUpDemo, full: true },
  trails: {
    prompt: 'Spend Finn’s points. Tap LABELS to hide the lines.',
    Demo: TrailsDemo,
    full: true,
  },
  unlock: { prompt: 'Open the pack, or unlock Duke.', Demo: UnlockDemo, full: true },
  pass: { prompt: 'Tap a step.', Demo: PassDemo, full: true },
  levels: { prompt: 'Tap a level.', Demo: LevelsDemo },
  select: { prompt: 'Drag a hiker into a spot, or tap one.', Demo: SelectDemo, full: true },
  slots: { prompt: 'Spin a reel.', Demo: SlotsDemo },
  builder: {
    prompt: 'Drag a class onto a spot, then PICK MY TEAM.',
    Demo: BuilderDemo,
    full: true,
  },
  settings: { prompt: 'The same Settings as the menu button.', Demo: SettingsDemo },
};
