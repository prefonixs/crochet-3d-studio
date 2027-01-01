import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import EditIcon from '@mui/icons-material/Edit';
import SyncIcon from '@mui/icons-material/Sync';
import type { TrackerRow } from '../../engine';
import { FeatureHelpButton } from '../common/FeatureHelpButton';
import type { SaveStatus } from '../editor/PatternEditor';

interface CrochetModeBarProps {
  row: TrackerRow;
  rowIndex: number;
  totalRows: number;
  stitchIndex: number;
  completedStitchesTotal: number;
  totalStitchesAll: number;
  yarnPalette: Record<string, string>;
  defaultColor: string;
  saveStatus: SaveStatus;
  isProjectComplete: boolean;
  onEditLine: (lineNumber: number) => void;
}

function resolveColor(
  key: string,
  palette: Record<string, string>,
  fallback: string
): string {
  if (key.startsWith('#')) return key;
  return palette[key] ?? fallback;
}

export function CrochetModeBar({
  row,
  rowIndex,
  totalRows,
  stitchIndex,
  completedStitchesTotal,
  totalStitchesAll,
  yarnPalette,
  defaultColor,
  saveStatus,
  isProjectComplete,
  onEditLine,
}: CrochetModeBarProps) {
  const overallPct =
    totalStitchesAll > 0
      ? Math.min(100, Math.round((completedStitchesTotal / totalStitchesAll) * 100))
      : 0;

  return (
    <Box
      sx={{
        px: 1.5,
        py: 1,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        flexShrink: 0,
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}
      >
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Chip
            size="small"
            color={isProjectComplete ? 'success' : 'primary'}
            label={
              isProjectComplete
                ? 'Done!'
                : `${row.label} · ${rowIndex + 1}/${totalRows}`
            }
            sx={{ fontWeight: 700 }}
          />
          <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
            {row.colorsUsed.slice(0, 5).map((ck) => (
              <Box
                key={ck}
                aria-label={`Color ${ck}`}
                sx={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  bgcolor: resolveColor(ck, yarnPalette, defaultColor),
                  border: '1px solid rgba(0,0,0,0.22)',
                  flexShrink: 0,
                }}
              />
            ))}
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
          <Button
            size="small"
            variant="text"
            startIcon={<EditIcon fontSize="small" />}
            onClick={() => onEditLine(row.sourceLine)}
            sx={{ minHeight: 32, py: 0.25, px: 1 }}
          >
            Line {row.sourceLine}
          </Button>
          <Chip
            size="small"
            icon={
              saveStatus === 'saved' ? (
                <CheckIcon fontSize="small" />
              ) : (
                <SyncIcon fontSize="small" />
              )
            }
            label={
              saveStatus === 'saved'
                ? 'Saved'
                : saveStatus === 'saving'
                  ? 'Saving…'
                  : 'Unsaved'
            }
            variant="outlined"
            sx={{ height: 22, fontSize: '0.68rem' }}
          />
          <FeatureHelpButton
            guideId="tracker"
            sx={{ minWidth: 30, minHeight: 30 }}
          />
        </Stack>
      </Stack>

      <Box
        sx={{
          px: 1.25,
          py: 0.75,
          mb: 0.75,
          borderRadius: 1.5,
          bgcolor: 'action.hover',
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
          fontSize: '0.84rem',
          fontWeight: 600,
          overflowX: 'auto',
          whiteSpace: 'nowrap',
        }}
      >
        {row.rawBody}
      </Box>

      <Stack
        direction="row"
        spacing={1.25}
        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
      >
        <LinearProgress
          variant="determinate"
          value={overallPct}
          color={isProjectComplete ? 'success' : 'primary'}
          sx={{ flexGrow: 1, height: 7, borderRadius: 4 }}
        />
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          {stitchIndex}/{row.totalStitches} sts · {overallPct}%
        </Typography>
      </Stack>
    </Box>
  );
}
