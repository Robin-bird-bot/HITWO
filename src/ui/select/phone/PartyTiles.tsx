/**
 * The party on Hiker Select's phone layout (71-phone-select-and-audit.md,
 * section 10.2): four tiles down the left, 108 × 86, [6] apart.
 *
 * - **A picked hiker:** the spot's tag (`HIKER 1 ▾`, the color picker as
 *   today) at the top left, the portrait at [42] px with the picked path's
 *   class on a 24 px badge, the name, and a 3 px border in the player color.
 *   A tap lifts the hiker's card, with TAKE OUT; a drag moves or removes the
 *   hiker, as a spot's card does today.
 * - **An empty spot:** a dashed inner line in the player color, a + in a
 *   circle and `TAP A HIKER`. It takes a drop.
 *
 * The drag ghost on the phone layout is a tile's look (`TileGhost`, 10.3).
 */
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { BALANCE } from '../../../config/balance';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import { PlayerEdge } from '../../cosmetics/playerColorLook';
import { useDrag, type useDrop } from '../../drag/drag';
import { cardFor } from '../../hikers/cardData';
import { useFit } from '../../hikers/fitText';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { Icon } from '../../icons/Icon';
import { CLASS_GLYPHS } from '../../trails/glyphPaths';
import { Glyph } from '../../trails/classGlyphs';
import { theirEmpty } from '../../online/onlineSelect';
import { SpotColorTag } from '../parts';
import { TAP_A_HIKER } from './words';
import styles from './PhoneSelect.module.css';

const S = BALANCE.phone.select;

type DropProps = ReturnType<ReturnType<typeof useDrop>['props']>;

/** A hiker's face on a tile (and the ghost): the portrait, the path's badge and the name. */
export function TileFace({ hikerId, start }: { hikerId: string; start: string | undefined }) {
  const data = cardFor(hikerId);
  const path = start ? data?.paths.find((p) => p.id === start) : undefined;
  const nameRef = useRef<HTMLSpanElement>(null);
  const name = (data?.name ?? hikerId).toUpperCase();
  useFit(nameRef, name, { mode: 'width', min: 9 });
  return (
    <span
      className={styles.face}
      style={{ '--pp': `${S.portraitPx}px`, '--c': data?.mainColor ?? '#53636f' } as CSSProperties}
    >
      <span className={styles.portrait}>
        <HikerPortrait
          hikerId={hikerId}
          view="face"
          art="list"
          small
          className={styles.pic}
          style={{ width: S.portraitPx, height: S.portraitPx }}
        />
        {path?.cls ? (
          <span
            className={styles.badge}
            style={{ '--bc': path.color } as CSSProperties}
            title={path.name}
          >
            <Glyph path={CLASS_GLYPHS[path.cls]} size={15} color="#ffffff" strokeWidth={2.4} />
          </span>
        ) : data?.trees ? (
          <span className={styles.badge} data-ask="" aria-label="Pick a path">
            !
          </span>
        ) : null}
      </span>
      <span ref={nameRef} className={styles.name}>
        {name}
      </span>
    </span>
  );
}

/** The hiker under the finger while dragging, on the phone layout: a tile's look. */
export function TileGhost({ hikerId, start }: { hikerId: string; start?: string | undefined }) {
  return (
    <div className={styles.ghost}>
      <TileFace hikerId={hikerId} start={start} />
    </div>
  );
}

export function PartyTiles({
  party,
  starts,
  colors,
  owned,
  onPickColor,
  onColorShop,
  dragging,
  leaving,
  hovered,
  dropProps,
  up,
  swept,
  onTap,
  tag,
  theirs,
}: {
  /** Online (87, section 3): each spot's player, by name, when it isn't this one's. */
  theirs?: readonly (string | null)[];
  /** Pass and play (72, section 2): a spot's player tag, in place of its color tag. */
  tag?: (spot: number) => ReactNode;
  party: readonly (string | null)[];
  starts: Readonly<Record<string, string>>;
  /** Each spot's player color. */
  colors: readonly PlayerColorId[];
  owned: readonly PlayerColorId[];
  onPickColor(spot: number, id: PlayerColorId): void;
  onColorShop?: (() => void) | undefined;
  /** A card is being dragged: every tile glows. */
  dragging: boolean;
  /** The hiker being dragged out of a tile. */
  leaving: string | null;
  /** The tile the drag is over. */
  hovered: number | null;
  dropProps(spot: number): DropProps;
  /** The lifted card's key: its tile's face stays empty until it's back. */
  up: string | undefined;
  /** Just dropped in: its tile settles in. */
  swept: string | null;
  /** A picked hiker's tile was tapped. */
  onTap(spot: number): void;
}) {
  return (
    <div
      className={styles.tiles}
      data-tut="party-spots"
      style={{ '--gap': `${S.tileGap}px` } as CSSProperties}
    >
      {party.map((id, i) => (
        <PartyTile
          key={i}
          index={i}
          hikerId={id}
          start={id ? starts[id] : undefined}
          colorId={colors[i] ?? 'orange'}
          owned={owned}
          onPickColor={(c) => onPickColor(i, c)}
          onColorShop={onColorShop}
          dragging={dragging}
          leaving={!!id && leaving === id}
          hovered={hovered === i}
          dropProps={dropProps(i)}
          up={up === `spot-${i}`}
          sweep={!!id && swept === id}
          onTap={() => onTap(i)}
          tag={tag?.(i)}
          theirs={theirs?.[i] ?? null}
        />
      ))}
    </div>
  );
}

function PartyTile({
  index,
  hikerId,
  start,
  colorId,
  owned,
  onPickColor,
  onColorShop,
  dragging,
  leaving,
  hovered,
  dropProps,
  up,
  sweep,
  onTap,
  tag,
  theirs,
}: {
  tag?: ReactNode;
  theirs: string | null;
  index: number;
  hikerId: string | null;
  start: string | undefined;
  colorId: PlayerColorId;
  owned: readonly PlayerColorId[];
  onPickColor(id: PlayerColorId): void;
  onColorShop: (() => void) | undefined;
  dragging: boolean;
  leaving: boolean;
  hovered: boolean;
  dropProps: DropProps;
  up: boolean;
  sweep: boolean;
  onTap(): void;
}) {
  const color = playerColor(colorId).shade;
  const name = hikerId ? (cardFor(hikerId)?.name ?? hikerId) : null;
  const mine = theirs === null;
  const drag = useDrag(
    hikerId && mine ? { kind: 'pick', hikerId, spot: index } : null,
    hikerId && mine ? <TileGhost hikerId={hikerId} start={start} /> : null,
  );
  // An empty box on the settings board is no spot at all (87, section 3.1).
  if (theirs === '') return null;
  return (
    <div
      className={styles.tile}
      style={{ '--c': color, '--theirs': BALANCE.online.theirOpacity } as CSSProperties}
      // A chosen hiker and their color keep moving with Lighter effects on (68, section 3).
      data-keep-moving={mine ? '' : undefined}
      data-theirs={!mine || undefined}
      data-glow={(dragging && mine) || undefined}
      data-hovered={hovered || undefined}
      data-full={!!hikerId || undefined}
      // Where ADD TO PARTY's card lands (69, section 2).
      data-spot={index}
      data-leaving={leaving || undefined}
      aria-label={name ? `Hiker ${index + 1}: ${name}` : `Hiker ${index + 1}: empty`}
      {...dropProps}
      {...drag}
    >
      <PlayerEdge colorId={colorId} width={3} radius={10} />
      {hikerId ? (
        <button
          type="button"
          className={styles.tileBody}
          data-lift-key={`spot-${index}`}
          data-up={up || undefined}
          data-sweep={sweep || undefined}
          aria-label={mine ? `${name}: see their card` : (name ?? undefined)}
          disabled={!mine}
          onClick={onTap}
        >
          <TileFace hikerId={hikerId} start={start} />
        </button>
      ) : !mine ? (
        <div className={styles.empty}>{theirEmpty(theirs)}</div>
      ) : (
        <div className={styles.empty}>
          <span className={styles.plus}>
            <Icon name="plus" size={18} strokeWidth={2.6} />
          </span>
          {TAP_A_HIKER}
        </div>
      )}
      <div className={styles.tagBox}>
        {tag ?? (
          <SpotColorTag
            index={index}
            colorId={colorId}
            owned={owned}
            onPick={onPickColor}
            onShop={onColorShop}
          />
        )}
      </div>
      {hovered && <div className={styles.drop}>{hikerId ? 'DROP TO SWAP' : 'DROP TO ADD'}</div>}
    </div>
  );
}
