import { useEffect, useRef, useState } from 'preact/hooks';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  freq: number;
  phase: number;
  alpha: number;
}

interface SantaFlight {
  id: number;
  dir: 'ltr' | 'rtl';
  top: number;
}

const FLAKE_COUNT = 52;
const SANTA_DURATION_MS = 13_500;
const FIRST_DELAY_MS = 6_000;
const FIRST_DELAY_NOW_MS = 400;
const MIN_INTERVAL_MS = 120_000;
const MAX_INTERVAL_MS = 150_000;

function makeFlake(width: number, height: number, randomY: boolean): Flake {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -8 - Math.random() * 24,
    r: 1.1 + Math.random() * 1.6,
    vy: 18 + Math.random() * 22,
    drift: 8 + Math.random() * 14,
    freq: 0.45 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.35 + Math.random() * 0.37,
  };
}

function SantaSleighSvg() {
  return (
    <svg
      width="116"
      height="38"
      viewBox="0 0 116 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Trailing golden stardust */}
      <circle class="santa-sparkle s1" cx="4" cy="24" r="1.4" fill="#f7d374" />
      <circle class="santa-sparkle s2" cx="10" cy="18" r="1.1" fill="#ffe8a3" />
      <circle class="santa-sparkle s3" cx="15" cy="27" r="0.9" fill="#f7d374" />
      <circle class="santa-sparkle s4" cx="20" cy="21" r="1.2" fill="#fff0be" />
      <circle class="santa-sparkle s5" cx="8" cy="30" r="0.8" fill="#ffe8a3" />

      {/* Sleigh golden runner */}
      <path
        d="M23 28.5 C21 28.5 19.5 27.2 19.5 25.4 M22 28.5 L44.5 28.5 C46.5 28.5 47.6 27 47.6 25.4"
        stroke="#d9a441"
        stroke-width="1.4"
        stroke-linecap="round"
      />
      <path d="M27.5 25 L27.5 28.5 M40 25 L40 28.5" stroke="#d9a441" stroke-width="1.2" stroke-linecap="round" />

      {/* Gift sack */}
      <ellipse cx="26.5" cy="19.5" rx="4.4" ry="5" fill="#7c4f2d" />
      <path d="M24.2 14.8 Q26.5 13 28.8 14.8" stroke="#d9a441" stroke-width="1" stroke-linecap="round" />
      <rect x="29.5" y="15.8" width="3.8" height="3.8" rx="0.6" fill="#2f7a53" />
      <path d="M31.4 15.8 L31.4 19.6 M29.5 17.7 L33.3 17.7" stroke="#f7d374" stroke-width="0.7" />

      {/* Sleigh body */}
      <path
        d="M21.5 18.5 L25.5 25.2 L42.8 25.2 C45.2 25.2 46.8 22.8 46.2 19.8 L44.8 19.8 C44.2 21.8 42.6 22.6 40.4 22.6 L30.2 22.6 L25 18.5 Z"
        fill="#b83227"
        stroke="#7f1d16"
        stroke-width="0.7"
        stroke-linejoin="round"
      />
      {/* Gold trim on sleigh */}
      <path
        d="M25.2 18.7 L30.4 22.6 L40.5 22.6 C42.8 22.6 44.3 21.7 45 19.9"
        stroke="#e8bc5c"
        stroke-width="0.9"
        stroke-linecap="round"
      />

      {/* Santa */}
      <ellipse cx="36.2" cy="19.2" rx="4.1" ry="4.4" fill="#c7352a" />
      {/* White coat trim */}
      <path d="M33.2 18.2 L39.2 18.2" stroke="#f8f6f2" stroke-width="1.3" stroke-linecap="round" />
      {/* Head */}
      <circle cx="37.2" cy="13.5" r="2.6" fill="#f3cbb0" />
      {/* White beard */}
      <path
        d="M35.2 14.3 C35.5 16.8 39.2 16.8 39.5 14.3 C38.8 15 36.2 15 35.2 14.3 Z"
        fill="#ffffff"
      />
      {/* Red hat */}
      <path d="M34.6 12.6 Q36.2 8.2 31.8 9.8 L34.2 11.4" fill="#c7352a" />
      <path d="M34.4 12.5 L39.7 12.3" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" />
      <circle cx="31.5" cy="10.1" r="1.25" fill="#ffffff" />

      {/* Golden reins connecting sleigh to both reindeer */}
      <path
        d="M44.5 20.6 C52 21.2 58 19.6 64 17.8 C74 17 84 16.2 91 15.8"
        stroke="#e8bc5c"
        stroke-width="0.8"
        stroke-linecap="round"
        opacity="0.92"
      />
      <path
        d="M45 21.5 C53 23.2 61 22.8 68 20.8 C77 19.8 85 18.8 93.5 17.5"
        stroke="#d9a441"
        stroke-width="0.7"
        stroke-linecap="round"
        opacity="0.78"
      />

      {/* Rear reindeer */}
      <g transform="translate(59, 11)">
        {/* Legs */}
        <path
          d="M6.5 12 L4 17.5 M8 12.5 L7.5 17.2 M14.5 11.8 L17.5 16.2 M15.5 11 L19.2 13.8"
          stroke="#7e5232"
          stroke-width="1.25"
          stroke-linecap="round"
        />
        {/* Body & neck */}
        <ellipse cx="11" cy="10.4" rx="5.8" ry="2.8" fill="#8f5d38" />
        <path d="M14.8 9.2 L17.8 4.8 L20.2 5.4 L17.4 10.6 Z" fill="#8f5d38" />
        {/* Head */}
        <ellipse cx="20.4" cy="4.9" rx="2.3" ry="1.45" fill="#8f5d38" />
        <circle cx="22.5" cy="5.0" r="0.7" fill="#3a2314" />
        {/* Tail */}
        <path d="M5.4 9.6 L3.4 8.2" stroke="#f5efe6" stroke-width="1.2" stroke-linecap="round" />
        {/* Harness */}
        <path d="M13.6 7.8 L12.6 13" stroke="#e8bc5c" stroke-width="0.95" stroke-linecap="round" />
        {/* Antlers */}
        <path
          d="M19.2 3.8 L17.8 0.8 M18.4 2.1 L19.9 1.3 M19.9 3.6 L20.7 0.9"
          stroke="#5c3a21"
          stroke-width="0.8"
          stroke-linecap="round"
        />
      </g>

      {/* Lead reindeer (Rudolph) */}
      <g transform="translate(86, 8)">
        {/* Legs */}
        <path
          d="M6.5 12 L3.8 17.6 M8.2 12.6 L7.8 17.4 M14.8 11.6 L18 16.0 M15.6 10.8 L19.8 13.4"
          stroke="#7e5232"
          stroke-width="1.25"
          stroke-linecap="round"
        />
        {/* Body & neck */}
        <ellipse cx="11" cy="10.2" rx="5.8" ry="2.8" fill="#9a663e" />
        <path d="M14.8 9.0 L17.9 4.5 L20.3 5.2 L17.4 10.4 Z" fill="#9a663e" />
        {/* Head */}
        <ellipse cx="20.6" cy="4.7" rx="2.35" ry="1.45" fill="#9a663e" />
        {/* Tail */}
        <path d="M5.3 9.4 L3.3 8.0" stroke="#f5efe6" stroke-width="1.2" stroke-linecap="round" />
        {/* Harness */}
        <path d="M13.6 7.6 L12.6 12.8" stroke="#e8bc5c" stroke-width="0.95" stroke-linecap="round" />
        {/* Antlers */}
        <path
          d="M19.4 3.6 L17.8 0.6 M18.5 2.0 L20.0 1.2 M20.1 3.4 L21.0 0.7"
          stroke="#5c3a21"
          stroke-width="0.8"
          stroke-linecap="round"
        />
        {/* Glowing Rudolph nose */}
        <circle cx="23.2" cy="4.8" r="2.2" fill="#ef4444" opacity="0.32" />
        <circle cx="23.2" cy="4.8" r="1.05" fill="#ef4444" />
      </g>
    </svg>
  );
}

export function HolidayOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [flight, setFlight] = useState<SantaFlight | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Gentle falling snow canvas
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: Flake[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!flakes.length) {
        flakes = Array.from({ length: FLAKE_COUNT }, () => makeFlake(width, height, true));
      } else {
        for (const f of flakes) {
          if (f.x > width + 10) f.x = Math.random() * width;
          if (f.y > height + 10) f.y = Math.random() * height;
        }
      }
    };
    resize();

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    const frame = (now: number) => {
      if (paused) {
        raf = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const isDark = document.documentElement.dataset.theme === 'dark';
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.vy * dt;
        const x = f.x + Math.sin(elapsed * f.freq + f.phase) * f.drift;
        if (f.y > height + 10) {
          f.y = -8;
          f.x = Math.random() * width;
          f.phase = Math.random() * Math.PI * 2;
        }

        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        if (isDark) {
          ctx.fillStyle = `rgba(235, 245, 255, ${f.alpha})`;
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.9, f.alpha + 0.16)})`;
          ctx.fill();
          ctx.lineWidth = 0.65;
          ctx.strokeStyle = `rgba(135, 165, 205, ${f.alpha * 0.6})`;
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    if (!paused) raf = requestAnimationFrame(frame);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reducedMotion]);

  // Occasional passing Santa sleigh
  useEffect(() => {
    if (reducedMotion) return;
    let nextTimer: number | undefined;
    let endTimer: number | undefined;
    let seq = 0;

    const scheduleNext = (delayMs: number) => {
      window.clearTimeout(nextTimer);
      nextTimer = window.setTimeout(launch, delayMs);
    };

    const launch = () => {
      if (document.hidden) {
        scheduleNext(15_000);
        return;
      }
      seq += 1;
      const dir: 'ltr' | 'rtl' = seq % 2 === 1 ? 'ltr' : 'rtl';
      const top = 56 + Math.round(Math.random() * 18);
      setFlight({ id: seq, dir, top });
      window.clearTimeout(endTimer);
      endTimer = window.setTimeout(() => {
        setFlight(null);
        const wait = MIN_INTERVAL_MS + Math.random() * (MAX_INTERVAL_MS - MIN_INTERVAL_MS);
        scheduleNext(wait);
      }, SANTA_DURATION_MS + 250);
    };

    const win = window as unknown as { __triggerSanta?: () => void };
    win.__triggerSanta = () => {
      window.clearTimeout(nextTimer);
      window.clearTimeout(endTimer);
      launch();
    };

    const immediate = new URLSearchParams(window.location.search).get('santa') === 'now';
    scheduleNext(immediate ? FIRST_DELAY_NOW_MS : FIRST_DELAY_MS);

    return () => {
      window.clearTimeout(nextTimer);
      window.clearTimeout(endTimer);
      delete win.__triggerSanta;
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div class="holiday-overlay" aria-hidden="true">
      <canvas ref={canvasRef} class="holiday-snow" />
      {flight && (
        <div
          key={flight.id}
          class={`holiday-santa holiday-santa-${flight.dir}`}
          style={{ top: `${flight.top}px` }}
        >
          <div class="holiday-santa-bob">
            <div class="holiday-santa-flip">
              <SantaSleighSvg />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
