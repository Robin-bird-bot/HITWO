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
