/**
 * The phone layout's sizes (70-phone-hike.md, section 2): text at 13 stage px
 * or more, and taps at least 48 on their short side.
 *
 * - Text: every rule in `src/ui/phoneHike`'s stylesheets, and every rule
 *   elsewhere that only the phone layout uses (its selector has
 *   `[data-phone…]`: `data-phone`, `data-phone-drawer`, `data-phone-end`).
 * - Taps: the phone layout's own buttons, listed below (a tile's height is
 *   stripLayout's, tested in layout.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';

const ALL = import.meta.glob<string>('/src/ui/**/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

interface Rule {
  file: string;
  selector: string;
  body: string;
}

/** The innermost rules (those inside @media too), comments gone. */
function rulesOf(file: string, css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    file,
    selector: (m[1] ?? '').trim(),
    body: m[2] ?? '',
  }));
}

const PHONE_FILES = Object.entries(ALL).filter(([file]) => file.startsWith('/src/ui/phoneHike/'));
const PHONE_RULES = [
  ...PHONE_FILES.flatMap(([file, css]) => rulesOf(file, css)),
  ...Object.entries(ALL)
    .filter(([file]) => !file.startsWith('/src/ui/phoneHike/'))
    .flatMap(([file, css]) => rulesOf(file, css))
    .filter((r) => r.selector.includes('[data-phone')),
];

/** Every px font size a rule sets (`font-size`, or the `font` shorthand's). */
function fontSizes(body: string): number[] {
  const sizes: number[] = [];
  for (const m of body.matchAll(/font-size:\s*([\d.]+)px/g)) sizes.push(Number(m[1]));
  for (const m of body.matchAll(/(?:^|;)\s*font:\s*[^;]*?\b([\d.]+)px/g)) sizes.push(Number(m[1]));
  return sizes;
}

/** A property's px value in a rule, if it sets one. */
function px(body: string, prop: string): number | undefined {
  const m = new RegExp(`(?:^|[;\\s])${prop}:\\s*([\\d.]+)px`).exec(body);
  return m ? Number(m[1]) : undefined;
}

/** The phone layout's tap targets: file, class, and why it's one. */
const TAPS: readonly { file: string; cls: string; what: string }[] = [
  { file: 'PhoneHike.module.css', cls: 'partyChip', what: 'the party chip' },
  { file: 'PhoneHike.module.css', cls: 'square', what: 'the trail log’s book and ☰' },
  { file: 'PhoneHike.module.css', cls: 'group', what: 'GROUP' },
  { file: 'PhoneHike.module.css', cls: 'zoom', what: 'zoom + and −' },
  { file: 'PhoneHike.module.css', cls: 'tool', what: 'LEGEND, ROUTES, CENTRE' },
  { file: 'PhoneHike.module.css', cls: 'turnCard', what: 'the turn card' },
  { file: 'Drawer.module.css', cls: 'close', what: 'every drawer’s ✕' },
  { file: 'DrawerBodies.module.css', cls: 'lastResort', what: 'Submit to injury, Abandon' },
];

describe('the phone layout’s sizes (section 2)', () => {
  it('finds its stylesheets', () => {
    const names = PHONE_FILES.map(([f]) => f.split('/').pop());
    expect(names).toEqual(
      expect.arrayContaining([
        'PhoneHike.module.css',
        'PartyStrip.module.css',
        'Drawer.module.css',
        'DrawerBodies.module.css',
      ]),
    );
    // And the phone-only rules in today's stylesheets.
    expect(
      PHONE_RULES.filter((r) => !r.file.startsWith('/src/ui/phoneHike/')).length,
    ).toBeGreaterThan(10);
  });

  it('has no text under 13 stage px', () => {
    const min = BALANCE.phone.layout.textPx;
    expect(min).toBe(13);
    const small = PHONE_RULES.flatMap((r) =>
      fontSizes(r.body)
        .filter((size) => size < min)
        .map((size) => `${r.file} ${r.selector}: ${size}px`),
    );
    expect(small).toEqual([]);
  });

  it('has no tap under 48 on its short side', () => {
    const min = BALANCE.phone.layout.tapPx;
    expect(min).toBe(48);
    for (const t of TAPS) {
      const css = Object.entries(ALL).find(([f]) => f.endsWith(`/phoneHike/${t.file}`))?.[1];
      expect(css, t.file).toBeDefined();
      const rule = rulesOf(t.file, css ?? '').find((r) => r.selector === `.${t.cls}`);
      expect(rule, `.${t.cls} (${t.what})`).toBeDefined();
      const body = rule?.body ?? '';
      const h = px(body, 'height') ?? px(body, 'min-height');
      const w = px(body, 'width') ?? px(body, 'min-width');
      expect(h, `${t.what}: height`).toBeGreaterThanOrEqual(min);
      if (w !== undefined) expect(w, `${t.what}: width`).toBeGreaterThanOrEqual(min);
    }
  });

  it('the bottom row’s, drawers’, confirmations’ and scavenging’s phone-only buttons in today’s stylesheets are 48 or more', () => {
    const min = BALANCE.phone.layout.tapPx;
    const wanted = [
      '.menuItem[data-phone]',
      '.next[data-phone]',
      '.row[data-phone] .button',
      '[data-phone-drawer] .feature',
      '[data-phone-end] .sleepAll',
      // Confirmations (section 9.1): both buttons, and the options' rows.
      '.dialog[data-phone] .cancel,\n.dialog[data-phone] .confirm',
      '.dialog[data-phone] .options .confirm',
      // Scavenging (section 9.1): TAKE, REROLL / FLIP ALL / DONE, the chips, −, CLEAR, the book and its ✕.
      '.sheet[data-phone] .take',
      '.sheet[data-phone] .secondary',
      '.sheet[data-phone] .chip',
      '.sheet[data-phone] .minus',
      '.sheet[data-phone] .clear',
      '.sheet[data-phone] .bookTap',
      '.overlay[data-phone] .bookShut',
    ];
    for (const selector of wanted) {
      const rule = PHONE_RULES.find((r) => r.selector === selector);
      expect(rule, selector).toBeDefined();
      const h = px(rule?.body ?? '', 'height') ?? px(rule?.body ?? '', 'min-height');
      expect(h, selector).toBeGreaterThanOrEqual(min);
      const w = px(rule?.body ?? '', 'width') ?? px(rule?.body ?? '', 'min-width');
      if (w !== undefined) expect(w, `${selector}: width`).toBeGreaterThanOrEqual(min);
    }
  });

  it('scans the wheel’s, confirmations’, scavenging’s and the Trial chips’ phone rules too', () => {
    const files = new Set(PHONE_RULES.map((r) => r.file.split('/').pop()));
    for (const f of [
      'ActionWheel.module.css',
      'ConfirmDialog.module.css',
      'ScavengeWindow.module.css',
      'TrialWindow.module.css',
    ]) {
      expect(files.has(f), f).toBe(true);
    }
  });
});
