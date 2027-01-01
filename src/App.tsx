import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { AppShell } from './components/common/AppShell';
import { BackupDialog } from './components/common/BackupDialog';
import { ProjectsPage } from './pages/ProjectsPage';
import { StudioPage } from './pages/StudioPage';
import {
  requestPersistentStorage,
  type StoragePersistenceStatus,
} from './utils/storagePersistence';

export function App() {
  const [backupOpen, setBackupOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [storageStatus, setStorageStatus] = useState<StoragePersistenceStatus>({
    supported: typeof navigator !== 'undefined' && Boolean(navigator.storage),
    persisted: false,
  });

  const [pwaNotice, setPwaNotice] = useState<{
    message: string;
    canReload: boolean;
  } | null>(null);
  const [updateSw, setUpdateSw] = useState<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );

  useEffect(() => {
    let active = true;
    void requestPersistentStorage().then((status) => {
      if (active) setStorageStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const triggerUpdate = registerSW({
      immediate: true,
      onOfflineReady() {
        setPwaNotice({
          message: 'Crochet 3D Studio is ready to work offline.',
          canReload: false,
        });
      },
      onNeedRefresh() {
        setPwaNotice({
          message: 'A new version is available.',
          canReload: true,
        });
      },
    });
    setUpdateSw(() => triggerUpdate);
  }, []);

  const handleOpenBackup = useCallback(() => {
    setBackupOpen(true);
    void requestPersistentStorage().then(setStorageStatus);
  }, []);

  const handleImported = useCallback(() => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  return (
    <>
      <AppShell storageStatus={storageStatus} onOpenBackup={handleOpenBackup}>
        <Routes>
          <Route
            path="/"
            element={
              <ProjectsPage
                onOpenBackup={handleOpenBackup}
                refreshToken={refreshToken}
              />
            }
          />
          <Route path="/studio/:projectId" element={<StudioPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <BackupDialog
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        storageStatus={storageStatus}
        onImported={handleImported}
      />

      <Snackbar
        open={Boolean(pwaNotice)}
        autoHideDuration={pwaNotice?.canReload ? null : 4500}
        onClose={() => setPwaNotice(null)}
        message={pwaNotice?.message}
        action={
          pwaNotice?.canReload ? (
            <Button
              color="secondary"
              size="small"
              onClick={() => {
                setPwaNotice(null);
                void updateSw?.(true);
              }}
            >
              Reload
            </Button>
          ) : undefined
        }
      />
    </>
  );
}

export default App;
