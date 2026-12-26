/**
 * Fake Trail Signs on the GPS (docs/design/19-minigames-signs-trails.md,
 * section 1; mockups 12-fake-signs-rules.png to 15b-fake-signs-mixed-ends.png),
 * in scene units (320 × 240): the rules screen (THE RULES, the newest marked
 * "+" on a lighter band; at Tiers IV and V only the newest), then each sign
 * on a post in the middle of the trail with REAL and FAKE under it.
 *
 * Keys: Space or Enter for I UNDERSTAND; Left or R for REAL, Right or F for FAKE.
 *
 * Online (88-minigames-online.md, section 6) each player sees only their own
 * rules. The others' boxes show that they have some, with nothing to read, and
 * on each sign what they say about it. The hiker who's up answers last.
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { fakeSignsBot } from '../../../minigames/fakeSigns/bot';
import {
  answer,
  FAKE_SIGNS_RULES,
  newFakeSigns,
  result,
  ruleNumbers,
  rulesOf,
  shownRules,
  tick,
  understand,
  upSeat,
  waitsFor,
  wrongText,
} from '../../../minigames/fakeSigns/logic';
import { signText } from '../../../minigames/fakeSigns/rules';
import { g, RED } from '../../../minigames/greens';
import { TIER_LABELS } from '../../../minigames/types';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { waitingFor } from '../../online/onlineWords';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { mgSfx, playSound, useFrameSounds, useTurnSound } from '../sound';
import { useSeatBots, useShared } from '../useShared';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import styles from './FakeSigns.module.css';
import { PHONE } from './phoneFakeSigns';
import { usePhoneHint, usePhoneInput } from '../phone/usePhoneInput';
import { prepNumber } from '../../../minigames/prepare';
import { useFed } from '../fed';

const F = BALANCE.minigames.fakeSigns;
const art = (f: string) => asset(`minigames/fake-signs/${f}`);

/** The signs' hint names keys: on a phone, the buttons (Claude's words). */
const PHONE_SIGNS_HINT = 'TAP REAL OR FAKE';
const RULES_HINT = 'LEARN THE RULES. EVERY SIGN MUST FOLLOW ALL OF THEM.';

export function FakeSigns({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const showOld = pickOf(settings, 'showOld');
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newFakeSigns(
      {
        ...(seats ? { seats, fewer: prepNumber(settings, 'prep.fewerSigns') } : {}),
        tier,
        // Prepare: −1 rule, −1 sign a round, and the old rules kept on screen.
        signs: Math.max(
          1,
          (typeof settings.signs === 'number' ? settings.signs : F.tiers[tier].signs) -
            prepNumber(settings, 'prep.fewerSigns'),
        ),
        cap: Math.max(
          1,
          (typeof settings.cap === 'number' ? settings.cap : F.tiers[tier].cap) -
            prepNumber(settings, 'prep.fewerRules'),
        ),
        showOld:
          prepNumber(settings, 'prep.showOld') > 0
            ? 'always'
            : showOld === 'always' || showOld === 'never'
              ? showOld
              : 'auto',
        timePerSign: typeof settings.time === 'number' ? settings.time : null,
        fixes: prepNumber(settings, 'prep.fix'),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const running = !still && !game.over;
  const shared = useShared(game, setGame, FAKE_SIGNS_RULES, speedOf(settings));
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);

  // Online: everyone else's boxes, and who it all waits for.
  const online = useOnlinePlay();
  const { me } = shared;
  const { team } = game;
  const others = team ? (online?.players ?? []).filter((x) => x.seat !== me) : [];
  const waits = waitsFor(game);
  const up = upSeat(game);
  const waitLine =
    team && waits.length > 0 && !waits.includes(me)
      ? waitingFor(waits.map((w) => online?.players.find((x) => x.seat === w)?.name ?? ''))
      : null;
  const canSay = !team || waits.includes(me) || (me !== up && team.players.includes(me));
  useSeatBots(shared, game, game.over, fakeSignsBot);
  useTurnSound(shared.on && up === me ? game.current : null);
  // Online, everyone hears a word stamped, and how the answer went.
  useFrameSounds(game, (a, b) => {
    if (!shared.on || a.phase !== 'signs') return [];
    const answered = b.phase !== 'signs' || b.index !== a.index || b.round !== a.round;
    if (answered) playSound(b.phase === 'wrong' ? 'miss' : 'pop');
    return answered || b.team?.said !== a.team?.said ? ['signs.stamp'] : [];
  });

  const say = (said: 'real' | 'fake') => {
    if (shared.on) {
      if (canSay) shared.act({ k: 'say', round: game.round, index: game.index, said });
      return;
    }
    const out = answer(game, said);
    if (out === game) return;
    mgSfx('signs.stamp');
    playSound(out.phase === 'wrong' ? 'miss' : 'pop');
    setGame(out);
  };
  const ok = () => (shared.on ? shared.act({ k: 'ok', round: game.round }) : setGame(understand));
  // Phone mode: REAL and FAKE in the strips; the hint goes to the left one.
  usePhoneInput(PHONE);
  const hintInStrip = usePhoneHint(game.phase === 'rules' ? RULES_HINT : PHONE_SIGNS_HINT);
  useKeys(running, (key) => {
    if (game.phase === 'rules' && (key === ' ' || key === 'Enter')) ok();
    else if (game.phase === 'signs' && (key === 'ArrowLeft' || key === 'r')) say('real');
    else if (game.phase === 'signs' && (key === 'ArrowRight' || key === 'f')) say('fake');
    else return false;
    return true;
  });

  const who = game.current;
  const shown = shownRules(game, me);
  const ruleCount = rulesOf(game).length;
  const myWord = team?.said[me];
  const myColor = online?.players.find((x) => x.seat === me)?.color;
  const wrong = game.phase === 'wrong' ? game.wrong : undefined;
  const p = wrong ? wrong.sign : game.signs[game.index];
  const ticked = game.lastRight && game.time - game.lastRight.at < F.rightSec;
  // FIX A SIGN forgave a wrong answer: a short FIXED where the tick goes.
  const fixedNow = game.fixed && game.time - game.fixed.at < F.wrongSec;
  const answers = pickOf(settings, 'answers') === 'on';
  const word = (id: string) =>
    game.status[id] === 'passed'
      ? 'PASSED'
      : game.status[id] === 'failed'
        ? 'FAILED'
        : id === who && !game.over
          ? 'NOW'
          : 'WAITING';

  const rulesBox = (
    <div className={`${ui.box} ${styles.rules}`}>
      <span className={styles.rulesTitle}>THE RULES</span>
      {shown.hidden > 0 && (
        <span className={styles.hidden}>
          + {shown.hidden} EARLIER RULE{shown.hidden === 1 ? '' : 'S'} STILL APPL
          {shown.hidden === 1 ? 'IES' : 'Y'} (NOT SHOWN)
        </span>
      )}
      {shown.rules.map((r) => (
        <span key={r.n} className={styles.rule} data-newest={r.newest || undefined}>
          <span className={styles.ruleN}>
            {r.newest ? '+ ' : ''}
            {r.n}.
          </span>
          <span>{r.text}</span>
        </span>
      ))}
    </div>
  );

  return (
    <PixelScreen measure={!still}>
      <div className={q.play} onContextMenu={(e) => e.preventDefault()}>
        <img
          className={`${ui.sprite} ${q.bg}`}
          src={asset('minigames/trail-blocks/bg-trail.png')}
          alt=""
          draggable={false}
        />

        {/* A sign on its post, with REAL and FAKE under it. */}
        {(game.phase === 'signs' || game.phase === 'wrong') && p && (
          <>
            <span
              className={styles.post}
              style={{ backgroundImage: `url(${art('sign-post.png')})` }}
            />
            <span
              className={styles.sign}
              data-wrong={wrong ? '' : undefined}
              style={{ borderColor: RED }}
            >
              <img
                className={ui.sprite}
                src={art(`sign-end-${p.sign.left}.png`)}
                alt=""
                draggable={false}
              />
              <span
                className={`${ui.text} ${styles.board}`}
                style={{ background: g(1), color: g(9) }}
              >
                {signText(p.sign)}
              </span>
              <img
                className={`${ui.sprite} ${styles.right}`}
                src={art(`sign-end-${p.sign.right}.png`)}
                alt=""
                draggable={false}
              />
            </span>
            {ticked && !wrong && (
              <span className={q.word} style={{ left: 160, top: 60 }}>
                ✓
              </span>
            )}
            {fixedNow && !wrong && (
              <span className={q.word} style={{ left: 140, top: 60 }}>
                FIXED
              </span>
            )}
            {/* Online: what the others say, by rules this player can't see. */}
            {team && (
              <div className={styles.says}>
                {others.map((x) => (
                  <span
                    key={x.seat}
                    className={`${ui.box} ${styles.says1}`}
                    style={{ borderColor: x.color }}
                  >
                    <span>{x.name.toUpperCase()}</span>
                    {team.said[x.seat] ? (
                      <b>{team.said[x.seat]!.toUpperCase()}</b>
                    ) : (
                      <span className={styles.blank} />
                    )}
                  </span>
                ))}
              </div>
            )}
            <p className={`${ui.text} ${styles.ask}`}>{waitLine ?? 'IS THIS SIGN REAL OR FAKE?'}</p>
            {(['real', 'fake'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`${ui.button} ${styles.choice}`}
                style={{
                  left: k === 'real' ? 62 : 168,
                  ...(wrong?.said === k
                    ? { borderColor: RED, boxShadow: `0 0 0 1px ${RED}` }
                    : myWord === k && !wrong
                      ? { borderColor: myColor, boxShadow: `0 0 0 1px ${myColor}` }
                      : {}),
                }}
                disabled={game.phase !== 'signs' || still || !canSay}
                onClick={() => say(k)}
              >
                {k.toUpperCase()}
              </button>
            ))}
            {wrong && <div className={`${ui.box} ${styles.why}`}>{wrongText(game, me)}</div>}
            {answers && !wrong && (
              <span className={`${ui.box} ${styles.answer}`}>
                {p.fake ? `FAKE (RULE ${(p.breaks ?? 0) + 1})` : 'REAL'}
              </span>
            )}
          </>
        )}

        {/* The rules screen. */}
        {game.phase === 'rules' && (
          <>
            <span className={styles.dim} />
            {team ? (
              <div className={styles.team}>
                {shown.rules.length > 0 && rulesBox}
                <div className={styles.others}>
                  {others.map((x) => (
                    <span
                      key={x.seat}
                      className={`${ui.box} ${styles.other}`}
                      style={{ borderColor: x.color }}
                    >
                      <span>{x.name.toUpperCase()}</span>
                      {ruleNumbers(game, x.seat).map((n) => (
                        <span key={n} className={styles.otherRule}>
                          RULE {n}
                          <span className={styles.blank} />
                        </span>
                      ))}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              rulesBox
            )}
            <button
              type="button"
              className={`${ui.button} ${styles.understand}`}
              disabled={still || waitLine !== null}
              onClick={ok}
            >
              {waitLine ?? 'I UNDERSTAND'}
            </button>
            {who && (
              <p className={`${ui.text} ${styles.whoNext}`}>
                {byId(who).name.toUpperCase()}, YOU’RE UP.
              </p>
            )}
          </>
        )}

        {!hintInStrip && (
          <p className={`${ui.muted} ${q.hint}`}>
            {game.phase === 'rules' ? RULES_HINT : 'REAL: LEFT OR R. FAKE: RIGHT OR F.'}
          </p>
        )}

        {/* The top HUD. */}
        <div className={`${ui.box} ${hud.name}`}>FAKE TRAIL SIGNS</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>
            {game.phase === 'rules'
              ? `RULE ${ruleCount}`
              : `SIGN ${Math.min(game.signs.length, game.index + 1)}/${game.signs.length}`}
          </span>
          <Bar
            value={
              game.phase === 'rules'
                ? ruleCount / game.cap
                : game.timePerSign
                  ? 1 - game.signTime / game.timePerSign
                  : (game.index + 1) / Math.max(1, game.signs.length)
            }
            live={game.phase !== 'rules' && !!game.timePerSign}
          />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        <TurnBar hikers={hikers} word={word} active={game.over ? undefined : (who ?? undefined)} />
      </div>
    </PixelScreen>
  );
}
