import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

const ROLES = {
  es: [
    'Desarrollador Full-Stack',
    'Ing. en Sistemas de Informacion',
    'Entusiasta de IA',
  ],
  en: [
    'Full-Stack Developer',
    'Information Systems Engineer',
    'AI Enthusiast',
  ],
} as const;

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(Math.max(value, min), max);

const lerp = (start: number, end: number, amount: number) =>
  start + (end - start) * amount;

const smoothstep = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

type Rgb = {
  r: number;
  g: number;
  b: number;
};

type SceneRuntime = {
  aboutProgress: number;
  heroWeight: number;
  activeNode: number;
};

type SceneColors = {
  background: Rgb;
  surface: Rgb;
  surfaceHigh: Rgb;
  outline: Rgb;
  primary: Rgb;
  primaryContainer: Rgb;
  tertiary: Rgb;
  hologramDeep: Rgb;
  hologramMid: Rgb;
};

const parseColor = (value: string): Rgb => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d');

  if (!context) {
    return { r: 0, g: 0, b: 0 };
  }

  context.fillStyle = value.trim();
  const normalized = context.fillStyle;

  if (normalized.startsWith('#')) {
    const hex = normalized.slice(1);
    const fullHex = hex.length === 3
      ? hex.split('').map((char) => char + char).join('')
      : hex;

    return {
      r: Number.parseInt(fullHex.slice(0, 2), 16),
      g: Number.parseInt(fullHex.slice(2, 4), 16),
      b: Number.parseInt(fullHex.slice(4, 6), 16),
    };
  }

  const channels = normalized.match(/\d+/g)?.map(Number) ?? [0, 0, 0];

  return {
    r: channels[0] ?? 0,
    g: channels[1] ?? 0,
    b: channels[2] ?? 0,
  };
};

const rgb = ({ r, g, b }: Rgb, alpha = 1) =>
  `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => ({
  r: lerp(from.r, to.r, amount),
  g: lerp(from.g, to.g, amount),
  b: lerp(from.b, to.b, amount),
});

const getSceneColors = (element: HTMLElement): SceneColors => {
  const styles = getComputedStyle(element);
  const rootStyles = getComputedStyle(document.documentElement);
  const read = (name: string) =>
    parseColor(styles.getPropertyValue(name) || rootStyles.getPropertyValue(name));

  return {
    background: read('--color-background'),
    surface: read('--color-surface'),
    surfaceHigh: read('--color-surface-container-highest'),
    outline: read('--color-outline'),
    primary: read('--color-primary'),
    primaryContainer: read('--color-primary-container'),
    tertiary: read('--color-tertiary-container'),
    hologramDeep: read('--color-model-hologram-deep'),
    hologramMid: read('--color-model-hologram-mid'),
  };
};

const drawRoundedRect = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
};

const drawRoom = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: SceneColors,
  heroWeight: number,
  aboutProgress: number,
  pointerX: number,
  pointerY: number,
) => {
  const size = Math.min(width, height);

  context.save();
  context.globalAlpha = heroWeight * 0.78;
  context.translate(
    width * 0.34 + pointerX * 18,
    height * 0.58 + pointerY * 12 + aboutProgress * height * 0.12,
  );
  context.rotate(-0.04 + pointerX * 0.012);
  context.scale(size / 860 * (1 - aboutProgress * 0.18), size / 860 * (1 - aboutProgress * 0.18));

  context.fillStyle = rgb(mix(colors.surfaceHigh, colors.tertiary, 0.18), 0.88);
  context.strokeStyle = rgb(colors.outline, 0.22);
  context.lineWidth = 2;

  context.beginPath();
  context.moveTo(-300, 80);
  context.lineTo(40, -80);
  context.lineTo(320, 60);
  context.lineTo(-20, 230);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = rgb(colors.surface, 0.92);
  context.beginPath();
  context.moveTo(-300, 80);
  context.lineTo(-300, -210);
  context.lineTo(40, -360);
  context.lineTo(40, -80);
  context.closePath();
  context.fill();

  context.fillStyle = rgb(mix(colors.surface, colors.primary, 0.08), 0.9);
  context.beginPath();
  context.moveTo(40, -360);
  context.lineTo(320, -230);
  context.lineTo(320, 60);
  context.lineTo(40, -80);
  context.closePath();
  context.fill();

  context.strokeStyle = rgb(colors.outline, 0.16);
  for (let line = -260; line <= 220; line += 80) {
    context.beginPath();
    context.moveTo(line, 95);
    context.lineTo(line + 340, -65);
    context.stroke();
  }

  context.fillStyle = rgb(mix(colors.surfaceHigh, colors.primaryContainer, 0.12), 1);
  drawRoundedRect(context, -110, -10, 260, 34, 5);
  context.fill();

  context.fillStyle = rgb(colors.surfaceHigh, 1);
  drawRoundedRect(context, -40, -115, 150, 92, 5);
  context.fill();
  context.strokeStyle = rgb(colors.primary, 0.55);
  context.stroke();

  context.fillStyle = rgb(colors.primaryContainer, 0.18);
  for (let i = 0; i < 6; i += 1) {
    context.fillRect(-22, -95 + i * 12, 82 - i * 7, 3);
  }

  context.fillStyle = rgb(colors.tertiary, 0.78);
  drawRoundedRect(context, -245, -178, 124, 66, 5);
  context.fill();
  context.fillStyle = rgb(colors.surfaceHigh, 0.92);
  context.fillRect(-225, -158, 84, 9);
  context.fillRect(-225, -137, 62, 9);

  context.fillStyle = rgb(colors.primary, 0.58);
  context.beginPath();
  context.ellipse(170, -52, 30, 76, 0.16, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = rgb(colors.surfaceHigh, 0.95);
  context.fillRect(155, 15, 32, 85);

  context.fillStyle = rgb(colors.primaryContainer, 0.18 + pointerX * 0.04);
  drawRoundedRect(context, 155, -215, 96, 74, 5);
  context.fill();
  context.strokeStyle = rgb(colors.primary, 0.36);
  context.stroke();

  context.restore();
};

const drawAvatar = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  colors: SceneColors,
  mode: 'solid' | 'hologram',
  alpha: number,
  aboutProgress: number,
  time: number,
) => {
  const hologram = mode === 'hologram';
  const bob = Math.sin(time * 0.002) * size * 0.012;
  const scanY = y - size * 0.98 + size * 1.42 * aboutProgress;
  const armSwing = Math.sin(time * 0.003) * size * 0.018;

  context.save();
  context.globalAlpha = alpha;
  context.translate(x, y + bob);

  if (hologram) {
    context.globalCompositeOperation = 'lighter';
    context.strokeStyle = rgb(colors.primaryContainer, 0.82);
    context.fillStyle = rgb(colors.primary, 0.08);
    context.lineWidth = Math.max(1.5, size * 0.01);
    context.shadowColor = rgb(colors.primaryContainer, 0.8);
    context.shadowBlur = size * 0.08;
  } else {
    context.strokeStyle = rgb(colors.outline, 0.3);
    context.lineWidth = Math.max(1, size * 0.006);
    context.shadowColor = rgb(colors.primaryContainer, 0.22);
    context.shadowBlur = size * 0.08;
  }

  const drawPart = (fill: string, stroke = true) => {
    context.fillStyle = fill;
    context.fill();
    if (stroke) {
      context.stroke();
    }
  };

  context.beginPath();
  context.ellipse(0, -size * 0.82, size * 0.14, size * 0.16, 0, 0, Math.PI * 2);
  drawPart(hologram ? rgb(colors.primary, 0.14) : '#d7aa7f');

  context.beginPath();
  context.moveTo(-size * 0.15, -size * 0.93);
  context.bezierCurveTo(-size * 0.07, -size * 1.06, size * 0.13, -size * 1.01, size * 0.16, -size * 0.86);
  context.bezierCurveTo(size * 0.06, -size * 0.92, -size * 0.03, -size * 0.9, -size * 0.15, -size * 0.93);
  drawPart(hologram ? rgb(colors.primaryContainer, 0.16) : '#171717', false);

  context.beginPath();
  context.moveTo(-size * 0.18, -size * 0.64);
  context.bezierCurveTo(-size * 0.32, -size * 0.45, -size * 0.27, -size * 0.16, -size * 0.2, size * 0.08);
  context.lineTo(size * 0.2, size * 0.08);
  context.bezierCurveTo(size * 0.27, -size * 0.16, size * 0.32, -size * 0.45, size * 0.18, -size * 0.64);
  context.closePath();
  drawPart(hologram ? rgb(colors.primaryContainer, 0.11) : rgb(mix(colors.surfaceHigh, colors.primaryContainer, 0.22), 0.96));

  context.beginPath();
  context.moveTo(-size * 0.2, -size * 0.56);
  context.lineTo(-size * 0.43, -size * 0.2 + armSwing);
  context.lineTo(-size * 0.36, -size * 0.16 + armSwing);
  context.lineTo(-size * 0.1, -size * 0.46);
  context.closePath();
  drawPart(hologram ? rgb(colors.primary, 0.09) : rgb(colors.surfaceHigh, 0.9));

  context.beginPath();
  context.moveTo(size * 0.2, -size * 0.56);
  context.lineTo(size * 0.43, -size * 0.18 - armSwing);
  context.lineTo(size * 0.35, -size * 0.12 - armSwing);
  context.lineTo(size * 0.1, -size * 0.46);
  context.closePath();
  drawPart(hologram ? rgb(colors.primary, 0.09) : rgb(colors.surfaceHigh, 0.9));

  context.beginPath();
  context.moveTo(-size * 0.18, size * 0.05);
  context.lineTo(-size * 0.25, size * 0.54);
  context.lineTo(-size * 0.08, size * 0.54);
  context.lineTo(size * 0.02, size * 0.08);
  context.closePath();
  drawPart(hologram ? rgb(colors.primary, 0.08) : '#20252b');

  context.beginPath();
  context.moveTo(size * 0.18, size * 0.05);
  context.lineTo(size * 0.25, size * 0.54);
  context.lineTo(size * 0.08, size * 0.54);
  context.lineTo(-size * 0.02, size * 0.08);
  context.closePath();
  drawPart(hologram ? rgb(colors.primary, 0.08) : '#252b32');

  context.beginPath();
  context.ellipse(-size * 0.17, size * 0.58, size * 0.13, size * 0.035, 0, 0, Math.PI * 2);
  drawPart(hologram ? rgb(colors.primaryContainer, 0.1) : rgb(colors.primaryContainer, 0.82), false);
  context.beginPath();
  context.ellipse(size * 0.17, size * 0.58, size * 0.13, size * 0.035, 0, 0, Math.PI * 2);
  drawPart(hologram ? rgb(colors.primaryContainer, 0.1) : rgb(colors.primaryContainer, 0.82), false);

  if (hologram) {
    context.shadowBlur = 0;
    context.strokeStyle = rgb(colors.primaryContainer, 0.22);
    context.lineWidth = 1;
    for (let line = 0; line < 42; line += 1) {
      const lineY = -size * 1.02 + line * size * 0.038 + (time * 0.018) % 8;
      const widthFactor = Math.sin(line * 0.95 + time * 0.002) * 0.16 + 0.86;
      context.beginPath();
      context.moveTo(-size * 0.38 * widthFactor, lineY);
      context.lineTo(size * 0.38 * widthFactor, lineY);
      context.stroke();
    }

    context.strokeStyle = rgb(colors.primaryContainer, 0.96);
    context.lineWidth = Math.max(2, size * 0.012);
    context.beginPath();
    context.moveTo(-size * 0.46, scanY);
    context.lineTo(size * 0.46, scanY);
    context.stroke();
  }

  context.restore();
};

const drawLab = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: SceneColors,
  aboutProgress: number,
  pointerX: number,
  pointerY: number,
  time: number,
) => {
  const size = Math.min(width, height);
  const centerX = width * 0.5 + pointerX * 42;
  const centerY = height * 0.58 + pointerY * 22;
  const alpha = smoothstep(aboutProgress);

  context.save();
  context.globalAlpha = alpha;

  const gridY = height * 0.74;
  context.strokeStyle = rgb(colors.primaryContainer, 0.22 + alpha * 0.22);
  context.lineWidth = 1;
  for (let i = -14; i <= 14; i += 1) {
    const offset = i * 54;
    context.beginPath();
    context.moveTo(centerX + offset * 0.16, gridY - 160);
    context.lineTo(centerX + offset, height + 60);
    context.stroke();
  }

  for (let row = 0; row < 14; row += 1) {
    const y = gridY - 120 + row * row * 2.4;
    context.globalAlpha = alpha * clamp(1 - row * 0.045, 0.2, 1);
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.globalAlpha = alpha;
  context.fillStyle = rgb(colors.hologramMid, 0.22);
  context.beginPath();
  context.ellipse(centerX, gridY + 10, size * 0.34, size * 0.075, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = rgb(colors.primary, 0.72);
  context.lineWidth = 2;
  context.stroke();

  context.save();
  context.globalCompositeOperation = 'lighter';

  const pulse = Math.sin(time * 0.004) * 0.5 + 0.5;
  context.strokeStyle = rgb(colors.primaryContainer, 0.22 + pulse * 0.26);
  for (let ring = 0; ring < 4; ring += 1) {
    context.beginPath();
    context.ellipse(
      centerX,
      gridY + 10,
      size * (0.18 + ring * 0.055 + aboutProgress * 0.035),
      size * (0.04 + ring * 0.015),
      0,
      0,
      Math.PI * 2,
    );
    context.stroke();
  }

  drawAvatar(context, centerX, centerY + size * 0.12, size * 0.56, colors, 'hologram', alpha, aboutProgress, time);

  context.fillStyle = rgb(colors.primaryContainer, 0.65);
  for (let i = 0; i < 42; i += 1) {
    const angle = i * 1.91 + time * 0.00035;
    const radius = size * (0.18 + (i % 7) * 0.021);
    const px = centerX + Math.cos(angle) * radius;
    const py = centerY + Math.sin(angle * 0.72) * radius * 0.45;
    context.fillRect(px, py, 2, 2);
  }

  context.restore();
  context.restore();
};

const drawScene = (
  canvas: HTMLCanvasElement,
  progress: number,
  pointerX: number,
  pointerY: number,
  colors: SceneColors,
  time: number,
) => {
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const aboutProgress = smoothstep((progress - 0.24) / 0.62);
  const heroWeight = 1 - smoothstep((progress - 0.1) / 0.56);
  const avatarX = lerp(width * 0.72, width * 0.5, aboutProgress) + pointerX * 28;
  const avatarY = lerp(height * 0.72, height * 0.7, aboutProgress) + pointerY * 16;
  const avatarSize = Math.min(width, height) * lerp(0.62, 0.5, aboutProgress);

  context.clearRect(0, 0, width, height);

  const background = mix(colors.background, colors.hologramDeep, aboutProgress);
  const backgroundMid = mix(colors.surface, colors.hologramMid, aboutProgress * 0.72);
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, rgb(background, 1));
  gradient.addColorStop(0.56, rgb(backgroundMid, 1));
  gradient.addColorStop(1, rgb(mix(colors.background, colors.primary, aboutProgress * 0.24), 1));
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.save();
  context.globalAlpha = 0.07 + aboutProgress * 0.15;
  context.strokeStyle = rgb(mix(colors.outline, colors.primaryContainer, aboutProgress), 1);
  context.lineWidth = 1;
  for (let x = -80; x < width + 80; x += 76) {
    context.beginPath();
    context.moveTo(x + pointerX * 20, 0);
    context.lineTo(x - pointerX * 35, height);
    context.stroke();
  }
  context.restore();

  drawRoom(context, width, height, colors, heroWeight, aboutProgress, pointerX, pointerY);
  drawAvatar(context, avatarX, avatarY, avatarSize, colors, 'solid', heroWeight, aboutProgress, time);
  drawLab(context, width, height, colors, aboutProgress, pointerX, pointerY, time);

  context.save();
  context.fillStyle = rgb(colors.background, 0.18 + aboutProgress * 0.24);
  context.fillRect(0, 0, width, height);
  context.restore();
};

export const IntroExperience = () => {
  const { t, language } = useLanguage();
  const { theme } = useTheme();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<SceneRuntime>({
    aboutProgress: 0,
    heroWeight: 1,
    activeNode: 0,
  });
  const [runtime, setRuntime] = useState<SceneRuntime>({
    aboutProgress: 0,
    heroWeight: 1,
    activeNode: 0,
  });
  const [roleIndex, setRoleIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const roles = ROLES[language];
  const currentRole = roles[roleIndex % roles.length];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRoleIndex(0);
      setCharIndex(0);
      setIsDeleting(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [roles]);

  useEffect(() => {
    if (!isDeleting && charIndex < currentRole.length) {
      const timer = window.setTimeout(() => setCharIndex((value) => value + 1), 78);
      return () => window.clearTimeout(timer);
    }

    if (!isDeleting && charIndex === currentRole.length) {
      const timer = window.setTimeout(() => setIsDeleting(true), 1600);
      return () => window.clearTimeout(timer);
    }

    if (isDeleting && charIndex > 0) {
      const timer = window.setTimeout(() => setCharIndex((value) => value - 1), 36);
      return () => window.clearTimeout(timer);
    }

    if (isDeleting && charIndex === 0) {
      const timer = window.setTimeout(() => {
        setIsDeleting(false);
        setRoleIndex((value) => (value + 1) % roles.length);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [charIndex, currentRole, isDeleting, roles.length]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;

    if (!wrapper || !canvas) {
      return undefined;
    }

    const context = canvas.getContext('2d');

    if (!context) {
      return undefined;
    }

    let animationFrame = 0;
    let lastStateUpdate = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let colors = getSceneColors(wrapper);

    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * pixelRatio));
      canvas.height = Math.max(1, Math.floor(rect.height * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      colors = getSceneColors(wrapper);
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerTargetX = clamp((event.clientX - rect.left) / rect.width, 0, 1) * 2 - 1;
      pointerTargetY = clamp((event.clientY - rect.top) / rect.height, 0, 1) * 2 - 1;
    };

    const handlePointerLeave = () => {
      pointerTargetX = 0;
      pointerTargetY = 0;
    };

    const frame = (time: number) => {
      const rect = wrapper.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const progress = clamp(-rect.top / scrollable);
      const aboutProgress = smoothstep((progress - 0.24) / 0.62);
      const heroWeight = 1 - smoothstep((progress - 0.1) / 0.56);
      const activeNode = aboutProgress > 0.72 ? 2 : aboutProgress > 0.28 ? 1 : 0;

      pointerX = lerp(pointerX, pointerTargetX, 0.075);
      pointerY = lerp(pointerY, pointerTargetY, 0.075);

      wrapper.style.setProperty('--intro-progress', progress.toFixed(4));
      wrapper.style.setProperty('--about-progress', aboutProgress.toFixed(4));
      wrapper.style.setProperty('--about-progress-angle', `${aboutProgress * 360}deg`);
      wrapper.style.setProperty('--about-reveal', `${100 - aboutProgress * 100}%`);
      wrapper.style.setProperty('--hero-weight', heroWeight.toFixed(4));
      wrapper.style.setProperty('--pointer-x', pointerX.toFixed(4));
      wrapper.style.setProperty('--pointer-y', pointerY.toFixed(4));

      drawScene(canvas, progress, pointerX, pointerY, colors, time);

      if (time - lastStateUpdate > 70) {
        const nextRuntime = { aboutProgress, heroWeight, activeNode };
        runtimeRef.current = nextRuntime;
        setRuntime(nextRuntime);
        lastStateUpdate = time;
      }

      animationFrame = window.requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerleave', handlePointerLeave);
    animationFrame = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [theme]);

  const cvPath =
    language === 'en'
      ? '/2025_Ochoa_Francisco_CV_English.pdf'
      : '/2025_Ochoa_Francisco_CV.pdf';

  const stats = useMemo(
    () => [
      { value: '5+', label: t('hero', 'statProjects') },
      { value: '2+', label: t('hero', 'statYears') },
      { value: '10+', label: t('hero', 'statTech') },
    ],
    [t],
  );

  const hudNodes = [
    t('about', 'modelNodeProfile'),
    t('about', 'modelNodeStack'),
    t('about', 'modelNodeSignal'),
  ];

  return (
    <div className="model-experience" ref={wrapperRef}>
      <div className="model-sticky">
        <canvas
          aria-hidden="true"
          className="model-canvas"
          ref={canvasRef}
        />

        <section
          className="model-hero"
          id="hero"
          style={{
            opacity: runtime.heroWeight,
            pointerEvents: runtime.heroWeight > 0.22 ? 'auto' : 'none',
            transform: `translate3d(0, ${runtime.aboutProgress * 30}vh, 0) scale(${1 - runtime.aboutProgress * 0.06})`,
          }}
        >
          <div className="model-hero-content">
            <div className="model-kicker">
              <span className="model-status-dot" />
              <span>{t('hero', 'version')}</span>
            </div>

            <h1
              className="font-headline font-bold leading-[0.88] mb-8"
              aria-label="Francisco Ochoa Rodriguez"
            >
              <span className="block text-5xl md:text-8xl text-on-surface/70">
                Francisco
              </span>
              <span className="block text-6xl md:text-9xl hero-name-accent">
                Ochoa
              </span>
              <span className="block text-3xl md:text-5xl text-on-surface-variant font-light mt-2">
                Rodriguez
              </span>
            </h1>

            <div className="h-8 flex items-center justify-center mb-3">
              <p className="font-mono text-base md:text-xl text-primary" aria-live="polite">
                {currentRole.slice(0, charIndex)}
                <span
                  className="inline-block w-0.5 h-4 md:h-5 bg-primary ml-0.5 motion-safe:animate-pulse align-middle"
                  aria-hidden="true"
                />
              </p>
            </div>

            <p className="font-mono text-xs md:text-sm text-on-surface-variant/70 mb-12">
              <span className="text-primary-container mr-1" aria-hidden="true">{'// '}</span>
              {t('hero', 'moto')}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <a
                href="#projects"
                className="model-primary-action"
              >
                {t('hero', 'viewProjects')}
              </a>
              <a
                href={cvPath}
                download
                className="model-secondary-action"
              >
                {t('hero', 'downloadCv')}
              </a>
            </div>

            <div className="model-stats">
              {stats.map(({ value, label }) => (
                <div key={label} className="text-center">
                  <div className="font-headline text-2xl md:text-3xl font-bold text-primary leading-none">
                    {value}
                  </div>
                  <div className="font-label text-[9px] uppercase text-on-surface-variant/70 mt-1">
                    {label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="model-scroll-cue" aria-hidden="true">
            <span>{t('hero', 'scroll')}</span>
            <div />
          </div>
        </section>

        <div
          aria-hidden={runtime.aboutProgress < 0.08}
          className="model-about-hud"
        >
          <div className="model-progress-core">
            <div className="model-progress-ring">
              <span>{Math.round(runtime.aboutProgress * 100)}</span>
              <small>%</small>
            </div>
            <p>{t('about', 'modelScan')}</p>
          </div>

          <div className="model-hud-panel model-hud-panel-left">
            <span className="model-hud-label">{t('about', 'modelCore')}</span>
            <h2>{t('about', 'title')}</h2>
            <p>{t('about', 'p1')}</p>
          </div>

          <div className="model-hud-panel model-hud-panel-right">
            <span className="model-hud-label">{t('about', 'modelStack')}</span>
            <p>{t('about', 'p2')}</p>
            <div className="model-node-list">
              {hudNodes.map((node, index) => (
                <span
                  className={index === runtime.activeNode ? 'is-active' : undefined}
                  key={node}
                >
                  {node}
                </span>
              ))}
            </div>
          </div>

          <div className="model-signal-card">
            <span>{t('about', 'modelSignal')}</span>
            <strong>{t('about', 'river')}</strong>
          </div>
        </div>
      </div>

      <section className="model-about-anchor" id="about">
        <div className="sr-only">
          <h2>{t('about', 'title')}</h2>
          <p>{t('about', 'p1')}</p>
          <p>{t('about', 'p2')}</p>
        </div>
      </section>
    </div>
  );
};
