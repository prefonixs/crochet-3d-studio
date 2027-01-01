import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import InstallMobileIcon from '@mui/icons-material/InstallMobile';
import IosShareIcon from '@mui/icons-material/IosShare';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  return Boolean((window.navigator as { standalone?: boolean }).standalone);
}

function checkIsIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone);
  const [isIosSafari] = useState(checkIsIosSafari);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return outcome === 'accepted';
  };

  return {
    canInstallNative: Boolean(deferredPrompt) && !isStandalone,
    showIosHint: !isStandalone && !deferredPrompt && isIosSafari,
    isStandalone,
    promptInstall,
  };
}

export function InstallAppButton() {
  const { canInstallNative, showIosHint, promptInstall } = useInstallPrompt();
  const [iosDialogOpen, setIosDialogOpen] = useState(false);

  if (!canInstallNative && !showIosHint) {
    return null;
  }

  const handleClick = () => {
    if (canInstallNative) {
      void promptInstall();
    } else if (showIosHint) {
      setIosDialogOpen(true);
    }
  };

  return (
    <>
      <Tooltip title="Install Crochet 3D Studio app">
        <IconButton
          aria-label="Install Crochet 3D Studio app"
          color="primary"
          onClick={handleClick}
        >
          <InstallMobileIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={iosDialogOpen}
        onClose={() => setIosDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Install on iPhone / iPad</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Typography variant="body2">
              Installing as a Home Screen app enables full-screen mode and protects your
              local projects from Safari&apos;s 7-day storage eviction.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <IosShareIcon color="primary" fontSize="small" />
              <Typography variant="body2">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
              </Typography>
            </Stack>
            <Typography variant="body2">
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </Typography>
            <Typography variant="body2">
              3. Tap <strong>Add</strong> in the top-right corner.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIosDialogOpen(false)}>Got it</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
