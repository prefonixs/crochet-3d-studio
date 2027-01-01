import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { TrackerRepeatStep, TrackerRow } from '../../engine';

interface RepeatChecklistProps {
  row: TrackerRow;
  completedRepeats: Record<string, boolean>;
  yarnPalette: Record<string, string>;
  defaultColor: string;
  notes: string;
  onToggleStep: (step: TrackerRepeatStep) => void;
  onNotesChange: (next: string) => void;
}

function resolveColor(
  key: string,
  palette: Record<string, string>,
  fallback: string
): string {
  if (key.startsWith('#')) return key;
  return palette[key] ?? fallback;
}

export function RepeatChecklist({
  row,
  completedRepeats,
  yarnPalette,
  defaultColor,
  notes,
  onToggleStep,
  onNotesChange,
}: RepeatChecklistProps) {
  return (
    <Box
      sx={{
        flexGrow: 1,
        minHeight: 0,
        overflowY: 'auto',
        bgcolor: 'background.paper',
      }}
    >
      <List dense disablePadding aria-label={`${row.label} repeat checklist`}>
        {row.steps.map((step) => {
          const checked = Boolean(completedRepeats[step.key]);
          const rangeLabel =
            step.stitchCount === 0
              ? 'skip'
              : step.stitchCount === 1
                ? `${step.startStitch + 1}`
                : `${step.startStitch + 1}–${step.endStitch}`;

          return (
            <ListItemButton
              key={step.key}
              onClick={() => onToggleStep(step)}
              sx={{
                minHeight: 44,
                px: 1,
                py: 0.25,
                borderBottom: 1,
                borderColor: 'divider',
                opacity: checked ? 0.65 : 1,
              }}
            >
              <Checkbox
                edge="start"
                checked={checked}
                tabIndex={-1}
                disableRipple
                size="small"
                color="success"
                sx={{ mr: 0.5 }}
              />
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  bgcolor: resolveColor(step.colorKey, yarnPalette, defaultColor),
                  border: '1px solid rgba(0,0,0,0.22)',
                  flexShrink: 0,
                  mr: 1,
                }}
              />
              <Typography
                variant="body2"
                sx={{
                  flexGrow: 1,
                  minWidth: 0,
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
                  fontSize: '0.82rem',
                  textDecoration: checked ? 'line-through' : 'none',
                  pr: 1,
                }}
              >
                {step.label}
              </Typography>
              <Chip
                size="small"
                label={rangeLabel}
                variant={step.stitchCount === 0 ? 'outlined' : 'filled'}
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  fontFamily: 'monospace',
                  flexShrink: 0,
                }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Divider sx={{ mt: 1 }} />
      <Stack sx={{ p: 1.5 }}>
        <TextField
          label="Project Notes (hook size, yarn lot, reminders)"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          multiline
          minRows={2}
          maxRows={4}
          size="small"
          fullWidth
        />
      </Stack>
    </Box>
  );
}
