/**
 * The hike laid out for a phone (70-phone-hike.md, sections 3–7 and 11):
 * what the phone stage shows in place of the computer's HUD (the top bar,
 * the party frames, the turn panel, the side rail, the map tools and the
 * trail log).
 *
 * - **Top row:** the party chip, the day pill, the caps chip, the trail
 *   log's book and ☰; the extra chips under it when they apply.
 * - **Left:** the party strip, and GROUP under it.
 * - **Right:** the turn card, and zoom + and −.
 * - **Bottom row:** LEGEND, ROUTES and CENTRE; the next step (or the
 *   encounter buttons in its place, or above it); END.
 * - **Drawers**, one at a time (drawers.ts): the bag, a hiker's details, the
 *   trail log and the menu. A tap on the map, or a window opening over the
 *   trail, closes the open one. A tutorial step pointing inside the bag
 *   drawer opens it for the step (section 12).
 * - **While the wheel is open** (section 8) the map tools, the next step and
 *   the encounter buttons hide (the wheel's bottom labels are where they sit),
 *   and so does pass and play's turn chip (under the wheel's top button; the
 *   turn card names the player); END and the turn card stay.
 */
import { TurnChip } from '../coop/TurnChip';
import { useEffect, useRef, useState } from 'react';
import { TrialChips } from '../challenge/TrialChips';
import { fromScreenBox } from '../app/fromScreen';
import { useStepTargets } from '../tutorial/stepTargets';
import { useStage } from '../stage/StageContext';
import { BALANCE } from '../../config/balance';
import { hikerColor } from '../../content/characters';
import type { HikerId } from '../../engine';
import { useReducedMotion } from '../app/useReducedMotion';
import { useStableCallback } from '../app/useStableCallback';
import { EncounterButtons } from '../game/EncounterButtons';
import { EndlessRows } from '../game/Endless';
import { NextStepButton } from '../game/NextStepButton';
import { describeLog } from '../log/describeLog';
import { useLogSeen } from '../log/useLogSeen';
import { glideCamera } from '../map/cameraGlide';
import { MenuBody } from '../panels/TopBar';
import { EndButton } from '../panels/TurnPanel';
import { CapsPill, DayPill } from '../simple/SimpleTop';
import { GroupButton, MapToolButtons, ZoomButtons } from './BottomRow';
import { Drawer } from './Drawer';
import {
  BagBody,
  BagHeader,
  DetailsBody,
  DetailsHeader,
  LogBody,
  LogHeader,
  MenuHeader,
} from './DrawerBodies';
import {
  drawerStep,
  inBagDrawer,
  NO_DRAWER,
  tutorialDrawer,
  type DrawerEvent,
  type DrawerState,
} from './drawers';
import { bottomRow, extraChipsShow, stripGlideTarget } from './layout';
import { PartyStrip } from './PartyStrip';
import type { PhoneHikeProps } from './props';
import { LogButton, MenuSquare, PartyChip } from './TopRow';
import { TurnCard } from './TurnCard';
import styles from './PhoneHike.module.css';

const H = BALANCE.phone.hike;
const D = H.drawer;

export function PhoneHike(props: PhoneHikeProps) {
  const {
    state,
    simple,
    selected,
    stageWidth,
    menu,
    party,
    turn,
    tools,
    onPartyLevel,
    tracker,
    onTracker,
    mapTap,
    away,
    wheelOpen,
    onTrial,
    centerOf,
    next,
    encounters,
    partyPlate,
    endlessBest,
  } = props;
  const reduced = useReducedMotion();
  const fit = useStage();
  const [drawer, setDrawer] = useState<DrawerState>(NO_DRAWER);
  const send = (e: DrawerEvent) => setDrawer((d) => drawerStep(d, e));
  const selectedId = selected?.id ?? null;
  // A tutorial step pointing inside the bag drawer opens it for the step (section 12); after
  // it, the drawers are as they were.
  const grid = !turn.wheel;
  const stepTargets = useStepTargets();
  const tutorialBag = !!selected && tutorialDrawer(stepTargets, grid) === 'bag';
  const open = tutorialBag ? 'bag' : drawer.open;
  const tutorialTarget = tutorialBag ? stepTargets.find((id) => inBagDrawer(id, grid)) : undefined;
  // And its target scrolled into view in the drawer's body.
  useEffect(() => {
    if (!tutorialTarget) return;
    const frame = requestAnimationFrame(() => {
      const el = document.querySelector(
        `[data-phone-drawer] [data-tut~="${CSS.escape(tutorialTarget)}"]`,
      );
      const body = el?.closest('[data-phone-drawer]')?.parentElement;
      if (!el || !body) return;
      const k = fit.scale > 0 ? fit.scale : 1;
      const by =
        (fromScreenBox(el.getBoundingClientRect()).top -
          fromScreenBox(body.getBoundingClientRect()).top) /
        k;
      body.scrollTop += by - BALANCE.phone.layout.edgePx;
    });
    return () => cancelAnimationFrame(frame);
  }, [tutorialTarget, fit.scale]);

  // A tap on the map, or a window opening over the trail: the open drawer closes.
  const [seenTap, setSeenTap] = useState(mapTap);
  if (seenTap !== mapTap) {
    setSeenTap(mapTap);
    setDrawer((d) => drawerStep(d, { kind: 'away' }));
  }
  const [wasAway, setWasAway] = useState(away);
  if (wasAway !== away) {
    setWasAway(away);
    if (away) setDrawer((d) => drawerStep(d, { kind: 'away' }));
  }
  // Another hiker selected (anywhere): with the grid look, their bag opens.
  const [seenSelected, setSeenSelected] = useState(selectedId);
  if (seenSelected !== selectedId) {
    setSeenSelected(selectedId);
    setDrawer((d) => drawerStep(d, { kind: 'selected', hikerId: selectedId, grid: !turn.wheel }));
  }

  // The strip's glide: the live camera moves each frame; the screen hears of it as it lands.
  const stopGlide = useRef<() => void>(() => {});
  useEffect(() => () => stopGlide.current(), []);
  const glideTo = (id: HikerId) => {
    const h = state.hikers.find((x) => x.id === id);
    if (!h) return;
    const to = stripGlideTarget(tools.store.get(), centerOf(h.tileId), tools.bounds);
    if (!to) return;
    stopGlide.current();
    stopGlide.current = glideCamera(tools.store, to, reduced ? 0 : H.strip.glideMs, () => {
      const cam = tools.store.commit();
      if (cam) tools.onCamera(cam);
    });
  };
  // Steady for the memoised strip (68, section 2), each running the latest code.
  const onTap = useStableCallback((id: HikerId, add: boolean) => {
    // Picking a group: just in or out of it.
    if (add || party.picking) {
      party.onSelect(id, true);
      return;
    }
    send({ kind: 'stripTap', hikerId: id, selectedId });
    if (id !== selectedId) {
      party.onSelect(id);
      glideTo(id);
    }
  });
  const onHold = useStableCallback((id: HikerId) => send({ kind: 'stripHold', hikerId: id }));

  // The trail log: its new count, and the count it opened with for the header.
  const lines = describeLog(state);
  const logOpen = open === 'log';
  const unread = useLogSeen(lines, logOpen);
  const [openedNew, setOpenedNew] = useState(0);

  const details =
    open === 'details' ? state.hikers.find((h) => h.id === drawer.detailsOf) : undefined;
  const fromRight = { left: stageWidth - D.width, top: 0, width: D.width, height: D.bottom };
  const close = () => send({ kind: 'close' });
  const row = bottomRow(stageWidth);
  const nextUp = !!next?.next;
  const extras = extraChipsShow(state, tracker);

  return (
    <div className={styles.hud}>
      {/* The top row. */}
      <PartyChip state={state} onOpen={onPartyLevel} />
      <DayPill state={state} phone />
      <CapsPill state={state} phone />
      <LogButton
        unread={unread}
        open={logOpen}
        onOpen={() => {
          setOpenedNew(unread);
          send({ kind: 'toggle', drawer: 'log' });
        }}
      />
      <MenuSquare open={open === 'menu'} onOpen={() => send({ kind: 'toggle', drawer: 'menu' })} />
      {extras && (
        <div className={styles.extras}>
          {/* Under the wheel's top button while it's open; the turn card says it then. */}
          {!wheelOpen && <TurnChip state={state} phone />}
          {partyPlate({ position: 'relative', left: 'auto', top: 'auto' })}
          <EndlessRows
            state={state}
            best={endlessBest}
            style={{ position: 'relative', height: H.top.extrasHeight, boxSizing: 'border-box' }}
          />
          {tracker && (
            <button
              type="button"
              className={`${styles.paper} ${styles.extraChip}`}
              onClick={onTracker}
            >
              PERFECT?
            </button>
          )}
          <TrialChips state={state} style={{}} onOpen={onTrial} phone />
        </div>
      )}

      {/* Left: the party strip, and GROUP under it. */}
      <PartyStrip
        state={state}
        selectedId={party.selectedId}
        {...(party.order ? { order: party.order } : {})}
        onTap={onTap}
        onHold={onHold}
        {...(party.covered ? { covered: party.covered } : {})}
      />

      {/* Right: the turn card. */}
      <TurnCard
        state={state}
        hiker={selected}
        bagOpen={open === 'bag'}
        onOpen={() => send({ kind: 'toggle', drawer: 'bag' })}
      />

      {/* The bottom row: GROUP, zoom, the map tools, the next step and encounters, END. */}
      {party.onPicking && <GroupButton on={!!party.picking} onChange={party.onPicking} />}
      <ZoomButtons {...tools} />
      {!wheelOpen && <MapToolButtons {...tools} lefts={row.tools} />}
      {next && !wheelOpen && (
        <div
          className={styles.slot}
          style={{ left: row.next.left, width: row.next.width, top: H.bottom.rowTop }}
        >
          <NextStepButton {...next} phone />
        </div>
      )}
      {encounters && !wheelOpen && (
        <div
          className={styles.slot}
          style={{
            left: row.next.left,
            width: row.next.width,
            top: nextUp ? H.bottom.encountersTop : H.bottom.rowTop,
          }}
        >
          <EncounterButtons {...encounters} raised={nextUp} phone />
        </div>
      )}
      <div className={styles.end} data-phone-end="">
        <EndButton
          state={state}
          onEndPhase={turn.onEndPhase}
          {...(turn.onFree ? { onDispatch: turn.onFree } : {})}
        />
      </div>

      {/* The drawers. */}
      <Drawer
        open={open === 'bag' && !!selected}
        side="right"
        box={fromRight}
        bleed
        label={selected ? `${selected.name}’s turn` : 'Turn'}
        header={selected && <BagHeader state={state} hiker={selected} />}
        onClose={close}
      >
        {selected && <BagBody hiker={selected} simple={simple} turn={turn} />}
      </Drawer>
      <Drawer
        open={!!details}
        side="left"
        box={{
          left: D.details.left,
          top: D.details.top,
          width: D.details.width,
          height: D.details.height,
        }}
        label={details ? `${details.name}’s details` : 'Details'}
        ribbon={details ? hikerColor(details) : undefined}
        header={details && <DetailsHeader state={state} hiker={details} />}
        onClose={close}
      >
        {details && (
          <DetailsBody
            state={state}
            hiker={details}
            {...(party.onAbandon ? { onAbandon: party.onAbandon } : {})}
            {...(party.onInjure ? { onInjure: party.onInjure } : {})}
            {...(party.onUseTrait ? { onUseTrait: party.onUseTrait } : {})}
            {...(party.onTrails ? { onTrails: party.onTrails } : {})}
            {...(party.onToggleTrait ? { onToggleTrait: party.onToggleTrait } : {})}
          />
        )}
      </Drawer>
      <Drawer
        open={logOpen}
        side="right"
        box={fromRight}
        bleed
        label="Trail log"
        startAtEnd
        header={<LogHeader unread={openedNew} />}
        onClose={close}
      >
        <LogBody state={state} lines={lines} />
      </Drawer>
      <Drawer
        open={open === 'menu'}
        side="right"
        box={fromRight}
        bleed
        label="Menu"
        dark
        header={<MenuHeader />}
        onClose={close}
      >
        <MenuBody {...menu} onClose={close} phone />
      </Drawer>
    </div>
  );
}
