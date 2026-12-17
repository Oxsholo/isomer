// Types for play.js, the plain browser player.

/** Draws one frame at `t` seconds. What an effect runtime's `mount` returns. */
export type Render = ((t: number, knobs?: Record<string, unknown>) => void) & {
  dispose?: (options?: { loseContext?: boolean }) => void;
  image?: (source: TexImageSource) => void;
};
/**
 * An effect runtime's `mount` export (effects/<name>/web/<name>.js). The player calls it with a stand-in canvas
 * whose getContext returns the page's shared WebGL context and whose width and height are the frame's size.
 */
export type Mount = (canvas: HTMLCanvasElement, options?: {
  preserveDrawingBuffer?: boolean;
  dpr?: () => number;
  clock?: () => number;
}) => Render | { render: Render; dispose?: () => void };

export interface PlayOptions {
  /**
   * The effect's settings; its DEFAULTS fill the rest. Or a function of the clock time (seconds) that returns them,
   * called for every frame drawn: the way to feed a pointer or any other input, since the player reads none itself.
   */
  knobs?: Record<string, unknown> | ((t: number) => Record<string, unknown>);
  /** Stop the clock. The last frame stays. */
  paused?: boolean;
  /** Draw this one frame (seconds) and run no clock. */
  time?: number;
  /** Draw `posterTime` once when the user prefers reduced motion. Default true. */
  respectReducedMotion?: boolean;
  /** The frame drawn under reduced motion and when the clock is off (seconds). Default 0. */
  posterTime?: number;
  /** A one-shot: the clock stops at this time and the frame stays. */
  settleAt?: number;
  /** False: the effect does not change with time, so draw `posterTime` once per change. Default true. */
  clock?: boolean;
  /**
   * Image effects: the decoded image the shader reads, of exactly the size the runtime's IMAGE export names. It is
   * uploaded again if the browser resets the shared WebGL context, so keep it usable (do not close a bitmap you passed).
   */
  image?: TexImageSource;
  /** Size the canvas backing store to its CSS box. Read at the start. Default true. */
  fit?: boolean;
  /** Accepted for compatibility. The canvas is a 2D canvas, so its frame is always readable (toDataURL, drawImage). */
  preserveDrawingBuffer?: boolean;
}

export interface Player {
  /** Change any option. Knobs replace the earlier knobs. */
  set(options: PlayOptions): void;
  /**
   * Stops everything and frees what the runtime made. The canvas keeps its last frame. `releaseContext` is accepted
   * and does nothing more: the canvas has no WebGL context of its own.
   */
  dispose(options?: { releaseContext?: boolean }): void;
  /** The clock now, in seconds. */
  readonly t: number;
}

/**
 * Runs an effect on a canvas with no framework: sizes it, runs the clock, and holds the clock while the canvas is off
 * screen, hidden by CSS, zero-sized, in a hidden tab or `paused`. Every effect on the page (players and Isomer's React
 * components) is rendered in one shared, hidden WebGL context and its frame copied onto its canvas, which gets a 2D
 * context and keeps its last frame by itself. One player per canvas: a second call on the same canvas replaces the
 * earlier player and carries on from its frame. It reads no input and loads no images: see the header of play.js.
 */
export function play(canvas: HTMLCanvasElement, mount: Mount, options?: PlayOptions): Player;

/** The options of the page's pool for one canvas: PlayOptions with every field given, and the runtime. */
export interface PlayerOptions {
  mount: Mount;
  knobs: Record<string, unknown> | ((t: number) => Record<string, unknown> | undefined | void);
  paused: boolean;
  time: number | undefined;
  respectReducedMotion: boolean;
  posterTime: number;
  settleAt: number | undefined;
  clock: boolean;
  image: unknown;
  fit: boolean;
}
/** One canvas in the page's pool. play() and the React hook are its two users. */
export interface PoolPlayer {
  set(next: Partial<PlayerOptions>): void;
  dispose(): void;
  clock(): number;
  shown(): number;
}
/** Enrols a canvas with the page's pool. `carried`: the time of the frame a replaced effect left on the canvas. */
export function startPlayer(canvas: HTMLCanvasElement, options: PlayerOptions, carried?: number): PoolPlayer;
/** Tells `change` whether an element is on screen, at once and whenever that changes. Returns the stop function. */
export function watchVisibility(el: Element, change: (visible: boolean) => void): () => void;
