import type { Terminology } from '../db/types';
import type {
  BaseStitch,
  CanonicalStitch,
  LoopMode,
  ParsedPattern,
  PatternInstructionAst,
  PatternRowAst,
  StitchNodeAst,
  ValidationDiagnostic,
} from './types';

interface Token {
  type:
    | 'number'
    | 'word'
    | 'lparen'
    | 'rparen'
    | 'lbracket'
    | 'rbracket'
    | 'star'
    | 'times'
    | 'comma'
    | 'hex';
  value: string;
  column: number;
}

const US_STITCH_MAP: Record<string, BaseStitch> = {
  sc: 'sc',
  hdc: 'hdc',
  dc: 'dc',
  tr: 'tr',
  dtr: 'dtr',
};

const UK_STITCH_MAP: Record<string, BaseStitch> = {
  dc: 'sc',
  htr: 'hdc',
  tr: 'dc',
  dtr: 'tr',
  ttr: 'dtr',
};

const US_ONLY_TERMS = new Set(['sc', 'hdc']);
const UK_ONLY_TERMS = new Set(['htr', 'ttr']);

const DEC_TOG_MAP: Record<string, { base: BaseStitch; consumes: number; canonical: 'dec' | 'dec3' }> = {
  sc2tog: { base: 'sc', consumes: 2, canonical: 'dec' },
  hdc2tog: { base: 'hdc', consumes: 2, canonical: 'dec' },
  dc2tog: { base: 'dc', consumes: 2, canonical: 'dec' },
  tr2tog: { base: 'tr', consumes: 2, canonical: 'dec' },
  sc3tog: { base: 'sc', consumes: 3, canonical: 'dec3' },
  hdc3tog: { base: 'hdc', consumes: 3, canonical: 'dec3' },
  dc3tog: { base: 'dc', consumes: 3, canonical: 'dec3' },
  tr3tog: { base: 'tr', consumes: 3, canonical: 'dec3' },
};

const COLOR_DECL_REGEX = /^@color\s+([A-Za-z0-9_-]+)\s+(#[0-9A-Fa-f]{3,8})\s*$/;
const ROW_PREFIX_REGEX =
  /^(?:(r|row|round|rnd)\s*)?(\d+)(?:\s*(?:-|–|to)\s*(?:(?:r|row|round|rnd)\s*)?(\d+))?(?:\s*\(?\s*(blo|flo)\s*\)?)?\s*:\s*(.*)$/i;
const TRAILING_DECLARED_COUNT_REGEX = /\s*[\[(]\s*(\d+)\s*(?:sts?|stitches?)?\s*[\])]\s*$/i;
const INLINE_COMMENT_REGEX = /\s*\/\/.*$/;

function stripInlineComment(line: string): string {
  // Keep URL-like things irrelevant; crochet shorthand has no URLs
  return line.replace(INLINE_COMMENT_REGEX, '');
}

function tokenize(input: string, baseColumn: number): { tokens: Token[]; errors: { column: number; message: string }[] } {
  const tokens: Token[] = [];
  const errors: { column: number; message: string }[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const col = baseColumn + i + 1;

    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',', column: col });
      i += 1;
      continue;
    }
    if (ch === ';') {
      tokens.push({ type: 'comma', value: ';', column: col });
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(', column: col });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')', column: col });
      i += 1;
      continue;
    }
    if (ch === '[') {
      // Check for inline color tag like [A], [B], [C:B], [color:B], [#4E7A66]
      const closeIdx = input.indexOf(']', i + 1);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 1, closeIdx).trim();
        if (/^(?:(?:c|color)\s*:\s*)?[A-Za-z0-9_-]+$/i.test(inner) || /^#[0-9A-Fa-f]{3,8}$/.test(inner)) {
          // Disambiguate from repeat brackets like [2 sc, inc] x6:
          // A repeat bracket has whitespace or comma inside (or a trailing xN).
          if (!/[\s,]/.test(inner)) {
            const afterBracket = input.slice(closeIdx + 1).trimStart();
            const isRepeatBracket = /^(?:x|\*|×|times)\s*\d+/i.test(afterBracket);
            if (!isRepeatBracket) {
              tokens.push({ type: 'lbracket', value: '[', column: col });
              tokens.push({
                type: inner.startsWith('#') ? 'hex' : 'word',
                value: inner,
                column: col + 1,
              });
              tokens.push({ type: 'rbracket', value: ']', column: baseColumn + closeIdx + 1 });
              i = closeIdx + 1;
              continue;
            }
          }
        }
      }
      tokens.push({ type: 'lbracket', value: '[', column: col });
      i += 1;
      continue;
    }
    if (ch === ']') {
      tokens.push({ type: 'rbracket', value: ']', column: col });
      i += 1;
      continue;
    }
    if (ch === '*' || ch === '×') {
      tokens.push({ type: 'star', value: ch, column: col });
      i += 1;
      continue;
    }
    if (ch === '#') {
      let j = i + 1;
      while (j < input.length && /[0-9A-Fa-f]/.test(input[j])) j += 1;
      const hex = input.slice(i, j);
      if (/^#[0-9A-Fa-f]{3,8}$/.test(hex)) {
        tokens.push({ type: 'hex', value: hex, column: col });
        i = j;
        continue;
      }
      errors.push({ column: col, message: `Invalid color hex "${hex}".` });
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9]/.test(input[j])) j += 1;
      tokens.push({ type: 'number', value: input.slice(i, j), column: col });
      i = j;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < input.length && /[A-Za-z0-9:_-]/.test(input[j])) j += 1;
      const rawWord = input.slice(i, j);

      // Handle compact multipliers like x6, x12
      const xMatch = /^x(\d+)$/i.exec(rawWord);
      if (xMatch) {
        tokens.push({ type: 'times', value: 'x', column: col });
        tokens.push({ type: 'number', value: xMatch[1], column: col + 1 });
        i = j;
        continue;
      }
      // Handle compact stitch counts like sc3, dc2, inc6, ch12 (avoid splitting sc2tog, inc3, dec3)
      const lower = rawWord.toLowerCase();
      if (
        lower !== 'inc3' &&
        lower !== 'dec3' &&
        lower !== '3-inc' &&
        lower !== '3inc' &&
        !(lower in DEC_TOG_MAP)
      ) {
        const compactMatch = /^([A-Za-z]+)(\d+)$/.exec(rawWord);
        if (compactMatch) {
          tokens.push({ type: 'word', value: compactMatch[1], column: col });
          tokens.push({
            type: 'number',
            value: compactMatch[2],
            column: col + compactMatch[1].length,
          });
          i = j;
          continue;
        }
      }
      // Standalone x / X / times
      if (lower === 'x' || lower === 'times' || lower === 'time') {
        tokens.push({ type: 'times', value: lower, column: col });
        i = j;
        continue;
      }

      tokens.push({ type: 'word', value: rawWord, column: col });
      i = j;
      continue;
    }

    errors.push({ column: col, message: `Unexpected character "${ch}".` });
    i += 1;
  }

  return { tokens, errors };
}

function resolveBaseStitch(
  word: string,
  terminology: Terminology,
  lineNumber: number,
  column: number,
  rowLabel: string,
  diagnostics: ValidationDiagnostic[]
): BaseStitch | null {
  const lower = word.toLowerCase();
  if (terminology === 'US') {
    if (lower in US_STITCH_MAP) return US_STITCH_MAP[lower];
    if (UK_ONLY_TERMS.has(lower)) {
      diagnostics.push({
        severity: 'warning',
        code: 'TERMINOLOGY_MISMATCH',
        lineNumber,
        rowLabel,
        column,
        message: `"${word}" is a UK term, but this project uses US terminology.`,
      });
      return UK_STITCH_MAP[lower] ?? null;
    }
    return null;
  }

  if (lower in UK_STITCH_MAP) return UK_STITCH_MAP[lower];
  if (US_ONLY_TERMS.has(lower)) {
    diagnostics.push({
      severity: 'warning',
      code: 'TERMINOLOGY_MISMATCH',
      lineNumber,
      rowLabel,
      column,
      message: `"${word}" is a US term, but this project uses UK terminology.`,
    });
    return US_STITCH_MAP[lower] ?? null;
  }
  return null;
}

function computeInstructionTotals(
  items: PatternInstructionAst[],
  isMagicRing: boolean
): { consumed: number; produced: number; colors: string[] } {
  let consumed = 0;
  let produced = 0;
  const colors: string[] = [];

  for (const item of items) {
    if (item.type === 'color') {
      if (!colors.includes(item.colorKey)) colors.push(item.colorKey);
    } else if (item.type === 'stitch') {
      const itemConsumed = isMagicRing ? 0 : item.consumesPerUnit * item.count;
      consumed += itemConsumed;
      produced += item.producesPerUnit * item.count;
      if (!colors.includes(item.colorKey)) colors.push(item.colorKey);
    } else {
      const inner = computeInstructionTotals(item.items, isMagicRing);
      consumed += inner.consumed * item.times;
      produced += inner.produced * item.times;
      for (const c of inner.colors) {
        if (!colors.includes(c)) colors.push(c);
      }
    }
  }

  return { consumed, produced, colors };
}

function isOnlyChains(items: PatternInstructionAst[]): boolean {
  let sawStitch = false;
  for (const item of items) {
    if (item.type === 'stitch') {
      sawStitch = true;
      if (item.stitch !== 'ch') return false;
    } else if (item.type === 'repeat') {
      if (!isOnlyChains(item.items)) return false;
      if (item.items.length > 0) sawStitch = true;
    }
  }
  return sawStitch;
}

function isTrailingJoinSlipStitch(items: PatternInstructionAst[]): boolean {
  if (items.length === 0) return false;
  const last = items[items.length - 1];
  return last.type === 'stitch' && last.stitch === 'sl_st' && last.count === 1;
}

interface RowParseContext {
  terminology: Terminology;
  lineNumber: number;
  rowLabel: string;
  loopDefault: LoopMode;
  activeColor: string;
  isMagicRing: boolean;
  joined: boolean;
  turned: boolean;
  diagnostics: ValidationDiagnostic[];
}

function parseColorTag(raw: string): string | null {
  if (/^#[0-9A-Fa-f]{3,8}$/.test(raw)) return raw.toUpperCase();
  const match = /^(?:(?:c|color)\s*:\s*)?([A-Za-z0-9_-]+)$/i.exec(raw);
  return match ? match[1] : null;
}

function parseTokens(
  tokens: Token[],
  ctx: RowParseContext,
  stopAt?: 'rparen' | 'rbracket' | 'star'
): { items: PatternInstructionAst[]; nextIndex: number; closed: boolean } {
  const items: PatternInstructionAst[] = [];
  let i = 0;

  const readMultiplier = (): number | null => {
    if (i >= tokens.length) return null;
    const t = tokens[i];
    if (t.type === 'times' || t.type === 'star') {
      const next = tokens[i + 1];
      // Do not consume a closing "*" delimiter as a multiplication operator
      if (t.type === 'star' && stopAt === 'star' && (!next || next.type !== 'number')) {
        return null;
      }
      if (next && next.type === 'number') {
        const count = Number.parseInt(next.value, 10);
        i += 2;
        if (count <= 0) {
          ctx.diagnostics.push({
            severity: 'error',
            code: 'INVALID_MULTIPLIER',
            lineNumber: ctx.lineNumber,
            rowLabel: ctx.rowLabel,
            column: next.column,
            message: `Repeat multiplier must be at least 1 (got ${count}).`,
          });
          return 0;
        }
        return count;
      }
      ctx.diagnostics.push({
        severity: 'error',
        code: 'MISSING_MULTIPLIER',
        lineNumber: ctx.lineNumber,
        rowLabel: ctx.rowLabel,
        column: t.column,
        message: `Expected a number after "${t.value}".`,
      });
      i += 1;
      return 0;
    }
    if (t.type === 'number') {
      const afterNum = tokens[i + 1];
      if (afterNum && afterNum.type === 'times') {
        const count = Number.parseInt(t.value, 10);
        i += 2;
        if (count <= 0) {
          ctx.diagnostics.push({
            severity: 'error',
            code: 'INVALID_MULTIPLIER',
            lineNumber: ctx.lineNumber,
            rowLabel: ctx.rowLabel,
            column: t.column,
            message: `Repeat multiplier must be at least 1 (got ${count}).`,
          });
          return 0;
        }
        return count;
      }
    }
    return null;
  };

  while (i < tokens.length) {
    const token = tokens[i];

    if (stopAt && token.type === stopAt) {
      return { items, nextIndex: i + 1, closed: true };
    }

    if (token.type === 'comma') {
      i += 1;
      continue;
    }

    // Inline color tag: [B], [C:B], [color:B], [#4E7A66]
    if (
      token.type === 'lbracket' &&
      i + 2 < tokens.length &&
      (tokens[i + 1].type === 'word' || tokens[i + 1].type === 'hex') &&
      tokens[i + 2].type === 'rbracket'
    ) {
      const colorKey = parseColorTag(tokens[i + 1].value);
      if (colorKey) {
        ctx.activeColor = colorKey;
        items.push({ type: 'color', colorKey });
        i += 3;
        continue;
      }
    }

    // Grouped repeat: (...) or [...]
    if (token.type === 'lparen' || token.type === 'lbracket') {
      const expectedClose = token.type === 'lparen' ? 'rparen' : 'rbracket';
      const innerResult = parseTokens(tokens.slice(i + 1), ctx, expectedClose);
      i += 1 + innerResult.nextIndex;

      if (!innerResult.closed) {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'UNCLOSED_GROUP',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: token.column,
          message: `Unclosed "${token.value}" in pattern instructions.`,
        });
        items.push(...innerResult.items);
        continue;
      }

      if (innerResult.items.length === 0) {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'EMPTY_REPEAT',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: token.column,
          message: 'Empty repeat group is not allowed.',
        });
        // Consume optional multiplier so it doesn't trigger a secondary error
        readMultiplier();
        continue;
      }

      const multiplier = readMultiplier();
      if (multiplier === null) {
        // Group without multiplier: treat as 1x grouping with mild warning if parentheses
        items.push(...innerResult.items);
        continue;
      }
      if (multiplier > 0) {
        items.push({
          type: 'repeat',
          items: innerResult.items,
          times: multiplier,
          colorKey: ctx.activeColor,
        });
      }
      continue;
    }

    // Star-delimited repeat: *(sc, inc) x6* or *sc, inc* x6
    if (token.type === 'star') {
      const innerResult = parseTokens(tokens.slice(i + 1), ctx, 'star');
      i += 1 + innerResult.nextIndex;
      if (!innerResult.closed) {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'UNCLOSED_GROUP',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: token.column,
          message: 'Unclosed "*" repeat marker.',
        });
        items.push(...innerResult.items);
        continue;
      }
      const multiplier = readMultiplier() ?? 1;
      if (innerResult.items.length > 0 && multiplier > 0) {
        items.push({
          type: 'repeat',
          items: innerResult.items,
          times: multiplier,
          colorKey: ctx.activeColor,
        });
      }
      continue;
    }

    // Unexpected closing paren/bracket
    if (token.type === 'rparen' || token.type === 'rbracket') {
      ctx.diagnostics.push({
        severity: 'error',
        code: 'UNEXPECTED_CLOSE',
        lineNumber: ctx.lineNumber,
        rowLabel: ctx.rowLabel,
        column: token.column,
        message: `Unexpected "${token.value}" without matching opening bracket.`,
      });
      i += 1;
      continue;
    }

    // Parse optional prefix loop modifier (BLO / FLO) and/or count
    let loop: LoopMode = ctx.loopDefault;
    let count: number | null = null;
    let rawParts: string[] = [];

    const tryConsumeLoopPrefix = () => {
      if (i < tokens.length && tokens[i].type === 'word') {
        const w = tokens[i].value.toLowerCase();
        if (w === 'blo' || w === 'flo') {
          loop = w;
          rawParts.push(tokens[i].value);
          i += 1;
          return true;
        }
      }
      return false;
    };

    tryConsumeLoopPrefix();

    // Magic ring keyword: `mr`, `mr 6`, `mr 6 sc`, `magic ring`
    if (i < tokens.length && tokens[i].type === 'word') {
      const w = tokens[i].value.toLowerCase();
      if (w === 'mr' || w === 'mc' || w === 'magic') {
        ctx.isMagicRing = true;
        i += 1;
        if (
          w === 'magic' &&
          i < tokens.length &&
          tokens[i].type === 'word' &&
          (tokens[i].value.toLowerCase() === 'ring' ||
            tokens[i].value.toLowerCase() === 'circle')
        ) {
          i += 1;
        }
        // Shorthand `mr 6` with no stitch following → 6 single crochet (US sc / UK dc)
        if (i < tokens.length && tokens[i].type === 'number') {
          const nextAfterNum = tokens[i + 1];
          const isShorthand =
            !nextAfterNum ||
            nextAfterNum.type === 'comma' ||
            nextAfterNum.type === 'rparen' ||
            nextAfterNum.type === 'rbracket' ||
            (nextAfterNum.type === 'word' &&
              ['sl', 'slst', 'ss', 'join', 'turn'].includes(
                nextAfterNum.value.toLowerCase()
              ));
          if (isShorthand) {
            const mrCount = Number.parseInt(tokens[i].value, 10);
            i += 1;
            if (mrCount > 0) {
              items.push({
                type: 'stitch',
                raw: `mr ${mrCount}`,
                stitch: 'sc',
                count: mrCount,
                consumesPerUnit: 0,
                producesPerUnit: 1,
                loop,
                colorKey: ctx.activeColor,
              });
            }
          }
        }
        continue;
      }

      if (w === 'in' && i + 1 < tokens.length && tokens[i + 1].type === 'word') {
        const nextW = tokens[i + 1].value.toLowerCase();
        if (nextW === 'mr' || nextW === 'mc') {
          ctx.isMagicRing = true;
          i += 2;
          continue;
        }
        if (
          nextW === 'magic' &&
          i + 2 < tokens.length &&
          tokens[i + 2].type === 'word' &&
          (tokens[i + 2].value.toLowerCase() === 'ring' ||
            tokens[i + 2].value.toLowerCase() === 'circle')
        ) {
          ctx.isMagicRing = true;
          i += 3;
          continue;
        }
        if (nextW === 'blo' || nextW === 'flo') {
          ctx.loopDefault = nextW;
          i += 2;
          continue;
        }
      }

      if (w === 'turn') {
        ctx.turned = true;
        i += 1;
        continue;
      }

      if (w === 'join') {
        ctx.joined = true;
        i += 1;
        continue;
      }

      if (w === 'to' && i + 1 < tokens.length && tokens[i + 1].value.toLowerCase() === 'join') {
        ctx.joined = true;
        i += 2;
        continue;
      }
    }

    // Standalone color word hex (rare fallback)
    if (i < tokens.length && tokens[i].type === 'hex') {
      ctx.activeColor = tokens[i].value.toUpperCase();
      items.push({ type: 'color', colorKey: ctx.activeColor });
      i += 1;
      continue;
    }

    // Optional numeric count prefix (`3 sc`, `6 inc`)
    if (i < tokens.length && tokens[i].type === 'number') {
      const parsedCount = Number.parseInt(tokens[i].value, 10);
      rawParts.push(tokens[i].value);
      count = parsedCount;
      i += 1;
      if (parsedCount <= 0) {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'INVALID_COUNT',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: token.column,
          message: `Stitch count must be at least 1 (got ${parsedCount}).`,
        });
      }
      tryConsumeLoopPrefix();
    }

    // Handle `N (group)` shorthand? Not standard, so report if no word follows
    if (i >= tokens.length || tokens[i].type !== 'word') {
      if (count !== null) {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'MISSING_STITCH',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: token.column,
          message: `Expected a stitch name after "${count}".`,
        });
      } else {
        ctx.diagnostics.push({
          severity: 'error',
          code: 'UNEXPECTED_TOKEN',
          lineNumber: ctx.lineNumber,
          rowLabel: ctx.rowLabel,
          column: tokens[i]?.column ?? token.column,
          message: `Unexpected token "${tokens[i]?.value ?? token.value}".`,
        });
        i += 1;
      }
      continue;
    }

    const stitchToken = tokens[i];
    const lowerWord = stitchToken.value.toLowerCase();
    rawParts.push(stitchToken.value);
    i += 1;

    let canonical: CanonicalStitch | null = null;
    let baseStitch: BaseStitch | undefined;
    let consumesPerUnit = 1;
    let producesPerUnit = 1;

    // Skip harmless filler words like "into", "around", "each", "st", "sts", "stitch"
    if (['st', 'sts', 'stitch', 'stitches', 'around', 'each', 'in'].includes(lowerWord)) {
      if (lowerWord === 'in' && i < tokens.length && tokens[i].type === 'word') {
        const nextW = tokens[i].value.toLowerCase();
        if (nextW === 'mr' || nextW === 'mc') {
          ctx.isMagicRing = true;
          i += 1;
        }
      }
      continue;
    }

    // Slip stitch: `sl st`, `slst`, `ss`
    if (lowerWord === 'slst' || lowerWord === 'ss') {
      canonical = 'sl_st';
      consumesPerUnit = 1;
      producesPerUnit = 1;
    } else if (lowerWord === 'sl') {
      if (i < tokens.length && tokens[i].type === 'word' && tokens[i].value.toLowerCase() === 'st') {
        rawParts.push(tokens[i].value);
        i += 1;
      }
      canonical = 'sl_st';
      consumesPerUnit = 1;
      producesPerUnit = 1;
    } else if (lowerWord === 'ch' || lowerWord === 'chain') {
      canonical = 'ch';
      consumesPerUnit = 0;
      producesPerUnit = 1;
    } else if (lowerWord === 'sk' || lowerWord === 'skip') {
      canonical = 'sk';
      consumesPerUnit = 1;
      producesPerUnit = 0;
    } else if (lowerWord === 'inc') {
      canonical = 'inc';
      consumesPerUnit = 1;
      producesPerUnit = 2;
    } else if (lowerWord === 'inc3' || lowerWord === '3-inc' || lowerWord === '3inc') {
      canonical = 'inc3';
      consumesPerUnit = 1;
      producesPerUnit = 3;
    } else if (lowerWord === 'dec' || lowerWord === 'invdec') {
      canonical = 'dec';
      consumesPerUnit = 2;
      producesPerUnit = 1;
    } else if (lowerWord === 'dec3') {
      canonical = 'dec3';
      consumesPerUnit = 3;
      producesPerUnit = 1;
    } else if (lowerWord in DEC_TOG_MAP) {
      const def = DEC_TOG_MAP[lowerWord];
      canonical = def.canonical;
      baseStitch = def.base;
      consumesPerUnit = def.consumes;
      producesPerUnit = 1;
    } else {
      const resolvedBase = resolveBaseStitch(
        stitchToken.value,
        ctx.terminology,
        ctx.lineNumber,
        stitchToken.column,
        ctx.rowLabel,
        ctx.diagnostics
      );
      if (resolvedBase) {
        baseStitch = resolvedBase;
        canonical = resolvedBase;
        // Compound modifier: `dc inc`, `hdc dec`, `tr inc3`, etc.
        if (i < tokens.length && tokens[i].type === 'word') {
          const mod = tokens[i].value.toLowerCase();
          if (mod === 'inc') {
            rawParts.push(tokens[i].value);
            i += 1;
            canonical = 'inc';
            consumesPerUnit = 1;
            producesPerUnit = 2;
          } else if (mod === 'inc3' || mod === '3-inc' || mod === '3inc') {
            rawParts.push(tokens[i].value);
            i += 1;
            canonical = 'inc3';
            consumesPerUnit = 1;
            producesPerUnit = 3;
          } else if (mod === 'dec' || mod === 'invdec') {
            rawParts.push(tokens[i].value);
            i += 1;
            canonical = 'dec';
            consumesPerUnit = 2;
            producesPerUnit = 1;
          } else if (mod === 'dec3') {
            rawParts.push(tokens[i].value);
            i += 1;
            canonical = 'dec3';
            consumesPerUnit = 3;
            producesPerUnit = 1;
          }
        }
      }
    }

    if (!canonical) {
      ctx.diagnostics.push({
        severity: 'error',
        code: 'UNKNOWN_TOKEN',
        lineNumber: ctx.lineNumber,
        rowLabel: ctx.rowLabel,
        column: stitchToken.column,
        message: `Unrecognized stitch or token "${stitchToken.value}".`,
      });
      continue;
    }

    // Optional trailing suffix count (`sc 3`, `inc x6`, `inc * 6`)
    if (count === null) {
      const mult = readMultiplier();
      if (mult !== null) {
        count = mult;
        rawParts.push(`x${mult}`);
      } else if (i < tokens.length && tokens[i].type === 'number') {
        const suffixCount = Number.parseInt(tokens[i].value, 10);
        rawParts.push(tokens[i].value);
        i += 1;
        count = suffixCount;
        if (suffixCount <= 0) {
          ctx.diagnostics.push({
            severity: 'error',
            code: 'INVALID_COUNT',
            lineNumber: ctx.lineNumber,
            rowLabel: ctx.rowLabel,
            column: tokens[i - 1].column,
            message: `Stitch count must be at least 1 (got ${suffixCount}).`,
          });
        }
      }
    } else {
      // Allow `2 sc x3` as 6 sc
      const mult = readMultiplier();
      if (mult !== null) {
        count *= mult;
        rawParts.push(`x${mult}`);
      }
    }

    // Optional suffix `blo` / `flo`
    if (i < tokens.length && tokens[i].type === 'word') {
      const w = tokens[i].value.toLowerCase();
      if (w === 'blo' || w === 'flo') {
        loop = w;
        rawParts.push(tokens[i].value);
        i += 1;
      }
    }

    // Handle `sl st to join` cleanly as a join marker (0 net stitches)
    if (
      canonical === 'sl_st' &&
      i + 1 < tokens.length &&
      tokens[i].type === 'word' &&
      tokens[i].value.toLowerCase() === 'to' &&
      tokens[i + 1].type === 'word' &&
      tokens[i + 1].value.toLowerCase() === 'join'
    ) {
      ctx.joined = true;
      i += 2;
      continue;
    }

    const finalCount = count ?? 1;
    if (finalCount <= 0) continue;

    const node: StitchNodeAst = {
      type: 'stitch',
      raw: rawParts.join(' '),
      stitch: canonical,
      baseStitch,
      count: finalCount,
      consumesPerUnit,
      producesPerUnit,
      loop,
      colorKey: ctx.activeColor,
    };

    items.push(node);
  }

  return { items, nextIndex: i, closed: false };
}

export function parsePattern(
  sourceText: string,
  terminology: Terminology
): ParsedPattern {
  const rows: PatternRowAst[] = [];
  const parseDiagnostics: ValidationDiagnostic[] = [];
  const paletteDeclarations: Record<string, string> = {};

  const lines = sourceText.split(/\r?\n/);
  let autoRowNumber = 1;
  let activeColor = 'A';

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNumber = idx + 1;
    const rawLine = lines[idx];
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
      continue;
    }

    const withoutComment = stripInlineComment(rawLine).trim();
    if (!withoutComment) continue;

    // Color declaration line: `@color B #4E7A66`
    const colorDeclMatch = COLOR_DECL_REGEX.exec(withoutComment);
    if (colorDeclMatch) {
      paletteDeclarations[colorDeclMatch[1]] = colorDeclMatch[2].toUpperCase();
      continue;
    }

    let label = `R${autoRowNumber}`;
    let rowStart = autoRowNumber;
    let rowEnd = autoRowNumber;
    let loopDefault: LoopMode = 'both';
    let bodyText = withoutComment;
    let bodyColumnOffset = rawLine.length - rawLine.trimStart().length;

    const prefixMatch = ROW_PREFIX_REGEX.exec(withoutComment);
    if (prefixMatch) {
      const startNum = Number.parseInt(prefixMatch[2], 10);
      const endNum = prefixMatch[3] ? Number.parseInt(prefixMatch[3], 10) : startNum;
      rowStart = startNum;
      rowEnd = endNum >= startNum ? endNum : startNum;
      if (endNum < startNum) {
        parseDiagnostics.push({
          severity: 'error',
          code: 'INVALID_ROW_RANGE',
          lineNumber,
          rowLabel: `R${startNum}-R${endNum}`,
          message: `Invalid row range: end row (${endNum}) is less than start row (${startNum}).`,
        });
      }
      label = rowEnd > rowStart ? `R${rowStart}-R${rowEnd}` : `R${rowStart}`;
      if (prefixMatch[4]) {
        loopDefault = prefixMatch[4].toLowerCase() as LoopMode;
      }
      bodyText = prefixMatch[5];
      bodyColumnOffset += withoutComment.length - bodyText.length;
      autoRowNumber = rowEnd + 1;
    } else {
      autoRowNumber += 1;
    }

    // Optional trailing declared stitch count: `(24)` / `(24 sts)` / `[24]`
    let declaredCount: number | undefined;
    const declaredMatch = TRAILING_DECLARED_COUNT_REGEX.exec(bodyText);
    if (declaredMatch) {
      declaredCount = Number.parseInt(declaredMatch[1], 10);
      bodyText = bodyText.slice(0, declaredMatch.index);
    }

    const { tokens, errors: lexErrors } = tokenize(bodyText, bodyColumnOffset);
    for (const err of lexErrors) {
      parseDiagnostics.push({
        severity: 'error',
        code: 'LEX_ERROR',
        lineNumber,
        rowLabel: label,
        column: err.column,
        message: err.message,
      });
    }

    const ctx: RowParseContext = {
      terminology,
      lineNumber,
      rowLabel: label,
      loopDefault,
      activeColor,
      isMagicRing: false,
      joined: false,
      turned: false,
      diagnostics: parseDiagnostics,
    };

    const { items } = parseTokens(tokens, ctx);
    activeColor = ctx.activeColor;

    // A trailing single slip stitch on a magic ring round closes the round without adding a stitch
    if (ctx.isMagicRing && isTrailingJoinSlipStitch(items)) {
      items.pop();
      ctx.joined = true;
    }

    const isFoundation =
      ctx.isMagicRing || (rows.length === 0 && isOnlyChains(items));

    const totals = computeInstructionTotals(items, ctx.isMagicRing);
    const colorsUsed =
      totals.colors.length > 0 ? totals.colors : [ctx.activeColor || 'A'];

    const row: PatternRowAst = {
      lineNumber,
      rawLine,
      label,
      rowStart,
      rowEnd,
      isMagicRing: ctx.isMagicRing,
      isFoundation,
      joined: ctx.joined,
      turned: ctx.turned,
      loopDefault: ctx.loopDefault,
      instructions: items,
      declaredCount,
      consumed: isFoundation ? 0 : totals.consumed,
      produced: totals.produced,
      colorsUsed,
    };

    rows.push(row);
  }

  return {
    terminology,
    rows,
    parseDiagnostics,
    paletteDeclarations,
  };
}
