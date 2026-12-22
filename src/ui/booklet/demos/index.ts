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
import { MoraleDemo } from './MoraleDemo';
import { MoveDemo } from './MoveDemo';
import { OpportunityDemo } from './OpportunityDemo';
import { PhasesDemo } from './PhasesDemo';
import { ScavengeDemo } from './ScavengeDemo';
import { ScoreDemo } from './ScoreDemo';
import { SettingsDemo } from './SettingsDemo';
import { StationDemo } from './StationDemo';
import { TilesDemo } from './TilesDemo';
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
  morale: { prompt: 'Raise and lower Wyatt’s Morale.', Demo: MoraleDemo },
  move: { prompt: 'Tap an arrow, then Move.', Demo: MoveDemo },
  tiles: { prompt: 'Tap a tile to read it.', Demo: TilesDemo },
  abundance: { prompt: 'Tap a node. Drag the Abundance bar.', Demo: AbundanceDemo },
  wheel: { prompt: 'Tap a button to see what it does.', Demo: WheelDemo },
  scavenge: {
    prompt: 'Pick what’s on Wyatt’s tile, then open the window.',
    Demo: ScavengeDemo,
  },
  craft: { prompt: 'Tap a recipe.', Demo: CraftDemo, Words: BlueprintCards },
  bag: { prompt: 'Use, give and drop.', Demo: BagDemo },
  items: { prompt: 'Tap a card to turn it over.', Demo: ItemsDemo },
  phases: { prompt: 'Change the time of day, then open a trailcam.', Demo: PhasesDemo },
  score: { prompt: 'Two example hikes.', Demo: ScoreDemo },
  station: { prompt: 'Buy something, or sell something.', Demo: StationDemo },
  challenge: { prompt: 'Tap the card, then play a round.', Demo: ChallengeDemo },
  opportunity: { prompt: 'Tap the card, then play a round.', Demo: OpportunityDemo },
  weather: { prompt: 'Tap a weather.', Demo: WeatherDemo },
  biomes: { prompt: 'Tap a box to see another biome.', Demo: BiomesDemo },
  // Hikers, Getting Started and Advanced.
  card: { prompt: 'Tap the card to lift it, then tap a side.', Demo: CardDemo },
  classes: { prompt: 'Tap a class to see who has it.', Demo: ClassesDemo },
  levels: { prompt: 'Tap a level.', Demo: LevelsDemo },
  builder: { prompt: 'Drag a class onto a spot, then PICK MY TEAM.', Demo: BuilderDemo },
  settings: { prompt: 'The same Settings as the menu button.', Demo: SettingsDemo },
};
