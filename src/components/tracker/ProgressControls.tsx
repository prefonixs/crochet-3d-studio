import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';

interface ProgressControlsProps {
  canPrevRow: boolean;
  canNextRow: boolean;
  canDecStitch: boolean;
  isProjectComplete: boolean;
  onPrevRow: () => void;
  onNextRow: () => void;
  onDecStitch: () => void;
  onIncStitch: () => void;
  onResetRow: () => void;
  onResetProject: () => void;
}

export function ProgressControls({
  canPrevRow,
  canNextRow,
  canDecStitch,
  isProjectComplete,
  onPrevRow,
  onNextRow,
  onDecStitch,
  onIncStitch,
  onResetRow,
  onResetProject,
}: ProgressControlsProps) {
  const [resetAnchor, setResetAnchor] = useState<HTMLElement | null>(null);

  return (
    <Box
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        px: 1.25,
        pt: 0.75,
        pb: 'calc(10px + env(safe-area-inset-bottom))',
        flexShrink: 0,
      }}
    >
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
        <Tooltip title="Previous round">
          <span>
            <IconButton
              aria-label="Previous round"
              onClick={onPrevRow}
              disabled={!canPrevRow}
              sx={{
                minWidth: 44,
                minHeight: 44,
                border: 1,
                borderColor: 'divider',
                borderRadius: 2.5,
              }}
            >
              <SkipPreviousIcon />
            </IconButton>
          </span>
        </Tooltip>

        <Tooltip title="Minus 1 stitch">
          <span>
            <IconButton
              aria-label="Decrease stitch count by 1"
              onClick={onDecStitch}
              disabled={!canDecStitch}
              sx={{
                minWidth: 44,
                minHeight: 44,
                border: 1,
                borderColor: 'divider',
                borderRadius: 2.5,
              }}
            >
              <RemoveIcon />
            </IconButton>
          </span>
        </Tooltip>

        <Button
          variant="contained"
          color={isProjectComplete ? 'success' : 'primary'}
          startIcon={<AddIcon />}
          onClick={onIncStitch}
          sx={{
            flexGrow: 1,
            minHeight: 48,
            fontSize: '0.95rem',
            fontWeight: 700,
          }}
        >
          {isProjectComplete ? 'Finished!' : '+1 Stitch'}
        </Button>

        <Tooltip title="Next round">
          <span>
            <IconButton
              aria-label="Next round"
              onClick={onNextRow}
              disabled={!canNextRow}
              sx={{
                minWidth: 44,
                minHeight: 44,
                border: 1,
                borderColor: 'divider',
                borderRadius: 2.5,
              }}
            >
              <SkipNextIcon />
            </IconButton>
          </span>
        </Tooltip>

        <Tooltip title="Reset progress">
          <IconButton
            aria-label="Reset progress options"
            onClick={(e) => setResetAnchor(e.currentTarget)}
            sx={{
              minWidth: 44,
              minHeight: 44,
              border: 1,
              borderColor: 'divider',
              borderRadius: 2.5,
            }}
          >
            <RestartAltIcon />
          </IconButton>
        </Tooltip>

        <Menu
          anchorEl={resetAnchor}
          open={Boolean(resetAnchor)}
          onClose={() => setResetAnchor(null)}
        >
          <MenuItem
            onClick={() => {
              setResetAnchor(null);
              onResetRow();
            }}
          >
            Reset current round
          </MenuItem>
          <MenuItem
            onClick={() => {
              setResetAnchor(null);
              onResetProject();
            }}
            sx={{ color: 'error.main' }}
          >
            Reset entire project
          </MenuItem>
        </Menu>
      </Stack>
    </Box>
  );
}
