/**
 * Manage Passes (46-menu-and-trail-passes.md, section 2.8): a row per pass,
 * with Edit, Copy save code, Download save file and Delete (which asks
 * first). It opens on Who's Hiking, and from the menu's Settings.
 */
import { useState, type CSSProperties } from 'react';
import type { TrailPass } from '../../store/passes';
import { deviceLine, useIsPhone } from '../app/device';
import { passStore, usePasses } from '../app/gameStore';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { copySaveCode, downloadSaveFile, possessive } from './passActions';
import { manageLine, passHex, passNumber, portraitSrc } from './passWords';
import { PassForm } from './TrailPassCard';
import styles from './windows.module.css';

const WIDTH = 900;

export function ManagePasses({
  onClose,
  onCopied,
}: {
  onClose(): void;
  /** Save code copied: the screen shows its toast. */
  onCopied(): void;
}) {
  const { list } = usePasses();
  // Phone mode: the passes are on this phone (60, section 12).
  const phone = useIsPhone();
  const [editing, setEditing] = useState<TrailPass | null>(null);
  const [deleting, setDeleting] = useState<TrailPass | null>(null);

  return (
    <>
      <ParchWindow
        kicker={deviceLine('ON THIS COMPUTER', phone, 'ON THIS PHONE')}
        title={editing ? `Edit ${possessive(editing.name)} Pass` : 'Manage Passes'}
        box={{ left: (1600 - WIDTH) / 2, top: editing ? 40 : 110, width: WIDTH }}
        onClose={() => (editing ? setEditing(null) : onClose())}
        holdEscape={!!deleting}
      >
        {editing ? (
          <div className={styles.editWrap}>
            <PassForm
              start={editing}
              unlocked={editing.record.unlocked}
              no={editing.no}
              goLabel="Save"
              onGo={(input) => {
                passStore.edit(editing.id, input);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : list.passes.length === 0 ? (
          <p className={`${parch.body} ${styles.empty}`}>
            {deviceLine('No passes on this computer yet.', phone, 'No passes on this phone yet.')}
          </p>
        ) : (
          <div className={styles.list}>
            {list.passes.map((p) => (
              <div
                key={p.id}
                className={styles.passRow}
                style={{ '--c': passHex(p) } as CSSProperties}
              >
                <span className={styles.strip} />
                <img src={portraitSrc(p.favorite)} alt="" draggable={false} />
                <span className={styles.who}>
                  <b>
                    {p.name} <small className={parch.pix}>{passNumber(p.no)}</small>
                  </b>
                  <small className={parch.pix}>{manageLine(p)}</small>
                </span>
                <span className={styles.rowButtons}>
                  <button type="button" className={parch.btn} onClick={() => setEditing(p)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className={parch.btn}
                    data-sound="none"
                    onClick={() => void copySaveCode(p).then((ok) => ok && onCopied())}
                  >
                    Copy save code
                  </button>
                  <button type="button" className={parch.btn} onClick={() => downloadSaveFile(p)}>
                    Download save file
                  </button>
                  <button
                    type="button"
                    className={`${parch.btn} ${styles.danger}`}
                    onClick={() => setDeleting(p)}
                  >
                    Delete
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </ParchWindow>
      {deleting && (
        <ParchConfirm
          title={`Delete ${possessive(deleting.name)} pass?`}
          message={deviceLine(
            'Its 3 hike slots and record will be gone from this computer. Copy its save code first if you want a backup. This can’t be undone.',
            phone,
            'Its 3 hike slots and record will be gone from this phone. Copy its save code first if you want a backup. This can’t be undone.',
          )}
          confirmLabel="Delete pass"
          cancelLabel="Keep it"
          onConfirm={() => {
            passStore.remove(deleting.id);
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
