import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

/** Short commit id for the build stamp on the title screen. */
function buildSha(): string {
  const fromCi = process.env.GITHUB_SHA;
  if (fromCi) return fromCi.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

/**
 * How many merges `main` has had since the one that last changed `major` in
 * src/config/version.ts (94-practice-postcards-and-version.md, section 1.3):
 * the version's second number. Null when git can't say.
 */
function versionMinor(): number | null {
  const git = (args: string) =>
    execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  try {
    // --no-patch: without it, --diff-merges prints the diffs too.
    const since = git(
      'log --first-parent --diff-merges=first-parent --no-patch -G "major:" --format=%H -1 -- src/config/version.ts',
    );
    if (!since) return null;
    const count = Number(git(`rev-list --count --first-parent ${since}..HEAD`));
    return Number.isInteger(count) ? count : null;
  } catch {
    return null;
  }
}

export default defineConfig({
  // GitHub Pages serves the game from https://robin-bird-bot.github.io/HITWO/.
  // Used in dev too, so a missing base path shows up locally.
  base: '/HITWO/',
  plugins: [react()],
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    __BUILD_SHA__: JSON.stringify(buildSha()),
    __VERSION_MINOR__: JSON.stringify(versionMinor()),
  },
  build: {
    // Keep dist/assets/ for Wyatt's art and fonts (copied from public/assets/);
    // Vite's hashed JS and CSS go to dist/bundle/.
    assetsDir: 'bundle',
  },
  test: {
    environment: 'node',
    // Stylesheets read as text (`?raw`, the stacking scale's test) go through Vite.
    css: { include: [/\?raw$/] },
    // Some tests play whole games with bots. On a busy computer (or GitHub's) they can
    // pass Vitest's 5 s, so a test gets 30 s before it counts as stuck.
    testTimeout: 30_000,
    // Two projects, both run by `npm test` (`--project logic` or `--project ui` for one).
    projects: [
      {
        extends: true,
        test: {
          // The engine, content, minigames and the rest: pure code, so the test
          // files share each worker's modules instead of reloading them per file.
          name: 'logic',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: [...configDefaults.exclude, 'src/ui/**', 'src/audio/**'],
          isolate: false,
        },
      },
      {
        extends: true,
        test: {
          // The UI and the sound keep module state (settings, the music, the
          // minigame loop), so each file still gets fresh modules. Without that,
          // settingsLists, useMusic, mgLoop and coastalCliffLook fail.
          name: 'ui',
          include: ['src/ui/**/*.test.{ts,tsx}', 'src/audio/**/*.test.{ts,tsx}'],
        },
      },
    ],
  },
});
