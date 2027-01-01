import type { ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { useThemeMode } from '../../context/ThemeModeContext';
import type { StoragePersistenceStatus } from '../../utils/storagePersistence';
import { QuickGuideButton } from './FeatureHelpButton';
import { InstallAppButton } from './InstallPrompt';

interface AppShellProps {
  children: ReactNode;
  storageStatus: StoragePersistenceStatus;
  onOpenBackup: () => void;
}

export function AppShell({ children, storageStatus, onOpenBackup }: AppShellProps) {
  const { mode, toggleMode } = useThemeMode();
  const location = useLocation();
  const isStudioRoute = location.pathname.startsWith('/studio');

  const persistenceLabel = !storageStatus.supported
    ? 'Local storage persistence API unavailable — export backups regularly'
    : storageStatus.persisted
      ? 'Persistent local storage granted'
      : 'Browser-managed local storage — export backups regularly';

  return (
    <Box
      sx={{
        minHeight: isStudioRoute ? undefined : '100dvh',
        height: isStudioRoute ? '100dvh' : undefined,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        overflow: isStudioRoute ? 'hidden' : undefined,
      }}
    >
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          pt: 'env(safe-area-inset-top)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Toolbar sx={{ gap: 1, px: { xs: 1.5, sm: 2.5 } }}>
          <RouterLink
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              color: 'inherit',
              flexGrow: 1,
              minWidth: 0,
            }}
          >
            <Box
              component="img"
              src="/pwa-192x192.png"
              alt="Crochet 3D Studio icon"
              sx={{
                width: 32,
                height: 32,
                borderRadius: 1.5,
                flexShrink: 0,
              }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                noWrap
                sx={{ fontWeight: 700, lineHeight: 1.2 }}
              >
                Crochet 3D Studio
              </Typography>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                <CloudOffIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary" noWrap>
                  Local-first PWA
                </Typography>
              </Stack>
            </Box>
          </RouterLink>

          <QuickGuideButton />

          <InstallAppButton />

          <Tooltip title={persistenceLabel}>
            <IconButton
              aria-label={persistenceLabel}
              onClick={onOpenBackup}
              color={storageStatus.persisted ? 'secondary' : 'warning'}
              size="small"
            >
              {storageStatus.persisted ? <VerifiedUserIcon /> : <WarningAmberIcon />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Backup & Restore (JSON)">
            <IconButton aria-label="Open backup and restore dialog" onClick={onOpenBackup}>
              <SaveAltIcon />
            </IconButton>
          </Tooltip>

          <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            <IconButton
              aria-label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={toggleMode}
            >
              {mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      {isStudioRoute ? (
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {children}
        </Box>
      ) : (
        <Container
          component="main"
          maxWidth="lg"
          sx={{
            flexGrow: 1,
            py: { xs: 2, sm: 3 },
            px: { xs: 2, sm: 3 },
            pb: 'calc(24px + env(safe-area-inset-bottom))',
          }}
        >
          {children}
        </Container>
      )}
    </Box>
  );
}
