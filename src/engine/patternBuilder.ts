import type { Terminology } from '../db/types';

export type BuilderShape = 'sphere' | 'coaster' | 'cup' | 'beanie' | 'cone' | 'glove';
export type BuilderStitch = 'sc' | 'hdc' | 'dc';
export type StripeMode = 'solid' | 'band' | 'stripes' | 'motif';
export type MotifPresetId = 'none' | 'spider' | 'heart' | 'star' | 'lightning';
export type TapestryGrid = boolean[][];

export interface PatternBuilderConfig {
  shape: BuilderShape;
  terminology: Terminology;
  stitch: BuilderStitch;
  primaryColor: string;
  accentColor: string;
  stripeMode: StripeMode;

  // Sphere
  sphereMaxStitches: number;
  sphereMiddleRounds: number;

  // Coaster
  coasterRounds: number;
  coasterBorder: boolean;

  // Cup / Basket
  cupBaseRounds: number;
  cupWallRounds: number;
  cupBloRidge: boolean;

  // Beanie
  beanieCrownRounds: number;
  beanieBodyRounds: number;
  beanieBrimRounds: number;

  // Cone
  coneMaxStitches: number;
  coneRowsPerIncrease: number;

  // Fingerless Glove
  gloveWristStitches: number;
  gloveCuffRounds: number;
  gloveGussetRounds: number;
  gloveUpperRounds: number;

  // Tapestry Motif
  motifPreset: MotifPresetId;
  motifGrid: TapestryGrid;
}

export const MOTIF_WIDTH = 13;
export const MOTIF_HEIGHT = 13;

function parseAsciiGrid(rows: string[]): TapestryGrid {
  return rows.map((row) =>
    Array.from({ length: MOTIF_WIDTH }, (_, i) => row[i] === '#')
  );
}

export const MOTIF_PRESETS: Record<
  MotifPresetId,
  { label: string; width: number; height: number; grid: TapestryGrid }
> = {
  none: {
    label: 'Clear',
    width: MOTIF_WIDTH,
    height: MOTIF_HEIGHT,
    grid: Array.from({ length: MOTIF_HEIGHT }, () =>
      Array.from({ length: MOTIF_WIDTH }, () => false)
    ),
  },
  spider: {
    label: 'Symbiote Spider',
    width: MOTIF_WIDTH,
    height: MOTIF_HEIGHT,
    grid: parseAsciiGrid([
      '...#.....#...',
      '..#.#...#.#..',
      '..#..###..#..',
      '.#..#####..#.',
      '.#.#######.#.',
      '#.#########.#',
      '####.###.####',
      '.#..#####..#.',
      '.#.#######.#.',
      '..#.#####.#..',
      '..#..###..#..',
      '...#..#..#...',
      '....#...#....',
    ]),
  },
  heart: {
    label: 'Heart',
    width: MOTIF_WIDTH,
    height: MOTIF_HEIGHT,
    grid: parseAsciiGrid([
      '.............',
      '..###...###..',
      '.#####.#####.',
      '.###########.',
      '.###########.',
      '..#########..',
      '...#######...',
      '....#####....',
      '.....###.....',
      '......#......',
      '.............',
      '.............',
      '.............',
    ]),
  },
  star: {
    label: 'Star',
    width: MOTIF_WIDTH,
    height: MOTIF_HEIGHT,
    grid: parseAsciiGrid([
      '......#......',
      '.....###.....',
      '.....###.....',
      '.###########.',
      '..#########..',
      '...#######...',
      '...#######...',
      '..####.####..',
      '..###...###..',
      '.##.......##.',
      '.............',
      '.............',
      '.............',
    ]),
  },
  lightning: {
    label: 'Lightning',
    width: MOTIF_WIDTH,
    height: MOTIF_HEIGHT,
    grid: parseAsciiGrid([
      '.......####..',
      '......####...',
      '.....####....',
      '....####.....',
      '...########..',
      '....#######..',
      '......####...',
      '.....####....',
      '....####.....',
      '...###.......',
      '..##.........',
      '.#...........',
      '.............',
    ]),
  },
};

export function cloneMotifGrid(grid: TapestryGrid): TapestryGrid {
  return grid.map((row) => [...row]);
}

export function createDefaultBuilderConfig(
  terminology: Terminology,
  primaryColor: string
): PatternBuilderConfig {
  return {
    shape: 'glove',
    terminology,
    stitch: 'sc',
    primaryColor: primaryColor || '#18181B',
    accentColor: '#F8FAFC',
    stripeMode: 'band',
    sphereMaxStitches: 24,
    sphereMiddleRounds: 3,
    coasterRounds: 6,
    coasterBorder: true,
    cupBaseRounds: 3,
    cupWallRounds: 6,
    cupBloRidge: true,
    beanieCrownRounds: 6,
    beanieBodyRounds: 8,
    beanieBrimRounds: 3,
    coneMaxStitches: 30,
    coneRowsPerIncrease: 2,
    gloveWristStitches: 24,
    gloveCuffRounds: 4,
    gloveGussetRounds: 6,
    gloveUpperRounds: 4,
    motifPreset: 'spider',
    motifGrid: cloneMotifGrid(MOTIF_PRESETS.spider.grid),
  };
}

function stitchToken(stitch: BuilderStitch, terminology: Terminology): string {
  if (terminology === 'US') return stitch;
  if (stitch === 'sc') return 'dc';
  if (stitch === 'hdc') return 'htr';
  return 'tr';
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function hasAnyMotifCell(grid: TapestryGrid): boolean {
  return grid.some((row) => row.some(Boolean));
}

function getTrimmedMotifRows(grid: TapestryGrid): {
  rows: TapestryGrid;
  usedWidth: number;
} {
  let minRow = grid.length;
  let maxRow = -1;
  let minCol = MOTIF_WIDTH;
  let maxCol = -1;

  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c]) {
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
      }
    }
  }

  if (maxRow < minRow) return { rows: [], usedWidth: 0 };

  const rows: TapestryGrid = [];
  for (let r = minRow; r <= maxRow; r += 1) {
    rows.push(grid[r].slice(minCol, maxCol + 1));
  }
  return { rows, usedWidth: maxCol - minCol + 1 };
}

/**
 * Compiles one horizontal row of motif booleans into compressed crochet shorthand
 * color runs whose stitch counts are guaranteed to sum exactly to `totalWidth`.
 */
export function compileTapestryRowRuns(
  rowBits: boolean[],
  totalWidth: number,
  leftPad: number,
  bgTag: string,
  fgTag: string,
  st: string
): string {
  const safeTotal = Math.max(0, totalWidth);
  if (safeTotal === 0) return '';

  const bits: boolean[] = Array.from({ length: safeTotal }, () => false);
  for (let i = 0; i < rowBits.length; i += 1) {
    const dest = leftPad + i;
    if (dest >= 0 && dest < safeTotal) {
      bits[dest] = Boolean(rowBits[i]);
    }
  }

  const runs: string[] = [];
  let i = 0;
  while (i < bits.length) {
    const val = bits[i];
    let j = i + 1;
    while (j < bits.length && bits[j] === val) j += 1;
    const len = j - i;
    const tag = val ? fgTag : bgTag;
    runs.push(`[${tag}] ${len} ${st}`);
    i = j;
  }

  return runs.join(', ');
}

function increaseRoundText(
  roundIndex: number,
  st: string,
  prevCount: number
): { body: string; produced: number } {
  // roundIndex: 2 => 6 inc, 3 => (sc, inc) x6, 4 => (2 sc, inc) x6, ...
  const spacer = roundIndex - 2;
  const produced = prevCount + 6;
  if (spacer <= 0) {
    return { body: `6 inc`, produced };
  }
  if (spacer === 1) {
    return { body: `(${st}, inc) x6`, produced };
  }
  return { body: `(${spacer} ${st}, inc) x6`, produced };
}

function decreaseRoundText(
  maxMultiplier: number,
  step: number,
  st: string,
  prevCount: number
): { body: string; produced: number } {
  const spacer = maxMultiplier - step - 2;
  const produced = prevCount - 6;
  if (spacer <= 0) {
    return { body: `6 dec`, produced };
  }
  if (spacer === 1) {
    return { body: `(${st}, dec) x6`, produced };
  }
  return { body: `(${spacer} ${st}, dec) x6`, produced };
}

function pickRowColorTag(
  bodyRowIndex: number,
  totalBodyRows: number,
  mode: StripeMode
): 'A' | 'B' {
  if (mode === 'stripes') {
    return bodyRowIndex % 2 === 1 ? 'B' : 'A';
  }
  if (mode === 'band') {
    const mid = Math.floor(totalBodyRows / 2);
    return bodyRowIndex === mid || bodyRowIndex === mid - 1 ? 'B' : 'A';
  }
  return 'A';
}

export function generateParametricPattern(config: PatternBuilderConfig): {
  sourceText: string;
  palette: Record<string, string>;
} {
  const st = stitchToken(config.stitch, config.terminology);
  const baseSc = stitchToken('sc', config.terminology);
  const palette: Record<string, string> = {
    A: config.primaryColor,
    B: config.accentColor,
  };

  const lines: string[] = [
    `# Generated by Crochet 3D Studio Builder (${config.terminology})`,
    `@color A ${config.primaryColor}`,
  ];
  if (config.stripeMode !== 'solid') {
    lines.push(`@color B ${config.accentColor}`);
  }
  lines.push('');

  let roundNum = 1;
  const pushRound = (body: string, count: number, mod?: string) => {
    const modPart = mod ? ` (${mod})` : '';
    lines.push(`R${roundNum}${modPart}: ${body} (${count})`);
    roundNum += 1;
  };

  const pushRange = (numRounds: number, body: string, count: number, mod?: string) => {
    if (numRounds <= 0) return;
    if (numRounds === 1) {
      pushRound(body, count, mod);
      return;
    }
    const end = roundNum + numRounds - 1;
    const modPart = mod ? ` (${mod})` : '';
    lines.push(`R${roundNum}-R${end}${modPart}: ${body} (${count})`);
    roundNum = end + 1;
  };

  if (config.shape === 'sphere') {
    const maxSts = clampInt(config.sphereMaxStitches / 6, 3, 8) * 6;
    const incRounds = maxSts / 6;
    const midRounds = clampInt(config.sphereMiddleRounds, 1, 6);

    pushRound(`[A] mr 6 ${baseSc}`, 6);
    let count = 6;
    for (let r = 2; r <= incRounds; r += 1) {
      const inc = increaseRoundText(r, baseSc, count);
      count = inc.produced;
      pushRound(`[A] ${inc.body}`, count);
    }

    for (let m = 0; m < midRounds; m += 1) {
      const tag = pickRowColorTag(m, midRounds, config.stripeMode);
      pushRound(`[${tag}] ${count} ${st}`, count);
    }

    for (let step = 0; step < incRounds - 1; step += 1) {
      const dec = decreaseRoundText(incRounds, step, baseSc, count);
      count = dec.produced;
      pushRound(`[A] ${dec.body}`, count);
    }
  } else if (config.shape === 'coaster') {
    const totalRounds = clampInt(config.coasterRounds, 4, 12);
    pushRound(`[A] mr 6 ${st}`, 6);
    let count = 6;
    for (let r = 2; r <= totalRounds; r += 1) {
      const inc = increaseRoundText(r, st, count);
      count = inc.produced;
      const isLast = r === totalRounds;
      const tag =
        isLast && config.coasterBorder && config.stripeMode !== 'solid'
          ? 'B'
          : pickRowColorTag(r - 1, totalRounds, config.stripeMode);
      pushRound(`[${tag}] ${inc.body}`, count);
    }
  } else if (config.shape === 'cup') {
    const baseRounds = clampInt(config.cupBaseRounds, 3, 6);
    const wallRounds = clampInt(config.cupWallRounds, 4, 14);
    pushRound(`[A] mr 6 ${baseSc}`, 6);
    let count = 6;
    for (let r = 2; r <= baseRounds; r += 1) {
      const inc = increaseRoundText(r, baseSc, count);
      count = inc.produced;
      pushRound(`[A] ${inc.body}`, count);
    }

    const useMotif =
      config.stripeMode === 'motif' && hasAnyMotifCell(config.motifGrid);
    const trimmed = useMotif ? getTrimmedMotifRows(config.motifGrid) : null;

    const effectiveWall = trimmed
      ? Math.max(wallRounds, trimmed.rows.length + 1)
      : wallRounds;
    const motifBottomStart = trimmed
      ? Math.floor((effectiveWall - trimmed.rows.length) / 2)
      : -1;

    for (let w = 0; w < effectiveWall; w += 1) {
      const mod = w === 0 && config.cupBloRidge ? 'BLO' : undefined;
      if (
        trimmed &&
        w >= motifBottomStart &&
        w < motifBottomStart + trimmed.rows.length
      ) {
        // Flip top-to-bottom visual grid into bottom-to-top crochet round order
        const gridIdx = trimmed.rows.length - 1 - (w - motifBottomStart);
        const rowBits = trimmed.rows[gridIdx];
        const leftPad = Math.max(0, Math.floor((count - rowBits.length) / 2));
        const body = compileTapestryRowRuns(rowBits, count, leftPad, 'A', 'B', st);
        pushRound(body, count, mod);
      } else {
        const tag =
          config.stripeMode === 'motif'
            ? 'A'
            : pickRowColorTag(w, effectiveWall, config.stripeMode);
        pushRound(`[${tag}] ${count} ${st}`, count, mod);
      }
    }
  } else if (config.shape === 'beanie') {
    const crownRounds = clampInt(config.beanieCrownRounds, 4, 8);
    const bodyRounds = clampInt(config.beanieBodyRounds, 4, 14);
    const brimRounds = clampInt(config.beanieBrimRounds, 2, 5);

    pushRound(`[A] mr 6 ${baseSc}`, 6);
    let count = 6;
    for (let r = 2; r <= crownRounds; r += 1) {
      const inc = increaseRoundText(r, baseSc, count);
      count = inc.produced;
      pushRound(`[A] ${inc.body}`, count);
    }

    const useMotif =
      config.stripeMode === 'motif' && hasAnyMotifCell(config.motifGrid);
    const trimmed = useMotif ? getTrimmedMotifRows(config.motifGrid) : null;
    const effectiveBody = trimmed
      ? Math.max(bodyRounds, trimmed.rows.length + 1)
      : bodyRounds;
    const motifBottomStart = trimmed
      ? Math.floor((effectiveBody - trimmed.rows.length) / 2)
      : -1;

    for (let b = 0; b < effectiveBody; b += 1) {
      if (
        trimmed &&
        b >= motifBottomStart &&
        b < motifBottomStart + trimmed.rows.length
      ) {
        const gridIdx = trimmed.rows.length - 1 - (b - motifBottomStart);
        const rowBits = trimmed.rows[gridIdx];
        const leftPad = Math.max(0, Math.floor((count - rowBits.length) / 2));
        const body = compileTapestryRowRuns(rowBits, count, leftPad, 'A', 'B', st);
        pushRound(body, count);
      } else {
        const tag =
          config.stripeMode === 'motif'
            ? 'A'
            : pickRowColorTag(b, effectiveBody, config.stripeMode);
        pushRound(`[${tag}] ${count} ${st}`, count);
      }
    }

    const brimTag = config.stripeMode === 'band' ? 'B' : 'A';
    pushRange(brimRounds, `[${brimTag}] ${count} ${baseSc}`, count, 'BLO');
  } else if (config.shape === 'cone') {
    const maxSts = clampInt(config.coneMaxStitches / 6, 3, 6) * 6;
    const incRounds = maxSts / 6;
    const rowsPerInc = clampInt(config.coneRowsPerIncrease, 1, 3);

    pushRound(`[A] mr 6 ${baseSc}`, 6);
    let count = 6;
    for (let r = 2; r <= incRounds; r += 1) {
      const inc = increaseRoundText(r, baseSc, count);
      count = inc.produced;
      const tag = pickRowColorTag(r, incRounds, config.stripeMode);
      pushRound(`[${tag}] ${inc.body}`, count);
      if (rowsPerInc > 1) {
        pushRange(rowsPerInc - 1, `[A] ${count} ${st}`, count);
      }
    }
  } else {
    // Fingerless Glove (wrist cuff + optional tapestry motif + one-sided thumb gusset + open thumbhole)
    const wrist = clampInt(config.gloveWristStitches / 2, 10, 15) * 2;
    const cuffRounds = clampInt(config.gloveCuffRounds, 2, 6);
    const gussetRounds = clampInt(config.gloveGussetRounds, 4, 7);
    const upperRounds = clampInt(config.gloveUpperRounds, 3, 8);

    const palmFixed = wrist - 3; // stitches untouched by the thumb gusset
    const useMotif =
      config.stripeMode === 'motif' && hasAnyMotifCell(config.motifGrid);
    const trimmed = useMotif ? getTrimmedMotifRows(config.motifGrid) : null;

    lines.push('# Ribbed Wrist Cuff');
    pushRound(`[A] ch ${wrist}, sl st to join`, wrist);
    pushRange(cuffRounds, `[A] ${wrist} ${baseSc}`, wrist, 'BLO');

    // Plan motif vertically across lower palm + gusset + upper palm if enabled
    const lowerPalmRounds = config.stripeMode === 'motif' ? 3 : 2;
    const bodySpan = lowerPalmRounds + gussetRounds + 1 + upperRounds;
    const motifBottomStart = trimmed
      ? Math.max(0, Math.floor((bodySpan - trimmed.rows.length) / 2))
      : -1;

    const getMotifBitsForBodyIdx = (bodyIdx: number): boolean[] | null => {
      if (!trimmed) return null;
      if (bodyIdx < motifBottomStart || bodyIdx >= motifBottomStart + trimmed.rows.length) {
        return null;
      }
      const gridIdx = trimmed.rows.length - 1 - (bodyIdx - motifBottomStart);
      return trimmed.rows[gridIdx];
    };

    const renderBackSegment = (
      segWidth: number,
      bodyIdx: number,
      segStitch: string
    ): string => {
      const bits = getMotifBitsForBodyIdx(bodyIdx);
      if (!bits || segWidth <= 0) return `[A] ${segWidth} ${segStitch}`;
      const maxFit = Math.min(bits.length, segWidth);
      const startCol = Math.max(0, Math.floor((bits.length - maxFit) / 2));
      const sliced = bits.slice(startCol, startCol + maxFit);
      const leftPad = Math.max(0, Math.floor((segWidth - sliced.length) / 2));
      return compileTapestryRowRuns(sliced, segWidth, leftPad, 'A', 'B', segStitch);
    };

    lines.push('');
    lines.push('# Lower Palm');
    let bodyIdx = 0;
    for (let l = 0; l < lowerPalmRounds; l += 1) {
      if (config.stripeMode === 'motif') {
        const backBits = renderBackSegment(wrist, bodyIdx, baseSc);
        pushRound(backBits, wrist);
      } else {
        const tag =
          l === 0 && config.stripeMode !== 'solid'
            ? 'B'
            : config.stripeMode === 'stripes' && l % 2 === 1
              ? 'B'
              : 'A';
        pushRound(`[${tag}] ${wrist} ${l === 0 ? st : baseSc}`, wrist);
      }
      bodyIdx += 1;
    }

    lines.push('');
    lines.push('# One-Sided Thumb Gusset');
    let count = wrist;
    let gussetInner = 1;
    for (let g = 0; g < gussetRounds; g += 1) {
      count += 2;
      const prefix = `[A] inc, ${gussetInner === 1 ? baseSc : `${gussetInner} ${baseSc}`}, inc`;
      const palmPart = renderBackSegment(palmFixed, bodyIdx, baseSc);
      pushRound(`${prefix}, ${palmPart}`, count);
      gussetInner += 2;
      bodyIdx += 1;
    }

    // Thumb pocket count = 2 + gussetInner (on final gusset row)
    // Skip `thumbPocket - 1` stitches leaving 2 anchored stitches on the front edge
    const skipCount = gussetRounds * 2 + 2;
    const chBridge = 4;
    const afterSkipPalm = count - 2 - skipCount; // === palmFixed - 1
    const upperCount = 2 + chBridge + afterSkipPalm;

    lines.push('');
    lines.push('# Open Thumbhole');
    const r16Palm = renderBackSegment(afterSkipPalm, bodyIdx, baseSc);
    pushRound(`[A] 2 ${baseSc}, ch ${chBridge}, sk ${skipCount}, ${r16Palm}`, upperCount);
    bodyIdx += 1;

    lines.push('');
    lines.push('# Upper Palm & Trim');
    for (let u = 0; u < upperRounds; u += 1) {
      if (config.stripeMode === 'motif') {
        pushRound(renderBackSegment(upperCount, bodyIdx, baseSc), upperCount);
      } else {
        const isTrimBand = u === upperRounds - 1 && config.stripeMode === 'band';
        const tag = isTrimBand
          ? 'B'
          : config.stripeMode === 'stripes' && u % 2 === 1
            ? 'B'
            : 'A';
        pushRound(`[${tag}] ${upperCount} ${isTrimBand ? st : baseSc}`, upperCount);
      }
      bodyIdx += 1;
    }
    pushRound(`[A] ${upperCount} ${baseSc}`, upperCount, 'BLO');
    pushRound(`[A] ${upperCount} sl st`, upperCount);
  }

  return {
    sourceText: lines.join('\n'),
    palette,
  };
}
