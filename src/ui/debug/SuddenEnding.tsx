/**
 * The last sudden ending (74-stamps-daily-and-pass-and-play.md, section 5.3):
 * where the game was when the last session ended without closing, with COPY
 * to paste it to Claude. For Settings → Testing and the debug panel.
 */
import { useState } from 'react';
import { crumbs, crumbText } from '../app/crumbs';
import { SUDDEN_COPIED, SUDDEN_COPY, SUDDEN_NONE, suddenLine } from '../app/crashWords';

export function SuddenEnding({
  lineClass,
  buttonClass,
}: {
  lineClass?: string | undefined;
  buttonClass?: string | undefined;
}) {
  // Read once: it's set at the app's start, before any settings open.
  const [last] = useState(() => crumbs.last());
  const [copied, setCopied] = useState(false);
  if (!last)
    return (
      <span className={lineClass} data-sudden-ending="">
        {SUDDEN_NONE}
      </span>
    );
  return (
    <>
      <span className={lineClass} data-sudden-ending="">
        {suddenLine(last)}
      </span>
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          void navigator.clipboard
            ?.writeText(crumbText(last))
            .then(() => setCopied(true))
            .catch(() => setCopied(false));
        }}
      >
        {copied ? SUDDEN_COPIED : SUDDEN_COPY}
      </button>
    </>
  );
}
