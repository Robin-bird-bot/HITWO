/**
 * What a tool shows, drawn on the item (89-co-op-games.md, section 3.9;
 * 89-sort-effects.png). The tool swings in over it first. The word stays,
 * small, under it.
 *
 * | Tool | Yes | No |
 * | --- | --- | --- |
 * | Magnifying glass | bugs crawl round it | a sparkle |
 * | Pipette | a drop, it turns purple, a ripple | the drop runs off |
 * | UV lamp | it shines, with turning rays | it goes dim in the beam |
 * | Scale | it drops onto the scale, with dust | it bobs above the scale |
 */
import { memo, type CSSProperties } from 'react';
import {
  TOOL_WORDS,
  type Kind,
  type Mark,
  type ThingColor,
  type Tool,
} from '../../../../minigames/coopGames/sortResource/words';
import { PixelSprite } from '../../shell/PixelSprite';
import { thingColors, thingRows, TOOL_ART, TOOL_COLORS } from './sortArt';
import styles from './ToolShow.module.css';

/** One of the kinds, at 12 × 12. */
export const ThingPic = memo(function ThingPic({
  kind,
  color,
  mark,
  size,
}: {
  kind: Kind;
  color: ThingColor;
  mark: Mark;
  size: number;
}) {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true">
      <PixelSprite art={thingRows(kind, mark)} colors={thingColors(color)} x={0} y={0} />
    </svg>
  );
});

/** A tool at full size: 24 pixels long, `px` scene units each. */
export const ToolPic = memo(function ToolPic({
  tool,
  px,
  className,
}: {
  tool: Tool;
  px: number;
  className?: string | undefined;
}) {
  const rows = TOOL_ART[tool];
  return (
    <svg
      viewBox={`0 0 24 ${rows.length}`}
      width={24 * px}
      height={rows.length * px}
      className={className}
      aria-hidden="true"
    >
      <PixelSprite art={rows} colors={TOOL_COLORS} x={0} y={0} />
    </svg>
  );
});

const BUGS = [0, 1, 2, 3, 4, 5];

/** Drawn behind the item: the lamp's beam and rays, the pipette's ripple, the scale. */
export function ShownUnder({ tool, yes, size }: { tool: Tool; yes: boolean; size: number }) {
  if (tool === 'lamp')
    return (
      <>
        <span className={styles.beam} />
        {yes && <span className={styles.rays} />}
      </>
    );
  if (tool === 'pipette') return yes ? <span className={styles.ripple} /> : null;
  if (tool === 'scale') return <ToolPic tool="scale" px={size / 20} className={styles.scale} />;
  return null;
}

/** Drawn over it, with the word under it. */
export function ShownOver({ tool, yes, size }: { tool: Tool; yes: boolean; size: number }) {
  return (
    <>
      {tool === 'glass' &&
        (yes ? (
          <span className={styles.bugs}>
            {BUGS.map((k) => (
              <i key={k} style={{ '--k': k } as CSSProperties} />
            ))}
          </span>
        ) : (
          <span className={styles.sparkle}>
            <i />
            <i />
          </span>
        ))}
      {tool === 'pipette' && (
        <>
          <span className={styles.drop} />
          {!yes && <span className={styles.runOff} />}
        </>
      )}
      {tool === 'scale' && (
        <span className={yes ? styles.dust : styles.lines}>
          <i />
          <i />
        </span>
      )}
      {tool !== 'scale' && <ToolPic tool={tool} px={size / 20} className={styles.swing} />}
      <span className={styles.tag}>{TOOL_WORDS[tool][yes ? 'tagYes' : 'tagNo']}</span>
    </>
  );
}
