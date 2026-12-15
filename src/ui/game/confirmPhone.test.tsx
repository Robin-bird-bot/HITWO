/**
 * Confirmations on the phone stage (70-phone-hike.md, sections 9.1 and 14):
 * a paper card [540] wide, centred across at top 96 over a dim; both
 * buttons there and working, cancel on the left and the confirm on the
 * right, 56 tall; options as 56 px rows; the same words. On the 1600 × 1000
 * stage it's today's box. Rendered ahead of time, each element's props kept.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { StageContext, StageLayoutContext } from '../stage/StageContext';
import { ConfirmDialog, DontAskAgain } from './ConfirmDialog';

const rec = vi.hoisted(() => ({
  hosts: [] as { type: string; props: Record<string, unknown> }[],
}));

// Keeps every DOM element's props as it's made (the handlers included).
function recording(rt: Record<string, unknown>, names: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...rt };
  for (const name of names) {
    const make = rt[name] as
      ((type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => unknown) | undefined;
    if (!make) continue;
    out[name] = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => {
      if (typeof type === 'string') rec.hosts.push({ type, props });
      return make(type, props, ...rest);
    };
  }
  return out;
}
vi.mock('react/jsx-dev-runtime', async (original) =>
  recording(await original<Record<string, unknown>>(), ['jsxDEV']),
);
vi.mock('react/jsx-runtime', async (original) =>
  recording(await original<Record<string, unknown>>(), ['jsx', 'jsxs']),
);

// Settings read through useSyncExternalStore: ahead of time, use the client's value.
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (cb: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const PHONE = { scale: 0.893, left: 59, top: 0, width: 868, height: 440 };

function render(node: ReactElement, phone = true) {
  rec.hosts.length = 0;
  const html = renderToStaticMarkup(
    phone
      ? createElement(
          StageContext.Provider,
          { value: PHONE },
          createElement(StageLayoutContext.Provider, { value: 'phone' }, node),
        )
      : node,
  );
  return { html, hosts: [...rec.hosts] };
}

const buttons = (hosts: typeof rec.hosts) => hosts.filter((h) => h.type === 'button');
const words = (p: Record<string, unknown>) => String(p.children);

describe('a confirmation on the phone stage (section 9.1)', () => {
  it('a paper card [540] wide, centred across at top [96], over a dim', () => {
    const { html, hosts } = render(
      <ConfirmDialog
        title="End the morning?"
        message="Mitchell and Leah haven’t acted yet. End the morning anyway?"
        confirmLabel="End morning"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(BALANCE.phone.hike.confirm.width).toBe(540);
    expect(BALANCE.phone.hike.confirm.top).toBe(96);
    const dialog = hosts.find((h) => h.props.role === 'alertdialog')?.props;
    expect(dialog?.['data-phone']).toBe('');
    const style = dialog?.style as { left: number; top: number; width: number };
    expect(style.width).toBe(540);
    expect(style.left).toBe((868 - 540) / 2);
    expect(style.top).toBe(96);
    // Not draggable on the phone.
    expect(dialog?.onPointerDown).toBeUndefined();
    // The dim: the backdrop, marked for the phone.
    const dim = hosts.find((h) => h.props.tabIndex === -1)?.props;
    expect(dim?.['data-phone']).toBe('');
    // The same words.
    expect(html).toContain('End the morning?');
    expect(html).toContain('Mitchell and Leah haven’t acted yet. End the morning anyway?');
  });

  it('both buttons, cancel on the left and the confirm on the right, each doing its job', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { hosts } = render(
      <ConfirmDialog
        title="End the morning?"
        message="Two hikers haven’t acted."
        confirmLabel="End morning"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const [first, second] = buttons(hosts);
    expect(words(first!.props)).toBe('Keep playing');
    expect(words(second!.props)).toBe('End morning');
    (second!.props.onClick as () => void)();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    (first!.props.onClick as () => void)();
    expect(onCancel).toHaveBeenCalledTimes(1);
    // A tap on the dim cancels too, as today.
    (hosts.find((h) => h.props.tabIndex === -1)?.props.onClick as () => void)();
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('options: a row each, then the cancel; a tap picks one', () => {
    const onOption = vi.fn();
    const { hosts } = render(
      <ConfirmDialog
        title="Pick one"
        message="Pick a rule."
        confirmLabel="Pick"
        options={[
          { id: 'a', label: 'First' },
          { id: 'b', label: 'Second' },
        ]}
        onOption={onOption}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    const all = buttons(hosts).map((b) => words(b.props));
    expect(all).toEqual(['First', 'Second', 'Keep playing']);
    (buttons(hosts)[1]!.props.onClick as () => void)();
    expect(onOption).toHaveBeenCalledWith('b');
  });

  it('Don’t ask again keeps its words', () => {
    const { html } = render(
      <ConfirmDialog
        title="Sleep?"
        message="Ash will lose Morale."
        confirmLabel="Sleep"
        lines={['Ash: −1 Morale']}
        extra={<DontAskAgain checked={false} onChange={vi.fn()} />}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(html).toContain('Don’t ask again this run');
    expect(html).toContain('Ash: −1 Morale');
  });

  it('on the 1600 × 1000 stage: today’s box, draggable, no phone marks', () => {
    const { html, hosts } = render(
      <ConfirmDialog
        title="End the morning?"
        message="Two hikers haven’t acted."
        confirmLabel="End morning"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
      false,
    );
    expect(html).not.toContain('data-phone');
    const dialog = hosts.find((h) => h.props.role === 'alertdialog')?.props;
    expect(typeof dialog?.onPointerDown).toBe('function');
  });
});

describe('its sizes (section 9.1, from the CSS)', () => {
  const css = import.meta.glob<string>('./ConfirmDialog.module.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  })['./ConfirmDialog.module.css']!;
  const body = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return css.slice(at, css.indexOf('}', at));
  };

  it('the buttons 56 tall at 16 px; the words 22 / 17 / 15; Don’t ask again’s box 36', () => {
    const buttonsRule = css.slice(css.indexOf('.dialog[data-phone] .cancel,'));
    const rule = buttonsRule.slice(0, buttonsRule.indexOf('}'));
    expect(rule).toMatch(/\.dialog\[data-phone\] \.confirm \{/);
    expect(rule).toMatch(/\bheight: 56px/);
    expect(rule).toMatch(/min-height: 56px/);
    expect(rule).toMatch(/font-size: 16px/);
    expect(BALANCE.phone.hike.confirm.buttonHeight).toBe(56);
    expect(body('.dialog[data-phone] .options .confirm')).toMatch(/\bheight: 56px/);
    expect(body('.dialog[data-phone] .title')).toMatch(/font-size: 22px/);
    expect(body('.dialog[data-phone] .message')).toMatch(/font-size: 17px/);
    expect(body('.dialog[data-phone] .lines')).toMatch(/font-size: 15px/);
    expect(body('.dialog[data-phone] .quiet input')).toMatch(/\bwidth: 36px/);
    expect(body('.dialog[data-phone] .quiet input')).toMatch(/\bheight: 36px/);
  });
});
