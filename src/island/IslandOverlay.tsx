import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  EyeOff,
  Ghost,
  GripHorizontal,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Unlock,
  Volume1,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_THEME_CONFIG } from '../shared/defaultThemes';
import {
  IslandStage,
  IslandThemeConfig,
  SystemRuntimeState
} from '../shared/types';
import { useAlbumAccent } from './useAlbumAccent';
import { WaveformBars } from './WaveformBars';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(10, 10, 16, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const IslandOverlay: React.FC = () => {
  const [config, setConfig] = useState<IslandThemeConfig>(DEFAULT_THEME_CONFIG);
  const [runtime, setRuntime] = useState<SystemRuntimeState>({
    media: null,
    audio: { volume: 65, muted: false, micMuted: false, micVolume: 100 },
    notifications: [],
    discoveredApps: [],
    isFullscreen: false,
    islandPaused: false,
    activePopup: null,
    monitors: []
  });

  const [stage, setStage] = useState<IslandStage>('compact');
  const [activeTab, setActiveTab] = useState<'media' | 'notifications'>('media');
  const [clockText, setClockText] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isGhostAwake, setIsGhostAwake] = useState<boolean>(false);
  const [isWakingUp, setIsWakingUp] = useState<boolean>(false);

  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wakeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pointerDownRef = useRef<{ active: boolean; startX: number; startY: number }>({
    active: false,
    startX: 0,
    startY: 0
  });
  const isDraggingRef = useRef<boolean>(false);
  const suppressNextClickRef = useRef<boolean>(false);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!window.islandApi) return;

    window.islandApi.getInitialState().then(({ state, config: initialCfg }) => {
      setRuntime(state);
      setConfig(initialCfg);
    });

    const unsubState = window.islandApi.onStateUpdate((newState) => {
      setRuntime(newState);
    });

    const unsubConfig = window.islandApi.onConfigUpdate((newCfg) => {
      setConfig(newCfg);
    });

    return () => {
      unsubState();
      unsubConfig();
    };
  }, []);

  // Global mouse move & mouse up listeners for free 120Hz dragging
  useEffect(() => {
    const onWindowMouseMove = (e: MouseEvent) => {
      if (!pointerDownRef.current.active || config.position.lockPosition) return;
      if (!isDraggingRef.current) {
        const dist = Math.hypot(
          e.screenX - pointerDownRef.current.startX,
          e.screenY - pointerDownRef.current.startY
        );
        if (dist >= 4) {
          isDraggingRef.current = true;
          suppressNextClickRef.current = true;
          setIsDragging(true);
          window.islandApi?.startWindowDrag();
        }
      }
    };

    const onWindowMouseUp = () => {
      if (!pointerDownRef.current.active) return;
      pointerDownRef.current.active = false;

      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDragging(false);
        window.islandApi?.endWindowDrag();
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
      }
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [config.position.lockPosition]);

  const handleMouseDownOnIsland = (e: React.MouseEvent) => {
    if (e.button !== 0 || config.position.lockPosition) return;
    const target = e.target as HTMLElement;
    // Do not start drag when interacting with buttons, sliders, or inputs (unless it's the explicit drag handle)
    if (
      !target.closest('[data-drag-handle]') &&
      target.closest('button, input, textarea, select, a, [data-no-drag]')
    ) {
      return;
    }

    pointerDownRef.current = {
      active: true,
      startX: e.screenX,
      startY: e.screenY
    };
  };

  const dynamicAccent = useAlbumAccent(
    runtime.media?.albumArt,
    config.appearance.useDynamicAlbumColor,
    config.appearance.accentColor
  );

  const unreadNotifications = useMemo(
    () => runtime.notifications.filter((n) => !n.read),
    [runtime.notifications]
  );

  const isIdle =
    !runtime.media?.isPlaying &&
    unreadNotifications.length === 0 &&
    !runtime.activePopup;

  const shouldHideCompletely =
    runtime.islandPaused ||
    (config.behavior.hideInFullscreen && runtime.isFullscreen) ||
    (config.behavior.autoHideWhenIdle && isIdle && stage === 'compact');

  const ghostPolicy = config.behavior.ghostMode ?? 'always';
  const isGhostEligible =
    ghostPolicy === 'always' ||
    (ghostPolicy === 'maximized-only' && Boolean(runtime.isMaximized));

  const isInGhostPassthrough =
    isGhostEligible && !isGhostAwake && stage === 'compact' && !isDragging;

  const targetVisualOpacity = useMemo(() => {
    if (!isInGhostPassthrough) return 1;
    if (runtime.activePopup && (config.behavior.ghostBrightenOnEvents ?? true)) {
      return 0.96;
    }
    return Math.max(0.1, Math.min(0.95, config.behavior.ghostOpacity ?? 0.30));
  }, [
    isInGhostPassthrough,
    runtime.activePopup,
    config.behavior.ghostBrightenOnEvents,
    config.behavior.ghostOpacity
  ]);

  const wakeUpIsland = () => {
    if (wakeTimerRef.current) {
      clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setIsWakingUp(false);
    setIsGhostAwake(true);
    window.islandApi?.setIgnoreMouseEvents(false);
    if (!isDraggingRef.current && (stage === 'compact' || stage === 'hidden')) {
      setStage('hover');
    }
  };

  const handleMouseEnter = (e: React.MouseEvent) => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }

    if (!isGhostEligible || isGhostAwake || stage !== 'compact') {
      wakeUpIsland();
      return;
    }

    // In Ghost Mode: if Alt key is held, wake up instantly (0ms)
    if (e.altKey && (config.behavior.ghostWakeOnAlt ?? true)) {
      wakeUpIsland();
      return;
    }

    // Otherwise keep click-through ACTIVE so fast clicks pass through to browser tabs behind the island!
    window.islandApi?.setIgnoreMouseEvents(true);
    setIsWakingUp(true);
    if (wakeTimerRef.current) {
      clearTimeout(wakeTimerRef.current);
    }
    const delayMs = Math.max(200, config.behavior.ghostWakeDelayMs ?? 600);
    wakeTimerRef.current = setTimeout(() => {
      wakeUpIsland();
    }, delayMs);
  };

  const handleMouseMoveOnIsland = (e: React.MouseEvent) => {
    if (isInGhostPassthrough && e.altKey && (config.behavior.ghostWakeOnAlt ?? true)) {
      wakeUpIsland();
    }
  };

  const handleMouseLeave = () => {
    if (isDraggingRef.current) return;
    if (wakeTimerRef.current) {
      clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setIsWakingUp(false);

    leaveTimerRef.current = setTimeout(() => {
      if (isDraggingRef.current) return;
      setIsGhostAwake(false);
      setStage('compact');
      window.islandApi?.setIgnoreMouseEvents(true);
    }, 180);
  };

  const toggleGhostMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    const current = config.behavior.ghostMode ?? 'always';
    const nextPolicy = current === 'off' ? 'always' : 'off';
    window.islandApi?.updateConfig({
      behavior: {
        ...config.behavior,
        ghostMode: nextPolicy
      }
    });
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const step = config.behavior.volumeScrollStep || 4;
    const delta = e.deltaY < 0 ? step : -step;
    window.islandApi?.audioAction('adjust-volume', delta);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    window.islandApi?.openSettingsStudio();
  };

  const toggleBubbleShape = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextShape = config.shape === 'bubble' ? 'pill' : 'bubble';
    window.islandApi?.updateConfig({ shape: nextShape });
  };

  const toggleLockPosition = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.islandApi?.updateConfig({
      position: {
        ...config.position,
        lockPosition: !config.position.lockPosition
      }
    });
  };

  const isBubbleCompact =
    config.shape === 'bubble' && stage === 'compact' && !runtime.activePopup;

  const bubbleDiameter = config.dimensions.bubbleSize || 56;

  // Compute current target dimensions based on stage or active popup
  const boxSize = useMemo(() => {
    if (stage === 'expanded') {
      return {
        width: config.dimensions.expandedWidth,
        height: config.dimensions.expandedHeight
      };
    }

    if (runtime.activePopup) {
      if (runtime.activePopup.type === 'notification') {
        return {
          width: Math.max(360, config.dimensions.hoverWidth + 30),
          height: 82
        };
      }
      return {
        width: Math.max(270, config.dimensions.compactWidth + 64),
        height: 46
      };
    }

    if (stage === 'hover') {
      return {
        width: config.dimensions.hoverWidth,
        height: config.dimensions.hoverHeight
      };
    }

    if (config.shape === 'bubble') {
      return {
        width: bubbleDiameter,
        height: bubbleDiameter
      };
    }

    return {
      width: config.dimensions.compactWidth,
      height: config.dimensions.compactHeight
    };
  }, [stage, runtime.activePopup, config.dimensions, config.shape, bubbleDiameter]);

  const springTransition = useMemo(
    () => ({
      type: 'spring' as const,
      stiffness: config.animation.stiffness,
      damping: config.animation.damping,
      mass: config.animation.mass
    }),
    [config.animation]
  );

  if (shouldHideCompletely) {
    return (
      <div className="w-full h-full flex justify-center items-start pt-1 pointer-events-none">
        {!runtime.islandPaused &&
          !(config.behavior.hideInFullscreen && runtime.isFullscreen) && (
            <div
              onMouseEnter={handleMouseEnter}
              className="w-40 h-2 rounded-full bg-white/10 hover:bg-white/30 transition-colors pointer-events-auto cursor-pointer"
              title="Passe o mouse para revelar a Ilha Dinâmica"
            />
          )}
      </div>
    );
  }

  const borderRadiusStyle = isBubbleCompact
    ? { borderRadius: 9999 }
    : config.shape === 'notch' && !config.position.useCustomPosition
    ? {
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
        borderBottomLeftRadius: config.dimensions.borderRadius,
        borderBottomRightRadius: config.dimensions.borderRadius
      }
    : {
        borderRadius:
          stage === 'expanded'
            ? Math.max(20, config.dimensions.borderRadius)
            : config.shape === 'bubble'
            ? 28
            : config.dimensions.borderRadius
      };

  const glowColor =
    runtime.activePopup?.type === 'notification'
      ? runtime.activePopup.notification.accentColor
      : runtime.audio.micMuted &&
        (runtime.activePopup?.type === 'mic' || isBubbleCompact)
      ? '#f43f5e'
      : dynamicAccent;

  const glowSpread = Math.round(config.appearance.glowIntensity * 36);
  const expandUpwards = Boolean(config.position.expandUpwards);

  return (
    <div
      className={`w-full h-full flex justify-center ${
        expandUpwards ? 'items-end pb-3' : 'items-start'
      } overflow-visible pointer-events-none`}
      style={{
        paddingTop:
          expandUpwards
            ? 0
            : config.shape === 'notch' && !config.position.useCustomPosition
            ? 0
            : 10,
        fontSize: `${config.appearance.fontScale}rem`,
        color: config.appearance.textColor
      }}
    >
      {config.customCss && <style>{config.customCss}</style>}

      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.85, y: expandUpwards ? 14 : -14 }}
        animate={{
          opacity: targetVisualOpacity,
          scale: isDragging ? 1.03 : 1,
          y: 0,
          width: boxSize.width,
          height: boxSize.height
        }}
        transition={springTransition}
        onMouseDown={handleMouseDownOnIsland}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMoveOnIsland}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        onClick={() => {
          if (suppressNextClickRef.current) return;
          if (stage !== 'expanded') {
            if (runtime.activePopup?.type === 'notification') {
              setActiveTab('notifications');
            }
            setStage('expanded');
          }
        }}
        className={`relative pointer-events-auto select-none ${
          isBubbleCompact ? 'overflow-visible' : 'overflow-hidden'
        } ${
          isDragging
            ? 'cursor-grabbing ring-2 ring-violet-400/60'
            : config.position.lockPosition
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        style={{
          ...borderRadiusStyle,
          backgroundColor: hexToRgba(
            config.appearance.backgroundColor,
            config.appearance.backgroundOpacity
          ),
          backdropFilter: `blur(${config.appearance.backdropBlurPx}px)`,
          WebkitBackdropFilter: `blur(${config.appearance.backdropBlurPx}px)`,
          border: isBubbleCompact
            ? `2px solid ${hexToRgba(glowColor, 0.7)}`
            : `${config.appearance.borderWidth}px solid ${hexToRgba(
                config.appearance.borderColor,
                0.16
              )}`,
          boxShadow:
            glowSpread > 0
              ? `0 12px 32px -6px rgba(0, 0, 0, 0.75), 0 0 ${glowSpread}px -4px ${hexToRgba(
                  glowColor,
                  config.appearance.glowIntensity * 0.75
                )}`
              : '0 10px 28px rgba(0,0,0,0.65)'
        }}
      >
        {/* Subtle ambient top highlight */}
        {!isBubbleCompact && (
          <div
            className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
            style={{
              background: `linear-gradient(90deg, transparent, ${hexToRgba(
                glowColor,
                0.55
              )}, transparent)`
            }}
          />
        )}

        {/* Ghost Mode Dwell Wake-Up Progress Indicator */}
        {isWakingUp && (
          <motion.div
            initial={{ width: '0%', opacity: 0.7 }}
            animate={{ width: '100%', opacity: 1 }}
            transition={{
              duration: Math.max(0.2, (config.behavior.ghostWakeDelayMs ?? 600) / 1000),
              ease: 'linear'
            }}
            className="absolute bottom-0 left-0 h-[3px] rounded-full pointer-events-none z-50"
            style={{
              backgroundColor: glowColor,
              boxShadow: `0 0 10px ${glowColor}`
            }}
          />
        )}

        <AnimatePresence mode="wait">
          {/* 1. TRANSIENT POPUP OVERRIDE (When not expanded) */}
          {stage !== 'expanded' && runtime.activePopup ? (
            <motion.div
              key={`popup-${runtime.activePopup.type}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.16 }}
              className="w-full h-full flex items-center justify-between px-4"
            >
              {runtime.activePopup.type === 'notification' && (
                <div className="w-full flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 font-bold text-sm shadow-lg"
                    style={{
                      backgroundColor: `${runtime.activePopup.notification.accentColor}26`,
                      border: `1px solid ${runtime.activePopup.notification.accentColor}66`,
                      color: runtime.activePopup.notification.accentColor
                    }}
                  >
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md"
                        style={{
                          backgroundColor: `${runtime.activePopup.notification.accentColor}28`,
                          color: runtime.activePopup.notification.accentColor
                        }}
                      >
                        {runtime.activePopup.notification.appName}
                      </span>
                      <span className="text-xs font-semibold truncate text-white">
                        {runtime.activePopup.notification.sender}
                      </span>
                    </div>
                    <p
                      className={`text-xs text-zinc-300 truncate mt-0.5 ${
                        config.behavior.privacyModeBlurMessages
                          ? 'blur-[4px] hover:blur-none transition-all'
                          : ''
                      }`}
                    >
                      {runtime.activePopup.notification.message}
                    </p>
                  </div>
                </div>
              )}

              {runtime.activePopup.type === 'volume' && (
                <div className="w-full flex items-center gap-3">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${dynamicAccent}26`, color: dynamicAccent }}
                  >
                    {runtime.activePopup.muted || runtime.activePopup.volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : runtime.activePopup.volume < 50 ? (
                      <Volume1 className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: runtime.activePopup.muted ? '#f43f5e' : dynamicAccent
                      }}
                      initial={false}
                      animate={{
                        width: `${runtime.activePopup.muted ? 0 : runtime.activePopup.volume}%`
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums w-9 text-right text-zinc-200">
                    {runtime.activePopup.muted ? 'Mudo' : `${runtime.activePopup.volume}%`}
                  </span>
                </div>
              )}

              {runtime.activePopup.type === 'mic' && (
                <div className="w-full flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center ${
                        runtime.activePopup.micMuted
                          ? 'bg-rose-500/25 text-rose-400'
                          : 'bg-emerald-500/25 text-emerald-400'
                      }`}
                    >
                      {runtime.activePopup.micMuted ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </div>
                    <span className="text-xs font-semibold">
                      {runtime.activePopup.micMuted
                        ? 'Microfone Mutado'
                        : 'Microfone Ativo'}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      runtime.activePopup.micMuted
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    {runtime.activePopup.micMuted ? 'OFF' : 'ON'}
                  </span>
                </div>
              )}
            </motion.div>
          ) : stage === 'compact' && config.shape === 'bubble' ? (
            /* 2A. COMPACT BUBBLE STAGE ("ILHA BOLINHA") */
            <motion.div
              key="stage-compact-bubble"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.14 }}
              className="relative w-full h-full rounded-full flex items-center justify-center"
              title="Arraste para mover • Passe o mouse ou clique para abrir"
            >
              {/* Inner circular content */}
              {runtime.media?.albumArt ? (
                <div className="relative w-full h-full p-1 rounded-full overflow-hidden flex items-center justify-center">
                  <img
                    src={runtime.media.albumArt}
                    alt="Capa"
                    className={`w-full h-full rounded-full object-cover ${
                      runtime.media.isPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '10s' }}
                  />
                  <div className="absolute inset-0 bg-black/35 rounded-full flex items-center justify-center">
                    <WaveformBars
                      isPlaying={Boolean(runtime.media.isPlaying)}
                      color="#ffffff"
                      barCount={3}
                      size="sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-0.5">
                  <WaveformBars
                    isPlaying={Boolean(runtime.media?.isPlaying)}
                    color={dynamicAccent}
                    barCount={4}
                    size="sm"
                  />
                  <span className="text-[9px] font-bold text-zinc-300 tabular-nums leading-none">
                    {clockText}
                  </span>
                </div>
              )}

              {/* Top-Right Notification Count Badge on Bubble */}
              {unreadNotifications.length > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center text-white shadow-lg border border-black/50"
                  style={{ backgroundColor: unreadNotifications[0].accentColor }}
                >
                  {unreadNotifications.length}
                </span>
              )}

              {/* Bottom-Right Microphone Status Mini Button on Bubble */}
              {config.behavior.showMicIndicatorInCompact && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.islandApi?.audioAction('toggle-mic-mute');
                  }}
                  title={
                    runtime.audio.micMuted
                      ? 'Microfone Mutado (Clique para ativar)'
                      : 'Microfone Ativo (Clique para mutar)'
                  }
                  className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center shadow-md border border-black/60 transition-transform hover:scale-110 ${
                    runtime.audio.micMuted
                      ? 'bg-rose-500 text-white'
                      : 'bg-emerald-500 text-white'
                  }`}
                >
                  {runtime.audio.micMuted ? (
                    <MicOff className="w-2.5 h-2.5" />
                  ) : (
                    <Mic className="w-2.5 h-2.5" />
                  )}
                </button>
              )}
            </motion.div>
          ) : stage === 'compact' ? (
            /* 2B. COMPACT PILL / NOTCH / CARD STAGE */
            <motion.div
              key="stage-compact"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="w-full h-full flex items-center justify-between px-3 gap-2"
              title="Arraste para mover • Passe o mouse ou clique para abrir"
            >
              {/* Left Compact Slot */}
              <div className="flex items-center gap-2 min-w-0">
                {runtime.media ? (
                  <>
                    {runtime.media.albumArt ? (
                      <img
                        src={runtime.media.albumArt}
                        alt="Capa"
                        className={`w-6 h-6 rounded-full object-cover shrink-0 border border-white/15 ${
                          runtime.media.isPlaying ? 'animate-spin' : ''
                        }`}
                        style={{ animationDuration: '9s' }}
                      />
                    ) : (
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${dynamicAccent}33`, color: dynamicAccent }}
                      >
                        <Music2 className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <span className="text-xs font-medium truncate max-w-[92px] text-zinc-200">
                      {runtime.media.title}
                    </span>
                  </>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                    <Clock className="w-3.5 h-3.5" style={{ color: dynamicAccent }} />
                    <span className="tabular-nums">{clockText}</span>
                  </div>
                )}
              </div>

              {/* Center passive camera dot aesthetic */}
              <div className="w-2 h-2 rounded-full bg-zinc-900 border border-white/10 shrink-0" />

              {/* Right Compact Slot */}
              <div className="flex items-center gap-2 shrink-0">
                {config.behavior.showMicIndicatorInCompact && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.islandApi?.audioAction('toggle-mic-mute');
                    }}
                    title={
                      runtime.audio.micMuted
                        ? 'Microfone Mutado (Clique para ativar)'
                        : 'Microfone Ativo (Clique para mutar)'
                    }
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                      runtime.audio.micMuted
                        ? 'bg-rose-500/25 text-rose-400 border border-rose-500/40'
                        : 'bg-white/5 hover:bg-white/15 text-emerald-400'
                    }`}
                  >
                    {runtime.audio.micMuted ? (
                      <MicOff className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {unreadNotifications.length > 0 && (
                  <div
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                    style={{
                      backgroundColor: `${unreadNotifications[0].accentColor}28`,
                      color: unreadNotifications[0].accentColor,
                      border: `1px solid ${unreadNotifications[0].accentColor}55`
                    }}
                  >
                    <Bell className="w-2.5 h-2.5" />
                    <span>{unreadNotifications.length}</span>
                  </div>
                )}

                <WaveformBars
                  isPlaying={Boolean(runtime.media?.isPlaying)}
                  color={dynamicAccent}
                  barCount={4}
                  size="sm"
                />
              </div>
            </motion.div>
          ) : stage === 'hover' ? (
            /* 3. HOVER STAGE (Quick Preview & Fast Controls) */
            <motion.div
              key="stage-hover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full flex items-center justify-between px-3.5 gap-3"
            >
              {/* Track / Status Preview */}
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {runtime.media?.albumArt ? (
                  <img
                    src={runtime.media.albumArt}
                    alt="Capa"
                    className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-md border border-white/10"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${dynamicAccent}26`, color: dynamicAccent }}
                  >
                    <Music2 className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate text-white">
                    {runtime.media ? runtime.media.title : 'Ilha Dinâmica Ativa'}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {runtime.media
                      ? runtime.media.artist || runtime.media.appName
                      : `Vol ${runtime.audio.volume}% • Segure e arraste para mover`}
                  </p>
                </div>
              </div>

              {/* Quick Actions in Hover: Play/Pause, Next, Mic Mute, Shape Toggle, Notifications Badge */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.islandApi?.mediaAction('play-pause');
                  }}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  title="Play / Pause"
                >
                  {runtime.media?.isPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.islandApi?.mediaAction('next');
                  }}
                  className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center transition-colors"
                  title="Próxima Música"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                {/* Quick Microphone Mute/Unmute Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.islandApi?.audioAction('toggle-mic-mute');
                  }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    runtime.audio.micMuted
                      ? 'bg-rose-500/25 hover:bg-rose-500/35 text-rose-400 border border-rose-500/40'
                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30'
                  }`}
                  title={
                    runtime.audio.micMuted
                      ? 'Desmutar Microfone (Ctrl+Shift+M)'
                      : 'Mutar Microfone (Ctrl+Shift+M)'
                  }
                >
                  {runtime.audio.micMuted ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>

                {/* Quick Toggle Bubble <-> Pill */}
                <button
                  type="button"
                  onClick={toggleBubbleShape}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    config.shape === 'bubble'
                      ? 'bg-violet-500/25 text-violet-300 border border-violet-500/40'
                      : 'bg-white/5 hover:bg-white/15 text-zinc-300'
                  }`}
                  title={
                    config.shape === 'bubble'
                      ? 'Modo Bolinha ativo (Clique para mudar para Pílula)'
                      : 'Transformar em Ilha Bolinha'
                  }
                >
                  <CircleDot className="w-3.5 h-3.5" />
                </button>

                {unreadNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab('notifications');
                      setStage('expanded');
                    }}
                    className="px-2 h-7 rounded-full bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/40 text-violet-300 flex items-center gap-1 text-xs font-bold"
                    title="Ver Mensagens"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{unreadNotifications.length}</span>
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            /* 4. EXPANDED STAGE (Full Control Deck) */
            <motion.div
              key="stage-expanded"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-full flex flex-col justify-between p-4"
            >
              {/* Top Header Navigation Bar + Drag Handle */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-full border border-white/10">
                  <button
                    type="button"
                    onClick={() => setActiveTab('media')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                      activeTab === 'media'
                        ? 'bg-white/15 text-white shadow'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Music2 className="w-3.5 h-3.5" style={{ color: dynamicAccent }} />
                    <span>Mídia</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('notifications')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                      activeTab === 'notifications'
                        ? 'bg-white/15 text-white shadow'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mensagens</span>
                    {unreadNotifications.length > 0 && (
                      <span className="px-1.5 py-0.2 bg-sky-500/30 text-sky-300 rounded-full text-[10px] font-bold">
                        {unreadNotifications.length}
                      </span>
                    )}
                  </button>
                </div>

                {/* Center Drag Grip Handle */}
                <div
                  data-drag-handle="true"
                  title={
                    config.position.lockPosition
                      ? 'Posição travada (clique no cadeado ao lado para destravar)'
                      : 'Segure e arraste aqui para mover a Ilha para onde quiser'
                  }
                  className={`flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] transition-colors ${
                    config.position.lockPosition
                      ? 'border-white/5 text-zinc-600 cursor-not-allowed'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/10 text-zinc-400 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  <GripHorizontal className="w-3.5 h-3.5" />
                </div>

                {/* Right Quick Controls: Mic Mute, Bubble Toggle, Lock Position, Settings, Collapse */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => window.islandApi?.audioAction('toggle-mic-mute')}
                    className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold border transition-all ${
                      runtime.audio.micMuted
                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                    title="Alternar Mute/Desmute do Microfone (Ctrl+Shift+M)"
                  >
                    {runtime.audio.micMuted ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Mudo</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>Mic</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleBubbleShape}
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                      config.shape === 'bubble'
                        ? 'bg-violet-500/25 border-violet-400/50 text-violet-300'
                        : 'bg-white/5 hover:bg-white/15 border-white/10 text-zinc-300 hover:text-white'
                    }`}
                    title={
                      config.shape === 'bubble'
                        ? 'Voltar para Formato Pílula'
                        : 'Mudar para Ilha Bolinha'
                    }
                  >
                    <CircleDot className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleGhostMode}
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                      (config.behavior.ghostMode ?? 'always') !== 'off'
                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                        : 'bg-white/5 hover:bg-white/15 border-white/10 text-zinc-400 hover:text-white'
                    }`}
                    title={
                      (config.behavior.ghostMode ?? 'always') !== 'off'
                        ? 'Modo Fantasma Ativo: Cliques rápidos passam para a janela de trás (Clique para desativar)'
                        : 'Ativar Modo Fantasma Atravessável (Não atrapalhar abas)'
                    }
                  >
                    <Ghost className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleLockPosition}
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                      config.position.lockPosition
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                        : 'bg-white/5 hover:bg-white/15 border-white/10 text-zinc-300 hover:text-white'
                    }`}
                    title={
                      config.position.lockPosition
                        ? 'Posição Travada (Clique para permitir arrastar)'
                        : 'Travar Posição Atual'
                    }
                  >
                    {config.position.lockPosition ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => window.islandApi?.openSettingsStudio()}
                    className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                    title="Abrir Estúdio de Personalização (Ctrl+Shift+I)"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setStage('compact')}
                    className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                    title="Recolher Ilha"
                  >
                    {expandUpwards ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Main Tab Body */}
              {activeTab === 'media' ? (
                <div className="flex-1 flex flex-col justify-between mt-3 gap-2.5">
                  {/* Track Card */}
                  <div className="flex items-center gap-3.5">
                    <div className="relative shrink-0">
                      {runtime.media?.albumArt ? (
                        <img
                          src={runtime.media.albumArt}
                          alt="Capa do Álbum"
                          className="w-14 h-14 rounded-2xl object-cover shadow-lg border border-white/15"
                          style={{
                            boxShadow: `0 8px 24px -4px ${hexToRgba(dynamicAccent, 0.55)}`
                          }}
                        />
                      ) : (
                        <div
                          className="w-14 h-14 rounded-2xl flex items-center justify-center border border-white/10"
                          style={{
                            background: `linear-gradient(135deg, ${hexToRgba(
                              dynamicAccent,
                              0.35
                            )}, rgba(255,255,255,0.04))`
                          }}
                        >
                          <Music2 className="w-6 h-6" style={{ color: dynamicAccent }} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: `${dynamicAccent}26`,
                            color: dynamicAccent
                          }}
                        >
                          {runtime.media?.appName || 'Player do Sistema'}
                        </span>
                        {!runtime.media && (
                          <button
                            type="button"
                            onClick={() =>
                              window.islandApi?.simulateEvent({
                                kind: 'media',
                                title: 'Midnight City',
                                artist: 'M83 • Hurry Up, We’re Dreaming',
                                isPlaying: true,
                                paletteColor: '#8b5cf6'
                              })
                            }
                            className="text-[10px] text-zinc-400 hover:text-white underline flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            Simular Música
                          </button>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white truncate mt-0.5">
                        {runtime.media ? runtime.media.title : 'Nenhuma mídia em reprodução'}
                      </h3>
                      <p className="text-xs text-zinc-400 truncate">
                        {runtime.media
                          ? runtime.media.artist || runtime.media.album || 'Artista desconhecido'
                          : 'Abra o Spotify, YouTube ou clique em Simular Música'}
                      </p>
                    </div>

                    <WaveformBars
                      isPlaying={Boolean(runtime.media?.isPlaying)}
                      color={dynamicAccent}
                      barCount={5}
                      size="md"
                    />
                  </div>

                  {/* Progress & Media Transport Row */}
                  <div className="space-y-1.5">
                    {runtime.media && runtime.media.durationSec > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-zinc-400 tabular-nums w-8">
                          {formatSeconds(runtime.media.positionSec)}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, runtime.media.durationSec)}
                          value={Math.min(runtime.media.positionSec, runtime.media.durationSec)}
                          onChange={(e) =>
                            window.islandApi?.mediaAction('seek', Number(e.target.value))
                          }
                          className="flex-1 h-1.5 bg-white/15 rounded-lg appearance-none cursor-pointer"
                          style={{ accentColor: dynamicAccent }}
                        />
                        <span className="text-[10px] text-zinc-400 tabular-nums w-8 text-right">
                          {formatSeconds(runtime.media.durationSec)}
                        </span>
                      </div>
                    )}

                    {/* Bottom Controls: Transport Buttons + Speaker Volume Slider */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => window.islandApi?.mediaAction('prev')}
                          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center transition-colors"
                          title="Faixa Anterior"
                        >
                          <SkipBack className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => window.islandApi?.mediaAction('play-pause')}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-md transition-transform active:scale-95"
                          style={{ backgroundColor: dynamicAccent }}
                          title="Play / Pause"
                        >
                          {runtime.media?.isPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 ml-0.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.islandApi?.mediaAction('next')}
                          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center transition-colors"
                          title="Próxima Faixa"
                        >
                          <SkipForward className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex-1 flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                        <button
                          type="button"
                          onClick={() => window.islandApi?.audioAction('toggle-mute')}
                          className="text-zinc-300 hover:text-white transition-colors"
                          title={runtime.audio.muted ? 'Ativar Som' : 'Silenciar Som'}
                        >
                          {runtime.audio.muted || runtime.audio.volume === 0 ? (
                            <VolumeX className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={runtime.audio.muted ? 0 : runtime.audio.volume}
                          onChange={(e) =>
                            window.islandApi?.audioAction('set-volume', Number(e.target.value))
                          }
                          className="flex-1 h-1.5 bg-white/15 rounded-lg appearance-none cursor-pointer"
                          style={{ accentColor: dynamicAccent }}
                        />
                        <span className="text-[11px] font-semibold tabular-nums w-8 text-right text-zinc-300">
                          {runtime.audio.muted ? '0%' : `${runtime.audio.volume}%`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* NOTIFICATIONS / MESSAGES TAB */
                <div className="flex-1 flex flex-col justify-between mt-2.5 overflow-hidden">
                  <div className="flex items-center justify-between mb-1.5 px-1">
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span>
                        {runtime.notifications.length} mensage
                        {runtime.notifications.length === 1 ? 'm' : 'ns'} recente
                        {runtime.notifications.length === 1 ? '' : 's'}
                      </span>
                      {config.behavior.privacyModeBlurMessages && (
                        <span className="flex items-center gap-1 text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          <EyeOff className="w-3 h-3" />
                          Privacidade
                        </span>
                      )}
                    </div>
                    {runtime.notifications.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => window.islandApi?.notificationAction('mark-all-read')}
                          className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                        >
                          <CheckCheck className="w-3 h-3" />
                          Lidas
                        </button>
                        <button
                          type="button"
                          onClick={() => window.islandApi?.notificationAction('clear-all')}
                          className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Limpar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                    {runtime.notifications.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500 py-4">
                        <Bell className="w-6 h-6 mb-1 opacity-50" />
                        <p className="text-xs">Nenhuma mensagem recente dos apps monitorados.</p>
                      </div>
                    ) : (
                      runtime.notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => window.islandApi?.notificationAction('mark-read', n.id)}
                          className={`group flex items-start justify-between gap-2.5 p-2 rounded-xl border transition-all ${
                            n.read
                              ? 'bg-white/[0.03] border-white/5 opacity-75'
                              : 'bg-white/[0.07] border-white/15'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: n.accentColor }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded"
                                  style={{
                                    backgroundColor: `${n.accentColor}24`,
                                    color: n.accentColor
                                  }}
                                >
                                  {n.appName}
                                </span>
                                <span className="text-xs font-semibold text-white truncate">
                                  {n.sender}
                                </span>
                              </div>
                              <p
                                className={`text-xs text-zinc-300 truncate mt-0.5 ${
                                  config.behavior.privacyModeBlurMessages
                                    ? 'blur-[4px] group-hover:blur-none transition-all'
                                    : ''
                                }`}
                              >
                                {n.message}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.islandApi?.notificationAction('dismiss', n.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-white p-1 transition-opacity"
                            title="Remover"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
