import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/AudioEngine';
import type { VisualizerMode } from '../types/music';

interface VisualizerCanvasProps {
  isPlaying: boolean;
  accentColor: string;
  mode?: VisualizerMode;
  className?: string;
  barCount?: number;
}

export const VisualizerCanvas: React.FC<VisualizerCanvasProps> = React.memo(({
  isPlaying,
  accentColor,
  mode = 'bars',
  className = 'w-full h-24',
  barCount = 40,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;
    let cachedWidth = 0;
    let cachedHeight = 0;
    let cachedBarGradient: CanvasGradient | null = null;
    let lastDrawTime = 0;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (w !== cachedWidth || h !== cachedHeight) {
        cachedWidth = w;
        cachedHeight = h;
        canvas.width = w;
        canvas.height = h;
        cachedBarGradient = null;
      }
    };

    const getBarGradient = (height: number) => {
      if (!cachedBarGradient) {
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, `${accentColor}ee`);
        grad.addColorStop(1, `${accentColor}38`);
        cachedBarGradient = grad;
      }
      return cachedBarGradient;
    };

    const renderFrame = (advancePhase: boolean) => {
      const width = cachedWidth;
      const height = cachedHeight;
      if (width <= 1 || height <= 1) return;

      ctx.clearRect(0, 0, width, height);

      const data = audioEngine.getFrequencyData();
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const hasLiveEnergy = sum > 30;
      if (advancePhase && isPlaying && !prefersReduced) {
        phase += 0.052;
      }

      if (mode === 'bars') {
        const gap = Math.max(2, width * 0.008);
        const barW = Math.max(2, (width - gap * (barCount - 1)) / barCount);
        const usableBins = Math.max(8, Math.floor(data.length * 0.85));
        ctx.fillStyle = getBarGradient(height);

        for (let i = 0; i < barCount; i++) {
          const ratio = i / Math.max(1, barCount - 1);
          const logPos = Math.pow(ratio, 1.85);
          const binStart = Math.floor(logPos * (usableBins - 2));
          const binEnd = Math.min(usableBins - 1, binStart + Math.max(1, Math.floor(ratio * 3)));
          let binMax = 0;
          for (let b = binStart; b <= binEnd; b++) {
            if (data[b] > binMax) binMax = data[b];
          }
          const trebleBoost = 1 + ratio * 1.15;
          const harmonicMotion =
            0.14 +
            Math.abs(Math.sin(phase * 1.5 + i * 0.31)) * 0.24 +
            Math.abs(Math.cos(phase * 0.85 + i * 0.21)) * 0.14;

          let norm = hasLiveEnergy
            ? Math.min(1, (binMax / 255) * trebleBoost * 0.72 + (isPlaying ? harmonicMotion * 0.42 : 0))
            : isPlaying
              ? 0.16 + harmonicMotion
              : 0.09 + Math.abs(Math.sin(i * 0.45)) * 0.09;

          norm = Math.max(0.06, Math.min(1, norm));
          const barH = norm * height * 0.88;
          const x = i * (barW + gap);
          const y = height - barH;
          const r = Math.min(barW / 2, barH / 2, 6);

          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, [r, r, 0, 0]);
          ctx.fill();
        }
      } else if (mode === 'wave') {
        const layers = [
          { amp: 0.3, freq: 2.1, alpha: 'bb', lineW: 3 },
          { amp: 0.2, freq: 3.3, alpha: '66', lineW: 2 },
        ];
        const step = Math.max(4, width / 72);
        layers.forEach((layer, lIdx) => {
          ctx.beginPath();
          ctx.strokeStyle = `${accentColor}${layer.alpha}`;
          ctx.lineWidth = layer.lineW;
          for (let x = 0; x <= width; x += step) {
            const t = x / width;
            const dIdx = Math.floor(t * (data.length * 0.6));
            const audioBoost = hasLiveEnergy ? (data[dIdx] / 255) * 0.75 : isPlaying ? 0.35 : 0.08;
            const envelope = Math.sin(t * Math.PI);
            const y =
              height / 2 +
              Math.sin(t * Math.PI * 2 * layer.freq + phase * (1 + lIdx * 0.4)) *
                height *
                layer.amp *
                (0.35 + audioBoost) *
                envelope;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
      } else {
        const cx = width / 2;
        const cy = height / 2;
        const avg = hasLiveEnergy
          ? sum / (data.length * 255)
          : isPlaying
            ? 0.28 + Math.sin(phase) * 0.08
            : 0.1;
        const r = Math.min(width, height) * (0.28 + avg * 0.24);
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.6);
        grad.addColorStop(0, `${accentColor}66`);
        grad.addColorStop(0.5, `${accentColor}22`);
        grad.addColorStop(1, `${accentColor}00`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      // Cap at ~30 FPS for crisp visuals with half the CPU/GPU cost
      if (now - lastDrawTime >= 30) {
        lastDrawTime = now;
        renderFrame(true);
      }
      if (isPlaying && !prefersReduced && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (!document.hidden && isPlaying && !prefersReduced && !rafId) {
        lastDrawTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const ro = new ResizeObserver(() => {
      updateSize();
      renderFrame(false);
    });
    ro.observe(canvas);

    updateSize();
    renderFrame(false);

    if (isPlaying && !prefersReduced && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isPlaying, accentColor, mode, barCount]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="audio-visualizer"
      className={`block pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
});

VisualizerCanvas.displayName = 'VisualizerCanvas';
