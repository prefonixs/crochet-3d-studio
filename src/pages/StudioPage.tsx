import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ChecklistIcon from '@mui/icons-material/Checklist';
import CodeIcon from '@mui/icons-material/Code';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import ViewAgendaOutlinedIcon from '@mui/icons-material/ViewAgendaOutlined';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import {
  storageRepository,
  type Pattern,
  type Project,
  type Terminology,
} from '../db';
import { analyzePattern, type ValidationResult } from '../engine';
import {
  PatternEditor,
  type PatternEditorHandle,
  type SaveStatus,
} from '../components/editor/PatternEditor';
import { StitchShortcutBar } from '../components/editor/StitchShortcutBar';
import { ValidationBanner } from '../components/editor/ValidationBanner';

type SheetMode = 'canvas' | 'split' | 'editor';
type SheetTab = 'editor' | 'tracker';

function resolveColor(
  colorKey: string,
  yarnPalette: Record<string, string>,
  fallback: string
): string {
  if (colorKey.startsWith('#')) return colorKey;
  return yarnPalette[colorKey] ?? fallback;
}

function RoundProfilePreview({
  validation,
  yarnPalette,
  defaultColor,
}: {
  validation: ValidationResult;
  yarnPalette: Record<string, string>;
  defaultColor: string;
}) {
  const expandedRounds = useMemo(() => {
    const out: { label: string; stitches: number; color: string; status: string }[] = [];
    for (const r of validation.rowSummaries) {
      const count = Math.max(1, r.rowEnd - r.rowStart + 1);
      const primaryColor = resolveColor(
        r.colorsUsed[0] ?? 'A',
        yarnPalette,
        defaultColor
      );
      for (let k = 0; k < count; k += 1) {
        out.push({
          label: count > 1 ? `R${r.rowStart + k}` : r.label,
          stitches: r.produced,
          color: primaryColor,
          status: r.status,
        });
      }
    }
    return out;
  }, [validation.rowSummaries, yarnPalette, defaultColor]);

  if (expandedRounds.length === 0) {
    return (
      <Stack
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'center', height: '100%', px: 2 }}
      >
        <ViewInArIcon sx={{ fontSize: 44, color: 'primary.main', opacity: 0.7 }} />
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          Write crochet shorthand below or pick a template to see your live round profile.
        </Typography>
        <Chip
          size="small"
          label="Interactive 3D Mesh arrives in Phase 3"
          variant="outlined"
        />
      </Stack>
    );
  }

  const maxStitches = Math.max(1, validation.totals.maxRowStitches);
  const svgWidth = 280;
  const svgHeight = 160;
  const topPad = 14;
  const bottomPad = 14;
  const usableHeight = svgHeight - topPad - bottomPad;
  const step = Math.min(20, usableHeight / Math.max(1, expandedRounds.length));
  const barHeight = Math.max(4, step * 0.74);
  const startY = svgHeight - bottomPad - step * expandedRounds.length;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        width: '100%',
        px: 2,
        gap: 1,
      }}
    >
      <Box
        component="svg"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        aria-label="Live crochet round silhouette preview"
        sx={{
          width: '100%',
          maxWidth: 320,
          maxHeight: '72%',
          overflow: 'visible',
        }}
      >
        {/* Center vertical axis guide */}
        <line
          x1={svgWidth / 2}
          y1={topPad - 4}
          x2={svgWidth / 2}
          y2={svgHeight - bottomPad + 4}
          stroke="currentColor"
          strokeOpacity={0.12}
          strokeDasharray="3 3"
        />

        {expandedRounds.map((round, index) => {
          const widthRatio = Math.max(0.14, round.stitches / maxStitches);
          const barWidth = widthRatio * 200;
          const x = (svgWidth - barWidth) / 2;
          const y = startY + (expandedRounds.length - 1 - index) * step;
          const strokeColor =
            round.status === 'error'
              ? '#d32f2f'
              : round.status === 'warning'
                ? '#ed6c02'
                : 'rgba(0,0,0,0.18)';

          return (
            <g key={`${round.label}-${index}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={barHeight / 2}
                fill={round.color}
                fillOpacity={round.status === 'error' ? 0.55 : 0.9}
                stroke={strokeColor}
                strokeWidth={round.status === 'ok' ? 1 : 2}
              />
            </g>
          );
        })}
      </Box>

      <Stack
        direction="row"
        spacing={0.75}
        useFlexGap
        sx={{ flexWrap: 'wrap', justifyContent: 'center' }}
      >
        <Chip size="small" label={`${expandedRounds.length} rounds`} />
        <Chip size="small" label={`${validation.totals.stitches} sts`} variant="outlined" />
        <Chip size="small" label={`max ${maxStitches}`} variant="outlined" />
        <Chip
          size="small"
          icon={<ViewInArIcon />}
          label="3D Mesh · Phase 3"
          color="primary"
          variant="outlined"
        />
      </Stack>
    </Box>
  );
}

export function StudioPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const editorRef = useRef<PatternEditorHandle | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sourceText, setSourceText] = useState('');
  const [terminology, setTerminology] = useState<Terminology>('US');
  const [yarnPalette, setYarnPalette] = useState<Record<string, string>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  const [sheetMode, setSheetMode] = useState<SheetMode>('split');
  const [sheetTab, setSheetTab] = useState<SheetTab>('editor');

  const patternRef = useRef<Pattern | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    patternRef.current = pattern;
  }, [pattern]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!projectId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const [foundProject, patterns] = await Promise.all([
          storageRepository.getProject(projectId),
          storageRepository.listPatterns(projectId),
        ]);
        if (!active) return;

        if (!foundProject) {
          setProject(null);
          setPattern(null);
          return;
        }

        let primaryPattern = patterns[0] ?? null;
        if (!primaryPattern) {
          const now = new Date().toISOString();
          primaryPattern = await storageRepository.savePattern({
            id: crypto.randomUUID(),
            projectId: foundProject.id,
            partName: 'Main',
            sourceText: '',
            yarnPalette: { A: foundProject.defaultColor },
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            version: 1,
          });
        }

        setProject(foundProject);
        setPattern(primaryPattern);
        patternRef.current = primaryPattern;
        setTerminology(foundProject.terminology);
        setSourceText(primaryPattern.sourceText);
        setYarnPalette(
          Object.keys(primaryPattern.yarnPalette).length > 0
            ? primaryPattern.yarnPalette
            : { A: foundProject.defaultColor }
        );
        dirtyRef.current = false;
        setSaveStatus('saved');
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load studio project.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [projectId]);

  const flushPatternSave = useCallback(
    async (nextText: string, nextPalette: Record<string, string>) => {
      const current = patternRef.current;
      if (!current) return;
      setSaveStatus('saving');
      try {
        const saved = await storageRepository.savePattern({
          ...current,
          sourceText: nextText,
          yarnPalette: nextPalette,
        });
        patternRef.current = saved;
        setPattern(saved);
        dirtyRef.current = false;
        setSaveStatus('saved');
      } catch {
        setSaveStatus('unsaved');
      }
    },
    []
  );

  const scheduleSave = useCallback(
    (nextText: string, nextPalette: Record<string, string>) => {
      dirtyRef.current = true;
      setSaveStatus('unsaved');
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPatternSave(nextText, nextPalette);
      }, 500);
    },
    [flushPatternSave]
  );

  const handleSourceChange = (next: string) => {
    setSourceText(next);
    scheduleSave(next, yarnPalette);
  };

  const handleAddPaletteColor = (key: string, hex: string) => {
    const nextPalette = { ...yarnPalette, [key]: hex };
    setYarnPalette(nextPalette);
    scheduleSave(sourceText, nextPalette);
  };

  const handleTerminologyChange = async (next: Terminology) => {
    setTerminology(next);
    if (!project) return;
    try {
      const updated = await storageRepository.updateProject(project.id, {
        terminology: next,
      });
      setProject(updated);
    } catch {
      // Keep local selection responsive even if write fails
    }
  };

  const handleApplyTemplate = (templateText: string) => {
    setSourceText(templateText);
    const nextPalette =
      templateText.includes('[B]') && !('B' in yarnPalette)
        ? { ...yarnPalette, B: '#4E7A66' }
        : yarnPalette;
    if (nextPalette !== yarnPalette) {
      setYarnPalette(nextPalette);
    }
    scheduleSave(templateText, nextPalette);
  };

  const { parsed, validation } = useMemo(
    () => analyzePattern(sourceText, terminology),
    [sourceText, terminology]
  );

  // Merge @color declarations from pattern text into visual preview palette
  const effectivePalette = useMemo(
    () => ({ ...yarnPalette, ...parsed.paletteDeclarations }),
    [yarnPalette, parsed.paletteDeclarations]
  );

  const handleJumpToLine = (lineNumber: number) => {
    if (sheetMode === 'canvas') setSheetMode('split');
    setSheetTab('editor');
    requestAnimationFrame(() => {
      editorRef.current?.jumpToLine(lineNumber);
    });
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexGrow: 1,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (loadError) {
    return (
      <Stack spacing={2} sx={{ maxWidth: 520, mx: 'auto', p: 3 }}>
        <Alert severity="error">{loadError}</Alert>
        <Button
          component={RouterLink}
          to="/"
          variant="contained"
          startIcon={<ArrowBackIcon />}
          sx={{ alignSelf: 'flex-start' }}
        >
          Back to Projects
        </Button>
      </Stack>
    );
  }

  if (!project || !pattern || project.deletedAt !== null) {
    return (
      <Stack spacing={2} sx={{ maxWidth: 520, mx: 'auto', p: 3 }}>
        <Alert severity="warning">
          {project?.deletedAt
            ? 'This project is currently in Trash. Restore it from Projects before opening the studio.'
            : 'Project not found in local storage.'}
        </Alert>
        <Button
          component={RouterLink}
          to="/"
          variant="contained"
          startIcon={<ArrowBackIcon />}
          sx={{ alignSelf: 'flex-start' }}
        >
          Back to Projects
        </Button>
      </Stack>
    );
  }

  const canvasHeight =
    sheetMode === 'canvas' ? '78%' : sheetMode === 'editor' ? '22%' : '46%';
  const sheetHeight =
    sheetMode === 'canvas' ? '22%' : sheetMode === 'editor' ? '78%' : '54%';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        minHeight: 0,
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Top Preview Pane (Phase 3 3D canvas slot) */}
      <Box
        sx={{
          position: 'relative',
          height: { xs: canvasHeight, md: '44%' },
          minHeight: 110,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
          transition: 'height 180ms ease',
          overflow: 'hidden',
        }}
      >
        {/* Floating Studio Header */}
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 1,
            py: 0.5,
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Tooltip title="Back to Projects">
              <IconButton
                component={RouterLink}
                to="/"
                size="small"
                aria-label="Back to Projects"
                sx={{ minWidth: 40, minHeight: 40 }}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                bgcolor: project.defaultColor,
                border: '1px solid rgba(0,0,0,0.2)',
                flexShrink: 0,
              }}
            />
            <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700 }}>
              {project.name}
            </Typography>
            <Chip
              size="small"
              label={`v${pattern.version}`}
              variant="outlined"
              sx={{ height: 22, fontSize: '0.7rem', flexShrink: 0 }}
            />
          </Stack>

          <Stack
            direction="row"
            spacing={0.25}
            sx={{ display: { xs: 'flex', md: 'none' }, flexShrink: 0 }}
          >
            <Tooltip title="Expand preview">
              <IconButton
                size="small"
                aria-label="Expand preview"
                color={sheetMode === 'canvas' ? 'primary' : 'default'}
                onClick={() => setSheetMode('canvas')}
                sx={{ minWidth: 36, minHeight: 36 }}
              >
                <KeyboardArrowDownIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Split view">
              <IconButton
                size="small"
                aria-label="Split view"
                color={sheetMode === 'split' ? 'primary' : 'default'}
                onClick={() => setSheetMode('split')}
                sx={{ minWidth: 36, minHeight: 36 }}
              >
                <ViewAgendaOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Expand editor">
              <IconButton
                size="small"
                aria-label="Expand editor"
                color={sheetMode === 'editor' ? 'primary' : 'default'}
                onClick={() => setSheetMode('editor')}
                sx={{ minWidth: 36, minHeight: 36 }}
              >
                <KeyboardArrowUpIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}>
          <RoundProfilePreview
            validation={validation}
            yarnPalette={effectivePalette}
            defaultColor={project.defaultColor}
          />
        </Box>
      </Box>

      {/* Bottom Collapsible Sheet */}
      <Box
        sx={{
          height: { xs: sheetHeight, md: '56%' },
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          bgcolor: 'background.paper',
          transition: 'height 180ms ease',
          overflow: 'hidden',
        }}
      >
        <Stack
          direction="row"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            px: 1,
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <Tabs
            value={sheetTab}
            onChange={(_e, next: SheetTab) => {
              setSheetTab(next);
              if (sheetMode === 'canvas') setSheetMode('split');
            }}
            sx={{ minHeight: 40 }}
          >
            <Tab
              value="editor"
              icon={<CodeIcon fontSize="small" />}
              iconPosition="start"
              label="Editor"
              sx={{ minHeight: 40, py: 0.5 }}
            />
            <Tab
              value="tracker"
              icon={<ChecklistIcon fontSize="small" />}
              iconPosition="start"
              label="Tracker"
              sx={{ minHeight: 40, py: 0.5 }}
            />
          </Tabs>

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ pr: 1, display: { xs: 'none', sm: 'block' } }}
          >
            {pattern.partName}
          </Typography>
        </Stack>

        <ValidationBanner validation={validation} onJumpToLine={handleJumpToLine} />

        {sheetTab === 'editor' ? (
          <>
            <PatternEditor
              ref={editorRef}
              value={sourceText}
              onChange={handleSourceChange}
              terminology={terminology}
              onTerminologyChange={(next) => void handleTerminologyChange(next)}
              yarnPalette={yarnPalette}
              onAddPaletteColor={handleAddPaletteColor}
              validation={validation}
              saveStatus={saveStatus}
              onApplyTemplate={handleApplyTemplate}
            />

            <StitchShortcutBar
              terminology={terminology}
              yarnPalette={effectivePalette}
              onInsertSnippet={(snippet, back) =>
                editorRef.current?.insertSnippet(snippet, back)
              }
              onWrapSelection={(prefix, suffix) =>
                editorRef.current?.wrapSelection(prefix, suffix)
              }
              onInsertNextRow={() => editorRef.current?.insertNextRow()}
            />
          </>
        ) : (
          <Stack
            spacing={1.5}
            sx={{
              flexGrow: 1,
              alignItems: 'center',
              justifyContent: 'center',
              px: 3,
              textAlign: 'center',
            }}
          >
            <ChecklistIcon sx={{ fontSize: 42, color: 'text.secondary' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Crochet Tracker Mode (Phase 4)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
              Step-by-step repeat checklists, stitch counter controls, and progress
              highlighting in the 3D view will be added in Phase 4.
            </Typography>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
