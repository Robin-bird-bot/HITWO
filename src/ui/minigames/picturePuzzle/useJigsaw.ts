/**
 * Picture Puzzle's pieces cut out of the photos
 * (94-practice-postcards-and-version.md, section 3.1): each one is its square
 * of the photo and its tabs, with a thin dark outline, turned as it lies.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '../../../config/assets';
import { cutOf, playing, type PicturePuzzleState } from '../../../minigames/picturePuzzle/logic';
import { BOARD_PX, cutPiece, outlineOf } from './jigsaw';

export const pictureArt = (name: string) => asset(`minigames/picture-puzzle/picture-${name}.png`);

/** A piece's picture as it lies now, or null until its photo has loaded. */
export type SpriteOf = (id: number) => HTMLCanvasElement | null;

/** Each piece's outline (#1D2918). */
const INK = [29, 41, 24] as const;

/** The photos at the board's size, loaded once each. */
const photos = new Map<string, Promise<HTMLCanvasElement>>();
function photoOf(name: string): Promise<HTMLCanvasElement> {
  let photo = photos.get(name);
  if (!photo) {
    const img = new Image();
    img.src = pictureArt(name);
    photo = img.decode().then(() => {
      const c = canvasOf(BOARD_PX, BOARD_PX);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, BOARD_PX, BOARD_PX);
      return c;
    });
    // One that didn't load is asked for again next time.
    photo.catch(() => photos.delete(name));
    photos.set(name, photo);
  }
  return photo;
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** A piece cut out of its photo, turned this many quarters. */
function cutOut(
  photo: HTMLCanvasElement,
  cut: number,
  grid: number,
  cell: number,
  turns: number,
): HTMLCanvasElement {
  const piece = cutPiece(grid, cell, cutOf(cut, grid, cell));
  const { width, height, margin, mask } = piece;
  const upright = canvasOf(width, height);
  const ctx = upright.getContext('2d')!;
  ctx.drawImage(photo, margin - piece.x, margin - piece.y);
  const px = ctx.getImageData(0, 0, width, height);
  const line = outlineOf(piece);
  mask.forEach((on, k) => {
    if (!on) px.data[k * 4 + 3] = 0;
    else if (line[k]) px.data.set([...INK, 255], k * 4);
  });
  ctx.putImageData(px, 0, 0);
  if (turns === 0) return upright;
  const across = turns % 2 === 0;
  const out = canvasOf(across ? width : height, across ? height : width);
  const to = out.getContext('2d')!;
  to.imageSmoothingEnabled = false;
  to.translate(out.width / 2, out.height / 2);
  to.rotate((turns * Math.PI) / 2);
  to.drawImage(upright, -width / 2, -height / 2);
  return out;
}

/** This game's pieces, cut as they're needed. A new function when the photos load, the round changes or a piece turns. */
export function useJigsaw(game: PicturePuzzleState): SpriteOf {
  const names = playing(game)
    .map((id) => game.pictureOf[id]!)
    .join();
  const [loaded, setLoaded] = useState<ReadonlyMap<string, HTMLCanvasElement>>(new Map());
  useEffect(() => {
    let here = true;
    for (const name of names.split(','))
      photoOf(name).then(
        (photo) => {
          if (here) setLoaded((m) => (m.has(name) ? m : new Map(m).set(name, photo)));
        },
        () => undefined,
      );
    return () => {
      here = false;
    };
  }, [names]);
  const made = useRef(new Map<string, HTMLCanvasElement>());
  const { pieces, cuts, turned, grid } = game;
  return useCallback(
    (id) => {
      const piece = pieces[id];
      const name = piece && names.split(',')[piece.picture];
      const photo = name ? loaded.get(name) : undefined;
      if (!piece || !photo) return null;
      const cut = cuts[piece.picture]!;
      const key = `${name}:${cut}:${grid}:${piece.cell}:${turned[id]}`;
      let art = made.current.get(key);
      if (!art) {
        art = cutOut(photo, cut, grid, piece.cell, turned[id]!);
        made.current.set(key, art);
      }
      return art;
    },
    [pieces, cuts, turned, grid, names, loaded],
  );
}
