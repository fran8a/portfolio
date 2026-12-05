import geometry from '../../assets/avatar-v1/portrait.json';

export const avatarGeometry = geometry;

export const neutralPortrait = `${import.meta.env.BASE_URL}portrait-v1.webp`;

export interface AvatarMotionConfig {
  eyeIntensity: number;
  eyeRangeX: number;
  eyeRangeY: number;
  eyeResponseMs: number;
  headTiltDeg: number;
  headTravelX: number;
  headTravelY: number;
  headResponseMs: number;
  blinkEnabled: boolean;
}

export const avatarMotionDefaults: Readonly<AvatarMotionConfig> = {
  eyeIntensity: 0.65,
  eyeRangeX: geometry.gazeRange[0],
  eyeRangeY: geometry.gazeRange[1],
  eyeResponseMs: 145,
  headTiltDeg: 0.55,
  headTravelX: 0,
  headTravelY: 0.65,
  headResponseMs: 450,
  blinkEnabled: false,
};

export const avatarTiming = {
  referenceWidth: 450,
  maxPixelRatio: 2.5,
  settleThreshold: 0.001,
  blinkDurationMs: 160,
  blinkIntervalMinMs: 3300,
  blinkIntervalMaxMs: 6100,
};

export const avatarHeadLimits = {
  tiltDeg: 1.5,
  travelX: 3,
  travelY: 2,
};
