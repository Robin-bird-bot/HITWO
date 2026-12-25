/**
 * What the Details panel holds (65-play-together-fix.md, section 5): the
 * relay's setup, read when it opens; the relay check; and COPY DETAILS.
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { VERSION, versionLabel } from '../../config/version';
import { getIceServers, type IceSetup } from '../../net/iceServers';
import { PROTOCOL_VERSION } from '../../net/protocol';
import { checkRelay } from '../../net/relayCheck';
import type { SessionState } from '../../net/session';
import { useDevice } from '../app/device';
import { detailsRows, detailsText, type DetailsRow, type RelayCheck } from './detailsWords';

/** The panel as it looks, with nothing asked of the network (canned.ts). */
export interface CannedDetails {
  open: boolean;
  setup: IceSetup;
  check: RelayCheck;
}

export interface DetailsBox {
  open: boolean;
  toggle(): void;
  rows: DetailsRow[];
  /** The relay check: there's a relay to test, and it isn't being tested. */
  canTest: boolean;
  test(): void;
  copied: boolean;
  copy(): void;
}

/** Copies text; where a page may not (not https), through a hidden text box. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.append(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  }
}

export function useDetails(state: SessionState, canned: CannedDetails | null): DetailsBox {
  const [open, setOpen] = useState(canned?.open ?? false);
  const [setup, setSetup] = useState<IceSetup | null>(canned?.setup ?? null);
  const [check, setCheck] = useState<RelayCheck>(canned?.check ?? 'idle');
  const [copied, setCopied] = useState(false);
  const kind = useDevice();
  const live = canned === null;

  // The relay's setup, once the panel opens.
  useEffect(() => {
    if (!open || !live) return;
    let gone = false;
    void getIceServers().then((s) => {
      if (!gone) setSetup(s);
    });
    return () => {
      gone = true;
    };
  }, [open, live]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), BALANCE.together.copiedSec * 1000);
    return () => clearTimeout(id);
  }, [copied]);

  const nav = typeof navigator === 'undefined' ? null : navigator;
  const rows = detailsRows({
    state,
    setup,
    check,
    device: { kind, agent: nav?.userAgent ?? '', touchPoints: nav?.maxTouchPoints ?? 0 },
    build: `${versionLabel(VERSION.major, __VERSION_MINOR__)} · ${__BUILD_SHA__ || __BUILD_DATE__}`,
    protocol: PROTOCOL_VERSION,
  });
  return {
    open,
    toggle: () => setOpen((o) => !o),
    rows,
    canTest: setup?.relay === 'set' && check !== 'testing',
    test() {
      if (!setup || !live) return;
      setCheck('testing');
      void checkRelay(setup.relayServers).then((works) => setCheck(works ? 'works' : 'noAnswer'));
    },
    copied,
    copy() {
      void copyText(detailsText(rows)).then((ok) => {
        if (ok) setCopied(true);
      });
    },
  };
}
