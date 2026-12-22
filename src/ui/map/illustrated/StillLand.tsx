/**
 * A side map's land, drawn once and kept still (80, section 1.5): the whole
 * land painted, with no reveal, weather or night over it. Its images are
 * copied into one plain canvas and let go at once, so a stack of maps holds
 * neither the lands' images nor a WebGL context each.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LandRequest } from './landService';
import { useSideLand } from './sideLand';
import styles from './Illustrated.module.css';

export function StillLand({
  request,
  onState,
}: {
  request: LandRequest;
  /** It's on screen, or it couldn't be drawn (the map uses its classic look). */
  onState?(state: 'drawn' | 'failed'): void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** The land this canvas holds: it asks for nothing more until another is wanted. */
  const [drawn, setDrawn] = useState<{
    key: string;
    rect: { left: number; top: number; width: number; height: number };
  } | null>(null);
  const status = useSideLand(drawn?.key === request.key ? null : request);
  const told = useRef(onState);
  useEffect(() => {
    told.current = onState;
  });

  useLayoutEffect(() => {
    if (status.status === 'failed') told.current?.('failed');
    if (status.status !== 'ready') return;
    const { result } = status;
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    el.width = Math.round(result.width * result.scale);
    el.height = Math.round(result.height * result.scale);
    ctx.drawImage(result.painted, 0, 0, el.width, el.height);
    setDrawn({
      key: request.key,
      rect: { left: result.x0, top: result.y0, width: result.width, height: result.height },
    });
    told.current?.('drawn');
  }, [status, request.key]);

  // A phone frees a canvas's memory late unless it's emptied.
  useEffect(() => {
    const el = canvas.current;
    return () => {
      if (el) el.width = el.height = 0;
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className={styles.land}
      data-still-land={drawn?.key === request.key ? 'drawn' : 'waiting'}
      style={drawn?.rect}
      aria-hidden="true"
    />
  );
}
