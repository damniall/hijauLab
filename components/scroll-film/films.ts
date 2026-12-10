/**
 * Scroll film presets. Each layer is a video on the sticky stage; every number
 * is a point in the film's scroll progress p (0 = top of the hero, 1 = end).
 * ScrollFilm plays FILM; switch it to SUNFLOWER_FILM to bring the old one back.
 */

export const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Range = [number, number];

export type FilmLayer = {
  src: string;
  poster: string;
  /** Fade in / fade out ranges (opacity). */
  in?: Range;
  out?: Range;
  /** Scrub the clip from start to end across this range, or let it loop (plays while visible). */
  time: Range | "loop";
  /** Zoom; i and o are the fade-in and fade-out amounts (0..1). Keep >= 1.02 to cover the parallax. */
  scale: (p: number, i: number, o: number) => number;
  /** Arrives out of focus: blur (1 - sstep(a, b)) * px. */
  blurIn?: [number, number, number];
  /** Blurs out as it fades: o * px. */
  blurOut?: number;
  /** The camera drops below ground: the clip slides up 55vh, darkens and gets a bottom mask. */
  drop?: Range;
  /** Pointer parallax multiplier (default 1). */
  parallax?: number;
};

export type Film = {
  layers: FilmLayer[];
  roots: {
    /** Roots canvas fades in over this range and rises 45vh -> 0 with `rise`. */
    on: Range;
    rise: Range;
    /** Roots grow along their length (x 1.08 so the tips finish). */
    reveal: Range;
    /** Camera moves down and closer. */
    cam: Range;
  };
  /** Which headline shows: [from, to) per headline. */
  ranges: Range[];
};

/** The first film: aerial sunflower farm -> rows -> one sunflower -> roots (public/media). */
export const SUNFLOWER_FILM: Film = {
  layers: [
    { src: "/media/aerial.mp4", poster: "/media/aerial.jpg", out: [0.29, 0.37], time: [0, 0.37], scale: (p, _i, o) => 1.02 + 0.05 * sstep(0, 0.3, p) + 0.3 * o },
    { src: "/media/rows.mp4", poster: "/media/rows.jpg", in: [0.29, 0.37], out: [0.5, 0.57], time: [0.29, 0.57], scale: (_p, i, o) => 1.12 - 0.09 * i + 0.4 * o, blurOut: 10 },
    {
      src: "/media/flower.mp4",
      poster: "/media/flower.jpg",
      in: [0.5, 0.6],
      time: "loop",
      scale: (p, i) => 1.28 - 0.2 * i + 0.06 * sstep(0.6, 0.69, p),
      blurIn: [0.52, 0.6, 14],
      drop: [0.68, 0.77],
      parallax: 1.3,
    },
  ],
  roots: { on: [0.68, 0.76], rise: [0.68, 0.77], reveal: [0.7, 0.97], cam: [0.76, 1] },
  ranges: [
    [0.1, 0.3],
    [0.55, 0.69],
    [0.75, 2],
  ],
};

/**
 * The field film: tractors over the farm -> a drone skimming the flowers ->
 * one safflower -> the camera slides down its stem to the soil -> roots
 * (public/media/field, 720p, 4 s each, all scrubbed).
 */
export const FIELD_FILM: Film = {
  layers: [
    { src: "/media/field/aerial.mp4", poster: "/media/field/aerial.jpg", out: [0.24, 0.3], time: [0, 0.3], scale: (p, _i, o) => 1.02 + 0.05 * sstep(0, 0.24, p) + 0.3 * o },
    { src: "/media/field/rows.mp4", poster: "/media/field/rows.jpg", in: [0.24, 0.3], out: [0.44, 0.5], time: [0.24, 0.5], scale: (_p, i, o) => 1.1 - 0.08 * i + 0.35 * o, blurOut: 10 },
    { src: "/media/field/flower.mp4", poster: "/media/field/flower.jpg", in: [0.44, 0.5], out: [0.6, 0.65], time: [0.44, 0.65], scale: (_p, i, o) => 1.12 - 0.1 * i + 0.08 * o, blurIn: [0.45, 0.5, 14] },
    { src: "/media/field/stem.mp4", poster: "/media/field/stem.jpg", in: [0.6, 0.65], time: [0.6, 0.78], scale: () => 1.04, drop: [0.74, 0.83], parallax: 1.3 },
  ],
  roots: { on: [0.74, 0.82], rise: [0.74, 0.83], reveal: [0.76, 0.98], cam: [0.82, 1] },
  ranges: [
    [0.1, 0.24],
    [0.46, 0.6],
    [0.82, 2],
  ],
};

/**
 * The farm film: two long takes. Tractors at sunset, the drone diving into the
 * flowers -> one safflower, the camera sliding down its stem to the soil -> roots
 * (public/media/farm, 12 s each, 48 fps, both scrubbed).
 */
export const FARM_FILM: Film = {
  layers: [
    { src: "/media/farm/aerial.mp4", poster: "/media/farm/aerial.jpg", out: [0.36, 0.44], time: [0, 0.44], scale: (p, _i, o) => 1.02 + 0.04 * sstep(0, 0.36, p) + 0.25 * o },
    {
      src: "/media/farm/flower.mp4",
      poster: "/media/farm/flower.jpg",
      in: [0.36, 0.44],
      time: [0.36, 0.8],
      scale: (_p, i) => 1.1 - 0.06 * i,
      blurIn: [0.37, 0.44, 12],
      drop: [0.76, 0.85],
      parallax: 1.3,
    },
  ],
  roots: { on: [0.76, 0.84], rise: [0.76, 0.85], reveal: [0.78, 0.98], cam: [0.84, 1] },
  ranges: [
    [0.1, 0.34],
    [0.46, 0.74],
    [0.84, 2],
  ],
};

/** The film on the landing page. */
export const FILM = FARM_FILM;
