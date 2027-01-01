import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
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
    registerSW({ immediate: true });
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
    </>
  );
}

export default App;
