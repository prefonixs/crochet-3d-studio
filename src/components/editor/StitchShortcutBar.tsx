import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import type { Terminology } from '../../db';
import {
  spokenToCrochetShorthand,
  useVoiceDictation,
} from '../../utils/voiceDictation';
import { FeatureHelpButton } from '../common/FeatureHelpButton';

interface StitchShortcutBarProps {
  terminology: Terminology;
  yarnPalette: Record<string, string>;
  onInsertSnippet: (snippet: string, cursorBackOffset?: number) => void;
  onWrapSelection: (prefix: string, suffix: string) => void;
  onInsertNextRow: () => void;
}

const US_BUTTONS = ['sc', 'inc', 'dec', 'hdc', 'dc', 'tr', 'ch', 'sk', 'sl st', 'mr'];
const UK_BUTTONS = ['dc', 'inc', 'dec', 'htr', 'tr', 'dtr', 'ch', 'sk', 'sl st', 'mr'];

export function StitchShortcutBar({
  terminology,
  yarnPalette,
  onInsertSnippet,
  onWrapSelection,
  onInsertNextRow,
}: StitchShortcutBarProps) {
  const stitches = terminology === 'US' ? US_BUTTONS : UK_BUTTONS;
  const paletteEntries = Object.entries(yarnPalette);

  const voice = useVoiceDictation({
    terminology,
    onDictated: (shorthand) => onInsertSnippet(shorthand),
    onNextRow: onInsertNextRow,
  });

  const keepFocus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  const interimPreview = voice.interimTranscript
    ? spokenToCrochetShorthand(voice.interimTranscript, terminology).text
    : '';

  return (
    <Box
      aria-label="Crochet stitch shortcuts"
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        flexShrink: 0,
      }}
    >
      {voice.error && (
        <Alert
          severity="warning"
          onClose={voice.clearError}
          sx={{ py: 0, px: 1.5, borderRadius: 0, fontSize: '0.78rem' }}
        >
          {voice.error}
        </Alert>
      )}

      {voice.listening && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 1.5,
            py: 0.5,
            alignItems: 'center',
            bgcolor: 'rgba(211, 47, 47, 0.08)',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: 'error.main',
              flexShrink: 0,
            }}
          />
          <Typography variant="caption" noWrap sx={{ flexGrow: 1, fontFamily: 'monospace' }}>
            {interimPreview || voice.interimTranscript || 'Listening… say "3 sc, inc" or "next row"'}
          </Typography>
        </Stack>
      )}

      <Box
        sx={{
          px: 1,
          pt: 0.75,
          pb: 'calc(8px + env(safe-area-inset-bottom))',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        <Stack
          direction="row"
          spacing={0.75}
          sx={{ width: 'max-content', alignItems: 'center' }}
        >
          {voice.supported && (
            <>
              <Tooltip
                title={
                  voice.listening
                    ? 'Stop voice dictation'
                    : 'Dictate stitches (browser speech)'
                }
              >
                <Button
                  size="small"
                  variant={voice.listening ? 'contained' : 'outlined'}
                  color={voice.listening ? 'error' : 'secondary'}
                  onMouseDown={keepFocus}
                  onClick={voice.toggleListening}
                  aria-label={
                    voice.listening ? 'Stop voice dictation' : 'Start voice dictation'
                  }
                  aria-pressed={voice.listening}
                  sx={{ minWidth: 44, minHeight: 44, px: 1, flexShrink: 0 }}
                >
                  {voice.listening ? (
                    <MicOffIcon fontSize="small" />
                  ) : (
                    <MicIcon fontSize="small" />
                  )}
                </Button>
              </Tooltip>
              <FeatureHelpButton
                guideId="voice"
                keepEditorFocus
                sx={{ minWidth: 36, minHeight: 44, flexShrink: 0 }}
              />
            </>
          )}

          <Button
            size="small"
            variant="contained"
            color="primary"
            onMouseDown={keepFocus}
            onClick={onInsertNextRow}
            sx={{
              minWidth: 48,
              minHeight: 44,
              px: 1.5,
              fontFamily: 'monospace',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            R+
          </Button>

          {stitches.map((stitch) => (
            <Button
              key={stitch}
              size="small"
              variant="outlined"
              onMouseDown={keepFocus}
              onClick={() => onInsertSnippet(`${stitch} `)}
              sx={{
                minWidth: 44,
                minHeight: 44,
                px: 1.25,
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {stitch}
            </Button>
          ))}

          <Button
            size="small"
            variant="outlined"
            color="secondary"
            onMouseDown={keepFocus}
            onClick={() => onWrapSelection('(', ') x')}
            sx={{
              minWidth: 64,
              minHeight: 44,
              px: 1.25,
              fontFamily: 'monospace',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            ( ) x
          </Button>

          {(['BLO', 'FLO'] as const).map((mod) => (
            <Button
              key={mod}
              size="small"
              variant="outlined"
              onMouseDown={keepFocus}
              onClick={() => onInsertSnippet(`${mod} `)}
              sx={{
                minWidth: 48,
                minHeight: 44,
                px: 1.25,
                fontFamily: 'monospace',
                fontSize: '0.8rem',
                flexShrink: 0,
              }}
            >
              {mod}
            </Button>
          ))}

          {paletteEntries.map(([key, hex]) => (
            <Button
              key={key}
              size="small"
              variant="outlined"
              onMouseDown={keepFocus}
              onClick={() => onInsertSnippet(`[${key}] `)}
              aria-label={`Insert color tag ${key}`}
              sx={{
                minWidth: 48,
                minHeight: 44,
                px: 1,
                gap: 0.5,
                fontFamily: 'monospace',
                flexShrink: 0,
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  bgcolor: hex,
                  border: '1px solid rgba(0,0,0,0.2)',
                  flexShrink: 0,
                }}
              />
              {key}
            </Button>
          ))}
        </Stack>
      </Box>
    </Box>
  );
}
