/**
 * Settings → Controls (60-phone-controls.md, section 2), in the main menu's
 * Settings and the ☰ menu in a hike: Playing on (switches at once), in Phone
 * mode the Phone layout (70-phone-hike.md, section 13), the joysticks fixed in the corners or floating where the thumb lands, the
 * stick size (Claude's call), and Lighter effects (63-phone-patch.md,
 * section 1). Once PLAY SIDEWAYS ANYWAY has been used (section 16): Play
 * sideways when the screen won't turn, and under it, while motion isn't
 * read, Turn it the other way. All of them belong to this browser, not a pass.
 */
import { useDeviceSetting } from '../app/deviceSetting';
import {
  JOYSTICKS_SETTING,
  LIGHTER_SETTING,
  PHONE_LAYOUT_SETTING,
  PREVIEW_SIDE_SETTING,
  SIDEWAYS_SETTING,
  SIDEWAYS_TURN_SETTING,
  STICK_SIZE_SETTING,
  setDevice,
  useDevice,
  useJoysticks,
  useStickSize,
} from '../app/device';
import { followingMotion, turnOtherWay, useMotion } from '../device/sideways';
import styles from './ControlsSettings.module.css';
import top from './TopBar.module.css';

/** One setting's row under a heading: its name, the choices and a small line. */
export function Row<T extends string>({
  name,
  value,
  choices,
  line,
  onPick,
}: {
  name: string;
  value: T;
  choices: readonly { id: T; label: string }[];
  line?: string;
  onPick(id: T): void;
}) {
  return (
    <div className={styles.row}>
      <span className={styles.name}>{name}</span>
      <div className={top.segmented} role="radiogroup" aria-label={name}>
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            className={top.segment}
            onClick={() => onPick(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      {line && <span className={top.small}>{line}</span>}
    </div>
  );
}

export function ControlsSettings() {
  const device = useDevice();
  const joysticks = useJoysticks();
  const stickSize = useStickSize();
  const lighter = useDeviceSetting(LIGHTER_SETTING);
  const phoneLayout = useDeviceSetting(PHONE_LAYOUT_SETTING);
  const previewSide = useDeviceSetting(PREVIEW_SIDE_SETTING);
  const sideways = useDeviceSetting(SIDEWAYS_SETTING);
  const sidewaysTurn = useDeviceSetting(SIDEWAYS_TURN_SETTING);
  const motion = useMotion();
  return (
    <div className={top.setting}>
      <span className={top.settingName}>Controls</span>
      <Row
        name="Playing on"
        value={device}
        choices={[
          { id: 'computer', label: 'Computer' },
          { id: 'phone', label: 'Phone' },
        ]}
        line="Phone: touch controls, held sideways."
        onPick={setDevice}
      />
      {/* Phone layout (70-phone-hike.md, section 13): Phone mode only. */}
      {device === 'phone' && (
        <Row
          name="PHONE LAYOUT"
          value={phoneLayout}
          choices={[
            { id: 'new', label: 'NEW' },
            { id: 'old', label: 'OLD' },
          ]}
          line="The hike laid out for a phone. OLD shows the computer layout, smaller."
          onPick={(id) => PHONE_LAYOUT_SETTING.set(id)}
        />
      )}
      {/* Preview side (71-phone-select-and-audit.md, section 9): Phone mode only. */}
      {device === 'phone' && (
        <Row
          name="PREVIEW SIDE"
          value={previewSide}
          choices={[
            { id: 'left', label: 'LEFT' },
            { id: 'right', label: 'RIGHT' },
          ]}
          line="Where a held card shows on a phone."
          onPick={(id) => PREVIEW_SIDE_SETTING.set(id)}
        />
      )}
      <Row
        name="Joysticks"
        value={joysticks}
        choices={[
          { id: 'fixed', label: 'Fixed' },
          { id: 'float', label: 'Float' },
        ]}
        line="Fixed: always in the corners. Float: where your thumb lands."
        onPick={(id) => JOYSTICKS_SETTING.set(id)}
      />
      <Row
        name="Stick size"
        value={stickSize}
        choices={[
          { id: 'normal', label: 'Normal' },
          { id: 'big', label: 'Big' },
        ]}
        onPick={(id) => STICK_SIZE_SETTING.set(id)}
      />
      <Row
        name="Lighter effects"
        value={lighter}
        choices={[
          { id: 'auto', label: 'AUTO' },
          { id: 'on', label: 'ON' },
          { id: 'off', label: 'OFF' },
        ]}
        line="· Smoother on phones. AUTO turns it on in Phone mode."
        onPick={(id) => LIGHTER_SETTING.set(id)}
      />
      {sideways !== 'unset' && (
        <Row
          name="Play sideways when the screen won't turn"
          value={sideways}
          choices={[
            { id: 'on', label: 'ON' },
            { id: 'off', label: 'OFF' },
          ]}
          onPick={(id) => SIDEWAYS_SETTING.set(id)}
        />
      )}
      {sideways === 'on' && !followingMotion(sidewaysTurn, motion) && (
        <button type="button" className={styles.other} onClick={turnOtherWay}>
          Turn it the other way
        </button>
      )}
    </div>
  );
}
