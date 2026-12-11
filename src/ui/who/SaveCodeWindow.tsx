/**
 * Enter a Save Code (46-menu-and-trail-passes.md, section 2.7): paste a code
 * or open a save file, see the pass it holds, and add it. A pass that's
 * already here asks first: replace it, or add it as a new pass.
 */
import { useState, type CSSProperties } from 'react';
import type { TrailPass } from '../../store/passes';
import { CODE_ERRORS, readSaveCode, sameIdHere, type ImportMode } from '../../store/saveCode';
import { useIsPhone } from '../app/device';
import { passStore, usePasses } from '../app/gameStore';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { codeSummary, passHex, portraitSrc } from './passWords';
import { possessive } from './passActions';
import styles from './windows.module.css';

const WIDTH = 760;

export function SaveCodeWindow({
  onClose,
  onAdded,
}: {
  onClose(): void;
  /** The pass is added: the window closes and it deals into the row. */
  onAdded(pass: TrailPass): void;
}) {
  const { list } = usePasses();
  // Phone mode: the passes are on this phone (60, section 12).
  const phone = useIsPhone();
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const [full, setFull] = useState(false);
  const read = text.trim() ? readSaveCode(text) : null;
  const ok = read?.ok ? read : null;
  const here = ok ? sameIdHere(list, ok.pass) : undefined;

  const addPass = (mode: ImportMode) => {
    if (!ok) return;
    const added = passStore.importCode(ok, mode);
    setAsking(false);
    if (!added.ok) {
      setFull(true);
      return;
    }
    onAdded(added.pass);
  };

  return (
    <>
      <ParchWindow
        kicker="MOVE A PASS"
        title="Enter a Save Code"
        box={{ left: (1600 - WIDTH) / 2, top: 130, width: WIDTH }}
        onClose={onClose}
        holdEscape={asking}
      >
        <p className={`${parch.body} ${styles.lead}`}>
          Paste the code from another computer, or open a save file.
        </p>
        <textarea
          className={styles.code}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFull(false);
          }}
          placeholder="HITW1.…"
          aria-label="Save code"
          spellCheck={false}
          autoComplete="off"
        />
        {read && !read.ok && (
          <p className={`${parch.body} ${styles.error}`}>{CODE_ERRORS[read.error]}</p>
        )}
        {full && (
          <p className={`${parch.body} ${styles.error}`}>
            {phone
              ? 'This phone already has 6 passes. Delete one in Manage passes first.'
              : 'This computer already has 6 passes. Delete one in Manage passes first.'}
          </p>
        )}
        {ok && (
          <>
            <div className={styles.preview} style={{ '--c': passHex(ok.pass) } as CSSProperties}>
              <span className={styles.strip} />
              <img src={portraitSrc(ok.pass.favorite)} alt="" draggable={false} />
              <span>
                <b>{ok.pass.name}</b>
                <small className={parch.pix}>{codeSummary(ok)}</small>
              </span>
            </div>
            {ok.notes.length > 0 && (
              <ul className={`${parch.body} ${styles.notes}`}>
                {ok.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </>
        )}
        <div className={styles.under}>
          <label className={parch.btn}>
            Open a save file
            <input
              className={styles.file}
              type="file"
              accept=".hikepass,.txt,text/plain"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                void file.text().then((t) => {
                  setText(t);
                  setFull(false);
                });
              }}
            />
          </label>
          <button
            type="button"
            className={`${parch.btn} ${parch.go}`}
            style={{ '--c': '#2E7D6B' } as CSSProperties}
            disabled={!ok}
            onClick={() => (here ? setAsking(true) : addPass('add'))}
          >
            Add this pass
          </button>
        </div>
      </ParchWindow>
      {asking && ok && here && (
        <ParchConfirm
          title={`${possessive(ok.pass.name)} pass is already on this ${phone ? 'phone' : 'computer'}`}
          message="Replace it with the one in the code? Its hikes and record will be swapped for the code’s."
          confirmLabel="Replace it"
          more={{ label: 'Add as a new pass', onPick: () => addPass('new') }}
          cancelLabel="Cancel"
          onConfirm={() => addPass('replace')}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}
