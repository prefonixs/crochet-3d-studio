import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import type { Terminology } from '../../db';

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

  const keepFocus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  return (
    <Box
      aria-label="Crochet stitch shortcuts"
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        px: 1,
        pt: 0.75,
        pb: 'calc(8px + env(safe-area-inset-bottom))',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        flexShrink: 0,
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      <Stack direction="row" spacing={0.75} sx={{ width: 'max-content', alignItems: 'center' }}>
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
  );
}
