/**
 * Moving a pass out: copying its save code and saving its save file
 * (46-menu-and-trail-passes.md, sections 2.8 and 8). Browser only.
 */
import { sfx } from '../../audio/engine';
import { saveFileName } from '../../store/saveCode';
import type { TrailPass } from '../../store/passes';
import { passStore } from '../app/gameStore';

/** Copies a pass's save code. True when it reached the clipboard. */
export async function copySaveCode(pass: TrailPass): Promise<boolean> {
  const code = passStore.saveCode(pass.id);
  if (!code) return false;
  try {
    await navigator.clipboard.writeText(code);
  } catch {
    // An older browser, or no permission: copy through a hidden text box.
    const box = document.createElement('textarea');
    box.value = code;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    let copied: boolean;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    box.remove();
    if (!copied) return false;
  }
  sfx('ui.toast');
  return true;
}

/** Saves `Wyatt.hikepass`: a text file holding the code. */
export function downloadSaveFile(pass: TrailPass): void {
  const code = passStore.saveCode(pass.id);
  if (!code) return;
  const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = saveFileName(pass);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Mom’s". */
export const possessive = (name: string): string => `${name}’s`;
