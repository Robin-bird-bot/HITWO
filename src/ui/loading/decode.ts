/**
 * Loading pictures ahead (35-ui-overhaul.md, section 9; 63-phone-patch.md,
 * section 8): a picture loaded and decoded draws at once when it shows.
 */

/** Loads and decodes an image. One that fails still counts as done. */
export function loadImage(src: string): Promise<void> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => {
      img.decode().then(done, done);
    };
    img.onerror = () => done();
    img.src = src;
  });
}

/** Loads and decodes these images (all done, failed ones too). */
export function loadImages(srcs: readonly string[]): Promise<void> {
  return Promise.all([...new Set(srcs)].map(loadImage)).then(() => undefined);
}

// Files that are in, by src, and the ones on their way (one request each).
const loaded = new Set<string>();
const loading = new Map<string, Promise<void>>();

/**
 * An image's file is in (loaded, not made to decode: the browser decodes it
 * as it draws, so this costs nothing it wouldn't spend anyway). One shared
 * wait per file; one that fails counts as in.
 */
export function whenLoaded(src: string): Promise<void> {
  if (loaded.has(src)) return Promise.resolve();
  let p = loading.get(src);
  if (!p) {
    p = new Promise<void>((done) => {
      const img = new Image();
      img.onload = img.onerror = () => done();
      img.src = src;
    }).then(() => {
      loaded.add(src);
      loading.delete(src);
    });
    loading.set(src, p);
  }
  return p;
}

/** Is this image's file in already (as far as `whenLoaded` knows)? */
export const isLoaded = (src: string): boolean => loaded.has(src);
