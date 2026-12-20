import { memo, useLayoutEffect, useRef } from 'react';
import { hikerColor } from '../../content/characters';
import type { Hiker, Section } from '../../engine';
import { Icon } from '../icons/Icon';
import { onCameraFrame, type CameraStore } from './cameraStore';
import {
  focusOn,
  heightRatio,
  lastRowOf,
  tileCenter,
  visibleRange,
  type Bounds,
  type Camera,
} from './mapLayout';
import styles from './MapView.module.css';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { fromScreen, fromScreenBox } from '../app/fromScreen';

/** The rail's track, in stage pixels (from Main.dc.html). */
const RAIL = { left: 1200, top: 204, height: 640 };
const TRACK = { top: 24, height: 548 };

interface SideRailProps {
  section: Section;
  hikers: Hiker[];
  /** The live camera (68, section 2): the band follows a pan without a render. */
  store: CameraStore;
  bounds: Bounds;
  onJump(cam: Camera): void;
}

const toTrack = (ratio: number) => TRACK.top + ratio * TRACK.height;

/** The band over the track: what the map shows now. */
function bandOf(cam: Camera, bounds: Bounds): { top: number; height: number } {
  const range = visibleRange(cam, bounds);
  return { top: toTrack(range.top), height: (range.bottom - range.top) * TRACK.height };
}

/** A thin overview of the whole trail: where every hiker is, and what the map shows now. */
export const SideRail = memo(function SideRail({
  section,
  hikers,
  store,
  bounds,
  onJump,
}: SideRailProps) {
  const lastRow = lastRowOf(section);
  const band = useRef<HTMLDivElement>(null);
  const placed = useRef(bounds);
  const place = (cam: Camera, b: Bounds) => {
    const el = band.current;
    if (!el) return;
    const { top, height } = bandOf(cam, b);
    el.style.top = `${top}px`;
    el.style.height = `${height}px`;
  };
  // After every render, and on each frame the map moves.
  useLayoutEffect(() => {
    placed.current = bounds;
    place(store.get(), bounds);
  });
  useLayoutEffect(() => onCameraFrame(store, (cam) => place(cam, placed.current)), [store]);

  // Hikers on the same row sit side by side on the rail.
  const perRow = new Map<number, number>();
  const faces = hikers
    .filter((h) => h.status !== 'abandoned')
    .map((h) => {
      const tile = section.tiles[h.tileId];
      if (!tile) return null;
      const center = tileCenter(tile, lastRow);
      const slot = perRow.get(tile.row) ?? 0;
      perRow.set(tile.row, slot + 1);
      return { h, center, top: toTrack(heightRatio(center.y, bounds)) - 11, left: 2 + slot * 6 };
    })
    .filter((f) => f !== null);

  return (
    <nav
      className={styles.rail}
      style={{ left: RAIL.left, top: RAIL.top, height: RAIL.height }}
      aria-label="Trail overview"
    >
      <div className={styles.railCheckpoint} title="Checkpoint">
        <Icon name="tower" size={14} color="#F7F1E4" strokeWidth={2.25} />
      </div>
      <button
        type="button"
        className={styles.railTrack}
        style={{ top: TRACK.top, height: TRACK.height }}
        aria-label="Scroll the map to this part of the trail"
        onClick={(e) => {
          const box = fromScreenBox(e.currentTarget.getBoundingClientRect());
          const ratio = (fromScreen(e.clientX, e.clientY).y - box.top) / box.height;
          const y = bounds.minY + ratio * (bounds.maxY - bounds.minY);
          const camera = store.get();
          onJump(focusOn({ x: camera.x, y }, camera.zoom, bounds));
        }}
      />
      <div ref={band} className={styles.railView} style={bandOf(store.get(), bounds)} />
      {faces.map(({ h, center, top, left }) => (
        <button
          key={h.id}
          type="button"
          className={styles.railFace}
          style={{
            top,
            left,
            boxShadow: `0 0 0 2px ${hikerColor(h)}, 0 3px 6px rgba(0,0,0,0.3)`,
          }}
          aria-label={`Jump to ${h.name}`}
          title={`Jump to ${h.name}`}
          onClick={() => onJump(focusOn(center, store.get().zoom, bounds))}
        >
          <HikerPortrait art="list" hikerId={h.id} className={styles.railFacePic} />
        </button>
      ))}
      <div className={styles.railStart}>START</div>
    </nav>
  );
});
