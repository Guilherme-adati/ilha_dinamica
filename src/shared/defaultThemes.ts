import { AllowedAppRule, IslandThemeConfig } from './types';

export const DEFAULT_ALLOWED_APPS: AllowedAppRule[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    matchKeywords: ['whatsapp', '5319275A.WhatsAppDesktop'],
    enabled: true,
    accentColor: '#25D366'
  },
  {
    id: 'discord',
    name: 'Discord',
    matchKeywords: ['discord', 'com.squirrel.Discord.Discord'],
    enabled: true,
    accentColor: '#5865F2'
  },
  {
    id: 'telegram',
    name: 'Telegram',
    matchKeywords: ['telegram', 'Telegram.TelegramDesktop'],
    enabled: true,
    accentColor: '#26A5E4'
  },
  {
    id: 'slack',
    name: 'Slack',
    matchKeywords: ['slack', 'com.tinyspeck.slackmacgap'],
    enabled: true,
    accentColor: '#E01E5A'
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    matchKeywords: ['teams', 'MSTeams', 'ms-teams'],
    enabled: true,
    accentColor: '#6264A7'
  },
  {
    id: 'outlook-mail',
    name: 'Outlook / E-mail',
    matchKeywords: ['outlook', 'mail', 'thunderbird', 'gmail'],
    enabled: true,
    accentColor: '#0078D4'
  },
  {
    id: 'browser',
    name: 'Navegadores (Chrome / Edge / Brave / Firefox)',
    matchKeywords: ['chrome', 'msedge', 'brave', 'firefox', 'opera'],
    enabled: true,
    accentColor: '#F59E0B'
  }
];

export const DEFAULT_THEME_CONFIG: IslandThemeConfig = {
  id: 'apple-dynamic-pill',
  name: 'Apple Dynamic Pill (Padrão)',
  shape: 'pill',
  position: {
    monitorIndex: 0,
    align: 'center',
    offsetX: 0,
    offsetY: 10,
    useCustomPosition: false,
    lockPosition: false,
    expandUpwards: false
  },
  dimensions: {
    compactWidth: 208,
    compactHeight: 38,
    bubbleSize: 54,
    hoverWidth: 340,
    hoverHeight: 54,
    expandedWidth: 420,
    expandedHeight: 238,
    borderRadius: 28
  },
  appearance: {
    backgroundColor: '#07070b',
    backgroundOpacity: 0.94,
    backdropBlurPx: 22,
    borderColor: '#ffffff',
    borderWidth: 1,
    accentColor: '#8b5cf6',
    useDynamicAlbumColor: true,
    glowIntensity: 0.55,
    textColor: '#f8fafc',
    fontScale: 1
  },
  animation: {
    preset: 'apple-smooth',
    stiffness: 380,
    damping: 28,
    mass: 0.85
  },
  behavior: {
    autoHideWhenIdle: false,
    hideInFullscreen: true,
    launchAtStartup: false,
    volumeScrollStep: 4,
    showVolumeOsdOnSystemChange: true,
    showMicIndicatorInCompact: true,
    notificationPopupDurationSec: 5,
    privacyModeBlurMessages: false,
    micShortcut: 'CommandOrControl+Shift+M',
    studioShortcut: 'CommandOrControl+Shift+I',
    ghostMode: 'always',
    ghostOpacity: 0.30,
    ghostWakeOnAlt: true,
    ghostWakeDelayMs: 600,
    ghostBrightenOnEvents: true
  },
  widgets: {
    compactLeft: 'media',
    compactRight: 'mic',
    enabledTabs: ['media', 'notifications']
  },
  allowedApps: DEFAULT_ALLOWED_APPS,
  customCss: ''
};

export const THEME_PRESETS: IslandThemeConfig[] = [
  DEFAULT_THEME_CONFIG,
  {
    ...DEFAULT_THEME_CONFIG,
    id: 'floating-bubble',
    name: 'Bolinha Flutuante (Bubble)',
    shape: 'bubble',
    dimensions: {
      ...DEFAULT_THEME_CONFIG.dimensions,
      bubbleSize: 56,
      compactWidth: 56,
      compactHeight: 56,
      borderRadius: 28
    },
    appearance: {
      ...DEFAULT_THEME_CONFIG.appearance,
      backgroundColor: '#090912',
      backgroundOpacity: 0.94,
      accentColor: '#a855f7',
      glowIntensity: 0.75
    },
    animation: {
      preset: 'bouncy',
      stiffness: 430,
      damping: 24,
      mass: 0.8
    }
  },
  {
    ...DEFAULT_THEME_CONFIG,
    id: 'macbook-top-notch',
    name: 'MacBook Pro Notch',
    shape: 'notch',
    position: {
      monitorIndex: 0,
      align: 'center',
      offsetX: 0,
      offsetY: 0
    },
    dimensions: {
      compactWidth: 220,
      compactHeight: 34,
      hoverWidth: 350,
      hoverHeight: 50,
      expandedWidth: 430,
      expandedHeight: 236,
      borderRadius: 20
    },
    appearance: {
      ...DEFAULT_THEME_CONFIG.appearance,
      backgroundColor: '#030305',
      backgroundOpacity: 0.98,
      accentColor: '#3b82f6',
      glowIntensity: 0.4
    }
  },
  {
    ...DEFAULT_THEME_CONFIG,
    id: 'glassmorphism-frost',
    name: 'Glassmorphism Cristal',
    shape: 'pill',
    appearance: {
      ...DEFAULT_THEME_CONFIG.appearance,
      backgroundColor: '#131624',
      backgroundOpacity: 0.68,
      backdropBlurPx: 30,
      borderColor: '#38bdf8',
      borderWidth: 1,
      accentColor: '#38bdf8',
      glowIntensity: 0.7
    },
    animation: {
      preset: 'bouncy',
      stiffness: 430,
      damping: 23,
      mass: 0.8
    }
  },
  {
    ...DEFAULT_THEME_CONFIG,
    id: 'cyberpunk-neon',
    name: 'Cyberpunk Neon',
    shape: 'floating-card',
    dimensions: {
      ...DEFAULT_THEME_CONFIG.dimensions,
      borderRadius: 16
    },
    appearance: {
      ...DEFAULT_THEME_CONFIG.appearance,
      backgroundColor: '#090414',
      backgroundOpacity: 0.92,
      backdropBlurPx: 18,
      borderColor: '#f43f5e',
      borderWidth: 1.5,
      accentColor: '#06b6d4',
      useDynamicAlbumColor: false,
      glowIntensity: 0.85
    },
    animation: {
      preset: 'snappy',
      stiffness: 520,
      damping: 32,
      mass: 0.7
    }
  }
];
