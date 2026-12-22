/**
 * Traits and Abilities (81-booklet-second-edition.md, section 7, `traits`):
 * six real trait badges with their hover words. Three just work (Wyatt's and
 * Mom's starting traits, and Ellie's Furrager), one is a switch (Finn's Leash
 * Puller, whose switch works) and two are abilities (Ellie's Singer and
 * Wyatt's Rule Changer). A tap shows its words under them, with its tag. The
 * fifth and sixth are Claude's call.
 */
import { useState, type CSSProperties } from 'react';
import { TraitBadge } from '../../traits/TraitBadge';
import { traitBadges, type BadgeInfo } from '../../traits/badges';
import { DemoColumn } from './DemoParts';
import { demoHiker, TRAIT_STARTS, traitsGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame, type DemoGame } from './kit';
import styles from './HikerDemos.module.css';

/** Whose trait, in which of the demo's two hikes. */
const TRAITS: readonly { hikerId: string; game: 0 | 1 }[] = [
  { hikerId: 'wyatt', game: 0 },
  { hikerId: 'finn', game: 0 },
  { hikerId: 'ellie', game: 0 },
  { hikerId: 'mom', game: 0 },
  { hikerId: 'ellie', game: 1 },
  { hikerId: 'wyatt', game: 1 },
];

/** What kind it is, by its badge's shape (a diamond, a rounded square or a circle). */
const tagOf = (badge: BadgeInfo): string =>
  badge.toggle ? 'SWITCH' : badge.shape === 'circle' ? 'ABILITY' : 'JUST WORKS';

const badgeOf = (g: DemoGame, hikerId: string): BadgeInfo =>
  traitBadges(g.state, demoHiker(g.state, hikerId))[0]!;

export function TraitsDemo({ phone }: DemoProps) {
  const games = [
    useDemoGame(() => traitsGame(TRAIT_STARTS[0]!)),
    useDemoGame(() => traitsGame(TRAIT_STARTS[1]!)),
  ] as const;
  const [picked, setPicked] = useState(0);
  const traits = TRAITS.map((t) => ({
    ...t,
    owner: demoHiker(games[t.game].state, t.hikerId).name,
    badge: badgeOf(games[t.game], t.hikerId),
  }));
  const { badge, owner, hikerId, game } = traits[picked]!;
  const { toggle, traitId } = badge;
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.traits} role="group" aria-label="Traits">
        {traits.map((t, i) => (
          <button
            key={`${t.hikerId}-${t.game}`}
            type="button"
            className={styles.trait}
            style={{ '--c': t.badge.color } as CSSProperties}
            aria-pressed={picked === i}
            aria-label={`${t.owner}’s ${t.badge.name}`}
            onClick={() => setPicked(i)}
          >
            <span className={styles.traitBadge}>
              <TraitBadge badge={t.badge} size="large" as="span" passClick />
            </span>
            <b>{t.badge.name}</b>
            <small>{t.owner}</small>
          </button>
        ))}
      </div>
      <div
        className={styles.traitCard}
        style={{ '--c': badge.color } as CSSProperties}
        aria-live="polite"
      >
        <div className={styles.traitHead}>
          <b>{badge.name}</b>
          <span className={styles.traitTag}>{tagOf(badge)}</span>
        </div>
        <small>
          {owner} · {badge.kindWord}
        </small>
        <p>{badge.text}</p>
        {toggle && traitId && (
          <button
            type="button"
            role="switch"
            aria-checked={toggle.on}
            aria-label={badge.name}
            className={styles.traitSwitch}
            disabled={!toggle.canSwitch}
            onClick={() => games[game].dispatch({ type: 'toggleTrait', hikerId, traitId })}
          >
            <i />
            {toggle.on ? 'ON' : 'OFF'}
          </button>
        )}
      </div>
    </DemoColumn>
  );
}
