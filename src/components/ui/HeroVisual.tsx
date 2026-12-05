import { useId } from 'react';
import './HeroVisual.css';

export const HeroVisual = () => {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  const block = `#${id}-block`;

  return (
    <div className="hero-visual" data-ambient-parallax aria-hidden="true">
      <svg className="hero-assembly" viewBox="0 0 560 460" focusable="false">
        <defs>
          <linearGradient id={`${id}-top`} x2="0.88" y2="1">
            <stop className="hero-stop-highlight" />
            <stop offset="0.65" className="hero-stop-face" />
            <stop offset="1" className="hero-stop-bevel" />
          </linearGradient>
          <linearGradient id={`${id}-left`} x2="0.65" y2="1">
            <stop className="hero-stop-side" />
            <stop offset="1" className="hero-stop-depth" />
          </linearGradient>
          <linearGradient id={`${id}-right`} x2="0.85" y2="1">
            <stop className="hero-stop-bevel" />
            <stop offset="1" className="hero-stop-side" />
          </linearGradient>
          <radialGradient id={`${id}-halo`}>
            <stop className="hero-stop-halo" />
            <stop offset="1" className="hero-stop-halo" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-shadow`}>
            <stop className="hero-stop-shadow" />
            <stop offset="1" className="hero-stop-shadow" stopOpacity="0" />
          </radialGradient>
          <g id={block.slice(1)} strokeWidth="0.75" strokeLinejoin="round">
            <path className="hero-volume-edge" fill={paint('left')} d="M3 64 112 125v36a12 12 0 0 1-6-2L9 104a12 12 0 0 1-6-10Z" />
            <path className="hero-volume-edge" fill={paint('right')} d="m112 125 109-61v30a12 12 0 0 1-6 10l-97 55a12 12 0 0 1-6 2Z" />
            <path className="hero-volume-rim" fill={paint('top')} d="m7 59 99-56a12 12 0 0 1 12 0l99 56q9 5 0 10l-99 56a12 12 0 0 1-12 0L7 69q-9-5 0-10Z" />
            <path className="hero-volume-inlay" d="m16 86 82 47m27 2 83-47M25 95l53 30" />
          </g>
        </defs>

        <ellipse cx="300" cy="230" rx="247" ry="196" fill={paint('halo')} />
        <ellipse cx="290" cy="356" rx="212" ry="75" fill={paint('shadow')} />
        <ellipse cx="401" cy="282" rx="108" ry="41" fill={paint('shadow')} opacity=".47" />

        <g className="hero-assembly-traces">
          <path d="m36 293 83-48m-53 85 45 26 75-43m-42 58 84 48 109-62m33-184 62-35 72 41m-76 124 83-47m-29 53 52-30" />
          <path d="m112 241 34-20 53 30m185-83 50 29 62-35m-103 170 24 14 68-39" />
          <path d="m129 285 38 22 90-52 77 44 80-46 43 25" />
          <circle cx="36" cy="293" r="2.5" />
          <circle cx="504" cy="179" r="2.5" />
          <circle cx="534" cy="279" r="2.5" />
          <circle cx="228" cy="419" r="2.5" />
          <circle cx="485" cy="307" r="2.5" />
        </g>

        <g transform="translate(342 73) scale(.69)">
          <g className="hero-module hero-module--rear">
            <use href={block} y="20" opacity=".92" />
            <use href={block} />
            <path className="hero-volume-inlay" d="m49 63 61-35 65 36-63 36ZM74 64l36-21 38 21-37 22Z" />
          </g>
        </g>

        <g transform="translate(58 211) scale(.56)">
          <g className="hero-module hero-module--side">
            <use href={block} />
            <path className="hero-volume-inlay" d="m56 56 48-27m-28 40 48-27m-28 40 48-27m-28 40 48-27" />
          </g>
        </g>

        <g transform="translate(135 124) scale(1.35)">
          <g className="hero-module hero-module--core">
            <use href={block} y="22" />
            <use href={block} />
            <path className="hero-volume-inlay" d="m31 64 81-46 81 46-81 46Z" />
            <path className="hero-core-detail" d="m160 56 13 8-13 8m-98 0-13-8 13-8" />
            <path
              className="hero-core-mark"
              transform="matrix(1.64 .94 -1.64 .94 123 39)"
              d="M6 25V3h17l-3.8 4.2h-8.6v5.4h9.3l-3.5 3.9h-5.8v4.4L6 25Z"
            />
          </g>
        </g>

        <g transform="translate(307 284) scale(.68)">
          <g className="hero-module hero-module--front">
            <use href={block} />
            <path className="hero-volume-inlay" d="m55 64 57-33 57 33-57 33Zm28 0 29-17 29 17-29 17Z" />
            <circle className="hero-core-mark" cx="112" cy="64" r="3.2" />
          </g>
        </g>
      </svg>
    </div>
  );
};
