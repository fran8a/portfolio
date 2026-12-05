export interface Point {
  x: number;
  y: number;
}

export const rest: Readonly<Point> = { x: 0, y: 0 };

export const targetFromPointer = (pointer: Point, eyes: Point, viewport: Point): Point => {
  const dx = pointer.x - eyes.x;
  const dy = pointer.y - eyes.y;
  const x = dx / Math.max(1, dx < 0 ? eyes.x : viewport.x - eyes.x);
  const y = dy / Math.max(1, dy < 0 ? eyes.y : viewport.y - eyes.y);
  const magnitude = Math.max(1, Math.hypot(x, y));

  return { x: x / magnitude, y: y / magnitude };
};

export const interpolateMotion = (
  current: Point,
  target: Point,
  elapsedMs: number,
  responseMs: number,
  epsilon: number,
): Point => {
  // The response time is the time needed to cover 90% of the distance.
  const remaining = Math.pow(0.1, elapsedMs / Math.max(1, responseMs));
  const x = target.x + (current.x - target.x) * remaining;
  const y = target.y + (current.y - target.y) * remaining;

  return {
    x: Math.abs(x - target.x) < epsilon ? target.x : x,
    y: Math.abs(y - target.y) < epsilon ? target.y : y,
  };
};

export const matchesPoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
