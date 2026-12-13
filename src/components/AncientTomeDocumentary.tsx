import { ExternalLink } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import sanctuaryBackdropImg from '../assets/images/ancient_sanctuary_backdrop_1796202596964.jpg';
import ancientTomeIsolatedImg from '../assets/images/ancient_tome_isolated_1796204255386.jpg';
import { resolveAppAssetUrl } from '../utils/assetUrl';

interface AncientTomeDocumentaryProps {
  standalone?: boolean;
  buttonLabel?: string;
  documentaryUrl?: string;
  coverMembersImage?: string;
}

type DiceMaterial = 'aged-bone' | 'tarnished-bronze' | 'dark-obsidian';

interface OrbitDiceSpec {
  id: number;
  material: DiceMaterial;
  size: number;
  xPercent: number;
  yPercent: number;
  depth: number;
  burstX: number;
  burstY: number;
  tumble: 'a' | 'b' | 'c';
  delaySec: number;
  blurPx: number;
  opacity: number;
}

const ORBIT_DICE: OrbitDiceSpec[] = [
  { id: 1, material: 'aged-bone', size: 42, xPercent: 49, yPercent: 8, depth: 22, burstX: 0, burstY: -22, tumble: 'a', delaySec: -2, blurPx: 0, opacity: 1 },
  { id: 2, material: 'tarnished-bronze', size: 40, xPercent: 25, yPercent: 14, depth: 28, burstX: -20, burstY: -18, tumble: 'b', delaySec: -5, blurPx: 0, opacity: 1 },
  { id: 3, material: 'dark-obsidian', size: 38, xPercent: 72, yPercent: 14, depth: 26, burstX: 20, burstY: -18, tumble: 'c', delaySec: -8, blurPx: 0, opacity: 1 },
  { id: 4, material: 'dark-obsidian', size: 30, xPercent: 20, yPercent: 36, depth: 12, burstX: -24, burstY: -6, tumble: 'c', delaySec: -4, blurPx: 0.9, opacity: 0.85 },
  { id: 5, material: 'aged-bone', size: 32, xPercent: 77, yPercent: 34, depth: 14, burstX: 24, burstY: -6, tumble: 'a', delaySec: -11, blurPx: 0.8, opacity: 0.88 },
  { id: 6, material: 'aged-bone', size: 44, xPercent: 22, yPercent: 58, depth: 34, burstX: -24, burstY: 6, tumble: 'b', delaySec: -6, blurPx: 0, opacity: 1 },
  { id: 7, material: 'tarnished-bronze', size: 44, xPercent: 75, yPercent: 56, depth: 32, burstX: 24, burstY: 6, tumble: 'a', delaySec: -3, blurPx: 0, opacity: 1 },
  { id: 8, material: 'tarnished-bronze', size: 34, xPercent: 24, yPercent: 77, depth: 18, burstX: -20, burstY: 16, tumble: 'c', delaySec: -9, blurPx: 0.4, opacity: 0.94 },
  { id: 9, material: 'aged-bone', size: 36, xPercent: 73, yPercent: 79, depth: 24, burstX: 20, burstY: 16, tumble: 'b', delaySec: -1, blurPx: 0, opacity: 0.98 },
  { id: 10, material: 'dark-obsidian', size: 35, xPercent: 49, yPercent: 90, depth: 30, burstX: 0, burstY: 22, tumble: 'a', delaySec: -7, blurPx: 0, opacity: 0.98 },
];

const SHATTER_SPLINTERS = [
  { id: 'sp-1', top: '12%', left: '16%', x: '-44px', y: '-36px', rot: '-38deg', size: 14 },
  { id: 'sp-2', top: '14%', left: '84%', x: '42px', y: '-34px', rot: '42deg', size: 12 },
  { id: 'sp-3', top: '34%', left: '6%', x: '-52px', y: '-14px', rot: '-64deg', size: 16 },
  { id: 'sp-4', top: '36%', left: '92%', x: '50px', y: '-12px', rot: '58deg', size: 15 },
  { id: 'sp-5', top: '62%', left: '8%', x: '-48px', y: '18px', rot: '35deg', size: 13 },
  { id: 'sp-6', top: '60%', left: '91%', x: '48px', y: '16px', rot: '-46deg', size: 15 },
  { id: 'sp-7', top: '84%', left: '18%', x: '-38px', y: '34px', rot: '-28deg', size: 12 },
  { id: 'sp-8', top: '82%', left: '82%', x: '36px', y: '32px', rot: '31deg', size: 13 },
];

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function getDiceSurfaceClasses(material: DiceMaterial): {
  face: string;
  pip: string;
} {
  switch (material) {
    case 'tarnished-bronze':
      return {
        face: 'bg-[radial-gradient(circle_at_30%_28%,#D9B468_0%,#8A6529_54%,#4A3211_100%)] border border-[#E8CA7A]/45 shadow-[inset_0_0_8px_rgba(25,14,4,0.65)]',
        pip: 'bg-[#FFF3C4] shadow-[0_0_6px_rgba(253,224,71,0.9),inset_0_1px_1px_rgba(120,78,20,0.8)]',
      };
    case 'dark-obsidian':
      return {
        face: 'bg-[radial-gradient(circle_at_28%_24%,#37312B_0%,#191512_58%,#090706_100%)] border border-[#B89242]/45 shadow-[inset_0_0_9px_rgba(0,0,0,0.85)]',
        pip: 'bg-[#FDE047] shadow-[0_0_7px_rgba(253,224,71,0.95),inset_0_1px_1px_rgba(90,62,10,0.9)]',
      };
    case 'aged-bone':
    default:
      return {
        face: 'bg-[radial-gradient(circle_at_30%_26%,#F3E7C9_0%,#C8B085_62%,#8C724A_100%)] border border-[#FFF4D4]/55 shadow-[inset_0_0_8px_rgba(62,43,20,0.45)]',
        pip: 'bg-[#291B0E] shadow-[inset_0_1.5px_2px_rgba(0,0,0,0.85),0_1px_0_rgba(255,244,214,0.45)]',
      };
  }
}

function DiceFace({
  pips,
  size,
  transform,
  material,
}: {
  pips: number;
  size: number;
  transform: string;
  material: DiceMaterial;
}) {
  const { face, pip } = getDiceSurfaceClasses(material);
  const activeIndices = PIP_LAYOUTS[pips] || PIP_LAYOUTS[1];
  const pipSize = Math.max(4, Math.round(size * 0.155));

  return (
    <div
      className={`absolute inset-0 rounded-[20%] grid grid-cols-3 grid-rows-3 p-[18%] place-items-center backface-visible ${face}`}
      style={{ transform }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={activeIndices.includes(idx) ? `rounded-full ${pip}` : 'opacity-0'}
          style={
            activeIndices.includes(idx)
              ? { width: `${pipSize}px`, height: `${pipSize}px` }
              : undefined
          }
        />
      ))}
    </div>
  );
}

function AntiqueCube({ spec }: { spec: OrbitDiceSpec }) {
  const half = spec.size / 2;
  const tumbleClass =
    spec.tumble === 'a'
      ? 'dice-tumble-a'
      : spec.tumble === 'b'
        ? 'dice-tumble-b'
        : 'dice-tumble-c';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
      style={{
        left: `${spec.xPercent}%`,
        top: `${spec.yPercent}%`,
        zIndex: spec.depth > 25 ? 36 : 16,
        opacity: spec.opacity,
        filter: spec.blurPx > 0 ? `blur(${spec.blurPx}px)` : undefined,
        transform: `translate3d(calc(var(--px, 0px) * ${spec.depth}), calc(var(--py, 0px) * ${spec.depth}), 0)`,
      }}
    >
      <div
        className="dice-surge-scale"
          style={
            {
              '--burst-x': `${spec.burstX}px`,
              '--burst-y': `${spec.burstY}px`,
            } as CSSProperties
          }
      >
        <div style={{ perspective: '680px' }}>
          <div
            className={`relative ${tumbleClass}`}
            style={{
              width: `${spec.size}px`,
              height: `${spec.size}px`,
              transformStyle: 'preserve-3d',
              animationDelay: `${spec.delaySec}s`,
            }}
          >
            <DiceFace pips={1} size={spec.size} material={spec.material} transform={`translateZ(${half}px)`} />
            <DiceFace pips={6} size={spec.size} material={spec.material} transform={`rotateY(180deg) translateZ(${half}px)`} />
            <DiceFace pips={3} size={spec.size} material={spec.material} transform={`rotateY(90deg) translateZ(${half}px)`} />
            <DiceFace pips={4} size={spec.size} material={spec.material} transform={`rotateY(-90deg) translateZ(${half}px)`} />
            <DiceFace pips={2} size={spec.size} material={spec.material} transform={`rotateX(90deg) translateZ(${half}px)`} />
            <DiceFace pips={5} size={spec.size} material={spec.material} transform={`rotateX(-90deg) translateZ(${half}px)`} />
          </div>
        </div>
      </div>
    </div>
  );
}

interface DustParticle {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  isBokeh: boolean;
}

function createOffscreenSprite(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || size <= 0) return null;
  try {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx || off.width <= 0 || off.height <= 0) return null;
    draw(octx, size);
    return off;
  } catch {
    return null;
  }
}

/**
 * Strips the solid studio white background around the isolated closed leather tome
 * using a 4-edge BFS flood-fill + anti-aliased edge feathering & warm dark de-fringing.
 */
function removeStudioBackground(img: HTMLImageElement): string | null {
  if (!img.naturalWidth || !img.naturalHeight) return null;
  try {
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 768) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1024) * scale));

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);

  const isBgColor = (idx: number) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const spread = maxC - minC;
    const avg = (r + g + b) / 3;
    return avg >= 224 && spread <= 28;
  };

  // BFS queue starting exclusively from outer perimeter edges
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBgColor(idx)) {
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x);
    enqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) enqueue(idx - 1);
    if (x < w - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - w);
    if (y < h - 1) enqueue(idx + w);
  }

  // Apply transparent alpha to removed background and clean 2px perimeter fringe
  for (let i = 0; i < total; i++) {
    if (removed[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (removed[idx]) continue;

      let removedNeighbors = 0;
      if (removed[idx - 1]) removedNeighbors++;
      if (removed[idx + 1]) removedNeighbors++;
      if (removed[idx - w]) removedNeighbors++;
      if (removed[idx + w]) removedNeighbors++;

      if (removedNeighbors > 0) {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const lum = (r + g + b) / 3;
        if (lum > 180) {
          // Feather and warm-darken leftover light studio anti-aliased edge pixels
          const alphaFactor = Math.max(0.15, 1 - (lum - 170) / 90 - removedNeighbors * 0.14);
          data[p] = Math.round(r * 0.62);
          data[p + 1] = Math.round(g * 0.56);
          data[p + 2] = Math.round(b * 0.45);
          data[p + 3] = Math.round(255 * alphaFactor);
        } else {
          data[p + 3] = Math.round(255 * Math.max(0.7, 1 - removedNeighbors * 0.08));
        }
      }
    }
  }

    ctx.putImageData(imageData, 0, 0);
    return off.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function AncientTomeDocumentary({
  standalone = false,
  buttonLabel = 'DOCUMENTARY OF DICE',
  documentaryUrl = 'https://documentary.prizefordice.com',
  coverMembersImage = '/assets/aistudio/DICEPOSDEBUTnoBG_678bd2d8.png',
}: AncientTomeDocumentaryProps) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surgeTargetRef = useRef<number>(0);
  const [tomeCutoutSrc, setTomeCutoutSrc] = useState<string | null>(null);

  // Strip the studio background cleanly from the isolated 17th-century tome
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const cutout = removeStudioBackground(img);
      if (active && cutout) {
        setTomeCutoutSrc(cutout);
      }
    };
    img.src = ancientTomeIsolatedImg;
    return () => {
      active = false;
    };
  }, []);

  // Pointer parallax & 3D tome tilt via RAF -> CSS custom properties (zero React re-renders)
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (reducedMotion) return;

    let targetNx = 0;
    let targetNy = 0;
    let curNx = 0;
    let curNy = 0;
    let rafId = 0;
    let isVisible = true;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      targetNx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
      targetNy = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    };

    const handlePointerLeave = () => {
      targetNx = 0;
      targetNy = 0;
    };

    const tick = () => {
      if (isVisible) {
        curNx += (targetNx - curNx) * 0.08;
        curNy += (targetNy - curNy) * 0.08;
        stageEl.style.setProperty('--tilt-rx', `${(-curNy * 8.5).toFixed(3)}deg`);
        stageEl.style.setProperty('--tilt-ry', `${(curNx * 11).toFixed(3)}deg`);
        stageEl.style.setProperty('--px', `${curNx.toFixed(4)}px`);
        stageEl.style.setProperty('--py', `${curNy.toFixed(4)}px`);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(stageEl);

    stageEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    stageEl.addEventListener('pointerleave', handlePointerLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      observer?.disconnect();
      stageEl.removeEventListener('pointermove', handlePointerMove);
      stageEl.removeEventListener('pointerleave', handlePointerLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  // 60fps HTML5 Canvas atmospheric + fracture surge renderer
  useEffect(() => {
    const stageEl = stageRef.current;
    const canvas = canvasRef.current;
    if (!stageEl || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const dustSprite = createOffscreenSprite(32, (octx, s) => {
      const r = s / 2;
      const g = octx.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, 'rgba(255, 252, 232, 1)');
      g.addColorStop(0.28, 'rgba(253, 224, 71, 0.85)');
      g.addColorStop(0.7, 'rgba(245, 158, 11, 0.2)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, s, s);
    });

    const bokehSprite = createOffscreenSprite(72, (octx, s) => {
      const r = s / 2;
      const g = octx.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, 'rgba(255, 248, 205, 0.45)');
      g.addColorStop(0.55, 'rgba(253, 224, 71, 0.2)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, s, s);
    });

    const coreGlowSprite = createOffscreenSprite(256, (octx, s) => {
      const r = s / 2;
      const g = octx.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, 'rgba(255, 252, 232, 0.72)');
      g.addColorStop(0.25, 'rgba(253, 224, 71, 0.45)');
      g.addColorStop(0.65, 'rgba(217, 119, 6, 0.14)');
      g.addColorStop(1, 'rgba(217, 119, 6, 0)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, s, s);
    });

    let width = 0;
    let height = 0;
    let particles: DustParticle[] = [];

    const seedParticles = () => {
      const count = width < 640 ? 48 : 88;
      particles = Array.from({ length: count }).map((_, i) => {
        const isBokeh = i % 6 === 0;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          size: isBokeh ? 18 + Math.random() * 28 : 4 + Math.random() * 9,
          vy: -(isBokeh ? 10 + Math.random() * 14 : 16 + Math.random() * 26),
          vx: (Math.random() - 0.5) * 10,
          alpha: isBokeh ? 0.22 + Math.random() * 0.28 : 0.45 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          isBokeh,
        };
      });
    };

    const updateSize = () => {
      const rect = stageEl.getBoundingClientRect();
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(480, Math.floor(rect.height));
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) seedParticles();
    };

    updateSize();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    resizeObserver?.observe(stageEl);
    window.addEventListener('resize', updateSize);

    let isVisible = true;
    let rafId = 0;
    let lastTs = performance.now();
    let surgeLevel = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      surgeLevel += (surgeTargetRef.current - surgeLevel) * 0.14;
      const t = now * 0.001;

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Subtle atmospheric jitter during about-to-shatter surge
      if (surgeLevel > 0.05 && !reducedMotion) {
        const jx = Math.sin(t * 54) * surgeLevel * 2.2;
        const jy = Math.cos(t * 61) * surgeLevel * 1.8;
        ctx.translate(jx, jy);
      }

      // 1. Volumetric God-Rays entering diagonally from upper-right temple window
      const raySourceX = width * 0.92;
      const raySourceY = -height * 0.08;
      const raySpecs = [
        { spreadStart: 0.58, spreadEnd: 0.72, alpha: 0.16, sway: 0.015 },
        { spreadStart: 0.76, spreadEnd: 0.92, alpha: 0.21, sway: -0.012 },
        { spreadStart: 0.97, spreadEnd: 1.11, alpha: 0.13, sway: 0.018 },
      ];
      const beamLen = Math.hypot(width, height) * 1.15;

      for (let i = 0; i < raySpecs.length; i++) {
        const spec = raySpecs[i];
        const wobble = reducedMotion ? 0 : Math.sin(t * 0.45 + i * 1.4) * spec.sway;
        const a1 = Math.PI * 0.5 + spec.spreadStart + wobble;
        const a2 = Math.PI * 0.5 + spec.spreadEnd + wobble;
        const x1 = raySourceX + Math.cos(a1) * beamLen;
        const y1 = raySourceY + Math.sin(a1) * beamLen;
        const x2 = raySourceX + Math.cos(a2) * beamLen;
        const y2 = raySourceY + Math.sin(a2) * beamLen;

        const grad = ctx.createLinearGradient(raySourceX, raySourceY, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
        const intensity = spec.alpha * (1 + surgeLevel * 0.65);
        grad.addColorStop(0, `rgba(255, 248, 214, ${intensity})`);
        grad.addColorStop(0.45, `rgba(253, 224, 71, ${intensity * 0.55})`);
        grad.addColorStop(1, 'rgba(217, 119, 6, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(raySourceX, raySourceY);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
      }

      // 2. 12-Ray 360-degree Starburst + Spark Rays radiating from behind the tome
      const cx = width * 0.5;
      const cy = height * 0.48;
      const coreSize = Math.min(width, height) * (0.68 + surgeLevel * 0.24);
      ctx.globalAlpha = Math.min(1, 0.58 + surgeLevel * 0.42);
      if (coreGlowSprite && coreGlowSprite.width > 0 && coreGlowSprite.height > 0) {
        ctx.drawImage(coreGlowSprite, cx - coreSize * 0.5, cy - coreSize * 0.5, coreSize, coreSize);
      }

      const numRays = 12;
      const maxRayR = Math.min(width, height) * (0.58 + surgeLevel * 0.34);
      const baseRot = reducedMotion ? 0 : t * (0.09 + surgeLevel * 0.22);

      for (let i = 0; i < numRays; i++) {
        const angle = (i / numRays) * Math.PI * 2 + baseRot;
        const halfWidth = 0.055 + (i % 2 === 0 ? 0.025 : 0.01);
        const len = maxRayR * (i % 2 === 0 ? 1 : 0.82);

        const ex = cx + Math.cos(angle) * len;
        const ey = cy + Math.sin(angle) * len;
        const rGrad = ctx.createLinearGradient(cx, cy, ex, ey);
        const rayAlpha = (i % 2 === 0 ? 0.24 : 0.16) * (1 + surgeLevel * 1.15);
        rGrad.addColorStop(0, `rgba(255, 252, 232, ${rayAlpha})`);
        rGrad.addColorStop(0.35, `rgba(253, 224, 71, ${rayAlpha * 0.65})`);
        rGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle - halfWidth) * len, cy + Math.sin(angle - halfWidth) * len);
        ctx.lineTo(cx + Math.cos(angle + halfWidth) * len, cy + Math.sin(angle + halfWidth) * len);
        ctx.closePath();
        ctx.fill();

        const sparkLen = len * (0.68 + 0.25 * Math.sin(t * 2.1 + i));
        ctx.strokeStyle = `rgba(255, 252, 232, ${0.18 + surgeLevel * 0.45})`;
        ctx.lineWidth = 1 + surgeLevel * 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * (len * 0.18), cy + Math.sin(angle) * (len * 0.18));
        ctx.lineTo(cx + Math.cos(angle) * sparkLen, cy + Math.sin(angle) * sparkLen);
        ctx.stroke();
      }

      // 2b. Shatter pressure lightning cracks snapping outward when hovering button
      if (surgeLevel > 0.08 && !reducedMotion) {
        const boltCount = 8;
        const innerR = Math.min(width, height) * 0.17;
        const outerR = Math.min(width, height) * (0.31 + surgeLevel * 0.14);
        ctx.lineWidth = 1.4 + surgeLevel * 1.2;

        for (let b = 0; b < boltCount; b++) {
          const baseA = (b / boltCount) * Math.PI * 2 + Math.sin(t * 9 + b) * 0.12;
          const midA = baseA + Math.sin(t * 28 + b * 2.3) * 0.18;
          const endA = baseA + Math.cos(t * 24 + b * 1.7) * 0.15;

          const x0 = cx + Math.cos(baseA) * innerR;
          const y0 = cy + Math.sin(baseA) * innerR;
          const x1 = cx + Math.cos(midA) * ((innerR + outerR) * 0.5);
          const y1 = cy + Math.sin(midA) * ((innerR + outerR) * 0.5);
          const x2 = cx + Math.cos(endA) * outerR;
          const y2 = cy + Math.sin(endA) * outerR;

          ctx.strokeStyle = `rgba(255, 252, 232, ${0.42 * surgeLevel})`;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // 3. Rising golden dust & warm bokeh orbs
      const speedMult = 1 + surgeLevel * 1.85;
      for (const p of particles) {
        if (!reducedMotion) {
          p.y += p.vy * speedMult * dt;
          p.x += (p.vx + Math.sin(t * 1.3 + p.phase) * (8 + surgeLevel * 14)) * dt;
          if (p.y < -p.size) {
            p.y = height + p.size;
            p.x = Math.random() * width;
          }
          if (p.x < -p.size) p.x = width + p.size;
          if (p.x > width + p.size) p.x = -p.size;
        }
        const twinkle = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(t * 2.4 + p.phase);
        ctx.globalAlpha = Math.min(1, p.alpha * twinkle * (1 + surgeLevel * 0.45));
        const sprite = p.isBokeh ? bokehSprite : dustSprite;
        if (sprite && sprite.width > 0 && sprite.height > 0) {
          ctx.drawImage(sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        }
      }

      ctx.restore();

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame((nextNow) => {
          if (isVisible) renderFrame(nextNow);
        });
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nextVisible = entries[0]?.isIntersecting ?? true;
              if (nextVisible && !isVisible && !reducedMotion) {
                isVisible = true;
                lastTs = performance.now();
                rafId = window.requestAnimationFrame(renderFrame);
              } else {
                isVisible = nextVisible;
              }
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(stageEl);

    if (reducedMotion) {
      renderFrame(performance.now());
    } else {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateSize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const setSurgeActive = (active: boolean) => {
    surgeTargetRef.current = active ? 1 : 0;
    if (stageRef.current) {
      stageRef.current.dataset.surge = active ? 'true' : 'false';
    }
  };

  return (
    <section
      ref={stageRef}
      data-surge="false"
      data-standalone={standalone ? 'true' : 'false'}
      aria-label={buttonLabel}
      className="sanctuary-stage relative min-h-screen w-full overflow-hidden bg-[#0B0805] flex items-center justify-center select-none"
    >
      {/* 1. Ancient Sanctuary Stone Backdrop (flipped horizontally so light pours from top-right) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={sanctuaryBackdropImg}
          alt=""
          className="w-full h-full object-cover object-center -scale-x-100 opacity-72 brightness-[0.82] contrast-[1.08]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 72% at 50% 48%, rgba(11,8,5,0.16) 0%, rgba(11,8,5,0.68) 66%, rgba(8,5,3,0.96) 100%)',
          }}
        />
        <div
          className="absolute -top-24 -right-24 w-[65vw] h-[65vh] opacity-55 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle at 80% 15%, rgba(255,244,194,0.44) 0%, rgba(253,224,71,0.16) 38%, transparent 72%)',
          }}
        />
      </div>

      {/* 2. Low-lying Volumetric Mist, Smoke & Ethereal Clouds */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
        <div
          className="sanctuary-mist-a absolute -bottom-24 -left-16 w-[80vw] h-[44vh] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(214,194,158,0.22) 0%, rgba(145,120,82,0.1) 48%, transparent 76%)',
          }}
        />
        <div
          className="sanctuary-mist-b absolute -bottom-20 -right-16 w-[85vw] h-[46vh] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(235,212,168,0.2) 0%, rgba(132,106,68,0.1) 50%, transparent 76%)',
          }}
        />
        <div
          className="sanctuary-mist-a absolute bottom-[18%] left-1/2 -translate-x-1/2 w-[560px] h-[220px] rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,242,202,0.16) 0%, rgba(186,154,96,0.08) 55%, transparent 80%)',
          }}
        />
      </div>

      {/* 3. 60fps HTML5 Canvas (God-rays, 12-ray starburst, golden dust, bokeh & shatter bolts) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] w-full h-full"
      />

      {/* 4. Central Sanctuary Stage Composition */}
      <div className="relative z-10 w-full max-w-[960px] mx-auto px-4 py-12 flex items-center justify-center min-h-[620px] sm:min-h-[720px]">
        {/* Dual Counter-Rotating Conic Starburst Rings + Intense Radiant Core Behind the Tome */}
        <div
          aria-hidden="true"
          className="sanctuary-halo-core pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[520px] sm:w-[680px] aspect-square flex items-center justify-center z-[8]"
        >
          <div
            className="sanctuary-starburst-cw absolute inset-0 rounded-full mix-blend-screen opacity-55"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(255,252,232,0.22) 0deg 4deg, transparent 4deg 18deg, rgba(253,224,71,0.16) 18deg 21deg, transparent 21deg 30deg)',
              WebkitMaskImage:
                'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 45%, transparent 72%)',
              maskImage:
                'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 45%, transparent 72%)',
            }}
          />
          <div
            className="sanctuary-starburst-ccw absolute inset-8 rounded-full mix-blend-screen opacity-50"
            style={{
              background:
                'repeating-conic-gradient(from 12deg, rgba(253,224,71,0.2) 0deg 3deg, transparent 3deg 24deg)',
              WebkitMaskImage:
                'radial-gradient(circle, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.45) 42%, transparent 70%)',
              maskImage:
                'radial-gradient(circle, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.45) 42%, transparent 70%)',
            }}
          />
          <div
            className="absolute inset-12 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,252,232,0.78) 0%, rgba(253,224,71,0.42) 32%, rgba(217,119,6,0.14) 58%, transparent 74%)',
            }}
          />
        </div>

        {/* 10 Orbiting True 3D Antique Dice */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {ORBIT_DICE.map((die) => (
            <AntiqueCube key={die.id} spec={die} />
          ))}
        </div>

        {/* Floating Ancient Shatter Shards / Splinters erupting on Button Hover */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[28]">
          {SHATTER_SPLINTERS.map((sp) => (
            <span
              key={sp.id}
              className="tome-splinter-shard absolute block rounded-[2px] bg-[linear-gradient(135deg,#FFFCE8_0%,#D9B468_42%,#3D2912_100%)] shadow-[0_0_12px_rgba(253,224,71,0.85)]"
              style={
                {
                  top: sp.top,
                  left: sp.left,
                  width: `${sp.size}px`,
                  height: `${Math.round(sp.size * 0.6)}px`,
                  clipPath: 'polygon(15% 0%, 100% 25%, 78% 100%, 0% 72%)',
                  '--shard-x': sp.x,
                  '--shard-y': sp.y,
                  '--shard-rot': sp.rot,
                } as CSSProperties
              }
            />
          ))}
        </div>

        {/* Ground Contact Shadow Below Levitating Tome */}
        <div
          aria-hidden="true"
          className="tome-shadow-pulse pointer-events-none absolute bottom-[11%] left-1/2 -translate-x-1/2 w-[210px] sm:w-[260px] h-9 rounded-full blur-xl z-[9]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.48) 55%, transparent 80%)',
          }}
        />

        {/* 5. Floating & Tilting Closed 17th-Century Leather Tome (Background Cleanly Stripped) */}
        <div
          className="relative z-20 flex flex-col items-center justify-center"
          style={{ perspective: '1200px' }}
        >
          <div className="tome-levitate-wrap relative w-[225px] sm:w-[270px] md:w-[300px] aspect-[3/4]">
            <div className="tome-surge-shell relative w-full h-full">
              <div
                className="relative w-full h-full"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: 'rotateX(var(--tilt-rx, 0deg)) rotateY(var(--tilt-ry, 0deg))',
                }}
              >
                {/* 3D Back Cover / Thickness Depth Plane */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[6%] rounded-[14px] bg-[#160E07] shadow-[0_32px_54px_rgba(0,0,0,0.95)]"
                  style={{ transform: 'translateZ(-16px)' }}
                />

                {/* Isolated Studio-Free Cutout Closed Leather Tome */}
                {tomeCutoutSrc && (
                  <img
                    src={tomeCutoutSrc}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-contain drop-shadow-[0_26px_42px_rgba(0,0,0,0.95)] brightness-[0.95] contrast-[1.06]"
                  />
                )}

                {/* Warm Sanctuary Rim Specular Reflection Grazing Leather & Brass Clasp */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[5%] mix-blend-screen opacity-60 rounded-2xl"
                  style={{
                    background:
                      'radial-gradient(ellipse 72% 58% at 84% 18%, rgba(255,244,196,0.34) 0%, rgba(253,224,71,0.12) 44%, transparent 74%)',
                    transform: 'translateZ(4px)',
                  }}
                />

                {/* Glowing Molten Fracture Cracks SVG Activated When Hovering "สารคดีน้องไดซ์" */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 400"
                  fill="none"
                  className="tome-crack-overlay pointer-events-none absolute inset-0 w-full h-full z-[29] mix-blend-screen"
                  style={{ transform: 'translateZ(20px)' }}
                >
                  <path
                    d="M150 185 L122 140 L94 114 L64 78 M122 140 L108 162 M150 185 L186 146 L218 110 L254 92 M186 146 L214 158 M150 195 L110 228 L76 266 L48 310 M110 228 L92 214 M150 198 L194 236 L228 282 L258 328 M194 236 L236 226 M150 185 L148 118 L156 54 M150 202 L145 276 L154 350"
                    stroke="#FFFCE8"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M242 132 L262 126 M246 254 L268 258 M248 190 L264 192"
                    stroke="#FDE047"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Luminous Golden Halo Specifically Behind Members Silhouette (Never Obscuring Faces) */}
                <div
                  aria-hidden="true"
                  className="sanctuary-member-halo pointer-events-none absolute left-[46%] top-[50%] -translate-x-1/2 -translate-y-1/2 w-[68%] h-[56%] rounded-full z-[22] opacity-85 mix-blend-screen"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(255,252,232,0.92) 0%, rgba(253,224,71,0.52) 38%, rgba(217,119,6,0.18) 68%, transparent 88%)',
                    transform: 'translateZ(8px)',
                  }}
                />

                {/* DICE 10-Member Cutout Embedded Naturally Inside the Aged Leather Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[10%] right-[12%] top-[13%] bottom-[16%] z-[26] flex items-end justify-center"
                  style={{
                    transform:
                      'translate3d(calc(var(--px, 0px) * 9), calc(var(--py, 0px) * 7), 16px)',
                  }}
                >
                  <div
                    className="relative w-full h-full flex items-end justify-center"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse 92% 94% at 50% 45%, #000 66%, rgba(0,0,0,0.75) 83%, transparent 99%)',
                      maskImage:
                        'radial-gradient(ellipse 92% 94% at 50% 45%, #000 66%, rgba(0,0,0,0.75) 83%, transparent 99%)',
                    }}
                  >
                    <img
                      src={resolveAppAssetUrl(coverMembersImage)}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-contain object-bottom opacity-[0.92] sepia-[0.14] contrast-[1.06] brightness-[0.98] drop-shadow-[0_14px_18px_rgba(12,7,3,0.94)]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Stable Front-Layer Cast-Brass Awakening Button */}
        <div className="absolute bottom-[12%] sm:bottom-[13%] left-1/2 -translate-x-1/2 z-40">
          <span
            aria-hidden="true"
            className="brass-shockwave-ring absolute left-1/2 top-1/2 w-56 h-16 rounded-full border-2 border-[#FDE047]/90 shadow-[0_0_28px_rgba(253,224,71,0.8)]"
          />

          <a
            href={documentaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={() => setSurgeActive(true)}
            onMouseLeave={() => setSurgeActive(false)}
            onFocus={() => setSurgeActive(true)}
            onBlur={() => setSurgeActive(false)}
            className="group relative inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[linear-gradient(180deg,#E8C56C_0%,#B78932_48%,#815B1B_100%)] text-[#1D1206] font-bold text-sm sm:text-base tracking-wide border border-[#FFF1B8]/75 shadow-[0_12px_30px_-6px_rgba(0,0,0,0.9),0_0_22px_rgba(253,224,71,0.28),inset_0_1px_1px_rgba(255,250,224,0.85),inset_0_-2px_4px_rgba(61,39,8,0.65)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.08] focus-visible:scale-[1.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2.5 rounded-2xl bg-[radial-gradient(circle,rgba(253,224,71,0.55)_0%,transparent_72%)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300 -z-10"
            />

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
            >
              <span className="brass-sweep-glint block w-1/3 h-full bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            </span>

            <span aria-hidden="true" className="brass-corner-spark absolute -top-1.5 -left-1.5 w-3.5 h-3.5 text-[#FFFCE8]">
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-full h-full drop-shadow-[0_0_6px_#FDE047]">
                <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
              </svg>
            </span>
            <span aria-hidden="true" className="brass-corner-spark absolute -top-1.5 -right-1.5 w-3.5 h-3.5 text-[#FFFCE8]">
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-full h-full drop-shadow-[0_0_6px_#FDE047]">
                <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
              </svg>
            </span>
            <span aria-hidden="true" className="brass-corner-spark absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 text-[#FFFCE8]">
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-full h-full drop-shadow-[0_0_6px_#FDE047]">
                <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
              </svg>
            </span>
            <span aria-hidden="true" className="brass-corner-spark absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 text-[#FFFCE8]">
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-full h-full drop-shadow-[0_0_6px_#FDE047]">
                <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
              </svg>
            </span>

            <span className="brass-btn-shake gap-2">
              <span className="relative z-10 drop-shadow-[0_1px_0_rgba(255,244,200,0.45)]">
                {buttonLabel}
              </span>
              <ExternalLink className="relative z-10 w-4 h-4 shrink-0" />
            </span>
          </a>
        </div>
      </div>

      {standalone && (
        <footer className="relative z-40 pb-4 px-4 text-center flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-white/35">
          <span>Copyright © 2026 prizefordice.com. All Rights Reserved.</span>
          <a
            href="/letter-to-sonray"
            className="text-white/30 hover:text-white/70 transition-colors"
          >
            จดหมายถึงซันเรย์
          </a>
        </footer>
      )}
    </section>
  );
}
