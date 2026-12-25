/// <reference types="vite/client" />

/** Play Together's relay (65-play-together-fix.md, section 2): from the build's settings, never the repo. */
interface ImportMetaEnv {
  /** The relay's ICE servers: a JSON array, or its dashboard's snippet as copied. */
  readonly VITE_ICE_SERVERS?: string;
  /** Or an address that returns that array. Only used without the one above. */
  readonly VITE_TURN_URL?: string;
}

/** Build date (YYYY-MM-DD), set in vite.config.ts. */
declare const __BUILD_DATE__: string;
/** Short commit id, set in vite.config.ts. */
declare const __BUILD_SHA__: string;
/** Merges to main since `major` last changed (src/config/version.ts), set in vite.config.ts. */
declare const __VERSION_MINOR__: number | null;
