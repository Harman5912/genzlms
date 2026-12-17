import React, { useEffect, useRef } from 'react';
import { BackgroundAnimationType } from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';

type Rgb = [number, number, number];

function parseHexToRgb(hex: string, fallback: Rgb): Rgb {
  const cleaned = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  return fallback;
}

function sampleStops(stops: Rgb[], ratio: number): Rgb {
  const clamped = Math.max(0, Math.min(1, ratio));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

function rgba([r, g, b]: Rgb, a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

export function GlowingBackground({
  animationOverride,
}: {
  animationOverride?: BackgroundAnimationType;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { settings } = useSettings();
  const b = settings.branding;

  const animationType: BackgroundAnimationType =
    animationOverride || b.backgroundAnimation || 'dot-matrix';
  const glowIntensity = b.glowIntensity || 'maximum';
  const speedMode = b.backgroundSpeed || 'normal';
  const color1 = b.primaryColor || '#1CB5FF';
  const color2 = b.accentColor || '#7B42F6';
  const color3 = b.secondaryColor || '#D938E8';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animationId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const isMobileViewport = () =>
      window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
    let isInputFocused = false;

    const mouse = { x: -9999, y: -9999 };
    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onResize = () => {
      if (!canvas) return;
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (isMobileViewport() && nextW === width && Math.abs(nextH - height) < 220) {
        return;
      }
      width = canvas.width = nextW;
      height = canvas.height = nextH;
    };
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        isInputFocused = true;
      }
    };
    const onFocusOut = () => {
      isInputFocused = false;
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseleave', onLeave);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);

    const stops: Rgb[] = [
      parseHexToRgb(color1, [28, 181, 255]),
      parseHexToRgb(color2, [123, 66, 246]),
      parseHexToRgb(color3, [217, 56, 232]),
    ];

    const glowScale =
      glowIntensity === 'subtle' ? 0.52 : glowIntensity === 'vibrant' ? 0.78 : 0.96;
    const speedMult =
      speedMode === 'slow' ? 0.55 : speedMode === 'fast' ? 1.75 : 1;

    const nodes = Array.from({ length: 54 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 353) % 1000) / 1000,
      vx: (((i % 7) - 3) * 0.00018 || 0.00015),
      vy: ((((i * 3) % 7) - 3) * 0.00018 || -0.00014),
      size: 1.4 + (i % 4) * 0.7,
      colorIdx: i % 3,
    }));

    const stars = Array.from({ length: 130 }, (_, i) => ({
      angle: ((i * 137.5) * Math.PI) / 180,
      z: ((i * 73) % 1000) / 1000,
      speed: 0.002 + (i % 5) * 0.0008,
      colorIdx: i % 3,
    }));

    const orbs = Array.from({ length: 8 }, (_, i) => ({
      bx: 0.12 + ((i * 0.23) % 0.76),
      by: 0.15 + ((i * 0.31) % 0.7),
      rx: 0.08 + (i % 3) * 0.05,
      ry: 0.07 + ((i + 1) % 3) * 0.05,
      radius: 170 + (i % 4) * 75,
      phase: i * 1.15,
      color: stops[i % stops.length],
    }));

    const streaks = Array.from({ length: 40 }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 223) % 1000) / 1000,
      len: 70 + (i % 5) * 42,
      speed: 0.0045 + (i % 4) * 0.002,
      color: stops[i % stops.length],
    }));

    const meteors = Array.from({ length: 16 }, (_, i) => ({
      x: ((i * 173) % 1000) / 1000,
      y: ((i * 271) % 1000) / 1000,
      len: 95 + (i % 5) * 38,
      speed: 0.004 + (i % 4) * 0.0018,
      color: stops[i % stops.length],
    }));

    const vortexParticles = Array.from({ length: 120 }, (_, i) => ({
      arm: i % 3,
      dist: 0.04 + (i / 120) * 0.62,
      offsetAngle: i * 0.34,
      size: 1.1 + (i % 4) * 0.55,
      color: stops[i % stops.length],
    }));

    const circuitTraces = Array.from({ length: 22 }, (_, i) => ({
      horizontalFirst: i % 2 === 0,
      startX: ((i * 113) % 1000) / 1000,
      startY: ((i * 239) % 1000) / 1000,
      elbowX: ((i * 113 + 180 + (i % 3) * 90) % 1000) / 1000,
      elbowY: ((i * 239 + 140 + (i % 4) * 75) % 1000) / 1000,
      phase: (i * 0.17) % 1,
      speed: 0.14 + (i % 5) * 0.04,
      color: stops[i % stops.length],
    }));

    const drawDotMatrix = (t: number) => {
      const compact = width < 640;
      const spacing = compact ? 48 : 36;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const cx = width * 0.5;
      const cy = height * 0.45;
      const hasMouse = mouse.x >= 0 && mouse.y >= 0;

      for (let r = 0; r < rows; r++) {
        const y = r * spacing;
        for (let c = 0; c < cols; c++) {
          const x = c * spacing;
          const distCenter = Math.hypot(x - cx, y - cy);
          const wave1 = Math.sin(t + c * 0.36 + r * 0.28);
          const wave2 = Math.sin(t * 1.18 - distCenter * 0.016);
          const pulse = (wave1 * 0.5 + wave2 * 0.5 + 1) * 0.5;

          let mouseBoost = 0;
          if (hasMouse) {
            const distMouse = Math.hypot(x - mouse.x, y - mouse.y);
            if (distMouse < 165) {
              mouseBoost = Math.pow(1 - distMouse / 165, 1.55);
            }
          }

          const radius = 0.9 + pulse * 1.55 + mouseBoost * 2.2;
          const alpha = Math.min(0.9, (0.14 + pulse * 0.48 + mouseBoost * 0.48) * glowScale);
          const colorRatio = Math.max(
            0,
            Math.min(1, (x / Math.max(1, width)) * 0.78 + (y / Math.max(1, height)) * 0.22)
          );
          const rgb = sampleStops(stops, colorRatio);

          if (!compact && (pulse > 0.64 || mouseBoost > 0.12)) {
            ctx.beginPath();
            ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);
            ctx.fillStyle = rgba(rgb, alpha * 0.2);
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fillStyle = rgba(rgb, alpha);
          ctx.fill();
        }
      }
    };

    const drawAuroraWaves = (t: number) => {
      for (let layer = 0; layer < 4; layer++) {
        const baseColor = stops[layer % stops.length];
        const baseY = height * (0.25 + layer * 0.16);
        const amp = 68 + layer * 18;
        const grad = ctx.createLinearGradient(0, baseY - amp * 2, 0, height);
        grad.addColorStop(0, rgba(baseColor, 0.34 * glowScale));
        grad.addColorStop(0.45, rgba(baseColor, 0.12 * glowScale));
        grad.addColorStop(1, rgba(baseColor, 0));

        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 28) {
          const y =
            baseY +
            Math.sin(x * 0.0032 + t * 0.55 + layer * 1.3) * amp +
            Math.cos(x * 0.006 - t * 0.35 + layer) * (amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
    };

    const drawStarfield = () => {
      const cx = width * 0.5;
      const cy = height * 0.48;
      const maxR = Math.hypot(cx, cy);
      for (const s of stars) {
        s.z += s.speed * speedMult;
        if (s.z >= 1) s.z = 0.02;
        const prevZ = Math.max(0.01, s.z - 0.03 * speedMult);
        const r = Math.pow(s.z, 1.8) * maxR;
        const pr = Math.pow(prevZ, 1.8) * maxR;
        const x = cx + Math.cos(s.angle) * r;
        const y = cy + Math.sin(s.angle) * r;
        const px = cx + Math.cos(s.angle) * pr;
        const py = cy + Math.sin(s.angle) * pr;
        const rgb = stops[s.colorIdx];
        const alpha = Math.min(0.92, s.z * 0.85 * glowScale);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.strokeStyle = rgba(rgb, alpha);
        ctx.lineWidth = 0.8 + s.z * 2.1;
        ctx.stroke();
      }
    };

    const drawConstellation = () => {
      for (const n of nodes) {
        n.x += n.vx * speedMult;
        n.y += n.vy * speedMult;
        if (n.x < 0 || n.x > 1) n.vx *= -1;
        if (n.y < 0 || n.y > 1) n.vy *= -1;
      }

      const maxDist = Math.min(185, Math.max(125, width * 0.14));
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const ax = a.x * width;
        const ay = a.y * height;
        const rgb = stops[a.colorIdx];

        for (let j = i + 1; j < nodes.length; j++) {
          const bNode = nodes[j];
          const bx = bNode.x * width;
          const by = bNode.y * height;
          const dist = Math.hypot(ax - bx, ay - by);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.4 * glowScale;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = rgba(rgb, alpha);
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        const mouseDist = Math.hypot(ax - mouse.x, ay - mouse.y);
        if (mouseDist < 200) {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = rgba(stops[0], (1 - mouseDist / 200) * 0.62 * glowScale);
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(ax, ay, a.size, 0, Math.PI * 2);
        ctx.fillStyle = rgba(rgb, 0.8 * glowScale);
        ctx.fill();
      }
    };

    const drawFloatingOrbs = (t: number) => {
      for (const orb of orbs) {
        const x = (orb.bx + Math.sin(t * 0.35 + orb.phase) * orb.rx) * width;
        const y = (orb.by + Math.cos(t * 0.28 + orb.phase) * orb.ry) * height;
        const r = orb.radius * (0.9 + Math.sin(t * 0.45 + orb.phase) * 0.12);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, rgba(orb.color, 0.38 * glowScale));
        grad.addColorStop(0.5, rgba(orb.color, 0.14 * glowScale));
        grad.addColorStop(1, rgba(orb.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawCyberRipples = (t: number) => {
      const cx = width * 0.5;
      const cy = height * 0.48;
      const maxR = Math.max(width, height) * 0.62;
      const ringCount = 6;
      for (let i = 0; i < ringCount; i++) {
        const progress = (t * 0.18 + i / ringCount) % 1;
        const radius = 24 + progress * maxR;
        const alpha = (1 - progress) * 0.44 * glowScale;
        const rgb = sampleStops(stops, i / Math.max(1, ringCount - 1));
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rgb, alpha);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      const angle = t * 0.45;
      const beamX = cx + Math.cos(angle) * maxR;
      const beamY = cy + Math.sin(angle) * maxR;
      const beamGrad = ctx.createLinearGradient(cx, cy, beamX, beamY);
      beamGrad.addColorStop(0, rgba(stops[0], 0.3 * glowScale));
      beamGrad.addColorStop(1, rgba(stops[2], 0));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(beamX, beamY);
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 3;
      ctx.stroke();
    };

    const drawNeonRain = () => {
      for (const s of streaks) {
        s.y += s.speed * speedMult;
        if (s.y - s.len / Math.max(1, height) > 1.05) s.y = -0.15;
        const x = s.x * width;
        const y2 = s.y * height;
        const y1 = y2 - s.len;
        const grad = ctx.createLinearGradient(x, y1, x, y2);
        grad.addColorStop(0, rgba(s.color, 0));
        grad.addColorStop(0.75, rgba(s.color, 0.48 * glowScale));
        grad.addColorStop(1, rgba(s.color, 0.88 * glowScale));

        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    };

    const drawDnaHelix = (t: number) => {
      const centerY = height * 0.5;
      const amp = Math.min(height * 0.24, 155);
      const count = Math.max(24, Math.floor(width / 36));
      for (let i = 0; i <= count; i++) {
        const ratio = i / count;
        const x = ratio * width;
        const phase = ratio * Math.PI * 3.6 - t * 0.95;
        const y1 = centerY + Math.sin(phase) * amp;
        const y2 = centerY - Math.sin(phase) * amp;
        const rgb = sampleStops(stops, ratio);

        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.strokeStyle = rgba(rgb, 0.2 * glowScale);
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const depth1 = (Math.cos(phase) + 1) * 0.5;
        const depth2 = 1 - depth1;
        for (const [py, depth, col] of [
          [y1, depth1, stops[0]] as const,
          [y2, depth2, stops[2]] as const,
        ]) {
          ctx.beginPath();
          ctx.arc(x, py, 2.2 + depth * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = rgba(col, (0.35 + depth * 0.55) * glowScale);
          ctx.fill();
        }
      }
    };

    const drawSolarVortex = (t: number) => {
      const cx = width * 0.5 + (mouse.x > 0 ? (mouse.x - width * 0.5) * 0.04 : 0);
      const cy = height * 0.5 + (mouse.y > 0 ? (mouse.y - height * 0.5) * 0.04 : 0);
      const maxDim = Math.max(width, height);

      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.24);
      core.addColorStop(0, rgba(stops[1], 0.26 * glowScale));
      core.addColorStop(1, rgba(stops[1], 0));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, maxDim * 0.24, 0, Math.PI * 2);
      ctx.fill();

      for (const p of vortexParticles) {
        const angle =
          p.offsetAngle +
          (p.arm * Math.PI * 2) / 3 +
          t * (0.45 / (0.2 + p.dist)) * 0.25;
        const r = p.dist * maxDim * 0.85;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r * 0.68;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = rgba(p.color, 0.7 * glowScale);
        ctx.fill();
      }
    };

    const drawHexGrid = (t: number) => {
      const r = 34;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      const cols = Math.ceil(width / dx) + 2;
      const rows = Math.ceil(height / dy) + 2;

      for (let col = 0; col < cols; col++) {
        const cx = col * dx;
        for (let row = 0; row < rows; row++) {
          const cy = row * dy + (col % 2 === 1 ? dy * 0.5 : 0);
          const wave = (Math.sin(t * 0.8 + col * 0.4 - row * 0.35) + 1) * 0.5;
          const distMouse = Math.hypot(cx - mouse.x, cy - mouse.y);
          const boost = distMouse < 180 ? Math.pow(1 - distMouse / 180, 1.5) : 0;
          const alpha = (0.06 + wave * 0.14 + boost * 0.42) * glowScale;
          const rgb = sampleStops(stops, ((col + row) % 12) / 11);

          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const ang = (Math.PI / 3) * s;
            const hx = cx + r * 0.92 * Math.cos(ang);
            const hy = cy + r * 0.92 * Math.sin(ang);
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.strokeStyle = rgba(rgb, alpha);
          ctx.lineWidth = boost > 0.1 ? 1.5 : 0.9;
          ctx.stroke();
        }
      }
    };

    const drawAudioBars = (t: number) => {
      const barCount = Math.min(64, Math.max(28, Math.floor(width / 26)));
      const gap = width / barCount;
      const baseY = height * 0.92;
      for (let i = 0; i < barCount; i++) {
        const ratio = i / Math.max(1, barCount - 1);
        const h1 = Math.sin(t * 1.8 + i * 0.32) * 0.5 + 0.5;
        const h2 = Math.cos(t * 1.1 - i * 0.19) * 0.5 + 0.5;
        const barH = (32 + (h1 * 0.65 + h2 * 0.35) * height * 0.34) * glowScale;
        const x = i * gap + gap * 0.2;
        const barW = Math.max(3, gap * 0.55);
        const col = sampleStops(stops, ratio);

        const grad = ctx.createLinearGradient(x, baseY - barH, x, baseY);
        grad.addColorStop(0, rgba(col, 0.7 * glowScale));
        grad.addColorStop(1, rgba(col, 0.08 * glowScale));
        ctx.fillStyle = grad;
        ctx.fillRect(x, baseY - barH, barW, barH);
      }
    };

    const drawPlasmaLava = (t: number) => {
      for (let i = 0; i < 6; i++) {
        const col = stops[i % stops.length];
        const x =
          width * (0.5 + 0.34 * Math.sin(t * 0.34 + i * 1.25) * Math.cos(t * 0.19 + i));
        const y = height * (0.5 + 0.32 * Math.cos(t * 0.29 + i * 1.45));
        const radius = Math.max(width, height) * (0.28 + 0.08 * Math.sin(t * 0.5 + i));
        const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
        grad.addColorStop(0, rgba(col, 0.42 * glowScale));
        grad.addColorStop(0.55, rgba(col, 0.16 * glowScale));
        grad.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawLaserGrid = (t: number) => {
      const horizonY = height * 0.44;
      const sunRadius = Math.min(width, height) * 0.16;
      const sunGrad = ctx.createRadialGradient(
        width * 0.5,
        horizonY - sunRadius * 0.2,
        0,
        width * 0.5,
        horizonY,
        sunRadius * 1.8
      );
      sunGrad.addColorStop(0, rgba(stops[2], 0.44 * glowScale));
      sunGrad.addColorStop(0.6, rgba(stops[1], 0.2 * glowScale));
      sunGrad.addColorStop(1, rgba(stops[0], 0));
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(width * 0.5, horizonY, sunRadius * 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rgba(stops[0], 0.3 * glowScale);
      ctx.lineWidth = 1.1;
      const vLines = 18;
      for (let i = -vLines; i <= vLines; i++) {
        const bottomX = width * 0.5 + (i / vLines) * width * 1.4;
        ctx.beginPath();
        ctx.moveTo(width * 0.5, horizonY);
        ctx.lineTo(bottomX, height);
        ctx.stroke();
      }

      const hLines = 12;
      for (let i = 0; i < hLines; i++) {
        const progress = (t * 0.22 + i / hLines) % 1;
        const y = horizonY + Math.pow(progress, 2.1) * (height - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.strokeStyle = rgba(stops[1], (0.14 + progress * 0.42) * glowScale);
        ctx.stroke();
      }
    };

    const drawShootingMeteors = () => {
      for (const m of meteors) {
        m.x += m.speed * speedMult;
        m.y += m.speed * 0.65 * speedMult;
        if (m.x > 1.2 || m.y > 1.2) {
          m.x = ((m.x * 137) % 0.7) - 0.15;
          m.y = -0.1;
        }
        const x2 = m.x * width;
        const y2 = m.y * height;
        const x1 = x2 - m.len;
        const y1 = y2 - m.len * 0.65;
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, rgba(m.color, 0));
        grad.addColorStop(1, rgba(m.color, 0.88 * glowScale));

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x2, y2, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = rgba([255, 255, 255], 0.88 * glowScale);
        ctx.fill();
      }
    };

    const drawCircuitPulses = (t: number) => {
      for (const tr of circuitTraces) {
        const sx = tr.startX * width;
        const sy = tr.startY * height;
        const ex = tr.elbowX * width;
        const ey = tr.elbowY * height;
        const midX = tr.horizontalFirst ? ex : sx;
        const midY = tr.horizontalFirst ? sy : ey;

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(midX, midY);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = rgba(tr.color, 0.22 * glowScale);
        ctx.lineWidth = 1.3;
        ctx.stroke();

        const prog = (tr.phase + t * tr.speed) % 1;
        const px =
          prog < 0.5
            ? sx + (midX - sx) * (prog * 2)
            : midX + (ex - midX) * ((prog - 0.5) * 2);
        const py =
          prog < 0.5
            ? sy + (midY - sy) * (prog * 2)
            : midY + (ey - midY) * ((prog - 0.5) * 2);

        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(tr.color, 0.9 * glowScale);
        ctx.fill();
      }
    };

    const drawStaticMesh = () => {
      const spots: [number, number, number, Rgb][] = [
        [width * 0.2, height * 0.22, Math.max(width, height) * 0.42, stops[0]],
        [width * 0.55, height * 0.45, Math.max(width, height) * 0.48, stops[1]],
        [width * 0.82, height * 0.78, Math.max(width, height) * 0.4, stops[2]],
      ];
      for (const [x, y, r, col] of spots) {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, rgba(col, 0.28 * glowScale));
        grad.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (animationType === 'static-mesh' || prefersReduced) {
      ctx.clearRect(0, 0, width, height);
      drawStaticMesh();
      return () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseleave', onLeave);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('focusin', onFocusIn);
        window.removeEventListener('focusout', onFocusOut);
      };
    }

    let lastFrameTime = 0;

    const draw = (time: number) => {
      animationId = requestAnimationFrame(draw);
      if (document.hidden) return;
      if (isInputFocused && isMobileViewport()) return;
      const minInterval = isMobileViewport() ? 55 : 32;
      if (time - lastFrameTime < minInterval) return;
      lastFrameTime = time;

      ctx.clearRect(0, 0, width, height);
      const t = time * 0.0022 * speedMult;

      switch (animationType) {
        case 'aurora-waves':
          drawAuroraWaves(t);
          break;
        case 'starfield':
          drawStarfield();
          break;
        case 'constellation':
          drawConstellation();
          break;
        case 'floating-orbs':
          drawFloatingOrbs(t);
          break;
        case 'cyber-ripples':
          drawCyberRipples(t);
          break;
        case 'neon-rain':
          drawNeonRain();
          break;
        case 'dna-helix':
          drawDnaHelix(t);
          break;
        case 'solar-vortex':
          drawSolarVortex(t);
          break;
        case 'hex-grid':
          drawHexGrid(t);
          break;
        case 'audio-bars':
          drawAudioBars(t);
          break;
        case 'plasma-lava':
          drawPlasmaLava(t);
          break;
        case 'laser-grid':
          drawLaserGrid(t);
          break;
        case 'shooting-meteors':
          drawShootingMeteors();
          break;
        case 'circuit-pulses':
          drawCircuitPulses(t);
          break;
        case 'dot-matrix':
        default:
          drawDotMatrix(t);
          break;
      }
    };

    animationId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, [animationType, color1, color2, color3, glowIntensity, speedMode]);

  const gridRgb = parseHexToRgb(color2, [123, 66, 246]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none mesh-bg"
    >
      {/* Breathing dot grid */}
      <div
        className="absolute inset-0 bg-grid-pattern"
        style={{
          backgroundImage: `radial-gradient(circle, ${rgba(gridRgb, 0.22)} 1px, transparent 1px)`,
        }}
      />

      {/* Ambient floating aurora orbs */}
      <div
        className="animate-float-slow absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full opacity-25 blur-[96px]"
        style={{ background: `radial-gradient(circle, ${color1} 0%, transparent 70%)` }}
      />
      <div
        className="animate-float-slower absolute -bottom-24 -right-24 h-[460px] w-[460px] rounded-full opacity-25 blur-[110px]"
        style={{ background: `radial-gradient(circle, ${color3} 0%, transparent 70%)` }}
      />

      {/* Pulsing grid center wave */}
      <div className="bg-grid-pulse-wave opacity-60" />

      {/* Interactive HTML5 Canvas animation */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-[2] h-full w-full pointer-events-none"
      />
    </div>
  );
}
