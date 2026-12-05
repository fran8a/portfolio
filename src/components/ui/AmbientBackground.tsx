import { useEffect, useRef } from 'react';
import './AmbientBackground.css';

const depths = [
  { x: 64, y: 42 },
  { x: -42, y: 28 },
  { x: 28, y: -20 },
] as const;

const sectionStrengths = [
  { id: 'hero', strength: 0.88 },
  { id: 'projects', strength: 0.38 },
  { id: 'trajectory', strength: 0.22 },
  { id: 'contact', strength: 0.56 },
] as const;

const pointerDamping = 0.055;
const blendViewportFraction = 0.5;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const AmbientBackground = () => {
  const backgroundRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const background = backgroundRef.current;
    if (!background) return;

    const layers = Array.from(background.children) as HTMLDivElement[];
    const parallaxTarget = document.querySelector<HTMLElement>('#main-content [data-ambient-parallax]');
    const sections = sectionStrengths.slice(1).map(({ id, strength }) => ({
      element: document.getElementById(id),
      strength,
    }));
    const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let frame: number | null = null;
    let previousTime: number | null = null;
    let needsIntensityUpdate = true;
    let parallaxInView = false;

    const paintParallax = () => {
      if (!parallaxTarget || !parallaxInView || document.hidden) return;
      parallaxTarget.style.setProperty('--ambient-pointer-x', pointer.x.toFixed(3));
      parallaxTarget.style.setProperty('--ambient-pointer-y', pointer.y.toFixed(3));
    };

    const syncParallax = () => {
      if (!parallaxTarget) return;
      parallaxTarget.dataset.ambientActive = String(parallaxInView && !document.hidden);
      paintParallax();
    };

    const paintOffset = () => {
      layers.forEach((layer, index) => {
        const depth = depths[index];
        layer.style.setProperty('--ambient-x', `${(pointer.x * depth.x).toFixed(2)}px`);
        layer.style.setProperty('--ambient-y', `${(pointer.y * depth.y).toFixed(2)}px`);
      });
      paintParallax();
    };

    const updateIntensity = () => {
      const viewportHeight = window.innerHeight;
      const remainingScroll = document.documentElement.scrollHeight - viewportHeight - window.scrollY;
      // Give a short closing section more weight as the footer comes into view.
      const endProgress = clamp(1 - remainingScroll / viewportHeight, 0, 1);
      const focus = viewportHeight * (0.5 + 0.2 * endProgress);
      const blendDistance = viewportHeight * blendViewportFraction;
      let intensity: number = sectionStrengths[0].strength;
      for (const { element, strength } of sections) {
        if (!element) continue;
        const distance = focus - element.getBoundingClientRect().top;
        const progress = clamp(distance / blendDistance + 0.5, 0, 1);
        const blend = progress * progress * (3 - 2 * progress);
        intensity += (strength - intensity) * blend;
      }
      background.style.setProperty('--ambient-intensity', intensity.toFixed(3));
    };

    const paint = (time: number) => {
      frame = null;
      if (needsIntensityUpdate) {
        updateIntensity();
        needsIntensityUpdate = false;
      }
      if (!motion.matches || (pointer.x === pointer.targetX && pointer.y === pointer.targetY)) {
        previousTime = null;
        return;
      }

      const elapsed = previousTime === null ? 1000 / 60 : Math.min(time - previousTime, 64);
      const amount = 1 - (1 - pointerDamping) ** (elapsed * 60 / 1000);
      const remainingX = pointer.targetX - pointer.x;
      const remainingY = pointer.targetY - pointer.y;
      pointer.x = Math.abs(remainingX) < 0.001 ? pointer.targetX : pointer.x + remainingX * amount;
      pointer.y = Math.abs(remainingY) < 0.001 ? pointer.targetY : pointer.y + remainingY * amount;
      paintOffset();

      if (pointer.x !== pointer.targetX || pointer.y !== pointer.targetY) {
        previousTime = time;
        queuePaint();
      } else {
        previousTime = null;
      }
    };

    const queuePaint = () => {
      if (frame === null && !document.hidden) frame = requestAnimationFrame(paint);
    };

    const scheduleIntensity = () => {
      needsIntensityUpdate = true;
      queuePaint();
    };

    const movePointer = (event: PointerEvent) => {
      if (!motion.matches || event.pointerType !== 'mouse') return;
      pointer.targetX = clamp(event.clientX / window.innerWidth * 2 - 1, -1, 1);
      pointer.targetY = clamp(event.clientY / window.innerHeight * 2 - 1, -1, 1);
      queuePaint();
    };

    const restPointer = () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
      queuePaint();
    };

    const syncMotion = () => {
      if (motion.matches) return;
      pointer.x = pointer.y = pointer.targetX = pointer.targetY = 0;
      previousTime = null;
      paintOffset();
    };

    const syncVisibility = () => {
      background.dataset.paused = String(document.hidden);
      syncParallax();
      if (document.hidden && frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
      previousTime = null;
      if (!document.hidden) scheduleIntensity();
    };

    const parallaxObserver = parallaxTarget && new IntersectionObserver(([entry]) => {
      parallaxInView = entry.isIntersecting;
      syncParallax();
    });
    if (parallaxObserver) parallaxObserver.observe(parallaxTarget);

    const resizeObserver = new ResizeObserver(scheduleIntensity);
    const main = document.getElementById('main-content');
    if (main) resizeObserver.observe(main);
    for (const { element } of sections) {
      if (element) resizeObserver.observe(element);
    }

    window.addEventListener('scroll', scheduleIntensity, { passive: true });
    window.addEventListener('resize', scheduleIntensity, { passive: true });
    window.addEventListener('pointermove', movePointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', restPointer);
    window.addEventListener('blur', restPointer);
    document.addEventListener('visibilitychange', syncVisibility);
    motion.addEventListener('change', syncMotion);
    syncVisibility();

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      parallaxObserver?.disconnect();
      window.removeEventListener('scroll', scheduleIntensity);
      window.removeEventListener('resize', scheduleIntensity);
      window.removeEventListener('pointermove', movePointer);
      document.documentElement.removeEventListener('pointerleave', restPointer);
      window.removeEventListener('blur', restPointer);
      document.removeEventListener('visibilitychange', syncVisibility);
      motion.removeEventListener('change', syncMotion);
    };
  }, []);

  return (
    <div ref={backgroundRef} className="ambient-background" aria-hidden="true">
      <div className="ambient-layer ambient-layer--upper" />
      <div className="ambient-layer ambient-layer--lower" />
      <div className="ambient-layer ambient-layer--edge" />
    </div>
  );
};
