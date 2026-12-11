/**
 * Words in JSX that change with the device (60-phone-controls.md, section
 * 12): the computer's line, or in Phone mode its own phone version (or the
 * line with Click made Tap). For help text kept as JSX outside a component.
 */
import { deviceLine, useIsPhone } from './device';

export function DeviceWords({ computer, phone }: { computer: string; phone?: string }) {
  return <>{deviceLine(computer, useIsPhone(), phone)}</>;
}
