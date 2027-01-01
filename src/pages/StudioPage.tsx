import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  storageRepository,
  type Pattern,
  type Progress,
  type Project,
  type Terminology,
} from '../db';
import {
  analyzePattern,
  buildStitchGraph,
  buildTrackerRows,
  computeStitchIndexFromChecklist,
  solveStitchGraph,
  syncChecklistToStitchIndex,
  type TrackerRepeatStep,
} from '../engine';
import { useThemeMode } from '../context/ThemeModeContext';
import {
  PatternEditor,
  type PatternEditorHandle,
  type SaveStatus,
} from '../components/editor/PatternEditor';
import { StitchShortcutBar } from '../components/editor/StitchShortcutBar';
import { ValidationBanner } from '../components/editor/ValidationBanner';
import { CrochetModeBar } from '../components/tracker/CrochetModeBar';
import { ProgressControls } from '../components/tracker/ProgressControls';
import { RepeatChecklist } from '../components/tracker/RepeatChecklist';
import type { SceneHighlight } from '../components/viewer3d/StitchInstances';

const CrochetScene = lazy(() => import('../components/viewer3d/CrochetScene'));

type SheetMode = 'canvas' | 'split' | 'editor';
type SheetTab = 'editor' | 'tracker';

export function StudioPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { mode } = useThemeMode();
  const editorRef = useRef<PatternEditorHandle | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sourceText, setSourceText] = useState('');
  const [terminology, setTerminology] = useState<Terminology>('US');
  const [yarnPalette, setYarnPalette] = useState<Record<string, string>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  // Active editor line (for green 3D highlight & gutter indicator)
  const [activeEditorLine, setActiveEditorLine] = useState<number | null>(null);

  // Tracker state
  const [currentRowIndex, setCurrentRowIndex] = useState(0);
  const [currentStitchIndex, setCurrentStitchIndex] = useState(0);
  const [completedRepeats, setCompletedRepeats] = useState<Record<string, boolean>>({});
  const [trackerNotes, setTrackerNotes] = useState('');
  const [progressSaveStatus, setProgressSaveStatus] = useState<SaveStatus>('saved');

  const [sheetMode, setSheetMode] = useState<SheetMode>('split');
  const [sheetTab, setSheetTab] = useState<SheetTab>('editor');

  const patternRef = useRef<Pattern | null>(null);
  const progressRef = useRef<Progress | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const progressSaveTimerRef = useRef<number | null>(null);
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

        let existingProgress = await storageRepository.getProgress(primaryPattern.id);
        if (!existingProgress) {
          const now = new Date().toISOString();
          existingProgress = await storageRepository.saveProgress({
            id: crypto.randomUUID(),
            projectId: foundProject.id,
            patternId: primaryPattern.id,
            currentRowIndex: 0,
            currentStitchIndex: 0,
            completedRepeats: {},
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            version: 1,
          });
        }

        if (!active) return;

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

        progressRef.current = existingProgress;
        setCurrentRowIndex(existingProgress.currentRowIndex);
        setCurrentStitchIndex(existingProgress.currentStitchIndex);
        setCompletedRepeats(existingProgress.completedRepeats ?? {});
        setTrackerNotes(existingProgress.notes ?? '');
        setProgressSaveStatus('saved');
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
      if (progressSaveTimerRef.current !== null) {
        window.clearTimeout(progressSaveTimerRef.current);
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

  const flushProgressSave = useCallback(
    async (
      nextRowIndex: number,
      nextStitchIndex: number,
      nextCompletedRepeats: Record<string, boolean>,
      nextNotes: string
    ) => {
      const current = progressRef.current;
      if (!current) return;
      setProgressSaveStatus('saving');
      try {
        const saved = await storageRepository.saveProgress({
          ...current,
          currentRowIndex: nextRowIndex,
          currentStitchIndex: nextStitchIndex,
          completedRepeats: nextCompletedRepeats,
          notes: nextNotes || undefined,
        });
        progressRef.current = saved;
        setProgressSaveStatus('saved');
      } catch {
        setProgressSaveStatus('unsaved');
      }
    },
    []
  );

  const scheduleProgressSave = useCallback(
    (
      nextRowIndex: number,
      nextStitchIndex: number,
      nextCompletedRepeats: Record<string, boolean>,
      nextNotes: string
    ) => {
      setProgressSaveStatus('unsaved');
      if (progressSaveTimerRef.current !== null) {
        window.clearTimeout(progressSaveTimerRef.current);
      }
      progressSaveTimerRef.current = window.setTimeout(() => {
        progressSaveTimerRef.current = null;
        void flushProgressSave(
          nextRowIndex,
          nextStitchIndex,
          nextCompletedRepeats,
          nextNotes
        );
      }, 300);
    },
    [flushProgressSave]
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

  const handleApplyTemplate = (
    templateText: string,
    palette?: Record<string, string>
  ) => {
    setSourceText(templateText);
    const nextPalette = palette
      ? { ...yarnPalette, ...palette }
      : templateText.includes('[B]') && !('B' in yarnPalette)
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

  const graph = useMemo(() => buildStitchGraph(parsed), [parsed]);
  const solved = useMemo(() => solveStitchGraph(graph), [graph]);
  const trackerRows = useMemo(() => buildTrackerRows(parsed), [parsed]);

  const errorLines = useMemo(() => {
    const set = new Set<number>();
    for (const d of validation.diagnostics) {
      if (d.severity === 'error') set.add(d.lineNumber);
    }
    return set;
  }, [validation.diagnostics]);

  // Merge @color declarations from pattern text into visual preview palette
  const effectivePalette = useMemo(
    () => ({ ...yarnPalette, ...parsed.paletteDeclarations }),
    [yarnPalette, parsed.paletteDeclarations]
  );

  // Safely clamp tracker indices whenever pattern rows change
  const maxRowIdx = Math.max(0, trackerRows.length - 1);
  const clampedRowIndex =
    trackerRows.length === 0 ? 0 : Math.min(currentRowIndex, maxRowIdx);
  const activeTrackerRow = trackerRows[clampedRowIndex] ?? null;
  const clampedStitchIndex = activeTrackerRow
    ? Math.max(0, Math.min(currentStitchIndex, activeTrackerRow.totalStitches))
    : 0;

  const totalStitchesAll = useMemo(
    () => trackerRows.reduce((sum, r) => sum + r.totalStitches, 0),
    [trackerRows]
  );

  const completedStitchesTotal = useMemo(() => {
    if (trackerRows.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < clampedRowIndex; i += 1) {
      sum += trackerRows[i].totalStitches;
    }
    sum += clampedStitchIndex;
    return Math.min(sum, totalStitchesAll);
  }, [trackerRows, clampedRowIndex, clampedStitchIndex, totalStitchesAll]);

  const isProjectComplete =
    trackerRows.length > 0 &&
    clampedRowIndex === trackerRows.length - 1 &&
    clampedStitchIndex >= (activeTrackerRow?.totalStitches ?? 0);

  const sceneHighlight = useMemo<SceneHighlight>(() => {
    if (sheetTab === 'tracker' && activeTrackerRow) {
      return {
        mode: 'tracker',
        trackerRowIndex: clampedRowIndex,
        trackerStitchIndex: clampedStitchIndex,
      };
    }
    return {
      mode: 'editor',
      activeSourceLine: activeEditorLine,
    };
  }, [
    sheetTab,
    activeTrackerRow,
    clampedRowIndex,
    clampedStitchIndex,
    activeEditorLine,
  ]);

  const updateProgressState = (
    nextRowIdx: number,
    nextStitchIdx: number,
    nextCompleted: Record<string, boolean>,
    nextNotes: string = trackerNotes
  ) => {
    setCurrentRowIndex(nextRowIdx);
    setCurrentStitchIndex(nextStitchIdx);
    setCompletedRepeats(nextCompleted);
    setTrackerNotes(nextNotes);
    scheduleProgressSave(nextRowIdx, nextStitchIdx, nextCompleted, nextNotes);
  };

  const handleIncStitch = () => {
    if (!activeTrackerRow) return;
    if (clampedStitchIndex + 1 < activeTrackerRow.totalStitches) {
      const nextStitch = clampedStitchIndex + 1;
      const nextCompleted = syncChecklistToStitchIndex(
        activeTrackerRow,
        nextStitch,
        completedRepeats
      );
      updateProgressState(clampedRowIndex, nextStitch, nextCompleted);
    } else if (clampedRowIndex + 1 < trackerRows.length) {
      // Finish current row checklist & auto-advance to next round
      const nextCompleted = syncChecklistToStitchIndex(
        activeTrackerRow,
        activeTrackerRow.totalStitches,
        completedRepeats
      );
      updateProgressState(clampedRowIndex + 1, 0, nextCompleted);
    } else {
      // Mark final stitch complete
      const nextCompleted = syncChecklistToStitchIndex(
        activeTrackerRow,
        activeTrackerRow.totalStitches,
        completedRepeats
      );
      updateProgressState(clampedRowIndex, activeTrackerRow.totalStitches, nextCompleted);
    }
  };

  const handleDecStitch = () => {
    if (!activeTrackerRow) return;
    if (clampedStitchIndex > 0) {
      const nextStitch = clampedStitchIndex - 1;
      const nextCompleted = syncChecklistToStitchIndex(
        activeTrackerRow,
        nextStitch,
        completedRepeats
      );
      updateProgressState(clampedRowIndex, nextStitch, nextCompleted);
    } else if (clampedRowIndex > 0) {
      const prevRow = trackerRows[clampedRowIndex - 1];
      const nextStitch = Math.max(0, prevRow.totalStitches - 1);
      const nextCompleted = syncChecklistToStitchIndex(
        prevRow,
        nextStitch,
        completedRepeats
      );
      updateProgressState(clampedRowIndex - 1, nextStitch, nextCompleted);
    }
  };

  const handlePrevRow = () => {
    if (clampedRowIndex <= 0) return;
    const prevRowIdx = clampedRowIndex - 1;
    const prevRow = trackerRows[prevRowIdx];
    const nextStitch = computeStitchIndexFromChecklist(prevRow, completedRepeats);
    updateProgressState(prevRowIdx, nextStitch, completedRepeats);
  };

  const handleNextRow = () => {
    if (!activeTrackerRow || clampedRowIndex + 1 >= trackerRows.length) return;
    const nextCompleted = syncChecklistToStitchIndex(
      activeTrackerRow,
      activeTrackerRow.totalStitches,
      completedRepeats
    );
    const nextRowIdx = clampedRowIndex + 1;
    const nextRow = trackerRows[nextRowIdx];
    const nextStitch = computeStitchIndexFromChecklist(nextRow, nextCompleted);
    updateProgressState(nextRowIdx, nextStitch, nextCompleted);
  };

  const handleToggleStep = (step: TrackerRepeatStep) => {
    if (!activeTrackerRow) return;
    const nextCompleted = { ...completedRepeats };
    if (nextCompleted[step.key]) {
      delete nextCompleted[step.key];
    } else {
      nextCompleted[step.key] = true;
    }
    const nextStitch = computeStitchIndexFromChecklist(activeTrackerRow, nextCompleted);
    updateProgressState(clampedRowIndex, nextStitch, nextCompleted);
  };

  const handleResetRow = () => {
    if (!activeTrackerRow) return;
    const nextCompleted = syncChecklistToStitchIndex(
      activeTrackerRow,
      0,
      completedRepeats
    );
    updateProgressState(clampedRowIndex, 0, nextCompleted);
  };

  const handleResetProject = () => {
    updateProgressState(0, 0, {}, trackerNotes);
  };

  const handleNotesChange = (nextNotes: string) => {
    setTrackerNotes(nextNotes);
    scheduleProgressSave(
      clampedRowIndex,
      clampedStitchIndex,
      completedRepeats,
      nextNotes
    );
  };

  const handleJumpToLine = (lineNumber: number) => {
    if (sheetMode === 'canvas') setSheetMode('split');
    setSheetTab('editor');
    setActiveEditorLine(lineNumber);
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
    sheetMode === 'canvas' ? '78%' : sheetMode === 'editor' ? '22%' : '52%';
  const sheetHeight =
    sheetMode === 'canvas' ? '22%' : sheetMode === 'editor' ? '78%' : '48%';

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
      {/* Top Interactive 3D Canvas Pane */}
      <Box
        sx={{
          position: 'relative',
          height: { xs: canvasHeight, md: '52%' },
          minHeight: 120,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: mode === 'dark' ? '#1A1715' : '#F4EFE6',
          borderBottom: 1,
          borderColor: 'divider',
          transition: 'height 180ms ease',
          overflow: 'hidden',
        }}
      >
        <Suspense
          fallback={
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '100%',
              }}
            >
              <CircularProgress size={32} />
            </Box>
          }
        >
          <CrochetScene
            graph={graph}
            solved={solved}
            yarnPalette={effectivePalette}
            defaultColor={project.defaultColor}
            errorLines={errorLines}
            darkMode={mode === 'dark'}
            highlight={sceneHighlight}
          />
        </Suspense>

        {/* Floating Studio Header Overlay */}
        <Stack
          direction="row"
          spacing={1}
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            px: 1,
            py: 0.5,
            alignItems: 'center',
            justifyContent: 'space-between',
            pointerEvents: 'none',
          }}
        >
          <Stack
            direction="row"
            spacing={0.5}
            sx={{
              alignItems: 'center',
              minWidth: 0,
              pointerEvents: 'auto',
              bgcolor: 'background.paper',
              opacity: 0.92,
              borderRadius: 3,
              pr: 1,
              border: 1,
              borderColor: 'divider',
            }}
          >
            <Tooltip title="Back to Projects">
              <IconButton
                component={RouterLink}
                to="/"
                size="small"
                aria-label="Back to Projects"
                sx={{ minWidth: 38, minHeight: 38 }}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Box
              sx={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                bgcolor: project.defaultColor,
                border: '1px solid rgba(0,0,0,0.2)',
                flexShrink: 0,
              }}
            />
            <Typography
              variant="subtitle2"
              noWrap
              sx={{ fontWeight: 700, maxWidth: { xs: 140, sm: 260 } }}
            >
              {project.name}
            </Typography>
            <Chip
              size="small"
              label={`v${pattern.version}`}
              variant="outlined"
              sx={{ height: 20, fontSize: '0.68rem', flexShrink: 0 }}
            />
          </Stack>

          <Stack
            direction="row"
            spacing={0.25}
            sx={{
              display: { xs: 'flex', md: 'none' },
              flexShrink: 0,
              pointerEvents: 'auto',
              bgcolor: 'background.paper',
              opacity: 0.92,
              borderRadius: 3,
              border: 1,
              borderColor: 'divider',
            }}
          >
            <Tooltip title="Expand 3D preview">
              <IconButton
                size="small"
                aria-label="Expand 3D preview"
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
      </Box>

      {/* Bottom Collapsible Sheet */}
      <Box
        sx={{
          height: { xs: sheetHeight, md: '48%' },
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

        {sheetTab === 'editor' ? (
          <>
            <ValidationBanner validation={validation} onJumpToLine={handleJumpToLine} />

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
              activeLine={activeEditorLine}
              onActiveLineChange={setActiveEditorLine}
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
        ) : activeTrackerRow ? (
          <>
            <CrochetModeBar
              row={activeTrackerRow}
              rowIndex={clampedRowIndex}
              totalRows={trackerRows.length}
              stitchIndex={clampedStitchIndex}
              completedStitchesTotal={completedStitchesTotal}
              totalStitchesAll={totalStitchesAll}
              yarnPalette={effectivePalette}
              defaultColor={project.defaultColor}
              saveStatus={progressSaveStatus}
              isProjectComplete={isProjectComplete}
              onEditLine={handleJumpToLine}
            />

            <RepeatChecklist
              row={activeTrackerRow}
              completedRepeats={completedRepeats}
              yarnPalette={effectivePalette}
              defaultColor={project.defaultColor}
              notes={trackerNotes}
              onToggleStep={handleToggleStep}
              onNotesChange={handleNotesChange}
            />

            <ProgressControls
              canPrevRow={clampedRowIndex > 0}
              canNextRow={clampedRowIndex + 1 < trackerRows.length}
              canDecStitch={clampedStitchIndex > 0 || clampedRowIndex > 0}
              isProjectComplete={isProjectComplete}
              onPrevRow={handlePrevRow}
              onNextRow={handleNextRow}
              onDecStitch={handleDecStitch}
              onIncStitch={handleIncStitch}
              onResetRow={handleResetRow}
              onResetProject={handleResetProject}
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
              No rounds to track yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
              Write a crochet pattern or pick a template in the Editor tab first, then
              switch back here to track your stitches live in 3D.
            </Typography>
            <Button variant="outlined" onClick={() => setSheetTab('editor')}>
              Open Editor
            </Button>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
