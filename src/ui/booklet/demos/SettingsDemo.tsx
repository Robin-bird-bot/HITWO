/**
 * Settings (78-the-booklet.md, section 6.1, `settings`): OPEN SETTINGS opens
 * the real Settings window over the booklet. Its changes are real, because
 * it is the real one; closing it comes back to this page.
 */
import { useState } from 'react';
import { MenuIcon } from '../../menu/menuIcons';
import { SettingsWindow } from '../../panels/TopBar';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

export function SettingsDemo({ phone }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <DemoColumn phone={phone}>
      <div className={styles.settingsCard}>
        <MenuIcon name="settings" size={64} />
        <span>SETTINGS</span>
      </div>
      <DemoLine>These are the game’s own Settings. What you change here stays changed.</DemoLine>
      <DemoButtons>
        <DemoButton main onClick={() => setOpen(true)}>
          OPEN SETTINGS
        </DemoButton>
      </DemoButtons>
      {open && (
        <DemoWindow>
          <SettingsWindow onClose={() => setOpen(false)} />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
