/**
 * An animated pass cover (62-posters-covers-and-colors.md, section 4.2): a
 * box (`cvArt`, keyed by `data-cv`) holding the cover's layers, bottom to
 * top, then the strip in the pass's own color (`--c`). It sits behind the
 * words of the trail pass's top and the menu's pass chip, which isolate it so
 * its `z-index: -1` stays inside them. Under reduced motion every layer holds
 * still (the stylesheet's rule).
 */
import type { AnimatedCoverId } from '../../content/passCovers';
import { COVER_LAYERS } from './coverLayers';
import './covers.css';

export function CoverArt({ id }: { id: AnimatedCoverId }) {
  return (
    <span className="cvArt" data-cv={id} aria-hidden="true">
      {COVER_LAYERS[id].map((classes, i) => (
        <span key={i} className={['cvL', ...classes].join(' ')} />
      ))}
      <span className="cvL cvStrip" />
    </span>
  );
}
