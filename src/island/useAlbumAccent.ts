import { useEffect, useState } from 'react';

export function useAlbumAccent(
  albumArt: string | undefined,
  enabled: boolean,
  fallbackColor: string
): string {
  const [accent, setAccent] = useState<string>(fallbackColor);

  useEffect(() => {
    if (!enabled || !albumArt) {
      setAccent(fallbackColor);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'Anonymous';

    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setAccent(fallbackColor);
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          const brightness = max / 255;

          // Favor vibrant mid-bright pixels over pure black or pure white
          const weight = (saturation + 0.25) * (brightness > 0.15 && brightness < 0.95 ? 1.5 : 0.3);
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        if (weightSum > 0) {
          const r = Math.min(255, Math.round((rSum / weightSum) * 1.15));
          const g = Math.min(255, Math.round((gSum / weightSum) * 1.15));
          const b = Math.min(255, Math.round((bSum / weightSum) * 1.15));
          const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
          setAccent(hex);
        } else {
          setAccent(fallbackColor);
        }
      } catch {
        setAccent(fallbackColor);
      }
    };

    img.onerror = () => {
      if (!cancelled) setAccent(fallbackColor);
    };

    img.src = albumArt;
    return () => {
      cancelled = true;
    };
  }, [albumArt, enabled, fallbackColor]);

  return accent;
}
