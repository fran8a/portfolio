import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { avatarGeometry, avatarTiming } from './avatarConfig';
import type { AvatarMotionConfig } from './avatarConfig';
import { interpolateMotion, matchesPoint, rest, targetFromPointer } from './avatarMotion';
import type { Point } from './avatarMotion';
import { createPortraitRenderer, loadPortraitAtlas, loadPortraitImage } from './portraitRenderer';
import type { BlinkLayers } from './portraitRenderer';

const eyeAnchor = {
  x: avatarGeometry.eyes.reduce((sum, eye) => sum + eye.center[0], 0) / avatarGeometry.eyes.length,
  y: avatarGeometry.eyes.reduce((sum, eye) => sum + eye.center[1], 0) / avatarGeometry.eyes.length,
};

export const usePortraitMotion = (
  containerRef: RefObject<HTMLDivElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  settings: AvatarMotionConfig,
  blinkLayers?: BlinkLayers,
) => {
  const configRef = useRef(settings);
  const refreshRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    configRef.current = settings;
    refreshRef.current?.();
  }, [settings]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !('Path2D' in window) ||
      !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointing = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
    let disposed = false;
    let visible = false;
    let loading = false;
    let loadingLids = false;
    let frame: number | undefined;
    let timer: number | undefined;
    let pointer: Point | null = null;
    let eyes: Point = rest;
    let head: Point = rest;
    let last = 0;
    let blinkAt: number | null = null;
    let draw: ReturnType<typeof createPortraitRenderer> | undefined;
    let lids: { image: HTMLImageElement; sprites: BlinkLayers['sprites'] } | undefined;

    const allowed = () => visible && !document.hidden && !reduced.matches;
    const show = (moving: boolean) => {
      if (moving) container.dataset.animating = 'true';
      else delete container.dataset.animating;
    };

    const cancelBlink = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      blinkAt = null;
    };

    const request = () => {
      if (!disposed && draw && allowed() && frame === undefined) frame = requestAnimationFrame(tick);
    };

    const scheduleBlink = () => {
      if (timer !== undefined || blinkAt !== null || !lids || !allowed() || !configRef.current.blinkEnabled) return;
      const { blinkIntervalMinMs: min, blinkIntervalMaxMs: max } = avatarTiming;
      timer = window.setTimeout(() => {
        timer = undefined;
        blinkAt = performance.now();
        request();
      }, min + Math.random() * (max - min));
    };

    const tick = (now: number) => {
      frame = undefined;
      if (!allowed() || !draw) return;

      const delta = last ? now - last : 16.67;
      last = now;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const target = pointing.matches && pointer
        ? targetFromPointer(pointer, {
          x: rect.left + rect.width * eyeAnchor.x / avatarGeometry.width,
          y: rect.top + rect.height * eyeAnchor.y / avatarGeometry.height,
        }, { x: window.innerWidth, y: window.innerHeight })
        : rest;
      const config = configRef.current;
      const epsilon = avatarTiming.settleThreshold;
      eyes = interpolateMotion(eyes, target, delta, config.eyeResponseMs, epsilon);
      head = interpolateMotion(head, target, delta, config.headResponseMs, epsilon);
      let blink = 0;
      if (blinkAt !== null) {
        const fraction = (now - blinkAt) / avatarTiming.blinkDurationMs;
        if (fraction < 1) blink = Math.min(1, Math.max(0, fraction < 0.37 ? fraction / 0.37 : (1 - fraction) / 0.63));
        else {
          blinkAt = null;
          scheduleBlink();
        }
      }

      const moving = !matchesPoint(eyes, rest) || !matchesPoint(head, rest) || blink > 0;
      if (moving) draw(rect.width, eyes, head, config, blink, lids);
      show(moving);
      if (!matchesPoint(eyes, target) || !matchesPoint(head, target) || blinkAt !== null) request();
      else last = 0;
    };

    const stop = (clearPointer: boolean) => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      if (clearPointer) pointer = null;
      eyes = head = rest;
      last = 0;
      cancelBlink();
      show(false);
    };

    const refresh = () => {
      if (!allowed() || (!pointing.matches && !(configRef.current.blinkEnabled && blinkLayers))) {
        stop(document.hidden || reduced.matches || !pointing.matches);
        return;
      }

      if (!configRef.current.blinkEnabled) cancelBlink();
      if (!draw && !loading) {
        loading = true;
        void loadPortraitAtlas().then((image) => {
          if (disposed) return;
          const context = canvas.getContext('2d');
          if (context) draw = createPortraitRenderer(context, image);
          request();
        }).catch(() => show(false));
      }

      if (blinkLayers && configRef.current.blinkEnabled && !lids && !loadingLids) {
        loadingLids = true;
        void loadPortraitImage(blinkLayers.url).then((image) => {
          if (disposed) return;
          lids = { image, sprites: blinkLayers.sprites };
          scheduleBlink();
        }).catch(() => { /* The neutral portrait remains available. */ });
      }

      scheduleBlink();
      request();
    };

    const track = (event: PointerEvent) => {
      if (document.hidden || reduced.matches || !pointing.matches ||
        (event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
      pointer = { x: event.clientX, y: event.clientY };
      request();
    };
    const release = () => {
      pointer = null;
      request();
    };
    const leaveWindow = (event: PointerEvent) => {
      if (!event.relatedTarget) release();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    const resize = new ResizeObserver(request);

    refreshRef.current = refresh;
    observer.observe(container);
    resize.observe(container);
    window.addEventListener('pointermove', track, { passive: true });
    window.addEventListener('pointerout', leaveWindow, { passive: true });
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    pointing.addEventListener('change', refresh);

    return () => {
      disposed = true;
      refreshRef.current = null;
      stop(true);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('pointermove', track);
      window.removeEventListener('pointerout', leaveWindow);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      document.removeEventListener('visibilitychange', refresh);
      reduced.removeEventListener('change', refresh);
      pointing.removeEventListener('change', refresh);
    };
  }, [containerRef, canvasRef, blinkLayers]);
};
