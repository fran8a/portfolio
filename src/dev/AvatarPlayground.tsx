import { useState } from 'react';
import { InteractiveAvatar } from '../components/Avatar/InteractiveAvatar';
import { avatarGeometry, avatarHeadLimits, avatarMotionDefaults } from '../components/Avatar/avatarConfig';
import type { AvatarMotionConfig } from '../components/Avatar/avatarConfig';
import blinkUrl from '../../avatar/playground/v1-blink.webp';
import blinkSprites from '../../avatar/playground/v1-blink.json';
import '../index.css';
import './AvatarPlayground.css';

const blinkLayers = { url: blinkUrl, sprites: blinkSprites };
type NumericSetting = Exclude<keyof AvatarMotionConfig, 'blinkEnabled'>;
const sliders: ReadonlyArray<{
  setting: NumericSetting;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}> = [
  { setting: 'eyeIntensity', label: 'Intensidad ocular', min: 0, max: 1, step: 0.01, unit: '' },
  { setting: 'eyeRangeX', label: 'Rango horizontal ocular', min: 0, max: avatarGeometry.gazeRange[0], step: 0.1, unit: ' px' },
  { setting: 'eyeRangeY', label: 'Rango vertical ocular', min: 0, max: avatarGeometry.gazeRange[1], step: 0.1, unit: ' px' },
  { setting: 'headTiltDeg', label: 'Inclinación de cabeza', min: 0, max: avatarHeadLimits.tiltDeg, step: 0.05, unit: '°' },
  { setting: 'headTravelX', label: 'Desplazamiento horizontal', min: 0, max: avatarHeadLimits.travelX, step: 0.1, unit: ' px' },
  { setting: 'headTravelY', label: 'Desplazamiento vertical', min: 0, max: avatarHeadLimits.travelY, step: 0.05, unit: ' px' },
  { setting: 'eyeResponseMs', label: 'Respuesta ocular', min: 60, max: 330, step: 5, unit: ' ms' },
  { setting: 'headResponseMs', label: 'Respuesta de cabeza', min: 180, max: 800, step: 10, unit: ' ms' },
];

export const AvatarPlayground = () => {
  const [config, setConfig] = useState(avatarMotionDefaults);
  const [light, setLight] = useState(false);

  return (
    <main className="avatar-playground">
      <div className="avatar-playground__stage" data-light={light}>
        <InteractiveAvatar alt="Retrato de Francisco Ochoa Rodríguez" config={config} blinkLayers={blinkLayers} />
      </div>

      <section className="avatar-playground__panel" aria-labelledby="settings">
        <h1 id="settings">Avatar V1</h1>
        {sliders.map(({ setting, label, min, max, step, unit }) => (
          <div className="avatar-playground__setting" key={setting}>
            <label htmlFor={setting}>{label}</label>
            <output htmlFor={setting}>{config[setting]}{unit}</output>
            <input id={setting} type="range" min={min} max={max} step={step} value={config[setting]}
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;
                setConfig((previous) => ({ ...previous, [setting]: value }));
              }}
            />
          </div>
        ))}
        <label className="avatar-playground__toggle">
          <input type="checkbox" checked={config.blinkEnabled}
            onChange={(event) => {
              const blinkEnabled = event.currentTarget.checked;
              setConfig((previous) => ({ ...previous, blinkEnabled }));
            }}
          />
          Parpadeo de prueba
        </label>
        <label className="avatar-playground__toggle">
          <input type="checkbox" checked={light} onChange={(event) => setLight(event.currentTarget.checked)} />
          Fondo claro
        </label>
        <button type="button" className="site-control" onClick={() => setConfig(avatarMotionDefaults)}>
          Restablecer
        </button>
      </section>
    </main>
  );
};
