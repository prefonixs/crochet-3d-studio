import { createTheme } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

export function createAppTheme(mode: ThemeMode) {
  const isLight = mode === 'light';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#B85D43',
        light: '#D3826B',
        dark: '#8C3F2A',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#4E7A66',
        light: '#749E8B',
        dark: '#355747',
        contrastText: '#FFFFFF',
      },
      background: {
        default: isLight ? '#FAF7F2' : '#161412',
        paper: isLight ? '#FFFFFF' : '#211D1A',
      },
      divider: isLight ? 'rgba(62, 48, 38, 0.12)' : 'rgba(250, 247, 242, 0.12)',
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: [
        'Inter',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Roboto',
        'sans-serif',
      ].join(','),
      h5: {
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      h6: {
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
      },
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            minHeight: 44,
            borderRadius: 10,
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            minWidth: 44,
            minHeight: 44,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            border: `1px solid ${
              isLight ? 'rgba(62, 48, 38, 0.1)' : 'rgba(250, 247, 242, 0.1)'
            }`,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 44,
            textTransform: 'none',
            fontWeight: 600,
          },
        },
      },
    },
  });
}
