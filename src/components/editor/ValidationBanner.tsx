import { useState } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import type { ValidationResult } from '../../engine';

interface ValidationBannerProps {
  validation: ValidationResult;
  onJumpToLine: (lineNumber: number) => void;
}

export function ValidationBanner({ validation, onJumpToLine }: ValidationBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const errorCount = validation.diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = validation.diagnostics.filter(
    (d) => d.severity === 'warning'
  ).length;
  const hasDiagnostics = validation.diagnostics.length > 0;

  let summaryText = 'Ready — type a pattern or pick a template';
  let statusColor: 'success.main' | 'warning.main' | 'error.main' | 'text.secondary' =
    'text.secondary';
  let icon = <InfoOutlinedIcon fontSize="small" color="action" />;

  if (validation.status === 'valid') {
    summaryText = `Valid · ${validation.totals.rows} round${validation.totals.rows === 1 ? '' : 's'} · ${validation.totals.stitches} sts`;
    statusColor = 'success.main';
    icon = <CheckCircleOutlineIcon fontSize="small" color="success" />;
  } else if (validation.status === 'warnings') {
    summaryText = `Valid with ${warningCount} warning${warningCount === 1 ? '' : 's'} · ${validation.totals.rows} round${validation.totals.rows === 1 ? '' : 's'}`;
    statusColor = 'warning.main';
    icon = <WarningAmberIcon fontSize="small" color="warning" />;
  } else if (validation.status === 'invalid') {
    const parts: string[] = [];
    if (errorCount > 0) parts.push(`${errorCount} error${errorCount === 1 ? '' : 's'}`);
    if (warningCount > 0) {
      parts.push(`${warningCount} warning${warningCount === 1 ? '' : 's'}`);
    }
    summaryText = `${parts.join(', ')} found`;
    statusColor = 'error.main';
    icon = <ErrorOutlineIcon fontSize="small" color="error" />;
  }

  return (
    <Box
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor:
          validation.status === 'invalid'
            ? 'rgba(211, 47, 47, 0.08)'
            : validation.status === 'warnings'
              ? 'rgba(237, 108, 2, 0.08)'
              : validation.status === 'valid'
                ? 'rgba(46, 125, 50, 0.07)'
                : 'background.default',
        flexShrink: 0,
      }}
    >
      <Box
        role={hasDiagnostics ? 'button' : undefined}
        tabIndex={hasDiagnostics ? 0 : undefined}
        onClick={() => hasDiagnostics && setExpanded((prev) => !prev)}
        onKeyDown={(e) => {
          if (hasDiagnostics && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setExpanded((prev) => !prev);
          }
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 1.5,
          py: 0.75,
          minHeight: 40,
          cursor: hasDiagnostics ? 'pointer' : 'default',
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
          {icon}
          <Typography
            variant="caption"
            noWrap
            sx={{ fontWeight: 600, color: statusColor }}
          >
            {summaryText}
          </Typography>
        </Stack>

        {hasDiagnostics && (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
            <Chip
              label={validation.diagnostics.length}
              size="small"
              color={errorCount > 0 ? 'error' : 'warning'}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />
            {expanded ? (
              <ExpandLessIcon fontSize="small" color="action" />
            ) : (
              <ExpandMoreIcon fontSize="small" color="action" />
            )}
          </Stack>
        )}
      </Box>

      {hasDiagnostics && (
        <Collapse in={expanded}>
          <List
            dense
            disablePadding
            sx={{
              maxHeight: 160,
              overflowY: 'auto',
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            {validation.diagnostics.map((diag, idx) => (
              <ListItemButton
                key={`${diag.code}-${diag.lineNumber}-${idx}`}
                onClick={() => onJumpToLine(diag.lineNumber)}
                sx={{ py: 0.5, px: 1.5 }}
              >
                <ListItemIcon sx={{ minWidth: 28 }}>
                  {diag.severity === 'error' ? (
                    <ErrorOutlineIcon fontSize="small" color="error" />
                  ) : diag.severity === 'warning' ? (
                    <WarningAmberIcon fontSize="small" color="warning" />
                  ) : (
                    <InfoOutlinedIcon fontSize="small" color="info" />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={`Line ${diag.lineNumber}${diag.rowLabel ? ` (${diag.rowLabel})` : ''}: ${diag.message}`}
                  slotProps={{
                    primary: {
                      variant: 'caption',
                      sx: { fontFamily: 'monospace', lineHeight: 1.35 },
                    },
                  }}
                />
              </ListItemButton>
            ))}
          </List>
        </Collapse>
      )}
    </Box>
  );
}
