import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type UIEvent,
} from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CheckIcon from '@mui/icons-material/Check';
import SyncIcon from '@mui/icons-material/Sync';
import type { Terminology } from '../../db';
import type { RowValidationSummary, ValidationResult } from '../../engine';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

export interface PatternEditorHandle {
  insertSnippet: (snippet: string, cursorBackOffset?: number) => void;
  wrapSelection: (prefix: string, suffix: string) => void;
  insertNextRow: () => void;
  jumpToLine: (lineNumber: number) => void;
}

interface PatternEditorProps {
  value: string;
  onChange: (next: string) => void;
  terminology: Terminology;
  onTerminologyChange: (next: Terminology) => void;
  yarnPalette: Record<string, string>;
  onAddPaletteColor: (key: string, hex: string) => void;
  validation: ValidationResult;
  saveStatus: SaveStatus;
  onApplyTemplate: (templateText: string) => void;
  activeLine?: number | null;
  onActiveLineChange?: (lineNumber: number) => void;
}

const PRESET_SWATCHES = [
  '#B85D43',
  '#4E7A66',
  '#D9C8AE',
  '#C7922E',
  '#C2828B',
  '#52708B',
  '#6F4E6A',
  '#4A4643',
  '#E07A5F',
  '#3D405B',
];

const TEMPLATES: Record<'US' | 'UK', { name: string; text: string }[]> = {
  US: [
    {
      name: 'Amigurumi Sphere',
      text: [
        'R1: mr 6 sc (6)',
        'R2: 6 inc (12)',
        'R3: (sc, inc) x6 (18)',
        'R4: (2 sc, inc) x6 (24)',
        'R5-R7: 24 sc (24)',
        'R8: (2 sc, dec) x6 (18)',
        'R9: (sc, dec) x6 (12)',
        'R10: 6 dec (6)',
      ].join('\n'),
    },
    {
      name: 'Flat Coaster',
      text: [
        'R1: mr 6 sc (6)',
        'R2: 6 inc (12)',
        'R3: (sc, inc) x6 (18)',
        'R4: (2 sc, inc) x6 (24)',
        'R5: (3 sc, inc) x6 (30)',
        'R6: (4 sc, inc) x6 (36)',
      ].join('\n'),
    },
    {
      name: 'Striped Cup',
      text: [
        'R1: mr 6 sc (6)',
        'R2: 6 inc (12)',
        'R3: (sc, inc) x6 (18)',
        'R4 (BLO): 18 sc (18)',
        'R5-R6: [B] 18 sc (18)',
        'R7-R8: [A] 18 sc (18)',
      ].join('\n'),
    },
    {
      name: 'Fingerless Glove',
      text: [
        '# US Fingerless Glove (Thumb Gusset + Open Thumbhole)',
        '@color B #4E7A66',
        '@color C #D9C8AE',
        '',
        '# Ribbed Wrist Cuff',
        'R1: ch 24, sl st to join (24)',
        'R2-R5 (BLO): 24 sc (24)',
        '',
        '# Cuff Accent Stripes',
        'R6: [B] 24 hdc (24)',
        'R7: [C] 24 sc (24)',
        'R8-R9: [A] 24 sc (24)',
        '',
        '# One-Sided Thumb Gusset',
        'R10: inc, sc, inc, 21 sc (26)',
        'R11: inc, 3 sc, inc, 21 sc (28)',
        'R12: inc, 5 sc, inc, 21 sc (30)',
        'R13: inc, 7 sc, inc, 21 sc (32)',
        'R14: inc, 9 sc, inc, 21 sc (34)',
        'R15: inc, 11 sc, inc, 21 sc (36)',
        '',
        '# Open Thumbhole (ch 4 over sk 14)',
        'R16: 2 sc, ch 4, sk 14, 20 sc (26)',
        '',
        '# Upper Palm & Trim',
        'R17-R20: 26 sc (26)',
        'R21: [B] 26 hdc (26)',
        'R22 (BLO): [A] 26 sc (26)',
        'R23: 26 sl st (26)',
      ].join('\n'),
    },
  ],
  UK: [
    {
      name: 'Amigurumi Sphere (UK)',
      text: [
        'R1: mr 6 dc (6)',
        'R2: 6 inc (12)',
        'R3: (dc, inc) x6 (18)',
        'R4: (2 dc, inc) x6 (24)',
        'R5-R7: 24 dc (24)',
        'R8: (2 dc, dec) x6 (18)',
        'R9: (dc, dec) x6 (12)',
        'R10: 6 dec (6)',
      ].join('\n'),
    },
    {
      name: 'Flat Coaster (UK)',
      text: [
        'R1: mr 6 dc (6)',
        'R2: 6 inc (12)',
        'R3: (dc, inc) x6 (18)',
        'R4: (2 dc, inc) x6 (24)',
        'R5: (3 dc, inc) x6 (30)',
        'R6: (4 dc, inc) x6 (36)',
      ].join('\n'),
    },
    {
      name: 'Striped Cup (UK)',
      text: [
        'R1: mr 6 dc (6)',
        'R2: 6 inc (12)',
        'R3: (dc, inc) x6 (18)',
        'R4 (BLO): 18 dc (18)',
        'R5-R6: [B] 18 dc (18)',
        'R7-R8: [A] 18 dc (18)',
      ].join('\n'),
    },
    {
      name: 'Fingerless Glove (UK)',
      text: [
        '# UK Fingerless Glove (Thumb Gusset + Open Thumbhole)',
        '@color B #4E7A66',
        '@color C #D9C8AE',
        '',
        '# Ribbed Wrist Cuff',
        'R1: ch 24, sl st to join (24)',
        'R2-R5 (BLO): 24 dc (24)',
        '',
        '# Cuff Accent Stripes',
        'R6: [B] 24 htr (24)',
        'R7: [C] 24 dc (24)',
        'R8-R9: [A] 24 dc (24)',
        '',
        '# One-Sided Thumb Gusset',
        'R10: inc, dc, inc, 21 dc (26)',
        'R11: inc, 3 dc, inc, 21 dc (28)',
        'R12: inc, 5 dc, inc, 21 dc (30)',
        'R13: inc, 7 dc, inc, 21 dc (32)',
        'R14: inc, 9 dc, inc, 21 dc (34)',
        'R15: inc, 11 dc, inc, 21 dc (36)',
        '',
        '# Open Thumbhole (ch 4 over sk 14)',
        'R16: 2 dc, ch 4, sk 14, 20 dc (26)',
        '',
        '# Upper Palm & Trim',
        'R17-R20: 26 dc (26)',
        'R21: [B] 26 htr (26)',
        'R22 (BLO): [A] 26 dc (26)',
        'R23: 26 sl st (26)',
      ].join('\n'),
    },
  ],
};

function getNextPaletteKey(palette: Record<string, string>): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const ch of letters) {
    if (!(ch in palette)) return ch;
  }
  return `C${Object.keys(palette).length + 1}`;
}

export const PatternEditor = forwardRef<PatternEditorHandle, PatternEditorProps>(
  function PatternEditor(
    {
      value,
      onChange,
      terminology,
      onTerminologyChange,
      yarnPalette,
      onAddPaletteColor,
      validation,
      saveStatus,
      onApplyTemplate,
      activeLine,
      onActiveLineChange,
    },
    ref
  ) {
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const gutterRef = useRef<HTMLDivElement | null>(null);
    const statusGutterRef = useRef<HTMLDivElement | null>(null);

    const [templateAnchor, setTemplateAnchor] = useState<HTMLElement | null>(null);
    const [colorDialogOpen, setColorDialogOpen] = useState(false);
    const [newColorKey, setNewColorKey] = useState('');
    const [newColorHex, setNewColorHex] = useState(PRESET_SWATCHES[1]);

    const lines = useMemo(() => value.split(/\r?\n/), [value]);

    const summaryByLine = useMemo(() => {
      const map = new Map<number, RowValidationSummary>();
      for (const summary of validation.rowSummaries) {
        map.set(summary.lineNumber, summary);
      }
      return map;
    }, [validation.rowSummaries]);

    const errorLines = useMemo(() => {
      const set = new Set<number>();
      for (const d of validation.diagnostics) {
        if (d.severity === 'error') set.add(d.lineNumber);
      }
      return set;
    }, [validation.diagnostics]);

    const warningLines = useMemo(() => {
      const set = new Set<number>();
      for (const d of validation.diagnostics) {
        if (d.severity === 'warning') set.add(d.lineNumber);
      }
      return set;
    }, [validation.diagnostics]);

    const emitActiveLineFromTextarea = (el: HTMLTextAreaElement) => {
      if (!onActiveLineChange) return;
      const pos = el.selectionStart ?? 0;
      const lineNumber = el.value.slice(0, pos).split(/\r?\n/).length;
      onActiveLineChange(lineNumber);
    };

    const applyTextEdit = (
      nextValue: string,
      caretStart: number,
      caretEnd: number = caretStart
    ) => {
      onChange(nextValue);
      if (onActiveLineChange) {
        onActiveLineChange(nextValue.slice(0, caretStart).split(/\r?\n/).length);
      }
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(caretStart, caretEnd);
      });
    };

    useImperativeHandle(ref, () => ({
      insertSnippet(snippet: string, cursorBackOffset = 0) {
        const el = textareaRef.current;
        const start = el ? el.selectionStart : value.length;
        const end = el ? el.selectionEnd : value.length;
        const next = value.slice(0, start) + snippet + value.slice(end);
        const caret = start + snippet.length - cursorBackOffset;
        applyTextEdit(next, caret);
      },
      wrapSelection(prefix: string, suffix: string) {
        const el = textareaRef.current;
        const start = el ? el.selectionStart : value.length;
        const end = el ? el.selectionEnd : value.length;
        const selected = value.slice(start, end);
        const inserted = `${prefix}${selected}${suffix}`;
        const next = value.slice(0, start) + inserted + value.slice(end);
        const caret = selected.length > 0 ? start + inserted.length : start + prefix.length;
        applyTextEdit(next, caret);
      },
      insertNextRow() {
        const highestRow = validation.rowSummaries.reduce(
          (max, r) => Math.max(max, r.rowEnd),
          0
        );
        const nextNum = highestRow + 1;
        const el = textareaRef.current;
        const pos = el ? el.selectionEnd : value.length;
        const before = value.slice(0, pos);
        const after = value.slice(pos);
        const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
        const snippet = `${needsLeadingNewline ? '\n' : ''}R${nextNum}: `;
        const next = before + snippet + after;
        applyTextEdit(next, before.length + snippet.length);
      },
      jumpToLine(lineNumber: number) {
        const el = textareaRef.current;
        if (!el) return;
        const allLines = value.split(/\r?\n/);
        const clamped = Math.max(1, Math.min(lineNumber, allLines.length));
        let start = 0;
        for (let i = 0; i < clamped - 1; i += 1) {
          start += allLines[i].length + 1;
        }
        const end = start + allLines[clamped - 1].length;
        el.focus();
        el.setSelectionRange(start, end);
        onActiveLineChange?.(clamped);
        const lineHeightPx = 24;
        el.scrollTop = Math.max(0, (clamped - 2) * lineHeightPx);
      },
    }));

    const handleEditorScroll = (e: UIEvent<HTMLTextAreaElement>) => {
      const top = e.currentTarget.scrollTop;
      if (gutterRef.current) gutterRef.current.scrollTop = top;
      if (statusGutterRef.current) statusGutterRef.current.scrollTop = top;
    };

    const openAddColor = () => {
      setNewColorKey(getNextPaletteKey(yarnPalette));
      setNewColorHex(
        PRESET_SWATCHES[Object.keys(yarnPalette).length % PRESET_SWATCHES.length]
      );
      setColorDialogOpen(true);
    };

    const handleSaveColor = () => {
      const cleanedKey = newColorKey.trim().replace(/[^A-Za-z0-9_-]/g, '');
      if (!cleanedKey) return;
      onAddPaletteColor(cleanedKey, newColorHex);
      setColorDialogOpen(false);
    };

    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          minHeight: 0,
          bgcolor: 'background.paper',
        }}
      >
        {/* Compact toolbar */}
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 1.25,
            py: 0.75,
            borderBottom: 1,
            borderColor: 'divider',
            alignItems: 'center',
            justifyContent: 'space-between',
            overflowX: 'auto',
            flexShrink: 0,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={terminology}
              onChange={(_e, next: Terminology | null) => {
                if (next) onTerminologyChange(next);
              }}
              aria-label="Terminology toggle"
            >
              <ToggleButton value="US" sx={{ py: 0.25, px: 1.25, minHeight: 32 }}>
                US
              </ToggleButton>
              <ToggleButton value="UK" sx={{ py: 0.25, px: 1.25, minHeight: 32 }}>
                UK
              </ToggleButton>
            </ToggleButtonGroup>

            <Button
              size="small"
              variant="outlined"
              startIcon={<AutoAwesomeIcon fontSize="small" />}
              onClick={(e) => setTemplateAnchor(e.currentTarget)}
              sx={{ minHeight: 32, py: 0.25, px: 1.25, whiteSpace: 'nowrap' }}
            >
              Templates
            </Button>

            <Menu
              anchorEl={templateAnchor}
              open={Boolean(templateAnchor)}
              onClose={() => setTemplateAnchor(null)}
            >
              {TEMPLATES[terminology].map((tpl) => (
                <MenuItem
                  key={tpl.name}
                  onClick={() => {
                    onApplyTemplate(tpl.text);
                    setTemplateAnchor(null);
                  }}
                >
                  {tpl.name}
                </MenuItem>
              ))}
            </Menu>
          </Stack>

          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
            {Object.entries(yarnPalette).map(([key, hex]) => (
              <Tooltip key={key} title={`Yarn ${key} (${hex}) — tap to insert [${key}]`}>
                <Box
                  component="button"
                  type="button"
                  onMouseDown={(e: React.MouseEvent) => e.preventDefault()}
                  onClick={() => {
                    const el = textareaRef.current;
                    const start = el ? el.selectionStart : value.length;
                    const end = el ? el.selectionEnd : value.length;
                    const snippet = `[${key}] `;
                    applyTextEdit(
                      value.slice(0, start) + snippet + value.slice(end),
                      start + snippet.length
                    );
                  }}
                  aria-label={`Yarn color ${key}`}
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    bgcolor: hex,
                    border: '1px solid rgba(0,0,0,0.22)',
                    cursor: 'pointer',
                    p: 0,
                  }}
                />
              </Tooltip>
            ))}

            <Tooltip title="Add yarn color">
              <IconButton
                size="small"
                aria-label="Add yarn color"
                onClick={openAddColor}
                sx={{ minWidth: 32, minHeight: 32 }}
              >
                <AddIcon fontSize="small" />
              </IconButton>
            </Tooltip>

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
              color={saveStatus === 'saved' ? 'default' : 'primary'}
              variant="outlined"
              sx={{ height: 24, fontSize: '0.7rem' }}
            />
          </Stack>
        </Stack>

        {/* Line-numbered editor with stitch-count gutter */}
        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            flexGrow: 1,
            minHeight: 0,
            overflow: 'hidden',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
            fontSize: '0.9rem',
            lineHeight: '24px',
          }}
        >
          {/* Left line numbers */}
          <Box
            ref={gutterRef}
            aria-hidden="true"
            sx={{
              width: 34,
              flexShrink: 0,
              overflow: 'hidden',
              py: 1,
              pr: 0.75,
              textAlign: 'right',
              userSelect: 'none',
              borderRight: 1,
              borderColor: 'divider',
              color: 'text.secondary',
              bgcolor: 'action.hover',
            }}
          >
            {lines.map((_, idx) => {
              const ln = idx + 1;
              const isErr = errorLines.has(ln);
              const isWarn = !isErr && warningLines.has(ln);
              const isActive = !isErr && !isWarn && activeLine === ln;
              return (
                <Box
                  key={ln}
                  sx={{
                    height: '24px',
                    fontSize: '0.75rem',
                    lineHeight: '24px',
                    color: isErr
                      ? 'error.main'
                      : isWarn
                        ? 'warning.main'
                        : isActive
                          ? '#22C55E'
                          : 'text.secondary',
                    fontWeight: isErr || isWarn || isActive ? 700 : 400,
                    borderLeft: isActive ? '2px solid #22C55E' : '2px solid transparent',
                  }}
                >
                  {ln}
                </Box>
              );
            })}
          </Box>

          {/* Main native textarea for fast mobile keyboard handling */}
          <Box
            component="textarea"
            ref={textareaRef}
            value={value}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
              onChange(e.target.value);
              emitActiveLineFromTextarea(e.currentTarget);
            }}
            onClick={(e: React.MouseEvent<HTMLTextAreaElement>) =>
              emitActiveLineFromTextarea(e.currentTarget)
            }
            onKeyUp={(e: React.KeyboardEvent<HTMLTextAreaElement>) =>
              emitActiveLineFromTextarea(e.currentTarget)
            }
            onSelect={(e: React.SyntheticEvent<HTMLTextAreaElement>) =>
              emitActiveLineFromTextarea(e.currentTarget)
            }
            onFocus={(e: React.FocusEvent<HTMLTextAreaElement>) =>
              emitActiveLineFromTextarea(e.currentTarget)
            }
            onScroll={handleEditorScroll}
            placeholder={
              terminology === 'US'
                ? 'R1: mr 6 sc\nR2: 6 inc\nR3: (sc, inc) x6'
                : 'R1: mr 6 dc\nR2: 6 inc\nR3: (dc, inc) x6'
            }
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            aria-label="Crochet pattern editor"
            sx={{
              flexGrow: 1,
              width: '100%',
              minWidth: 0,
              height: '100%',
              resize: 'none',
              border: 0,
              outline: 'none',
              p: 1,
              bgcolor: 'transparent',
              color: 'text.primary',
              fontFamily: 'inherit',
              fontSize: 'inherit',
              lineHeight: '24px',
              whiteSpace: 'pre',
              overflowX: 'auto',
              overflowY: 'auto',
            }}
          />

          {/* Right per-line stitch count status gutter */}
          <Box
            ref={statusGutterRef}
            aria-hidden="true"
            sx={{
              width: 54,
              flexShrink: 0,
              overflow: 'hidden',
              py: 1,
              px: 0.75,
              textAlign: 'right',
              userSelect: 'none',
              borderLeft: 1,
              borderColor: 'divider',
              bgcolor: 'action.hover',
            }}
          >
            {lines.map((_, idx) => {
              const ln = idx + 1;
              const summary = summaryByLine.get(ln);
              const isErr = errorLines.has(ln);
              const isWarn = !isErr && warningLines.has(ln);
              const text = summary
                ? `${summary.produced}${isErr ? '!' : isWarn ? '?' : ''}`
                : isErr
                  ? '!'
                  : '';
              return (
                <Box
                  key={ln}
                  sx={{
                    height: '24px',
                    fontSize: '0.72rem',
                    lineHeight: '24px',
                    fontWeight: summary || isErr ? 600 : 400,
                    color: isErr
                      ? 'error.main'
                      : isWarn
                        ? 'warning.main'
                        : 'text.secondary',
                  }}
                >
                  {text}
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Add Yarn Color Dialog */}
        <Dialog
          open={colorDialogOpen}
          onClose={() => setColorDialogOpen(false)}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>Add Yarn Color</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Color Tag Key"
                placeholder="e.g. B"
                value={newColorKey}
                onChange={(e) => setNewColorKey(e.target.value)}
                helperText="Use [B] in your pattern to switch to this yarn."
                fullWidth
              />
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Color Swatch
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {PRESET_SWATCHES.map((hex) => (
                    <Box
                      key={hex}
                      component="button"
                      type="button"
                      aria-label={`Select color ${hex}`}
                      onClick={() => setNewColorHex(hex)}
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        bgcolor: hex,
                        cursor: 'pointer',
                        border:
                          hex === newColorHex ? '3px solid' : '1px solid rgba(0,0,0,0.2)',
                        borderColor: hex === newColorHex ? 'text.primary' : undefined,
                        p: 0,
                      }}
                    />
                  ))}
                </Stack>
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setColorDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveColor}>
              Add Color
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }
);
