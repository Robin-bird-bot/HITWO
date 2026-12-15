/**
 * The zoom buttons' step (42-phase-12e.md, section 10; 68, section 2): − and
 * + move the live camera at once, around the view's middle, and hand it to
 * the screen at most every MAP_STYLE.camera.commitMs. Shared by the map tools'
 * strip and the phone layout's + and − (70-phone-hike.md, section 3).
 */
import { useEffect, useRef } from 'react';
import { MAP_STYLE } from '../../config/mapStyle';
import { useStableCallback } from '../app/useStableCallback';
import { useLiveZoom, zoomCamera, type CameraStore } from './cameraStore';
import { maxZoomOf, minZoomOf, viewCenter, type Bounds, type Camera } from './mapLayout';

export interface ZoomStep {
  /** The live zoom. */
  zoom: number;
  /** Zooms by this factor around the view's middle. */
  zoomBy(factor: number): void;
  /** Already as far out, or in, as the map goes. */
  atMin: boolean;
  atMax: boolean;
}

export function useZoomStep(
  store: CameraStore,
  bounds: Bounds,
  onCamera: (cam: Camera) => void,
): ZoomStep {
  const zoom = useLiveZoom(store);
  const commitAt = useRef(0);
  const commitZoom = useStableCallback(() => {
    window.clearTimeout(commitAt.current);
    commitAt.current = 0;
    const cam = store.commit();
    if (cam) onCamera(cam);
  });
  // Put away with a zoom still waiting: the screen takes it now.
  useEffect(
    () => () => {
      if (commitAt.current) commitZoom();
    },
    [commitZoom],
  );
  const zoomBy = (factor: number) => {
    zoomCamera(store, factor, viewCenter(bounds), bounds);
    if (!commitAt.current)
      commitAt.current = window.setTimeout(commitZoom, MAP_STYLE.camera.commitMs);
  };
  return {
    zoom,
    zoomBy,
    atMin: zoom <= minZoomOf(bounds) + 1e-6,
    atMax: zoom >= maxZoomOf(bounds) - 1e-6,
  };
}
