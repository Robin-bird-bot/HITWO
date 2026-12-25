/**
 * The game plays itself, many times (91-final-clean-up.md, section 7):
 *
 *   npm run playthrough -- --hikes 2000     2,000 hikes, and 60 online ones
 *   npm run playthrough -- --seed 42        one hike again, with its last moves
 *   npm run playthrough -- --hikes 0 --online 200
 *
 * It splits them between a few processes and prints how they went. Every
 * failing seed can be played again with --seed (--online-seed for online).
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

const args = process.argv.slice(2);
const read = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : Number(args[i + 1]);
};
const [seed, onlineSeed] = [read('seed'), read('online-seed')];
const one = seed !== undefined || onlineSeed !== undefined;
const from = seed ?? onlineSeed ?? read('from', 0);
const hikes = one ? Number(seed !== undefined) : read('hikes', Number(process.env.HIKES ?? 200));
const online = one ? Number(onlineSeed !== undefined) : read('online', Math.min(60, hikes));
if (![from, hikes, online].every((n) => Number.isInteger(n) && n >= 0)) {
  console.error('Use --hikes <n>, --online <n>, --from <seed>, --seed <seed> or --online-seed <seed>.');
  process.exit(2);
}

// Half the computer, so it can be used meanwhile.
const jobs = one ? 1 : Math.max(1, Math.min(4, Math.floor(cpus().length / 2)));
const results = [];
const share = (total, job) => {
  const start = Math.floor((total * job) / jobs);
  return [start, Math.floor((total * (job + 1)) / jobs) - start];
};

/** One process, playing these seeds. */
const play = (start, env) =>
  new Promise((resolve) => {
    const child = spawn(
      'npx',
      ['vitest', 'run', '--silent=false', '--project', 'logic', 'src/playthrough/long.test.ts'],
      { env: { ...process.env, SHOW: one ? '1' : '', FROM: String(from + start), ...env } },
    );
    let rest = '';
    let all = '';
    child.stdout.on('data', (chunk) => {
      all += chunk;
      const lines = (rest + chunk).split('\n');
      rest = lines.pop();
      for (const line of lines) {
        if (line.startsWith('PLAYTHROUGH ')) results.push(JSON.parse(line.slice(12)));
      }
    });
    child.stderr.on('data', (chunk) => (all += chunk));
    child.on('close', (code) => resolve({ code, all }));
  });

const started = Date.now();
const runs = [];
for (let job = 0; job < jobs; job++) {
  const [a, n] = share(hikes, job);
  const [b, m] = share(online, job);
  runs.push(
    (async () => [
      n ? await play(a, { HIKES: String(n), ONLINE: '0' }) : undefined,
      m ? await play(b, { HIKES: '0', ONLINE: String(m) }) : undefined,
    ])(),
  );
}
const ended = (await Promise.all(runs)).flat().filter(Boolean);

const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
const kinds = [...new Set(results.map((r) => r.kind))];
const pad = (x, n) => String(x).padStart(n);
console.log(`\n${'kind'.padEnd(18)}${pad('hikes', 7)}${pad('summits', 9)}${pad('days', 8)}${pad('moves', 10)}`);
const row = (name, list) =>
  console.log(
    name.padEnd(18) +
      pad(list.length, 7) +
      pad(list.filter((r) => r.end === 'summit').length, 9) +
      pad(sum(list, (r) => r.days), 8) +
      pad(sum(list, (r) => r.moves), 10),
  );
for (const k of kinds) row(k, results.filter((r) => r.kind === k));
row('all', results);

const games = results.flatMap((r) => r.games ?? []);
const drops = sum(results, (r) => r.drops ?? 0);
console.log(`\n${games.length} minigames met, of ${new Set(games).size} kinds.`);
if (drops) console.log(`${drops} times a player dropped out and came back.`);
console.log(`${Math.round((Date.now() - started) / 1000)} s.`);

const failed = results.filter((r) => r.problem);
for (const f of failed) {
  const again = f.kind.startsWith('online') ? '--online-seed' : '--seed';
  console.log(`\nFAILED ${again} ${f.seed} (${f.kind}): ${f.problem}`);
}
const missing = hikes + online - results.length;
if (missing) console.log(`\n${missing} hikes said nothing. What the test said:\n`);
if (one || missing) for (const e of ended) if (one || e.code) console.log(e.all.slice(-6000));
if (!failed.length && !missing) console.log('\nNothing went wrong.');
process.exit(failed.length || missing ? 1 : 0);
