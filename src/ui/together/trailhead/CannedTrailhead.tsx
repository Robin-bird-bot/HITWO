/** The Trailhead as it looks, with made-up players and no link (`show=lobby…`, and the tests). */
import { useState } from 'react';
import type { SessionState } from '../../../net/session';
import type { TrailPass } from '../../../store/passes';
import type { DetailsBox } from '../useDetails';
import { cannedCamp } from './cannedCamp';
import { Trailhead } from './Trailhead';

const nothing = () => undefined;

export function CannedTrailhead({
  state,
  pass = null,
  box,
}: {
  state: SessionState;
  pass?: TrailPass | null;
  box: DetailsBox;
}) {
  const [camp] = useState(() => cannedCamp(state));
  return (
    <Trailhead
      state={state}
      camp={camp}
      pass={pass}
      box={box}
      act={nothing}
      onBoard={nothing}
      onColor={nothing}
      onPass={nothing}
    />
  );
}
