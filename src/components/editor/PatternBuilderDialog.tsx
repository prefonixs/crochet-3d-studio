import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import CodeIcon from '@mui/icons-material/Code';
import GridOnIcon from '@mui/icons-material/GridOn';
import type { Terminology } from '../../db';
import { FeatureHelpButton } from '../common/FeatureHelpButton';
import {
  analyzePattern,
  cloneMotifGrid,
  createDefaultBuilderConfig,
  generateParametricPattern,
  MOTIF_PRESETS,
  MOTIF_WIDTH,
  type BuilderShape,
  type BuilderStitch,
  type MotifPresetId,
  type PatternBuilderConfig,
  type StripeMode,
} from '../../engine';

interface PatternBuilderDialogProps {
  open: boolean;
  onClose: () => void;
  terminology: Terminology;
  defaultColor: string;
  onApply: (sourceText: string, palette: Record<string, string>) => void;
}

const SHAPE_OPTIONS: { id: BuilderShape; label: string }[] = [
  { id: 'glove', label: 'Fingerless Glove' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'coaster', label: 'Flat Coaster' },
  { id: 'cup', label: 'Cup / Basket' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'cone', label: 'Cone' },
];

const MOTIF_SUPPORTED_SHAPES: BuilderShape[] = ['glove', 'cup', 'beanie'];

const SWATCHES = [
  '#18181B',
  '#B85D43',
  '#4E7A66',
  '#D9C8AE',
  '#F8FAFC',
  '#C7922E',
  '#C2828B',
  '#52708B',
  '#6F4E6A',
];

export function PatternBuilderDialog({
  open,
  onClose,
  terminology,
  defaultColor,
  onApply,
}: PatternBuilderDialogProps) {
  const [config, setConfig] = useState<PatternBuilderConfig>(() =>
    createDefaultBuilderConfig(terminology, defaultColor)
  );
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    if (open) {
      setConfig((prev) => ({
        ...prev,
        terminology,
        primaryColor: prev.primaryColor || defaultColor,
      }));
    }
  }, [open, terminology, defaultColor]);

  const update = <K extends keyof PatternBuilderConfig>(
    key: K,
    value: PatternBuilderConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectShape = (nextShape: BuilderShape) => {
    setConfig((prev) => ({
      ...prev,
      shape: nextShape,
      stripeMode:
        prev.stripeMode === 'motif' && !MOTIF_SUPPORTED_SHAPES.includes(nextShape)
          ? 'band'
          : prev.stripeMode,
    }));
  };

  const handleSelectPreset = (preset: MotifPresetId) => {
    setConfig((prev) => ({
      ...prev,
      motifPreset: preset,
      motifGrid: cloneMotifGrid(MOTIF_PRESETS[preset].grid),
      primaryColor: preset === 'spider' ? '#18181B' : prev.primaryColor,
      accentColor: preset === 'spider' ? '#F8FAFC' : prev.accentColor,
    }));
  };

  const handleToggleCell = (r: number, c: number) => {
    setConfig((prev) => {
      const nextGrid = cloneMotifGrid(prev.motifGrid);
      nextGrid[r][c] = !nextGrid[r][c];
      return { ...prev, motifGrid: nextGrid };
    });
  };

  const generated = useMemo(() => generateParametricPattern(config), [config]);
  const { validation } = useMemo(
    () => analyzePattern(generated.sourceText, terminology),
    [generated.sourceText, terminology]
  );

  const supportsMotif = MOTIF_SUPPORTED_SHAPES.includes(config.shape);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
      <DialogTitle sx={{ pb: 1 }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}
        >
          <Box>
            Pattern Builder ({terminology})
            <Typography variant="caption" color="text.secondary" component="div">
              Zero-AI parametric generator — every pattern is math-checked live.
            </Typography>
          </Box>
          <FeatureHelpButton guideId="builder" />
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2.25}>
          {/* Shape picker */}
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Base Shape
            </Typography>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {SHAPE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.id}
                  label={opt.label}
                  color={config.shape === opt.id ? 'primary' : 'default'}
                  variant={config.shape === opt.id ? 'filled' : 'outlined'}
                  onClick={() => handleSelectShape(opt.id)}
                  sx={{ minHeight: 36 }}
                />
              ))}
            </Stack>
          </Box>

          {/* Base stitch */}
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Main Stitch
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={config.stitch}
              onChange={(_e, next: BuilderStitch | null) => {
                if (next) update('stitch', next);
              }}
            >
              <ToggleButton value="sc" sx={{ minHeight: 38, px: 2 }}>
                {terminology === 'US' ? 'sc' : 'dc (UK)'}
              </ToggleButton>
              <ToggleButton value="hdc" sx={{ minHeight: 38, px: 2 }}>
                {terminology === 'US' ? 'hdc' : 'htr (UK)'}
              </ToggleButton>
              <ToggleButton value="dc" sx={{ minHeight: 38, px: 2 }}>
                {terminology === 'US' ? 'dc' : 'tr (UK)'}
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <Divider />

          {/* Shape-specific parameters */}
          {config.shape === 'sphere' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Max Circumference: {config.sphereMaxStitches} sts
                </Typography>
                <Slider
                  value={config.sphereMaxStitches}
                  min={18}
                  max={48}
                  step={6}
                  marks
                  onChange={(_e, v) => update('sphereMaxStitches', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Middle Straight Rounds: {config.sphereMiddleRounds}
                </Typography>
                <Slider
                  value={config.sphereMiddleRounds}
                  min={1}
                  max={6}
                  step={1}
                  marks
                  onChange={(_e, v) => update('sphereMiddleRounds', v as number)}
                />
              </Box>
            </Stack>
          )}

          {config.shape === 'coaster' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Rounds: {config.coasterRounds} ({config.coasterRounds * 6} sts outer)
                </Typography>
                <Slider
                  value={config.coasterRounds}
                  min={4}
                  max={12}
                  step={1}
                  marks
                  onChange={(_e, v) => update('coasterRounds', v as number)}
                />
              </Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.coasterBorder}
                    onChange={(e) => update('coasterBorder', e.target.checked)}
                  />
                }
                label="Accent color outer border"
              />
            </Stack>
          )}

          {config.shape === 'cup' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Base Rounds: {config.cupBaseRounds} ({config.cupBaseRounds * 6} sts wide)
                </Typography>
                <Slider
                  value={config.cupBaseRounds}
                  min={3}
                  max={6}
                  step={1}
                  marks
                  onChange={(_e, v) => update('cupBaseRounds', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Wall Height: {config.cupWallRounds} rounds
                </Typography>
                <Slider
                  value={config.cupWallRounds}
                  min={4}
                  max={14}
                  step={1}
                  marks
                  onChange={(_e, v) => update('cupWallRounds', v as number)}
                />
              </Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.cupBloRidge}
                    onChange={(e) => update('cupBloRidge', e.target.checked)}
                  />
                }
                label="BLO corner ridge between base & wall"
              />
            </Stack>
          )}

          {config.shape === 'beanie' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Crown Increase Rounds: {config.beanieCrownRounds} (
                  {config.beanieCrownRounds * 6} sts)
                </Typography>
                <Slider
                  value={config.beanieCrownRounds}
                  min={4}
                  max={8}
                  step={1}
                  marks
                  onChange={(_e, v) => update('beanieCrownRounds', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Body Height: {config.beanieBodyRounds} rounds
                </Typography>
                <Slider
                  value={config.beanieBodyRounds}
                  min={4}
                  max={14}
                  step={1}
                  marks
                  onChange={(_e, v) => update('beanieBodyRounds', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  BLO Ribbed Brim: {config.beanieBrimRounds} rounds
                </Typography>
                <Slider
                  value={config.beanieBrimRounds}
                  min={2}
                  max={5}
                  step={1}
                  marks
                  onChange={(_e, v) => update('beanieBrimRounds', v as number)}
                />
              </Box>
            </Stack>
          )}

          {config.shape === 'cone' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Base Width: {config.coneMaxStitches} sts
                </Typography>
                <Slider
                  value={config.coneMaxStitches}
                  min={18}
                  max={36}
                  step={6}
                  marks
                  onChange={(_e, v) => update('coneMaxStitches', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Rounds per Increase: {config.coneRowsPerIncrease}
                </Typography>
                <Slider
                  value={config.coneRowsPerIncrease}
                  min={1}
                  max={3}
                  step={1}
                  marks
                  onChange={(_e, v) => update('coneRowsPerIncrease', v as number)}
                />
              </Box>
            </Stack>
          )}

          {config.shape === 'glove' && (
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Wrist Circumference: {config.gloveWristStitches} sts
                </Typography>
                <Slider
                  value={config.gloveWristStitches}
                  min={20}
                  max={30}
                  step={2}
                  marks
                  onChange={(_e, v) => update('gloveWristStitches', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Ribbed Cuff (BLO): {config.gloveCuffRounds} rounds
                </Typography>
                <Slider
                  value={config.gloveCuffRounds}
                  min={2}
                  max={6}
                  step={1}
                  marks
                  onChange={(_e, v) => update('gloveCuffRounds', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Thumb Gusset Height: {config.gloveGussetRounds} rounds
                </Typography>
                <Slider
                  value={config.gloveGussetRounds}
                  min={4}
                  max={7}
                  step={1}
                  marks
                  onChange={(_e, v) => update('gloveGussetRounds', v as number)}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Upper Palm Length: {config.gloveUpperRounds} rounds
                </Typography>
                <Slider
                  value={config.gloveUpperRounds}
                  min={3}
                  max={8}
                  step={1}
                  marks
                  onChange={(_e, v) => update('gloveUpperRounds', v as number)}
                />
              </Box>
            </Stack>
          )}

          <Divider />

          {/* Color & Style */}
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Color Pattern
            </Typography>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
              {(
                [
                  { id: 'solid', label: 'Solid' },
                  { id: 'band', label: 'Accent Band' },
                  { id: 'stripes', label: 'Stripes' },
                  ...(supportsMotif
                    ? [{ id: 'motif' as const, label: 'Tapestry Motif' }]
                    : []),
                ] as { id: StripeMode; label: string }[]
              ).map((mode) => (
                <Chip
                  key={mode.id}
                  icon={mode.id === 'motif' ? <GridOnIcon fontSize="small" /> : undefined}
                  label={mode.label}
                  color={config.stripeMode === mode.id ? 'secondary' : 'default'}
                  variant={config.stripeMode === mode.id ? 'filled' : 'outlined'}
                  onClick={() => update('stripeMode', mode.id)}
                  sx={{ minHeight: 36 }}
                />
              ))}
            </Stack>

            <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Box>
                <Typography variant="caption" color="text.secondary" component="div" gutterBottom>
                  Primary [A]
                </Typography>
                <Stack direction="row" spacing={0.6} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {SWATCHES.map((hex) => (
                    <Tooltip key={`a-${hex}`} title={hex}>
                      <Box
                        component="button"
                        type="button"
                        aria-label={`Primary color ${hex}`}
                        onClick={() => update('primaryColor', hex)}
                        sx={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          bgcolor: hex,
                          cursor: 'pointer',
                          p: 0,
                          border:
                            hex === config.primaryColor
                              ? '3px solid'
                              : '1px solid rgba(0,0,0,0.22)',
                          borderColor:
                            hex === config.primaryColor ? 'primary.main' : undefined,
                        }}
                      />
                    </Tooltip>
                  ))}
                </Stack>
              </Box>

              {config.stripeMode !== 'solid' && (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    component="div"
                    gutterBottom
                  >
                    Accent / Motif [B]
                  </Typography>
                  <Stack direction="row" spacing={0.6} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {SWATCHES.map((hex) => (
                      <Tooltip key={`b-${hex}`} title={hex}>
                        <Box
                          component="button"
                          type="button"
                          aria-label={`Accent color ${hex}`}
                          onClick={() => update('accentColor', hex)}
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            bgcolor: hex,
                            cursor: 'pointer',
                            p: 0,
                            border:
                              hex === config.accentColor
                                ? '3px solid'
                                : '1px solid rgba(0,0,0,0.22)',
                            borderColor:
                              hex === config.accentColor ? 'secondary.main' : undefined,
                          }}
                        />
                      </Tooltip>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Box>

          {/* Interactive Tapestry Pixel-Grid Painter */}
          {supportsMotif && config.stripeMode === 'motif' && (
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                bgcolor: 'action.hover',
              }}
            >
              <Typography variant="subtitle2" gutterBottom>
                Tapestry Pixel Grid (tap cells to paint)
              </Typography>
              <Stack
                direction="row"
                spacing={0.5}
                useFlexGap
                sx={{ flexWrap: 'wrap', mb: 1.25 }}
              >
                {(['spider', 'heart', 'star', 'lightning', 'none'] as MotifPresetId[]).map(
                  (id) => (
                    <Chip
                      key={id}
                      size="small"
                      label={MOTIF_PRESETS[id].label}
                      color={config.motifPreset === id ? 'primary' : 'default'}
                      variant={config.motifPreset === id ? 'filled' : 'outlined'}
                      onClick={() => handleSelectPreset(id)}
                    />
                  )
                )}
              </Stack>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${MOTIF_WIDTH}, 1fr)`,
                  gap: '2px',
                  maxWidth: 280,
                  mx: 'auto',
                  p: 0.75,
                  borderRadius: 1.5,
                  bgcolor: 'divider',
                }}
              >
                {config.motifGrid.map((row, r) =>
                  row.map((active, c) => (
                    <Box
                      key={`${r}-${c}`}
                      component="button"
                      type="button"
                      aria-label={`Pixel row ${r + 1} col ${c + 1}`}
                      aria-pressed={active}
                      onClick={() => handleToggleCell(r, c)}
                      sx={{
                        aspectRatio: '1 / 1',
                        p: 0,
                        border: 0,
                        borderRadius: '2px',
                        cursor: 'pointer',
                        bgcolor: active ? config.accentColor : config.primaryColor,
                      }}
                    />
                  ))
                )}
              </Box>
            </Box>
          )}

          {/* Live Validation Summary & Optional Code Preview */}
          <Alert
            severity={validation.isValid ? 'success' : 'error'}
            icon={validation.isValid ? <CheckCircleOutlinedIcon /> : undefined}
            action={
              <Button
                size="small"
                color="inherit"
                startIcon={<CodeIcon fontSize="small" />}
                onClick={() => setShowCode((prev) => !prev)}
              >
                {showCode ? 'Hide' : 'Code'}
              </Button>
            }
          >
            {validation.isValid
              ? `Valid · ${validation.totals.rows} rounds · ${validation.totals.stitches} sts`
              : `${validation.diagnostics.length} validation issue(s)`}
          </Alert>

          <Collapse in={showCode}>
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.25,
                borderRadius: 1.5,
                bgcolor: 'action.hover',
                fontFamily: 'monospace',
                fontSize: '0.75rem',
                maxHeight: 180,
                overflow: 'auto',
                whiteSpace: 'pre',
              }}
            >
              {generated.sourceText}
            </Box>
          </Collapse>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!validation.isValid}
          onClick={() => {
            onApply(generated.sourceText, generated.palette);
            onClose();
          }}
        >
          Apply Pattern
        </Button>
      </DialogActions>
    </Dialog>
  );
}
