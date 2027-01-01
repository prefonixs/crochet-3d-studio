import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Fab from '@mui/material/Fab';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditIcon from '@mui/icons-material/Edit';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import RestoreFromTrashIcon from '@mui/icons-material/RestoreFromTrash';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import SearchIcon from '@mui/icons-material/Search';
import { storageRepository, type Project, type Terminology } from '../db';

interface ProjectsPageProps {
  onOpenBackup: () => void;
  refreshToken: number;
}

const YARN_COLORS = [
  { label: 'Terracotta', hex: '#B85D43' },
  { label: 'Sage', hex: '#4E7A66' },
  { label: 'Oatmeal', hex: '#D9C8AE' },
  { label: 'Mustard', hex: '#C7922E' },
  { label: 'Dusty Rose', hex: '#C2828B' },
  { label: 'Slate Blue', hex: '#52708B' },
  { label: 'Plum', hex: '#6F4E6A' },
  { label: 'Charcoal', hex: '#4A4643' },
];

const SAMPLE_STARTER_US = 'R1: mr 6 sc\nR2: 6 inc\nR3: (sc, inc) x6';
const SAMPLE_STARTER_UK = 'R1: mr 6 dc\nR2: 6 inc\nR3: (dc, inc) x6';

type ProjectTab = 'active' | 'trash';

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ProjectsPage({ onOpenBackup, refreshToken }: ProjectsPageProps) {
  const navigate = useNavigate();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ProjectTab>('active');
  const [search, setSearch] = useState('');

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createTerms, setCreateTerms] = useState<Terminology>('US');
  const [createColor, setCreateColor] = useState(YARN_COLORS[0].hex);
  const [includeSample, setIncludeSample] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Rename dialog state
  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  // Permanent delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  // Snackbar with optional undo for soft-delete
  const [snackbar, setSnackbar] = useState<{
    message: string;
    undoProjectId?: string;
  } | null>(null);

  const loadProjects = useCallback(async () => {
    setError(null);
    try {
      const list = await storageRepository.listProjects({ includeDeleted: true });
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects, refreshToken]);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.deletedAt === null),
    [projects]
  );

  const trashedProjects = useMemo(
    () => projects.filter((p) => p.deletedAt !== null),
    [projects]
  );

  const visibleProjects = useMemo(() => {
    const source = tab === 'active' ? activeProjects : trashedProjects;
    const query = search.trim().toLowerCase();
    if (!query) return source;
    return source.filter((p) => p.name.toLowerCase().includes(query));
  }, [activeProjects, trashedProjects, tab, search]);

  const openCreateDialog = () => {
    setCreateName('');
    setCreateTerms('US');
    setCreateColor(YARN_COLORS[0].hex);
    setIncludeSample(false);
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async () => {
    const trimmed = createName.trim();
    if (!trimmed) {
      setCreateError('Please enter a project name.');
      return;
    }

    setSaving(true);
    setCreateError(null);
    try {
      const initialPatternText = includeSample
        ? createTerms === 'US'
          ? SAMPLE_STARTER_US
          : SAMPLE_STARTER_UK
        : '';
      await storageRepository.createProject({
        name: trimmed,
        terminology: createTerms,
        defaultColor: createColor,
        initialPatternText,
      });
      setCreateOpen(false);
      setTab('active');
      await loadProjects();
      setSnackbar({ message: `Created "${trimmed}".` });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  const openRenameDialog = (project: Project) => {
    setRenameTarget(project);
    setRenameValue(project.name);
    setRenameError(null);
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError('Project name cannot be empty.');
      return;
    }

    setSaving(true);
    setRenameError(null);
    try {
      await storageRepository.renameProject(renameTarget.id, trimmed);
      setRenameTarget(null);
      await loadProjects();
      setSnackbar({ message: `Renamed project to "${trimmed}".` });
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : 'Failed to rename project.');
    } finally {
      setSaving(false);
    }
  };

  const handleSoftDelete = async (project: Project) => {
    try {
      await storageRepository.softDeleteProject(project.id);
      await loadProjects();
      setSnackbar({
        message: `Moved "${project.name}" to Trash.`,
        undoProjectId: project.id,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move project to Trash.');
    }
  };

  const handleRestore = async (projectId: string, projectName?: string) => {
    try {
      await storageRepository.restoreProject(projectId);
      await loadProjects();
      setSnackbar({
        message: projectName ? `Restored "${projectName}".` : 'Project restored.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore project.');
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const name = deleteTarget.name;
      await storageRepository.permanentlyDeleteProject(deleteTarget.id);
      setDeleteTarget(null);
      await loadProjects();
      setSnackbar({ message: `Permanently deleted "${name}".` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={2.5} sx={{ pb: { xs: 9, sm: 2 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' },
        }}
      >
        <Box>
          <Typography variant="h5">Projects</Typography>
          <Typography variant="body2" color="text.secondary">
            Stored offline on this device. Export JSON backups anytime.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<SaveAltIcon />}
            onClick={onOpenBackup}
            sx={{ flex: { xs: 1, sm: 'none' } }}
          >
            Backup
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
            sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
          >
            New Project
          </Button>
        </Stack>
      </Stack>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
        }}
      >
        <Tabs
          value={tab}
          onChange={(_event, next: ProjectTab) => setTab(next)}
          aria-label="Project list tabs"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            minHeight: 44,
          }}
        >
          <Tab value="active" label={`Active (${activeProjects.length})`} />
          <Tab value="trash" label={`Trash (${trashedProjects.length})`} />
        </Tabs>

        <TextField
          size="small"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: { sm: 240 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : visibleProjects.length === 0 ? (
        <Card elevation={0} sx={{ py: 6, px: 3, textAlign: 'center' }}>
          <FolderOpenIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="h6" gutterBottom>
            {search.trim()
              ? 'No matching projects'
              : tab === 'active'
                ? 'No projects yet'
                : 'Trash is empty'}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: tab === 'active' && !search.trim() ? 2.5 : 0 }}
          >
            {search.trim()
              ? 'Try clearing your search filter.'
              : tab === 'active'
                ? 'Create your first crochet project or import a JSON backup.'
                : 'Soft-deleted projects appear here and can be restored anytime.'}
          </Typography>
          {tab === 'active' && !search.trim() && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.25}
              sx={{ justifyContent: 'center' }}
            >
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={openCreateDialog}
              >
                Create Project
              </Button>
              <Button
                variant="outlined"
                startIcon={<SaveAltIcon />}
                onClick={onOpenBackup}
              >
                Import Backup
              </Button>
            </Stack>
          )}
        </Card>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
            },
            gap: 2,
          }}
        >
          {visibleProjects.map((project) =>
            tab === 'active' ? (
              <Card
                key={project.id}
                elevation={0}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                }}
              >
                <CardActionArea
                  onClick={() => navigate(`/studio/${project.id}`)}
                  sx={{ flexGrow: 1, alignItems: 'stretch' }}
                >
                  <CardContent>
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.25 }}>
                      <Box
                        sx={{
                          width: 16,
                          height: 16,
                          borderRadius: '50%',
                          bgcolor: project.defaultColor,
                          border: '1px solid rgba(0,0,0,0.18)',
                          flexShrink: 0,
                        }}
                      />
                      <Typography variant="h6" noWrap sx={{ flexGrow: 1 }}>
                        {project.name}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={0.75} sx={{ mb: 1.25, flexWrap: 'wrap' }}>
                      <Chip label={project.terminology} size="small" color="primary" />
                      <Chip label={`v${project.version}`} size="small" variant="outlined" />
                    </Stack>

                    <Typography variant="caption" color="text.secondary">
                      Updated {formatTimestamp(project.updatedAt)}
                    </Typography>
                  </CardContent>
                </CardActionArea>

                <Divider />

                <CardActions sx={{ justifyContent: 'flex-end', px: 1, py: 0.5 }}>
                  <Tooltip title="Rename project">
                    <IconButton
                      aria-label={`Rename ${project.name}`}
                      onClick={() => openRenameDialog(project)}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Move to Trash">
                    <IconButton
                      aria-label={`Move ${project.name} to Trash`}
                      color="error"
                      onClick={() => void handleSoftDelete(project)}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </CardActions>
              </Card>
            ) : (
              <Card
                key={project.id}
                elevation={0}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  opacity: 0.92,
                }}
              >
                <CardContent sx={{ flexGrow: 1 }}>
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.25 }}>
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        bgcolor: project.defaultColor,
                        border: '1px solid rgba(0,0,0,0.18)',
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="h6" noWrap sx={{ flexGrow: 1 }}>
                      {project.name}
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={0.75} sx={{ mb: 1.25 }}>
                    <Chip label="In Trash" size="small" color="warning" />
                    <Chip label={project.terminology} size="small" variant="outlined" />
                    <Chip label={`v${project.version}`} size="small" variant="outlined" />
                  </Stack>

                  <Typography variant="caption" color="text.secondary">
                    Deleted {formatTimestamp(project.deletedAt ?? project.updatedAt)}
                  </Typography>
                </CardContent>

                <Divider />

                <CardActions sx={{ justifyContent: 'space-between', px: 1.5, py: 1 }}>
                  <Button
                    size="small"
                    startIcon={<RestoreFromTrashIcon />}
                    onClick={() => void handleRestore(project.id, project.name)}
                  >
                    Restore
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    startIcon={<DeleteForeverIcon />}
                    onClick={() => setDeleteTarget(project)}
                  >
                    Delete Forever
                  </Button>
                </CardActions>
              </Card>
            )
          )}
        </Box>
      )}

      {tab === 'active' && (
        <Fab
          color="primary"
          aria-label="New project"
          onClick={openCreateDialog}
          sx={{
            display: { xs: 'inline-flex', sm: 'none' },
            position: 'fixed',
            right: 20,
            bottom: 'calc(20px + env(safe-area-inset-bottom))',
          }}
        >
          <AddIcon />
        </Fab>
      )}

      {/* Create Project Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => !saving && setCreateOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>New Project</DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Project Name"
              placeholder="e.g. Terracotta Coaster"
              value={createName}
              onChange={(e) => {
                setCreateName(e.target.value);
                if (createError) setCreateError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateSubmit();
                }
              }}
              error={Boolean(createError)}
              helperText={createError}
              fullWidth
            />

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Terminology
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                value={createTerms}
                onChange={(_e, next: Terminology | null) => {
                  if (next) setCreateTerms(next);
                }}
                aria-label="Crochet terminology"
              >
                <ToggleButton value="US" sx={{ minHeight: 44 }}>
                  US Terms (sc, dc)
                </ToggleButton>
                <ToggleButton value="UK" sx={{ minHeight: 44 }}>
                  UK Terms (dc, tr)
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Default Yarn Color
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {YARN_COLORS.map((swatch) => {
                  const selected = swatch.hex === createColor;
                  return (
                    <Tooltip key={swatch.hex} title={swatch.label}>
                      <Box
                        component="button"
                        type="button"
                        aria-label={`Select yarn color ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() => setCreateColor(swatch.hex)}
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          bgcolor: swatch.hex,
                          cursor: 'pointer',
                          border: selected ? '3px solid' : '1px solid rgba(0,0,0,0.2)',
                          borderColor: selected ? 'text.primary' : undefined,
                          p: 0,
                          outlineOffset: 2,
                        }}
                      />
                    </Tooltip>
                  );
                })}
              </Stack>
            </Box>

            <FormControlLabel
              control={
                <Switch
                  checked={includeSample}
                  onChange={(e) => setIncludeSample(e.target.checked)}
                />
              }
              label="Include a 3-round starter snippet"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreateOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleCreateSubmit()}
            disabled={saving}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Rename Project Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => !saving && setRenameTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Rename Project</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Project Name"
            value={renameValue}
            onChange={(e) => {
              setRenameValue(e.target.value);
              if (renameError) setRenameError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRenameSubmit();
              }
            }}
            error={Boolean(renameError)}
            helperText={renameError}
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRenameTarget(null)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleRenameSubmit()}
            disabled={saving}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Forever Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !saving && setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Delete Forever?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Permanently deleting{' '}
            <Typography
              component="span"
              variant="body2"
              sx={{ fontWeight: 700, color: 'text.primary' }}
            >
              {deleteTarget?.name}
            </Typography>{' '}
            will also remove its patterns and progress from this device. This cannot be
            undone unless you have a JSON backup.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handlePermanentDelete()}
            disabled={saving}
          >
            Delete Forever
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={4500}
        onClose={() => setSnackbar(null)}
        message={snackbar?.message}
        action={
          snackbar?.undoProjectId ? (
            <Button
              color="secondary"
              size="small"
              onClick={() => {
                const id = snackbar.undoProjectId;
                setSnackbar(null);
                if (id) void handleRestore(id);
              }}
            >
              Undo
            </Button>
          ) : undefined
        }
      />
    </Stack>
  );
}
