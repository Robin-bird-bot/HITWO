/**
 * The game that's on for everyone in the Gallery (88-minigames-online.md,
 * section 8), over whatever part of the Gallery this device is in. It's an
 * online hike's minigame with no hike: everyone reads the pop-up and presses
 * READY, plays it in its online way, and presses CONTINUE at the end. Nothing
 * is saved. BACK TO GALLERY and the TrailMate's STOP end it for everyone.
 */
import { useMemo } from 'react';
import { useIsPhone } from '../app/device';
import { frameChips, useFrame } from '../online/hike/mgFrame';
import { OnlineMinigame } from '../online/hike/OnlineMinigame';
import { OverLayer } from '../online/hike/OverLayer';
import { ReadyStrip } from '../online/hike/ReadyStrip';
import { onlineStore, useGalGame, useIsHost, useMySeat } from '../online/onlineStore';
import { friendsPlay, type FriendsPlay } from './friends';

const NOBODY: readonly number[] = [];
const PRACTICE = { onStop: () => onlineStore.gallery.stop(), backLabel: 'BACK TO GALLERY' };

export function FriendsGame() {
  const game = useGalGame();
  const me = useMySeat();
  const play = useMemo(() => game && friendsPlay(game, me), [game, me]);
  return play && <Game key={game!.id} play={play} />;
}

function Game({ play }: { play: FriendsPlay }) {
  const host = useIsHost();
  const phone = useIsPhone();
  const chips = frameChips(play.room, useFrame(play.room.hike));
  return (
    <>
      <OnlineMinigame
        room={play.room}
        challenge={play.challenge}
        hikers={play.hikers}
        settings={play.settings}
        away={NOBODY}
        host={host}
        practice={PRACTICE}
        onFinish={PRACTICE.onStop}
      />
      {chips && (
        <OverLayer phone={phone} game>
          <ReadyStrip chips={chips} phone={phone} inGame />
        </OverLayer>
      )}
    </>
  );
}
