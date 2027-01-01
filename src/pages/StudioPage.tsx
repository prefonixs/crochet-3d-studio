import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import { storageRepository, type Project } from '../db';

export function StudioPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [patternCount, setPatternCount] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!projectId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [found, patterns] = await Promise.all([
          storageRepository.getProject(projectId),
          storageRepository.listPatterns(projectId),
        ]);
        if (!active) return;
        setProject(found ?? null);
        setPatternCount(patterns.length);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [projectId]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!project || project.deletedAt !== null) {
    return (
      <Stack spacing={2} sx={{ maxWidth: 520, mx: 'auto', py: 4 }}>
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

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              bgcolor: project.defaultColor,
              border: '1px solid rgba(0,0,0,0.18)',
              flexShrink: 0,
            }}
          />
          <Box>
            <Typography variant="h5">{project.name}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
              <Chip label={`${project.terminology} terms`} size="small" />
              <Chip label={`${patternCount} pattern(s)`} size="small" variant="outlined" />
              <Chip label={`v${project.version}`} size="small" variant="outlined" />
            </Stack>
          </Box>
        </Stack>

        <Button
          component={RouterLink}
          to="/"
          variant="outlined"
          startIcon={<ArrowBackIcon />}
        >
          Back to Projects
        </Button>
      </Stack>

      <Card elevation={0}>
        <CardContent sx={{ py: 6, textAlign: 'center' }}>
          <ViewInArIcon sx={{ fontSize: 56, color: 'primary.main', mb: 1.5 }} />
          <Typography variant="h6" gutterBottom>
            Studio Workspace (Coming in Phases 2–4)
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 460, mx: 'auto' }}
          >
            Phase 1 set up local IndexedDB persistence, backups, and project management.
            The crochet shorthand parser, real-time stitch validator, lightweight 3D
            stitch-graph preview, and row tracker will be built next in Phases 2–4.
          </Typography>
        </CardContent>
      </Card>
    </Stack>
  );
}
