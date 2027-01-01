import { useRef, useState, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { storageRepository, type ImportSummary } from '../../db';
import {
  formatBytes,
  type StoragePersistenceStatus,
} from '../../utils/storagePersistence';
import { FeatureHelpButton } from './FeatureHelpButton';

interface BackupDialogProps {
  open: boolean;
  onClose: () => void;
  storageStatus: StoragePersistenceStatus;
  onImported: (summary: ImportSummary) => void;
}

function getBackupFilename(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `crochet-3d-studio-backup-${date}.json`;
}

export function BackupDialog({
  open,
  onClose,
  storageStatus,
  onImported,
}: BackupDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedMessage, setExportedMessage] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);

  const handleClose = () => {
    if (busy) return;
    setError(null);
    setExportedMessage(null);
    setImportSummary(null);
    onClose();
  };

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    setExportedMessage(null);
    setImportSummary(null);
    try {
      const payload = await storageRepository.exportBackup();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = getBackupFilename();
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setExportedMessage(
        `Exported ${payload.data.projects.length} project(s), ${payload.data.patterns.length} pattern(s), and ${payload.data.progress.length} progress record(s) (including Trash).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export backup.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickFile = () => {
    setError(null);
    setExportedMessage(null);
    setImportSummary(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBusy(true);
    setError(null);
    setImportSummary(null);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }

      const summary = await storageRepository.importBackup(parsed);
      setImportSummary(summary);
      onImported(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import backup.');
    } finally {
      setBusy(false);
    }
  };

  const usageLine =
    storageStatus.usageBytes !== undefined
      ? `Used: ${formatBytes(storageStatus.usageBytes)}${
          storageStatus.quotaBytes !== undefined
            ? ` of ${formatBytes(storageStatus.quotaBytes)}`
            : ''
        }`
      : null;

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>Backup & Restore</span>
          <FeatureHelpButton guideId="backup" />
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Alert severity={storageStatus.persisted ? 'success' : 'warning'}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {storageStatus.persisted
                ? 'Persistent storage granted'
                : 'Browser-managed storage'}
            </Typography>
            <Typography variant="caption" component="div">
              {storageStatus.persisted
                ? 'Your browser marked IndexedDB as persistent. JSON backups are still recommended for cross-device safety.'
                : 'Export a JSON backup regularly to protect your projects from browser storage eviction (especially on iOS Safari).'}
            </Typography>
            {usageLine && (
              <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>
                {usageLine}
              </Typography>
            )}
          </Alert>

          <Divider />

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Export Backup
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Downloads a JSON snapshot of all projects, patterns, and tracker progress,
              including items in Trash.
            </Typography>
            <Button
              variant="contained"
              fullWidth
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              disabled={busy}
            >
              Export JSON Backup
            </Button>
          </Box>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Import Backup (Merge by ID)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Adds missing records and updates existing ones only when the backup copy has
              a newer version or timestamp.
            </Typography>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleFileChange}
            />
            <Button
              variant="outlined"
              fullWidth
              startIcon={<UploadFileIcon />}
              onClick={handlePickFile}
              disabled={busy}
            >
              Choose JSON File to Import
            </Button>
          </Box>

          {exportedMessage && <Alert severity="success">{exportedMessage}</Alert>}

          {importSummary && (
            <Alert severity="success">
              <Typography variant="body2" gutterBottom sx={{ fontWeight: 600 }}>
                Import complete (merged by ID)
              </Typography>
              <Typography variant="caption" component="div">
                Projects: +{importSummary.projects.inserted} new,{' '}
                {importSummary.projects.updated} updated, {importSummary.projects.skipped}{' '}
                skipped
              </Typography>
              <Typography variant="caption" component="div">
                Patterns: +{importSummary.patterns.inserted} new,{' '}
                {importSummary.patterns.updated} updated, {importSummary.patterns.skipped}{' '}
                skipped
              </Typography>
              <Typography variant="caption" component="div">
                Progress: +{importSummary.progress.inserted} new,{' '}
                {importSummary.progress.updated} updated, {importSummary.progress.skipped}{' '}
                skipped
              </Typography>
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} disabled={busy}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
