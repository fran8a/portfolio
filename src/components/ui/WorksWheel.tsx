import { ArrowUpRight, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import { useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PointerEvent, Ref } from 'react';
import './WorksWheel.css';

const caseFields = ['problem', 'role', 'solution', 'result'] as const;
type CaseField = (typeof caseFields)[number];

interface WorksWheelItem extends Record<CaseField, string> {
  id: string;
  title: string;
  image: string;
  href: string | null;
  tags: readonly string[];
  resultSource?: string;
}

export interface WorksWheelHandle {
  selectProject: (projectId: string, focusWheel?: boolean) => void;
}

interface WorksWheelProps {
  items: readonly WorksWheelItem[];
  labels: Record<'title' | 'gallery' | 'browse' | 'index' | 'previous' | 'next' | 'overview' | 'action' | 'private' | 'newTab' | 'source' | CaseField, string>;
  handleRef?: Ref<WorksWheelHandle>;
}

interface DragGesture {
  id: number;
  x: number;
  y: number;
  origin: number;
  axis: 'x' | 'y' | null;
}

const subscribeReducedMotion = (callback: () => void) => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
};

const getReducedMotionSnapshot = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const getReducedMotionServerSnapshot = () => false;

const usePrefersReducedMotion = () =>
  useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

const icons = { lock: LockKeyhole, external: ArrowUpRight, previous: ChevronLeft, next: ChevronRight };

const Icon = ({ name }: { name: keyof typeof icons }) => {
  const Glyph = icons[name];
  return <Glyph className="shrink-0" size={16} strokeWidth={1.75} aria-hidden="true" />;
};

const ProjectCase = ({ item, labels }: { item: WorksWheelItem; labels: WorksWheelProps['labels'] }) => (
  <dl className="grid gap-2 text-sm leading-relaxed text-on-surface-variant">
    {caseFields.map((field) => (
      <div key={field}>
        <dt className="font-semibold text-on-surface">{labels[field]}</dt>
        <dd>
          {item[field]}
          {field === 'result' && item.resultSource && (
            <a className="ms-1 text-primary underline underline-offset-2" href={item.resultSource} target="_blank" rel="noopener noreferrer">
              {labels.source}<span className="sr-only"> ({labels.newTab})</span>
            </a>
          )}
        </dd>
      </div>
    ))}
  </dl>
);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const cardRatio = 1.47;
const wheelStepDistance = 48;
const wheelGesturePause = 150;
const overviewEntranceDuration = 560;

const getWheelCenterOffset = (stage: HTMLDivElement) => {
  const { top, height } = stage.getBoundingClientRect();
  const headerSpace = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  return top + height / 2 - (window.innerHeight + headerSpace) / 2;
};

const centerWheel = (stage: HTMLDivElement) => {
  window.scrollBy({ top: getWheelCenterOffset(stage), behavior: 'instant' });
};

// A single turn interpolates the ring (0) into the drum (1 onward).
// The original ring and drum motion is based on Works Wheel by Crafter UI.
const measureWheel = (stage: HTMLDivElement, count: number) => {
  const stageWidth = stage.clientWidth;
  const stageHeight = stage.clientHeight;
  const wide = stageWidth >= 896;
  const width = Math.min(stageWidth * (wide ? 0.34 : 0.68), stageHeight * 0.35 * cardRatio);
  const height = width / cardRatio;
  const ringRadius = Math.min(height * 1.14, stageHeight * 0.41, stageWidth * 0.30);
  const ringScale = Math.min(wide ? 0.78 : 0.64, (2 * Math.PI * ringRadius * 0.82) / (count * (width || 1)));
  // Leave room for the outer corners and shadow of each rotated card.
  const ringExtent = Math.hypot(ringRadius + height * ringScale / 2, width * ringScale / 2);
  const edgeGap = clamp(stageHeight * 0.04, 16, 32);
  const ringFit = clamp((Math.min(stageWidth, stageHeight) / 2 - edgeGap) / (ringExtent || 1), 0, 1);

  stage.style.setProperty('--wheel-card-width', `${width}px`);
  stage.style.perspective = `${height * 2.7}px`;
  return {
    ringRadius: ringRadius * ringFit,
    ringScale: ringScale * ringFit,
    drumRadius: height * 1.5,
    bowRadius: height * 1.82,
  };
};

const drawWheel = (drum: HTMLDivElement, cards: (HTMLDivElement | null)[], count: number, turn: number, metrics: ReturnType<typeof measureWheel>) => {
  const { ringRadius, ringScale, drumRadius, bowRadius } = metrics;
  const morph = Math.min(turn, 1);
  const drumPosition = Math.max(0, turn - 1);
  const ring = 1 - morph;

  drum.style.transform = `translateZ(${-morph * drumRadius}px)`;

  for (let index = 0; index < count; index++) {
    const card = cards[index];
    if (!card) continue;

    const offset = index - drumPosition;
    // Bring the next project into view from below as the scroll advances.
    const angle = -offset * 40;
    const bow = -bowRadius * (1 - Math.cos(angle * Math.PI / 180));
    const depthOpacity = clamp((1.75 - Math.abs(offset)) / 0.4, 0, 1);
    const opacity = 1 - (1 - depthOpacity) * clamp((morph - 0.35) / 0.43, 0, 1);

    card.style.transform = `translate(-50%, -50%) translateX(${morph * bow}px)
      rotateZ(${ring * offset * (360 / count)}deg) translateY(${ring * ringRadius}px)
      rotateX(${morph * angle}deg) translateZ(${morph * drumRadius}px)
      scale(${ringScale * ring + morph})`;
    card.style.opacity = String(opacity);
    card.style.visibility = opacity === 0 ? 'hidden' : 'visible';
    card.style.zIndex = String(count - Math.round(Math.abs(offset)));
  }
};

export const WorksWheel = ({ items, labels, handleRef }: WorksWheelProps) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const drumRef = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const turn = useRef(0);
  const target = useRef(0);
  const drag = useRef<DragGesture | null>(null);
  const motion = useRef<((position: number, behavior?: 'drag') => void) | null>(null);
  const suppressClick = useRef(false);
  const [selected, setSelected] = useState(-1);
  const count = items.length;
  const current = clamp(selected, -1, count - 1);
  const isOverview = current === -1;
  const project = items[current];

  useLayoutEffect(() => {
    if (prefersReducedMotion) return;
    const stage = stageRef.current;
    const drum = drumRef.current;
    if (!stage || !drum) return;

    let metrics = measureWheel(stage, count);
    const draw = () => {
      stage.style.setProperty('--wheel-morph', String(Math.min(turn.current, 1)));
      drawWheel(drum, cards.current, count, turn.current, metrics);
    };
    const resize = new ResizeObserver(() => {
      metrics = measureWheel(stage, count);
      draw();
    });
    let frame = 0;
    let alignmentFrame = 0;
    let entrance: { from: number; startedAt: number } | undefined;

    const cancelAlignment = () => {
      cancelAnimationFrame(alignmentFrame);
      alignmentFrame = 0;
    };

    const animate = (timestamp: number) => {
      frame = 0;
      const gap = target.current - turn.current;
      if (target.current === 1 && turn.current < 1) {
        entrance ??= { from: turn.current, startedAt: timestamp };
        const distance = 1 - entrance.from;
        const progress = Math.min((timestamp - entrance.startedAt) / (overviewEntranceDuration * distance), 1);
        const easedProgress = progress * progress * (3 - 2 * progress);
        turn.current = entrance.from + distance * easedProgress;
      } else {
        turn.current = Math.abs(gap) < 0.002 ? target.current : turn.current + gap * 0.15;
      }
      draw();
      if (turn.current !== target.current) frame = requestAnimationFrame(animate);
    };

    motion.current = (position, behavior) => {
      cancelAlignment();
      const next = clamp(position, 0, count);
      if (next !== target.current || behavior === 'drag') entrance = undefined;
      target.current = next;

      if (behavior === 'drag') {
        cancelAnimationFrame(frame);
        frame = 0;
        turn.current = target.current;
        draw();
      } else if (!frame) {
        frame = requestAnimationFrame(animate);
      }
    };

    let wheelDistance = 0;
    let lastWheelTime = -Infinity;
    let wheelPosition = target.current;
    let consumedWheelDirection = 0;

    const advance = (next: number) => {
      setSelected(next - 1);
      motion.current?.(next);
      wheelPosition = next;
    };

    const alignAndAdvance = (offset: number, next: number) => {
      const from = window.scrollY;
      const duration = clamp(Math.abs(offset) * 1.25, 220, 420);
      let startedAt: number | undefined;

      const align = (timestamp: number) => {
        startedAt ??= timestamp;
        const progress = Math.min((timestamp - startedAt) / duration, 1);
        if (progress === 1) {
          centerWheel(stage);
          advance(next);
          return;
        }

        const easedProgress = progress * progress * (3 - 2 * progress);
        window.scrollTo({ top: from + offset * easedProgress, behavior: 'instant' });
        alignmentFrame = requestAnimationFrame(align);
      };

      alignmentFrame = requestAnimationFrame(align);
    };

    const onWheel = (event: WheelEvent) => {
      // Some browsers report deltas differently depending on when deltaMode is read.
      const mode = event.deltaMode;
      const { deltaX, deltaY, timeStamp } = event;
      if (event.ctrlKey || event.defaultPrevented || !event.cancelable || drag.current?.axis) return;
      if (deltaY === 0 || Math.abs(deltaY) < Math.abs(deltaX)) return;

      const { left, width, height } = stage.getBoundingClientRect();
      const halfZoneWidth = Math.min(width / 2, Math.max(width * 0.23, height * 0.54));
      if (!event.composedPath().includes(stage) || Math.abs(event.clientX - (left + width / 2)) > halfZoneWidth) {
        cancelAlignment();
        consumedWheelDirection = 0;
        wheelDistance = 0;
        return;
      }

      const direction = Math.sign(deltaY);
      const enteringFirstProject = target.current === 1 && turn.current < 1;
      // Keep the first project selected while the entrance and the gesture settle.
      if (consumedWheelDirection === direction && (alignmentFrame || enteringFirstProject || timeStamp - lastWheelTime <= wheelGesturePause)) {
        event.preventDefault();
        lastWheelTime = timeStamp;
        return;
      }
      cancelAlignment();
      consumedWheelDirection = 0;

      const position = Math.round(target.current);
      const next = clamp(position + direction, 0, count);
      if (next === position) {
        wheelDistance = 0;
        return;
      }

      event.preventDefault();
      if (timeStamp - lastWheelTime > wheelGesturePause || wheelPosition !== target.current || wheelDistance * direction < 0) {
        wheelDistance = 0;
      }
      lastWheelTime = timeStamp;
      wheelPosition = target.current;

      const unit = mode === WheelEvent.DOM_DELTA_LINE ? 16 : mode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1;
      wheelDistance += deltaY * unit;
      if (Math.abs(wheelDistance) < wheelStepDistance) return;

      wheelDistance = 0;
      const offset = getWheelCenterOffset(stage);
      const needsAlignment = Math.abs(offset) > 1;
      if (position === 0 || needsAlignment) consumedWheelDirection = direction;

      if (needsAlignment) {
        alignAndAdvance(offset, next);
      } else {
        advance(next);
      }
    };

    draw();
    resize.observe(stage);
    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(frame);
      cancelAlignment();
      resize.disconnect();
      window.removeEventListener('wheel', onWheel);
      motion.current = null;
    };
  }, [count, prefersReducedMotion]);

  const goTo = (index: number) => {
    const next = clamp(index, -1, count - 1);
    if (stageRef.current) centerWheel(stageRef.current);
    setSelected(next);
    motion.current?.(next + 1);
  };

  useImperativeHandle(handleRef, () => ({
    selectProject: (projectId: string, focusWheel = false) => {
      const index = items.findIndex((item) => item.id === projectId);
      if (index === -1) return;

      if (prefersReducedMotion) {
        const card = document.getElementById(`project-${projectId}`);
        card?.scrollIntoView({ behavior: 'auto', block: 'center' });
        card?.focus({ preventScroll: true });
        return;
      }

      goTo(index);
      if (focusWheel) stageRef.current?.focus({ preventScroll: true });
    },
  }));

  const move = (direction: number) => goTo(current + direction);

  const gestureDistance = (event: PointerEvent<HTMLDivElement>, start: DragGesture) =>
    start.axis === 'x' ? start.x - event.clientX : start.y - event.clientY;

  const cancelDrag = () => {
    if (drag.current?.axis) goTo(current);
    drag.current = null;
  };

  if (count === 0) return null;

  if (prefersReducedMotion) {
    return (
      <div className="site-shell section-spacing">
        <div className="mb-(--section-gap)">
          <h2 id="projects-title" className="section-title">
            {labels.title}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              id={`project-${item.id}`}
              tabIndex={-1}
              className="site-card flex flex-col overflow-hidden"
            >
              <div className={`relative aspect-[16/10] overflow-hidden bg-surface-container-high ${item.href === null ? 'works-wheel-private' : ''}`}>
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div className="flex flex-1 flex-col gap-3 p-5">
                <h3 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                  {item.title}
                </h3>
                <ProjectCase item={item} labels={labels} />
                <ul className="mt-auto flex flex-wrap gap-1.5 pt-2">
                  {item.tags.map((tag) => (
                    <li key={tag} className="rounded-md bg-primary/10 px-2 py-0.5 font-label text-xs text-primary">
                      {tag}
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  {item.href ? (
                    <a
                      className="site-control w-fit"
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {labels.action} <Icon name="external" />
                      <span className="sr-only"> ({labels.newTab})</span>
                    </a>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 font-label text-sm text-on-surface-variant">
                      <Icon name="lock" /> {labels.private}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="works-wheel">
      <div
        className="works-wheel-stage"
        ref={stageRef}
        role="group"
        aria-label={labels.gallery}
        tabIndex={0}
        onKeyDown={(event) => {
          switch (event.key) {
            case 'ArrowLeft':
            case 'ArrowUp':
              move(-1);
              break;
            case 'ArrowRight':
            case 'ArrowDown':
              move(1);
              break;
            case 'Home':
              goTo(-1);
              break;
            case 'End':
              goTo(count - 1);
              break;
            default:
              return;
          }
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          suppressClick.current = false;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: turn.current, axis: null };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          if (!start.axis) {
            const x = Math.abs(start.x - event.clientX);
            const y = Math.abs(start.y - event.clientY);
            if (event.pointerType === 'touch' && y >= x) return;
            const axis = x > y ? 'x' : 'y';
            if ((axis === 'x' ? x : y) < 12) return;
            centerWheel(event.currentTarget);
            start.axis = axis;
            start.origin = turn.current;
            suppressClick.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          motion.current?.(start.origin + gestureDistance(event, start) / 280, 'drag');
        }}
        onPointerUp={(event) => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          drag.current = null;
          if (!start.axis) return;
          const distance = gestureDistance(event, start);
          if (Math.abs(distance) >= 32) {
            event.currentTarget.focus({ preventScroll: true });
            const first = current + Math.sign(distance);
            const landed = Math.round(start.origin + distance / 280) - 1;
            goTo(distance > 0 ? Math.max(first, landed) : Math.min(first, landed));
          } else {
            goTo(current);
          }
        }}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) cancelDrag();
        }}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="works-wheel-drum" ref={drumRef}>
          {items.map((item, index) => {
            const cover = (
              <>
                <img src={item.image} alt="" draggable={false} loading="lazy" decoding="async" />
                <span className="works-wheel-cover-caption">{item.title}</span>
                <span className="works-wheel-cover-icon">
                  <Icon name={isOverview || current !== index ? 'next' : item.href ? 'external' : 'lock'} />
                </span>
              </>
            );

            return (
              <div
                key={item.id}
                ref={(element) => { cards.current[index] = element; }}
                className="works-wheel-card"
                aria-hidden={current >= 0 && Math.abs(current - index) > 1 ? true : undefined}
              >
                {isOverview || current !== index ? (
                  <button
                    type="button"
                    className="works-wheel-cover"
                    onClick={() => {
                      stageRef.current?.focus({ preventScroll: true });
                      goTo(index);
                    }}
                  >
                    {cover}
                  </button>
                ) : item.href ? (
                  <a
                    className="works-wheel-cover"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={current === index ? 0 : -1}
                    aria-label={`${item.title} (${labels.newTab})`}
                  >
                    {cover}
                  </a>
                ) : (
                  <div className="works-wheel-cover works-wheel-private">
                    {cover}
                    <span className="sr-only">{labels.private}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="works-wheel-intro">
          <h2 id="projects-title" className="section-title">{labels.title}</h2>
          {isOverview && (
            <button
              type="button"
              className="site-control works-wheel-browse"
              onClick={() => {
                stageRef.current?.focus({ preventScroll: true });
                goTo(0);
              }}
            >
              {labels.browse} <Icon name="next" />
            </button>
          )}
        </div>
      </div>

      <div className="works-wheel-sidebar">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-label text-xs font-bold uppercase tracking-widest text-on-surface-variant">{labels.index}</h3>
          <div className="flex gap-1">
            <button type="button" className="site-control site-control--icon" onClick={() => move(-1)} disabled={current === -1} aria-label={current === 0 ? labels.overview : labels.previous}>
              <Icon name="previous" />
            </button>
            <button type="button" className="site-control site-control--icon" onClick={() => move(1)} disabled={current === count - 1} aria-label={labels.next}>
              <Icon name="next" />
            </button>
          </div>
        </div>

        <ol className="works-wheel-index">
          {items.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => goTo(index)}
                aria-current={current === index ? 'true' : undefined}
              >
                <span>{item.title}</span>
                {item.href === null && <><Icon name="lock" /><span className="sr-only">{labels.private}</span></>}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {project && (
        <article className="works-wheel-details" aria-live="polite">
          <h3>{project.title}</h3>
          <ProjectCase item={project} labels={labels} />
          <ul className="flex flex-wrap gap-1.5">
            {project.tags.map((tag) => (
              <li key={tag} className="rounded-lg bg-primary/10 px-2 py-1 font-label text-xs text-primary">{tag}</li>
            ))}
          </ul>
          {project.href ? (
            <a className="site-control w-fit" href={project.href} target="_blank" rel="noopener noreferrer">
              {labels.action} <Icon name="external" /><span className="sr-only"> ({labels.newTab})</span>
            </a>
          ) : (
            <p className="flex items-center gap-1.5 font-label text-sm text-on-surface-variant"><Icon name="lock" /> {labels.private}</p>
          )}
        </article>
      )}
    </div>
  );
};
