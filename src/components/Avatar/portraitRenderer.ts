import portraitUrl from '../../assets/avatar-v1/portrait.webp';
import { avatarGeometry, avatarHeadLimits, avatarTiming } from './avatarConfig';
import type { AvatarMotionConfig } from './avatarConfig';
import type { Point } from './avatarMotion';

export interface BlinkLayers {
  url: string;
  sprites: Record<string, number[]>;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export const loadPortraitImage = (url: string) => {
  const cached = imageCache.get(url);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Avatar image failed to load'));
    image.src = url;
  });
  imageCache.set(url, promise);
  void promise.catch(() => imageCache.delete(url));
  return promise;
};

export const loadPortraitAtlas = () => loadPortraitImage(portraitUrl);

export const createPortraitRenderer = (context: CanvasRenderingContext2D, portrait: HTMLImageElement) => {
  const { width, height, pivot, eyes, sprites } = avatarGeometry;
  const [pivotX, pivotY] = pivot;
  const apertures = eyes.map((eye) => ({ ...eye, clip: new Path2D(eye.path) }));
  const layers: Record<string, number[]> = sprites;
  const canvas = context.canvas;

  const drawSprite = (image: HTMLImageElement, sprite: number[], dx = 0, dy = 0) => {
    const [sx, sy, w, h, x, y] = sprite;
    context.drawImage(image, sx, sy, w, h, x + dx, y + dy, w, h);
  };

  const draw = (
    widthCss: number,
    eyesTarget: Point,
    headTarget: Point,
    settings: AvatarMotionConfig,
    blink: number,
    lids?: { image: HTMLImageElement; sprites: BlinkLayers['sprites'] },
  ) => {
    const ratio = Math.min(window.devicePixelRatio || 1, avatarTiming.maxPixelRatio);
    const pixelWidth = Math.max(1, Math.round(widthCss * ratio));
    const pixelHeight = Math.max(1, Math.round(pixelWidth * height / width));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    context.clearRect(0, 0, width, height);
    drawSprite(portrait, layers.torso);

    const tilt = headTarget.x * Math.min(avatarHeadLimits.tiltDeg, Math.abs(settings.headTiltDeg)) * Math.PI / 180;
    const unit = width / avatarTiming.referenceWidth;
    const dx = headTarget.x * Math.min(avatarHeadLimits.travelX, Math.abs(settings.headTravelX)) * unit;
    const dy = headTarget.y * Math.min(avatarHeadLimits.travelY, Math.abs(settings.headTravelY)) * unit;
    context.save();
    context.translate(pivotX + dx, pivotY + dy);
    context.rotate(tilt);
    context.translate(-pivotX, -pivotY);
    drawSprite(portrait, layers.head);

    const intensity = Math.max(0, Math.min(1, settings.eyeIntensity));
    const gazeX = eyesTarget.x * intensity * Math.min(avatarGeometry.gazeRange[0], Math.abs(settings.eyeRangeX));
    const gazeY = eyesTarget.y * intensity * Math.min(avatarGeometry.gazeRange[1], Math.abs(settings.eyeRangeY));
    for (const { clip, iris, glint } of apertures) {
      context.save();
      context.clip(clip);
      drawSprite(portrait, layers[iris], gazeX, gazeY);
      drawSprite(portrait, layers[glint]);
      context.restore();
    }

    if (lids && blink > 0) {
      for (const side of ['Right', 'Left']) {
        context.globalAlpha = Math.min(1, blink * 2);
        drawSprite(lids.image, lids.sprites[`Upper_Eyelid_Half_${side}`]);
        context.globalAlpha = Math.max(0, 2 * blink - 1);
        drawSprite(lids.image, lids.sprites[`Eyelids_Closed_${side}`]);
      }
    }
    context.restore();
  };

  return draw;
};
