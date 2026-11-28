import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_THEME_CONFIG, THEME_PRESETS } from '../src/shared/defaultThemes';
import { IslandThemeConfig } from '../src/shared/types';

export class ConfigStore {
  private filePath: string;
  private currentConfig: IslandThemeConfig;

  constructor() {
    const userDataDir = app.getPath('userData');
    this.filePath = path.join(userDataDir, 'island-config.json');
    this.currentConfig = this.loadFromFile();
  }

  private loadFromFile(): IslandThemeConfig {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        return this.mergeWithDefault(parsed);
      }
    } catch {
      // Fallback to default config if corrupted
    }
    return structuredClone(DEFAULT_THEME_CONFIG);
  }

  private mergeWithDefault(partial: Partial<IslandThemeConfig>): IslandThemeConfig {
    return {
      ...DEFAULT_THEME_CONFIG,
      ...partial,
      position: { ...DEFAULT_THEME_CONFIG.position, ...(partial.position || {}) },
      dimensions: { ...DEFAULT_THEME_CONFIG.dimensions, ...(partial.dimensions || {}) },
      appearance: { ...DEFAULT_THEME_CONFIG.appearance, ...(partial.appearance || {}) },
      animation: { ...DEFAULT_THEME_CONFIG.animation, ...(partial.animation || {}) },
      behavior: { ...DEFAULT_THEME_CONFIG.behavior, ...(partial.behavior || {}) },
      widgets: { ...DEFAULT_THEME_CONFIG.widgets, ...(partial.widgets || {}) },
      allowedApps: Array.isArray(partial.allowedApps)
        ? partial.allowedApps
        : DEFAULT_THEME_CONFIG.allowedApps
    };
  }

  public getConfig(): IslandThemeConfig {
    return this.currentConfig;
  }

  public getPresets(): IslandThemeConfig[] {
    return THEME_PRESETS;
  }

  public updateConfig(partial: Partial<IslandThemeConfig>): IslandThemeConfig {
    this.currentConfig = this.mergeWithDefault({
      ...this.currentConfig,
      ...partial,
      position: { ...this.currentConfig.position, ...(partial.position || {}) },
      dimensions: { ...this.currentConfig.dimensions, ...(partial.dimensions || {}) },
      appearance: { ...this.currentConfig.appearance, ...(partial.appearance || {}) },
      animation: { ...this.currentConfig.animation, ...(partial.animation || {}) },
      behavior: { ...this.currentConfig.behavior, ...(partial.behavior || {}) },
      widgets: { ...this.currentConfig.widgets, ...(partial.widgets || {}) }
    });
    this.saveToFile();
    return this.currentConfig;
  }

  public applyPreset(presetId: string): IslandThemeConfig {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    if (!found) return this.currentConfig;

    this.currentConfig = this.mergeWithDefault({
      ...found,
      allowedApps: this.currentConfig.allowedApps,
      behavior: {
        ...this.currentConfig.behavior
      }
    });
    this.saveToFile();
    return this.currentConfig;
  }

  public importJson(jsonStr: string): IslandThemeConfig {
    const parsed = JSON.parse(jsonStr);
    this.currentConfig = this.mergeWithDefault(parsed);
    this.saveToFile();
    return this.currentConfig;
  }

  public exportJson(): string {
    return JSON.stringify(this.currentConfig, null, 2);
  }

  private saveToFile(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.currentConfig, null, 2), 'utf-8');
    } catch {
      // Ignore write errors
    }
  }
}
