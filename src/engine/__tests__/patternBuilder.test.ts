import { describe, expect, it } from 'vitest';
import {
  analyzePattern,
  buildStitchGraph,
  cloneMotifGrid,
  compileTapestryRowRuns,
  createDefaultBuilderConfig,
  generateParametricPattern,
  MOTIF_PRESETS,
  solveStitchGraph,
  type BuilderShape,
  type MotifPresetId,
} from '../index';

const ALL_SHAPES: BuilderShape[] = [
  'sphere',
  'coaster',
  'cup',
  'beanie',
  'cone',
  'glove',
];

describe('parametric pattern builder', () => {
  it('generates valid, 3D-solvable patterns for all shapes in both US and UK terms', () => {
    for (const term of ['US', 'UK'] as const) {
      for (const shape of ALL_SHAPES) {
        const config = createDefaultBuilderConfig(term, '#B85D43');
        config.shape = shape;
        config.stripeMode = 'band';

        const { sourceText } = generateParametricPattern(config);
        const { parsed, validation } = analyzePattern(sourceText, term);

        expect(validation.diagnostics, `${shape} (${term})`).toEqual([]);
        expect(validation.status, `${shape} (${term})`).toBe('valid');

        const graph = buildStitchGraph(parsed);
        const solved = solveStitchGraph(graph);
        expect(graph.nodes.length).toBeGreaterThan(0);
        for (let i = 0; i < solved.positions.length; i += 1) {
          expect(Number.isFinite(solved.positions[i])).toBe(true);
        }
      }
    }
  });

  it('compiles tapestry motif presets cleanly across glove, cup, and beanie', () => {
    const presets: MotifPresetId[] = ['spider', 'heart', 'star', 'lightning'];
    const shapes: BuilderShape[] = ['glove', 'cup', 'beanie'];

    for (const shape of shapes) {
      for (const preset of presets) {
        const config = createDefaultBuilderConfig('US', '#18181B');
        config.shape = shape;
        config.stripeMode = 'motif';
        config.motifPreset = preset;
        config.motifGrid = cloneMotifGrid(MOTIF_PRESETS[preset].grid);

        const { sourceText, palette } = generateParametricPattern(config);
        expect(palette.A).toBe('#18181B');
        const { validation } = analyzePattern(sourceText, 'US');
        expect(validation.diagnostics, `${shape}/${preset}`).toEqual([]);
        expect(validation.status, `${shape}/${preset}`).toBe('valid');
      }
    }
  });

  it('compresses tapestry row runs to the exact stitch width', () => {
    const out = compileTapestryRowRuns(
      [true, true, false, true],
      10,
      3,
      'K',
      'W',
      'sc'
    );
    expect(out).toBe('[K] 3 sc, [W] 2 sc, [K] 1 sc, [W] 1 sc, [K] 3 sc');
  });
});
