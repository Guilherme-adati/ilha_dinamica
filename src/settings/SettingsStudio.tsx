import {
  Bell,
  Check,
  Code2,
  Download,
  EyeOff,
  Ghost,
  Layers,
  Layout,
  MessageSquarePlus,
  Mic,
  MicOff,
  Monitor,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { DEFAULT_THEME_CONFIG, THEME_PRESETS } from '../shared/defaultThemes';
import {
  AllowedAppRule,
  GhostModePolicy,
  IslandShapeMode,
  IslandThemeConfig,
  SpringPreset,
  SystemRuntimeState
} from '../shared/types';

type StudioTab = 'appearance' | 'dimensions' | 'apps' | 'system' | 'simulator';

export const SettingsStudio: React.FC = () => {
  const [config, setConfig] = useState<IslandThemeConfig>(DEFAULT_THEME_CONFIG);
  const [presets, setPresets] = useState<IslandThemeConfig[]>(THEME_PRESETS);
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

  const [activeTab, setActiveTab] = useState<StudioTab>('appearance');
  const [newAppName, setNewAppName] = useState('');
  const [newAppKeyword, setNewAppKeyword] = useState('');
  const [newAppColor, setNewAppColor] = useState('#10b981');

  const [simApp, setSimApp] = useState('WhatsApp');
  const [simSender, setSimSender] = useState('Lucas • Design Team');
  const [simMessage, setSimMessage] = useState(
    'O novo visual da Ilha Dinâmica ficou animal! 🔥'
  );
  const [simColor, setSimColor] = useState('#25D366');

  const [jsonText, setJsonText] = useState('');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 2600);
  };

  useEffect(() => {
    if (!window.islandApi) return;

    window.islandApi
      .getInitialState()
      .then(({ state, config: initialCfg, presets: initialPresets }) => {
        setRuntime(state);
        setConfig(initialCfg);
        if (initialPresets?.length) setPresets(initialPresets);
        setJsonText(JSON.stringify(initialCfg, null, 2));
      });

    const unsubState = window.islandApi.onStateUpdate((newState) => {
      setRuntime(newState);
    });

    const unsubConfig = window.islandApi.onConfigUpdate((newCfg) => {
      setConfig(newCfg);
      setJsonText(JSON.stringify(newCfg, null, 2));
    });

    return () => {
      unsubState();
      unsubConfig();
    };
  }, []);

  const updateConfig = async (partial: Partial<IslandThemeConfig>) => {
    const next = { ...config, ...partial };
    setConfig(next);
    if (window.islandApi) {
      await window.islandApi.updateConfig(partial);
    }
  };

  const handleApplyPreset = async (presetId: string) => {
    if (!window.islandApi) return;
    const updated = await window.islandApi.applyPreset(presetId);
    setConfig(updated);
    showToast(`Tema "${updated.name}" aplicado em tempo real!`);
  };

  const handleSpringPresetChange = (preset: SpringPreset) => {
    const map: Record<SpringPreset, { stiffness: number; damping: number; mass: number }> = {
      'apple-smooth': { stiffness: 380, damping: 28, mass: 0.85 },
      bouncy: { stiffness: 440, damping: 20, mass: 0.8 },
      snappy: { stiffness: 540, damping: 34, mass: 0.65 },
      custom: {
        stiffness: config.animation.stiffness,
        damping: config.animation.damping,
        mass: config.animation.mass
      }
    };
    const vals = map[preset];
    updateConfig({
      animation: {
        preset,
        ...vals
      }
    });
  };

  const handleAddAppRule = (nameOverride?: string) => {
    const name = (nameOverride || newAppName).trim();
    if (!name) return;
    const keyword = (nameOverride ? nameOverride : newAppKeyword || name).trim().toLowerCase();

    const newRule: AllowedAppRule = {
      id: `app-${Date.now()}`,
      name,
      matchKeywords: [keyword],
      enabled: true,
      accentColor: newAppColor
    };

    updateConfig({
      allowedApps: [newRule, ...config.allowedApps]
    });
    setNewAppName('');
    setNewAppKeyword('');
    showToast(`Aplicativo "${name}" adicionado ao monitoramento!`);
  };

  const handleToggleAppRule = (id: string) => {
    updateConfig({
      allowedApps: config.allowedApps.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      )
    });
  };

  const handleUpdateAppRule = (id: string, patch: Partial<AllowedAppRule>) => {
    updateConfig({
      allowedApps: config.allowedApps.map((r) => (r.id === id ? { ...r, ...patch } : r))
    });
  };

  const handleDeleteAppRule = (id: string) => {
    updateConfig({
      allowedApps: config.allowedApps.filter((r) => r.id !== id)
    });
  };

  const handleImportJson = async () => {
    try {
      if (!window.islandApi) return;
      const updated = await window.islandApi.importConfigJson(jsonText);
      setConfig(updated);
      showToast('Configuração JSON importada com sucesso!');
    } catch {
      showToast('Erro: JSON inválido. Verifique a formatação.');
    }
  };

  return (
    <div className="w-screen h-screen bg-[#08080e] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* Top Studio Header */}
      <header className="h-16 px-6 border-b border-white/10 bg-[#0c0c14]/90 backdrop-blur-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 to-sky-500 flex items-center justify-center shadow-lg shadow-violet-600/25">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">
                Ilha Dinâmica Studio
              </h1>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Rodando na Bandeja
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Todas as alterações são aplicadas na Ilha em tempo real • Fechar esta janela mantém a Ilha ativa na bandeja
            </p>
          </div>
        </div>

        {/* Right Header Controls: Shape Toggle, Mic Quick Toggle, Pause Island, Test Notification */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              updateConfig({
                behavior: {
                  ...config.behavior,
                  ghostMode:
                    (config.behavior.ghostMode ?? 'always') === 'off' ? 'always' : 'off'
                }
              })
            }
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              (config.behavior.ghostMode ?? 'always') !== 'off'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
            title="Quando ativo, a ilha fica translúcida e deixa cliques rápidos atravessarem para as abas atrás dela"
          >
            <Ghost className="w-4 h-4 text-sky-400" />
            <span>
              {(config.behavior.ghostMode ?? 'always') !== 'off'
                ? 'Fantasma: Ativo 👻'
                : 'Fantasma: Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              updateConfig({
                shape: config.shape === 'bubble' ? 'pill' : 'bubble'
              })
            }
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              config.shape === 'bubble'
                ? 'bg-violet-500/25 border-violet-400 text-violet-200'
                : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Layers className="w-4 h-4 text-violet-400" />
            <span>{config.shape === 'bubble' ? 'Modo: Bolinha 🔵' : 'Mudar p/ Bolinha'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.islandApi?.audioAction('toggle-mic-mute')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              runtime.audio.micMuted
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            {runtime.audio.micMuted ? (
              <>
                <MicOff className="w-4 h-4" />
                <span>Microfone Mutado</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Microfone Ativo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.islandApi?.toggleIslandPaused()}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              runtime.islandPaused
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
            }`}
          >
            {runtime.islandPaused ? (
              <>
                <Play className="w-4 h-4" />
                <span>Exibir Ilha</span>
              </>
            ) : (
              <>
                <Pause className="w-4 h-4" />
                <span>Pausar Ilha</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              window.islandApi?.simulateEvent({
                kind: 'notification',
                appName: 'WhatsApp',
                sender: 'Teste Rápido ✨',
                message: 'Popup disparado pelo Estúdio de Personalização!',
                accentColor: '#25D366'
              })
            }
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/25 transition-all"
          >
            <Bell className="w-4 h-4" />
            <span>Testar Popup na Ilha</span>
          </button>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar Navigation */}
        <aside className="w-64 border-r border-white/10 bg-[#0b0b12] p-4 flex flex-col justify-between shrink-0">
          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('appearance')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'appearance'
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Temas & Aparência Visual</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dimensions')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'dimensions'
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Layout className="w-4 h-4" />
              <span>Dimensões, Posição & Física</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('apps')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'apps'
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>Aplicativos & Mensagens</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('system')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'system'
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Microfone, Sistema & Bandeja</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('simulator')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'simulator'
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>Simulador & JSON / CSS</span>
            </button>
          </nav>

          {/* Bottom Reset & Info Card */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-[11px] text-zinc-400 space-y-1">
              <div className="font-semibold text-zinc-200 flex items-center justify-between">
                <span>Atalhos Globais</span>
                <span className="text-violet-400">Ativos</span>
              </div>
              <p>• Estúdio: <code className="text-zinc-200">Ctrl+Shift+I</code></p>
              <p>• Mute Mic: <code className="text-zinc-200">Ctrl+Shift+M</code></p>
              <p>• Volume: <code className="text-zinc-200">Scroll na Ilha</code></p>
            </div>

            <button
              type="button"
              onClick={() => handleApplyPreset('apple-dynamic-pill')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão Apple</span>
            </button>
          </div>
        </aside>

        {/* Right Main Editor Area */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {statusToast && (
            <div className="fixed bottom-5 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold shadow-xl backdrop-blur-md">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{statusToast}</span>
            </div>
          )}

          {/* TAB 1: APPEARANCE & THEMES */}
          {activeTab === 'appearance' && (
            <div className="space-y-6 max-w-4xl">
              {/* Theme Presets Gallery */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    Galeria de Temas Prontos (Presets)
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Escolha uma base visual e personalize qualquer detalhe abaixo.
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {presets.map((preset) => {
                    const isSelected = config.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'bg-violet-600/20 border-violet-500 shadow-lg shadow-violet-600/15'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-6 h-6 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.appearance.accentColor }}
                          />
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white/10 text-zinc-300">
                            {preset.shape}
                          </span>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">{preset.name}</p>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            Blur {preset.appearance.backdropBlurPx}px • Raio {preset.dimensions.borderRadius}px
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Shape Mode Selector */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-sky-400" />
                  Formato Estrutural da Ilha
                </h2>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(
                    [
                      {
                        id: 'pill',
                        title: 'Pílula Flutuante (iPhone)',
                        desc: 'Cápsula arredondada flutuando levemente abaixo do topo'
                      },
                      {
                        id: 'bubble',
                        title: 'Ilha Bolinha (Bubble)',
                        desc: 'Círculo flutuante com anel luminoso que estica ao interagir'
                      },
                      {
                        id: 'notch',
                        title: 'Notch de Topo (MacBook)',
                        desc: 'Colado na borda superior com cantos superiores retos'
                      },
                      {
                        id: 'floating-card',
                        title: 'Card Moderno',
                        desc: 'Painel retangular com cantos suaves estilo widget desktop'
                      }
                    ] as { id: IslandShapeMode; title: string; desc: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        updateConfig({
                          shape: item.id,
                          position: {
                            ...config.position,
                            offsetY: item.id === 'notch' ? 0 : Math.max(8, config.position.offsetY)
                          }
                        })
                      }
                      className={`p-4 rounded-xl border text-left transition-all ${
                        config.shape === item.id
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-white/[0.02] border-white/10 text-zinc-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <p className="text-xs font-bold">{item.title}</p>
                      <p className="text-[11px] text-zinc-400 mt-1">{item.desc}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Colors, Glassmorphism & Glow */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-5">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Palette className="w-4 h-4 text-pink-400" />
                  Cores, Glassmorphism (Blur) & Brilho Dinâmico
                </h2>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <label className="space-y-1.5">
                    <span className="text-xs text-zinc-300 font-medium">Cor de Fundo</span>
                    <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/10">
                      <input
                        type="color"
                        value={config.appearance.backgroundColor}
                        onChange={(e) =>
                          updateConfig({
                            appearance: {
                              ...config.appearance,
                              backgroundColor: e.target.value
                            }
                          })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {config.appearance.backgroundColor}
                      </span>
                    </div>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs text-zinc-300 font-medium">Cor de Destaque</span>
                    <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/10">
                      <input
                        type="color"
                        value={config.appearance.accentColor}
                        onChange={(e) =>
                          updateConfig({
                            appearance: {
                              ...config.appearance,
                              accentColor: e.target.value
                            }
                          })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {config.appearance.accentColor}
                      </span>
                    </div>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs text-zinc-300 font-medium">Cor da Borda</span>
                    <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/10">
                      <input
                        type="color"
                        value={config.appearance.borderColor}
                        onChange={(e) =>
                          updateConfig({
                            appearance: {
                              ...config.appearance,
                              borderColor: e.target.value
                            }
                          })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {config.appearance.borderColor}
                      </span>
                    </div>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs text-zinc-300 font-medium">Cor do Texto</span>
                    <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/10">
                      <input
                        type="color"
                        value={config.appearance.textColor}
                        onChange={(e) =>
                          updateConfig({
                            appearance: {
                              ...config.appearance,
                              textColor: e.target.value
                            }
                          })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {config.appearance.textColor}
                      </span>
                    </div>
                  </label>
                </div>

                {/* Sliders for Opacity, Blur, Glow, Border, Font Scale */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Opacidade do Fundo</span>
                      <span className="font-semibold text-violet-300">
                        {Math.round(config.appearance.backgroundOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.02}
                      value={config.appearance.backgroundOpacity}
                      onChange={(e) =>
                        updateConfig({
                          appearance: {
                            ...config.appearance,
                            backgroundOpacity: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Desfoque (Backdrop Blur)</span>
                      <span className="font-semibold text-violet-300">
                        {config.appearance.backdropBlurPx}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={config.appearance.backdropBlurPx}
                      onChange={(e) =>
                        updateConfig({
                          appearance: {
                            ...config.appearance,
                            backdropBlurPx: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Intensidade do Brilho Externo (Glow)</span>
                      <span className="font-semibold text-violet-300">
                        {Math.round(config.appearance.glowIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.appearance.glowIntensity}
                      onChange={(e) =>
                        updateConfig({
                          appearance: {
                            ...config.appearance,
                            glowIntensity: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Escala da Fonte</span>
                      <span className="font-semibold text-violet-300">
                        {Math.round(config.appearance.fontScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.25}
                      step={0.05}
                      value={config.appearance.fontScale}
                      onChange={(e) =>
                        updateConfig({
                          appearance: {
                            ...config.appearance,
                            fontScale: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Dynamic Album Art Color Extraction Toggle */}
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Extrair Cor Dinâmica da Capa da Música
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Ilumina automaticamente as ondas sonoras, botões e brilho da ilha com a cor dominante do álbum atual
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.appearance.useDynamicAlbumColor}
                    onChange={(e) =>
                      updateConfig({
                        appearance: {
                          ...config.appearance,
                          useDynamicAlbumColor: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: DIMENSIONS, POSITION & SPRING PHYSICS */}
          {activeTab === 'dimensions' && (
            <div className="space-y-6 max-w-4xl">
              {/* Monitor & Screen Position */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-sky-400" />
                      Monitor, Posicionamento & Arraste com o Mouse
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Você pode clicar, segurar e arrastar a Ilha (ou Bolinha) diretamente com o mouse para qualquer lugar da tela!
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.islandApi) return;
                      const updated = await window.islandApi.resetPosition();
                      setConfig(updated);
                      showToast('Ilha centralizada novamente no topo do monitor!');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Centralizar no Topo</span>
                  </button>
                </div>

                {/* Drag Status & Lock Position Toggle */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-white">Modo de Posição Atual</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {config.position.useCustomPosition
                          ? `Arrastada Livremente (X: ${config.position.customX}px, Y: ${config.position.customY}px)`
                          : `Alinhada no Topo (${
                              config.position.align === 'center'
                                ? 'Centro'
                                : config.position.align === 'left'
                                ? 'Esquerda'
                                : 'Direita'
                            })`}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        config.position.useCustomPosition
                          ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                          : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {config.position.useCustomPosition ? 'Livre (Mouse)' : 'Alinhada'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                    <div className="pr-3">
                      <p className="text-xs font-semibold text-white">
                        Travar Posição (Bloquear Arraste)
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Impede que a ilha seja movida acidentalmente com o mouse
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(config.position.lockPosition)}
                      onChange={(e) =>
                        updateConfig({
                          position: {
                            ...config.position,
                            lockPosition: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1.5">
                    <span className="text-xs text-zinc-300">Monitor Exibido</span>
                    <select
                      value={config.position.monitorIndex}
                      onChange={(e) =>
                        updateConfig({
                          position: {
                            ...config.position,
                            useCustomPosition: false,
                            expandUpwards: false,
                            monitorIndex: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {runtime.monitors.length === 0 ? (
                        <option value={0}>Monitor Principal (Padrão)</option>
                      ) : (
                        runtime.monitors.map((m) => (
                          <option key={m.id} value={m.index}>
                            {m.label}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-xs text-zinc-300">Alinhamento Horizontal</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() =>
                            updateConfig({
                              position: {
                                ...config.position,
                                useCustomPosition: false,
                                expandUpwards: false,
                                align
                              }
                            })
                          }
                          className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                            !config.position.useCustomPosition && config.position.align === align
                              ? 'bg-violet-600/25 border-violet-500 text-white'
                              : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {align === 'left'
                            ? 'Esquerda'
                            : align === 'center'
                            ? 'Centro'
                            : 'Direita'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Deslocamento Horizontal (Offset X)</span>
                      <span className="font-semibold text-sky-300">
                        {config.position.offsetX}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-400}
                      max={400}
                      step={2}
                      value={config.position.offsetX}
                      onChange={(e) =>
                        updateConfig({
                          position: {
                            ...config.position,
                            useCustomPosition: false,
                            offsetX: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Distância do Topo (Offset Y)</span>
                      <span className="font-semibold text-sky-300">
                        {config.position.offsetY}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      step={1}
                      value={config.position.offsetY}
                      onChange={(e) =>
                        updateConfig({
                          position: {
                            ...config.position,
                            useCustomPosition: false,
                            offsetY: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </section>

              {/* Stage Dimensions */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-5">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layout className="w-4 h-4 text-violet-400" />
                  Tamanhos em Cada Estágio (Bolinha, Compacta, Hover e Expandida)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2 p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/30">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-violet-200 font-semibold">
                        🔵 Diâmetro da Ilha no Modo "Bolinha" (Bubble Size)
                      </span>
                      <span className="font-bold text-violet-300">
                        {config.dimensions.bubbleSize || 56}px × {config.dimensions.bubbleSize || 56}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={92}
                      value={config.dimensions.bubbleSize || 56}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            bubbleSize: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Largura Compacta (Pílula/Notch)</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.compactWidth}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={320}
                      value={config.dimensions.compactWidth}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            compactWidth: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Altura Compacta</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.compactHeight}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={28}
                      max={56}
                      value={config.dimensions.compactHeight}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            compactHeight: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Largura no Hover (Preview)</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.hoverWidth}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={260}
                      max={460}
                      value={config.dimensions.hoverWidth}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            hoverWidth: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Altura no Hover (Preview)</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.hoverHeight}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={42}
                      max={84}
                      value={config.dimensions.hoverHeight}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            hoverHeight: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Largura Expandida</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.expandedWidth}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={340}
                      max={540}
                      value={config.dimensions.expandedWidth}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            expandedWidth: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Altura Expandida</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.expandedHeight}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={190}
                      max={320}
                      value={config.dimensions.expandedHeight}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            expandedHeight: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Arredondamento das Bordas (Border Radius)</span>
                      <span className="font-semibold text-violet-300">
                        {config.dimensions.borderRadius}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={44}
                      value={config.dimensions.borderRadius}
                      onChange={(e) =>
                        updateConfig({
                          dimensions: {
                            ...config.dimensions,
                            borderRadius: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </section>

              {/* Spring Physics Section */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  Física da Animação (Mola Elástica)
                </h2>

                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'apple-smooth', label: 'Suave Apple (Recomendado)' },
                      { id: 'bouncy', label: 'Super Elástica (Bouncy)' },
                      { id: 'snappy', label: 'Ultra Rápida (Snappy)' }
                    ] as { id: SpringPreset; label: string }[]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSpringPresetChange(p.id)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        config.animation.preset === p.id
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Rigidez da Mola (Stiffness)</span>
                      <span className="font-semibold text-emerald-300">
                        {config.animation.stiffness}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={180}
                      max={650}
                      step={10}
                      value={config.animation.stiffness}
                      onChange={(e) =>
                        updateConfig({
                          animation: {
                            ...config.animation,
                            preset: 'custom',
                            stiffness: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">Amortecimento (Damping)</span>
                      <span className="font-semibold text-emerald-300">
                        {config.animation.damping}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={48}
                      step={1}
                      value={config.animation.damping}
                      onChange={(e) =>
                        updateConfig({
                          animation: {
                            ...config.animation,
                            preset: 'custom',
                            damping: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: APPS & NOTIFICATIONS */}
          {activeTab === 'apps' && (
            <div className="space-y-6 max-w-4xl">
              {/* Privacy & Notification Timing */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  Comportamento das Mensagens & Modo Privacidade
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="pr-3">
                      <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                        Modo Privacidade (Borrar Mensagens)
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Oculta o texto da mensagem com blur e só revela ao passar o mouse em cima
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.behavior.privacyModeBlurMessages}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            privacyModeBlurMessages: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col justify-center">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-zinc-300 font-medium">
                        Duração do Popup de Mensagem
                      </span>
                      <span className="font-semibold text-amber-300">
                        {config.behavior.notificationPopupDurationSec} segundos
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={15}
                      value={config.behavior.notificationPopupDurationSec}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            notificationPopupDurationSec: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </section>

              {/* Add New App Rule + Auto-discovered Apps */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    Adicionar Aplicativo Monitorado
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Defina quais aplicativos podem exibir mensagens na sua Ilha Dinâmica.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    placeholder="Nome do App (ex: Notion, Instagram)"
                    value={newAppName}
                    onChange={(e) => setNewAppName(e.target.value)}
                    className="flex-1 min-w-[180px] bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Identificador/Palavra-chave (opcional)"
                    value={newAppKeyword}
                    onChange={(e) => setNewAppKeyword(e.target.value)}
                    className="flex-1 min-w-[180px] bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="color"
                    value={newAppColor}
                    onChange={(e) => setNewAppColor(e.target.value)}
                    className="w-9 h-9 rounded-xl bg-transparent cursor-pointer"
                    title="Cor do Badge do Aplicativo"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddAppRule()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar App</span>
                  </button>
                </div>

                {/* Auto-discovered apps chips */}
                {runtime.discoveredApps.length > 0 && (
                  <div className="pt-2">
                    <p className="text-[11px] text-zinc-400 mb-2">
                      Aplicativos detectados recentemente no sistema (clique para adicionar):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {runtime.discoveredApps.map((appName) => (
                        <button
                          key={appName}
                          type="button"
                          onClick={() => handleAddAppRule(appName)}
                          className="px-2.5 py-1 rounded-full text-[11px] bg-white/5 hover:bg-white/15 border border-white/10 text-zinc-300 flex items-center gap-1 transition-colors"
                        >
                          <Plus className="w-3 h-3 text-emerald-400" />
                          <span>{appName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Configured Apps List */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white">
                  Aplicativos Configurados ({config.allowedApps.filter((a) => a.enabled).length} ativos)
                </h2>

                <div className="space-y-2.5">
                  {config.allowedApps.map((appRule) => (
                    <div
                      key={appRule.id}
                      className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition-all ${
                        appRule.enabled
                          ? 'bg-white/[0.04] border-white/15'
                          : 'bg-white/[0.01] border-white/5 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <input
                          type="checkbox"
                          checked={appRule.enabled}
                          onChange={() => handleToggleAppRule(appRule.id)}
                          className="w-4 h-4 accent-violet-500 cursor-pointer"
                        />
                        <input
                          type="color"
                          value={appRule.accentColor}
                          onChange={(e) =>
                            handleUpdateAppRule(appRule.id, { accentColor: e.target.value })
                          }
                          className="w-6 h-6 rounded cursor-pointer bg-transparent"
                        />
                        <div>
                          <p className="text-xs font-bold text-white">{appRule.name}</p>
                          <p className="text-[10px] text-zinc-400">
                            Filtro ID: {appRule.matchKeywords.join(', ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-1 max-w-xs">
                        <input
                          type="text"
                          placeholder="Filtrar por palavra/remetente (opcional)"
                          value={appRule.keywordFilter || ''}
                          onChange={(e) =>
                            handleUpdateAppRule(appRule.id, { keywordFilter: e.target.value })
                          }
                          className="w-full bg-[#12121c] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteAppRule(appRule.id)}
                          className="p-1.5 text-zinc-400 hover:text-rose-400 transition-colors"
                          title="Remover aplicativo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: MICROPHONE, SYSTEM & TRAY */}
          {activeTab === 'system' && (
            <div className="space-y-6 max-w-4xl">
              {/* Smart Ghost Click-Through Mode Card */}
              <section className="p-5 rounded-2xl bg-sky-500/[0.06] border border-sky-400/25 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Ghost className="w-4 h-4 text-sky-400" />
                      Modo Fantasma Atravessável (Ghost Click-Through)
                    </h2>
                    <p className="text-xs text-zinc-300 mt-1">
                      Impede que a ilha atrapalhe seu trabalho: ela fica translúcida e **deixa cliques rápidos atravessarem direto para as abas do navegador e menus atrás dela**. Para acordar a ilha e clicar nos controles dela, basta **parar o mouse nela por 0.6s** ou **segurar a tecla `Alt`**.
                    </p>
                  </div>
                </div>

                {/* Ghost Policy Selector */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'always',
                        title: '👻 Sempre Fantasma em Repouso',
                        desc: 'Recomendado — Fica translúcida e atravessável até você acordá-la'
                      },
                      {
                        id: 'maximized-only',
                        title: '🪟 Só com Janela Maximizada',
                        desc: 'Fica sólida na Área de Trabalho e vira Fantasma quando há app maximizado'
                      },
                      {
                        id: 'off',
                        title: '🧱 Desativado (Sempre Sólida)',
                        desc: 'Comportamento clássico: bloqueia cliques atrás dela imediatamente'
                      }
                    ] as { id: GhostModePolicy; title: string; desc: string }[]
                  ).map((item) => {
                    const currentPolicy = config.behavior.ghostMode ?? 'always';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          updateConfig({
                            behavior: {
                              ...config.behavior,
                              ghostMode: item.id
                            }
                          })
                        }
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          currentPolicy === item.id
                            ? 'bg-sky-500/25 border-sky-400 text-white shadow-lg shadow-sky-500/10'
                            : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <p className="text-xs font-bold">{item.title}</p>
                        <p className="text-[11px] text-zinc-400 mt-1">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Ghost Opacity & Wake Delay Sliders */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-200 font-medium">
                        Transparência Visual em Modo Fantasma
                      </span>
                      <span className="font-bold text-sky-300">
                        {Math.round((config.behavior.ghostOpacity ?? 0.30) * 100)}% opacidade
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={0.85}
                      step={0.05}
                      value={config.behavior.ghostOpacity ?? 0.30}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            ghostOpacity: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-200 font-medium">
                        Tempo Parado c/ Mouse para Acordar Ilha
                      </span>
                      <span className="font-bold text-sky-300">
                        {((config.behavior.ghostWakeDelayMs ?? 600) / 1000).toFixed(2)}s ({config.behavior.ghostWakeDelayMs ?? 600}ms)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={250}
                      max={2000}
                      step={50}
                      value={config.behavior.ghostWakeDelayMs ?? 600}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            ghostWakeDelayMs: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Ghost Wake on Alt & Brighten on Events Checkboxes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="pr-3">
                      <p className="text-xs font-semibold text-white">
                        Acordar Instantaneamente Segurando Alt
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Segure a tecla Alt ao passar o mouse na ilha para interagir sem esperar o timer
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.behavior.ghostWakeOnAlt ?? true}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            ghostWakeOnAlt: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="pr-3">
                      <p className="text-xs font-semibold text-white">
                        Acender Opacidade ao Receber Eventos
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Deixa a ilha nítida quando chega mensagem ou muda volume/mic (mantendo clique atravessável)
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.behavior.ghostBrightenOnEvents ?? true}
                      onChange={(e) =>
                        updateConfig({
                          behavior: {
                            ...config.behavior,
                            ghostBrightenOnEvents: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
                    />
                  </div>
                </div>
              </section>

              {/* Microphone Settings Card */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Mic className="w-4 h-4 text-emerald-400" />
                      Controle de Mute/Desmute do Microfone
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Sincronizado diretamente com o dispositivo de captura padrão do Windows (CoreAudio) e Linux (PulseAudio/PipeWire).
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => window.islandApi?.audioAction('toggle-mic-mute')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                      runtime.audio.micMuted
                        ? 'bg-rose-500/25 border-rose-500/40 text-rose-300'
                        : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    {runtime.audio.micMuted ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>Microfone Mutado (Clique para Ativar)</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Microfone Ativo (Clique para Mutar)</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Exibir Botão de Microfone na Pílula Compacta
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Mostra o ícone clicável de microfone mesmo quando a ilha está recolhida
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.behavior.showMicIndicatorInCompact}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          showMicIndicatorInCompact: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-emerald-500 cursor-pointer"
                  />
                </div>
              </section>

              {/* System & Tray Behavior */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-violet-400" />
                  Comportamento Inteligente & Bandeja do Sistema
                </h2>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Iniciar Automaticamente com o Windows / Linux
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Inicia em segundo plano direto na bandeja do sistema ao ligar o computador
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.behavior.launchAtStartup}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          launchAtStartup: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Ocultar Automaticamente em Jogos e Vídeos em Tela Cheia
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Detecta quando um jogo ou vídeo está em fullscreen e esconde a pílula para não atrapalhar
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.behavior.hideInFullscreen}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          hideInFullscreen: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Auto-ocultar Ilha Quando Ociosa
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Recolhe a ilha quando não há música tocando nem notificações não lidas
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.behavior.autoHideWhenIdle}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          autoHideWhenIdle: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Mostrar OSD na Ilha ao Alterar Volume pelo Teclado
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Expande brevemente a barra de volume na ilha quando o volume do sistema mudar
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.behavior.showVolumeOsdOnSystemChange}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          showVolumeOsdOnSystemChange: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-zinc-300 font-medium">
                      Passo de Volume ao Girar o Scroll sobre a Ilha
                    </span>
                    <span className="font-semibold text-violet-300">
                      {config.behavior.volumeScrollStep}% por giro
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    value={config.behavior.volumeScrollStep}
                    onChange={(e) =>
                      updateConfig({
                        behavior: {
                          ...config.behavior,
                          volumeScrollStep: Number(e.target.value)
                        }
                      })
                    }
                    className="w-full"
                  />
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: SIMULATOR & JSON / CUSTOM CSS */}
          {activeTab === 'simulator' && (
            <div className="space-y-6 max-w-4xl">
              {/* Live Event Simulator */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    Simulador Ao Vivo (Teste Suas Animações Agora)
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Dispare eventos de música, mensagens, volume e microfone para ver a Ilha reagir no topo da tela.
                  </p>
                </div>

                {/* Quick Media Simulators */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                    className="p-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-left flex items-center gap-3 transition-all"
                  >
                    <Music className="w-5 h-5 text-violet-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">Simular Música (Violeta)</p>
                      <p className="text-[11px] text-zinc-400">M83 — Midnight City</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      window.islandApi?.simulateEvent({
                        kind: 'media',
                        title: 'Starboy',
                        artist: 'The Weeknd, Daft Punk',
                        isPlaying: true,
                        paletteColor: '#f43f5e'
                      })
                    }
                    className="p-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-left flex items-center gap-3 transition-all"
                  >
                    <Music className="w-5 h-5 text-rose-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">Simular Música (Rubi)</p>
                      <p className="text-[11px] text-zinc-400">The Weeknd — Starboy</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      window.islandApi?.simulateEvent({
                        kind: 'media',
                        title: 'Get Lucky',
                        artist: 'Daft Punk • Random Access Memories',
                        isPlaying: true,
                        paletteColor: '#f59e0b'
                      })
                    }
                    className="p-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-left flex items-center gap-3 transition-all"
                  >
                    <Music className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">Simular Música (Âmbar)</p>
                      <p className="text-[11px] text-zinc-400">Daft Punk — Get Lucky</p>
                    </div>
                  </button>
                </div>

                {/* Custom Message Simulator */}
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-3">
                  <p className="text-xs font-semibold text-zinc-200">
                    Disparar Mensagem Personalizada na Ilha
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={simApp}
                      onChange={(e) => setSimApp(e.target.value)}
                      placeholder="App (ex: WhatsApp, Discord)"
                      className="bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={simSender}
                      onChange={(e) => setSimSender(e.target.value)}
                      placeholder="Remetente"
                      className="bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={simColor}
                        onChange={(e) => setSimColor(e.target.value)}
                        className="w-9 h-9 rounded-xl bg-transparent cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          window.islandApi?.simulateEvent({
                            kind: 'notification',
                            appName: simApp,
                            sender: simSender,
                            message: simMessage,
                            accentColor: simColor
                          })
                        }
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                      >
                        Enviar para a Ilha
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={simMessage}
                    onChange={(e) => setSimMessage(e.target.value)}
                    placeholder="Texto da mensagem..."
                    className="w-full bg-[#12121c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </section>

              {/* Custom CSS Editor */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-sky-400" />
                  CSS Customizado Avançado (Opcional)
                </h2>
                <textarea
                  rows={3}
                  placeholder="/* Adicione regras CSS extras para a janela da Ilha */"
                  value={config.customCss}
                  onChange={(e) => updateConfig({ customCss: e.target.value })}
                  className="w-full bg-[#101018] border border-white/15 rounded-xl p-3 text-xs font-mono text-sky-300"
                />
              </section>

              {/* JSON Import / Export */}
              <section className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-violet-400" />
                    Exportar / Importar Perfil Completo (JSON)
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(config, null, 2));
                        showToast('JSON copiado para a área de transferência!');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Copiar JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleImportJson}
                      className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold flex items-center gap-1.5 text-white"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importar JSON</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={7}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  className="w-full bg-[#101018] border border-white/15 rounded-xl p-3 text-[11px] font-mono text-zinc-300"
                />
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
