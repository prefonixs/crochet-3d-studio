import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { SxProps, Theme } from '@mui/material/styles';
import HelpOutlinedIcon from '@mui/icons-material/HelpOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  FEATURE_GUIDE_ORDER,
  FEATURE_GUIDES,
  type FeatureGuide,
  type FeatureGuideId,
} from '../../content/featureGuides';

function FeatureGuideContent({ guide }: { guide: FeatureGuide }) {
  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {guide.shortSummary}
      </Typography>

      <Stack spacing={1.5}>
        {guide.steps.map((step, idx) => (
          <Stack
            key={step.title}
            direction="row"
            spacing={1.25}
            sx={{ alignItems: 'flex-start' }}
          >
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.75rem',
                fontWeight: 700,
                flexShrink: 0,
                mt: 0.2,
              }}
            >
              {idx + 1}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                {step.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {step.detail}
              </Typography>
            </Box>
          </Stack>
        ))}
      </Stack>

      {guide.examples && guide.examples.length > 0 && (
        <Box
          sx={{
            p: 1.25,
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'action.hover',
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, display: 'block', mb: 1 }}
          >
            Examples
          </Typography>
          <Stack spacing={1}>
            {guide.examples.map((ex) => (
              <Box key={ex.label}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', mb: 0.25 }}
                >
                  {ex.label}
                </Typography>
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    px: 1,
                    py: 0.5,
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                    border: 1,
                    borderColor: 'divider',
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
                    fontSize: '0.76rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {ex.code}
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {guide.tip && (
        <Alert severity="info" sx={{ py: 0.5 }}>
          <Typography variant="caption" component="div">
            {guide.tip}
          </Typography>
        </Alert>
      )}
    </Stack>
  );
}

interface FeatureHelpButtonProps {
  guideId: FeatureGuideId;
  keepEditorFocus?: boolean;
  sx?: SxProps<Theme>;
}

export function FeatureHelpButton({
  guideId,
  keepEditorFocus = false,
  sx,
}: FeatureHelpButtonProps) {
  const [open, setOpen] = useState(false);
  const guide = FEATURE_GUIDES[guideId];

  return (
    <>
      <Tooltip title={`${guide.title} — ${guide.shortSummary} (Tap for guide)`}>
        <IconButton
          size="small"
          aria-label={`How to use ${guide.title}`}
          onMouseDown={keepEditorFocus ? (e) => e.preventDefault() : undefined}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          sx={[
            {
              color: 'text.secondary',
              minWidth: 34,
              minHeight: 34,
            },
            ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
          ]}
        >
          <InfoOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xs"
        scroll="paper"
      >
        <DialogTitle sx={{ pb: 1 }}>{guide.title}</DialogTitle>
        <DialogContent dividers>
          <FeatureGuideContent guide={guide} />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button variant="contained" onClick={() => setOpen(false)}>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export function QuickGuideButton() {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<FeatureGuideId>('shorthand');

  const selectedGuide = FEATURE_GUIDES[selectedId];

  return (
    <>
      <Tooltip title="Quick Guide — How to use Crochet 3D Studio">
        <IconButton
          aria-label="Open quick guide"
          onClick={() => setOpen(true)}
        >
          <HelpOutlinedIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        scroll="paper"
      >
        <DialogTitle sx={{ pb: 1 }}>
          Quick Guide
          <Typography variant="caption" color="text.secondary" component="div">
            Step-by-step help for every core tool in Crochet 3D Studio.
          </Typography>
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{ flexWrap: 'wrap' }}
            >
              {FEATURE_GUIDE_ORDER.map((id) => {
                const g = FEATURE_GUIDES[id];
                const active = id === selectedId;
                return (
                  <Chip
                    key={id}
                    label={g.chipLabel}
                    color={active ? 'primary' : 'default'}
                    variant={active ? 'filled' : 'outlined'}
                    onClick={() => setSelectedId(id)}
                    sx={{ minHeight: 34 }}
                  />
                );
              })}
            </Stack>

            <Box>
              <Typography variant="h6" sx={{ mb: 0.75 }}>
                {selectedGuide.title}
              </Typography>
              <FeatureGuideContent guide={selectedGuide} />
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button variant="contained" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
