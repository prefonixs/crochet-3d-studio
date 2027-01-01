import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import GrainIcon from '@mui/icons-material/Grain';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ThreeSixtyIcon from '@mui/icons-material/ThreeSixty';
import { FeatureHelpButton } from '../common/FeatureHelpButton';
import type { ViewerDisplayMode } from './StitchInstances';

interface CameraControlsProps {
  displayMode: ViewerDisplayMode;
  onCycleDisplayMode: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  roundCount: number;
  stitchCount: number;
}

const MODE_LABELS: Record<ViewerDisplayMode, string> = {
  yarn: 'Yarn view (tap for Yarn + Graph)',
  both: 'Yarn + Graph view (tap for Graph)',
  graph: 'Graph view (tap for Yarn)',
};

export function CameraControls({
  displayMode,
  onCycleDisplayMode,
  autoRotate,
  onToggleAutoRotate,
  onResetCamera,
  roundCount,
  stitchCount,
}: CameraControlsProps) {
  return (
    <>
      {/* Bottom-left compact telemetry chip */}
      <Box
        sx={{
          position: 'absolute',
          left: 10,
          bottom: 10,
          pointerEvents: 'none',
        }}
      >
        <Chip
          size="small"
          label={`${roundCount} rounds · ${stitchCount} sts`}
          sx={{
            bgcolor: 'background.paper',
            opacity: 0.9,
            border: 1,
            borderColor: 'divider',
            fontSize: '0.72rem',
            fontWeight: 600,
          }}
        />
      </Box>

      {/* Bottom-right floating controls */}
      <Paper
        elevation={1}
        sx={{
          position: 'absolute',
          right: 10,
          bottom: 10,
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          opacity: 0.94,
          p: 0.25,
        }}
      >
        <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
          <Tooltip title={MODE_LABELS[displayMode]}>
            <IconButton
              size="small"
              aria-label={MODE_LABELS[displayMode]}
              color={displayMode === 'yarn' ? 'default' : 'primary'}
              onClick={onCycleDisplayMode}
              sx={{ minWidth: 40, minHeight: 40 }}
            >
              {displayMode === 'yarn' ? (
                <GrainIcon fontSize="small" />
              ) : displayMode === 'both' ? (
                <LayersOutlinedIcon fontSize="small" />
              ) : (
                <HubOutlinedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title={autoRotate ? 'Pause auto-rotate' : 'Auto-rotate 360°'}>
            <IconButton
              size="small"
              aria-label={autoRotate ? 'Pause auto-rotate' : 'Auto-rotate 360°'}
              color={autoRotate ? 'primary' : 'default'}
              onClick={onToggleAutoRotate}
              sx={{ minWidth: 40, minHeight: 40 }}
            >
              <ThreeSixtyIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Reset camera">
            <IconButton
              size="small"
              aria-label="Reset camera"
              onClick={onResetCamera}
              sx={{ minWidth: 40, minHeight: 40 }}
            >
              <CenterFocusStrongIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <FeatureHelpButton
            guideId="viewer3d"
            sx={{ minWidth: 40, minHeight: 40 }}
          />
        </Stack>
      </Paper>
    </>
  );
}
