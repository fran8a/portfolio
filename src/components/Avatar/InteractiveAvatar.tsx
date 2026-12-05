import { useRef } from 'react';
import { avatarGeometry, avatarMotionDefaults, neutralPortrait } from './avatarConfig';
import type { AvatarMotionConfig } from './avatarConfig';
import type { BlinkLayers } from './portraitRenderer';
import { usePortraitMotion } from './usePortraitMotion';
import './InteractiveAvatar.css';

interface InteractiveAvatarProps {
  alt: string;
  config?: AvatarMotionConfig;
  blinkLayers?: BlinkLayers;
}

export const InteractiveAvatar = ({
  alt,
  config = avatarMotionDefaults,
  blinkLayers,
}: InteractiveAvatarProps) => {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  usePortraitMotion(container, canvas, config, blinkLayers);

  return (
    <div className="interactive-avatar" ref={container}>
      <img
        className="interactive-avatar__portrait"
        src={neutralPortrait}
        alt={alt}
        width={avatarGeometry.width}
        height={avatarGeometry.height}
        fetchPriority="high"
      />
      <canvas className="interactive-avatar__canvas" ref={canvas} aria-hidden="true" />
    </div>
  );
};
