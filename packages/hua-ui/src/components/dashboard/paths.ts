function straight(points: { x: number; y: number }[]) {
  return points.map(({ x, y }, i) => (i ? "L" : "M") + x + " " + y).join("");
}
export { straight as trendPath };

// Solve in screen space. Projection shrinks a normal gap by scaleY/length;
// the side wall then covers rise * abs(sin(theta))/length of that opening.
export function projectedGaps(
  slices: { start: number; end: number }[],
  hole: number,
  gap: number,
  rotation: number,
  scaleY: number,
  rise: number,
) {
  const limit = (s: { start: number; end: number }) =>
    (hole || 96) *
    Math.sin(Math.min(Math.PI / 2, (s.end - s.start) * Math.PI)) *
    0.8;
  return slices.map((s, i) => {
    if (gap <= 0 || slices.length === 1) return 0;
    const theta = (s.start + rotation / 360) * 2 * Math.PI;
    const dx = Math.sin(theta),
      length = Math.hypot(dx, scaleY * Math.cos(theta));
    const target = (gap * length + rise * Math.abs(dx)) / scaleY;
    // Share one safe width between both neighbours, even at the wraparound.
    return Math.min(
      target,
      limit(s),
      limit(slices[(i + slices.length - 1) % slices.length]),
    );
  });
}

export function roundedSector(
  start: number,
  end: number,
  hole: number,
  gap: number,
  radius: number,
  endGap = gap,
) {
  const R = 96,
    A = start * 2 * Math.PI,
    B = end * 2 * Math.PI;
  const sin = Math.sin(Math.min(Math.PI / 2, (B - A) / 2));
  const limit = (hole || R) * sin * 0.4;
  const a = Math.max(0, Math.min(gap / 2, limit)),
    b = Math.max(0, Math.min(endGap / 2, limit));
  const pad = Math.max(a, b);
  const r = Math.max(
    0,
    Math.min(
      radius,
      (R - hole) / 2 - 0.01,
      ((R * sin - pad) / (1 + sin)) * 0.99,
      hole && sin < 1 ? ((hole * sin - pad) / (1 - sin)) * 0.99 : R,
    ),
  );
  const outer = (p: number) => Math.asin((p + r) / (R - r));
  const inner = (p: number) => Math.asin((p + r) / (hole + r));
  const pt = (t: number, dist: number, off = 0) =>
    [
      100 + dist * Math.sin(t) + off * Math.cos(t),
      100 - dist * Math.cos(t) + off * Math.sin(t),
    ].join(" ");
  const corner = (p: string) => (r ? ` A${r} ${r} 0 0 1 ${p}` : ` L${p}`);
  const outside = (p: number) => (R - r) * Math.cos(outer(p));
  const inside = (p: number) => (hole + r) * Math.cos(inner(p));
  const oa = A + outer(a),
    ob = B - outer(b);
  let path =
    `M${pt(oa, R)} A${R} ${R} 0 ${+(ob - oa > Math.PI)} 1 ${pt(ob, R)}` +
    corner(pt(B, outside(b), -b));
  if (hole) {
    const ia = A + inner(a),
      ib = B - inner(b);
    path +=
      " L" +
      pt(B, inside(b), -b) +
      corner(pt(ib, hole)) +
      ` A${hole} ${hole} 0 ${+(ib - ia > Math.PI)} 0 ${pt(ia, hole)}` +
      corner(pt(A, inside(a), a));
  } else {
    // Intersect the two independently offset rays unless nearly parallel.
    const span = B - A,
      tip = (a + b * Math.cos(span)) / Math.sin(span);
    if (Math.abs(Math.sin(span)) < 1e-6 || Math.abs(tip) > outside(b) * 0.9)
      path += " L" + pt(B, 0, -b) + " L" + pt(A, 0, a);
    else path += " L" + pt(B, tip, -b);
  }
  return path + " L" + pt(A, outside(a), a) + corner(pt(oa, R)) + " Z";
}

// Integrate a non-negative (or non-positive) sine velocity between samples.
// At turning points this gives a half cosine, not a stop on every date.
export function ripplePath(points: { x: number; y: number }[], smooth: number) {
  if (!points.length || smooth <= 0) return straight(points);
  const amount = Math.min(1, smooth);
  const delta = points.slice(1).map((p, i) => p.y - points[i].y);
  const slopes = points.map((_, i) => {
    const a = delta[i - 1],
      b = delta[i];
    if (i === 0) return delta[0] ?? 0;
    if (i === delta.length) return a;
    return a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) : 0;
  });
  let path = `M${points[0].x} ${points[0].y}`;
  for (let i = 0; i < delta.length; i++) {
    const start = points[i],
      end = points[i + 1],
      dx = end.x - start.x;
    const a = slopes[i],
      b = slopes[i + 1],
      avg = (a + b) / 2;
    const pi = Math.PI;
    // Shorten the eased section as smooth approaches zero.
    const h = amount / 2;
    const middle =
      (delta[i] - (amount * avg) / 2) / (1 - amount + (2 * amount) / pi);
    const position = (t: number) => {
      if (t === 0) return start.y;
      if (t === 1) return end.y;
      const u = Math.min(h, t, 1 - t);
      const w = (pi * u) / amount;
      const step = (u: number, w: number, velocity: number) =>
        velocity * (u / 2 + (amount * Math.sin(2 * w)) / (4 * pi)) +
        (middle * amount * (1 - Math.cos(w))) / pi;
      if (t < h) return start.y + step(u, w, a);
      if (t > 1 - h) return end.y - step(u, w, b);
      return start.y + step(h, pi / 2, a) + (t - h) * middle;
    };
    const speed = (t: number) => {
      const u = Math.min(h, t, 1 - t),
        w = (pi * u) / amount;
      return (t < 0.5 ? a : b) * Math.cos(w) ** 2 + middle * Math.sin(w);
    };
    const knots = [
      0,
      h / 3,
      (2 * h) / 3,
      h,
      ...(h < 0.5 ? [1 - h] : []),
      1 - (2 * h) / 3,
      1 - h / 3,
      1,
    ];
    for (let j = 1; j < knots.length; j++) {
      const l = knots[j - 1],
        r = knots[j],
        v = (r - l) / 3;
      path += `C${start.x + dx * (l + v)} ${position(l) + speed(l) * v} ${start.x + dx * (r - v)} ${position(r) - speed(r) * v} ${start.x + dx * r} ${position(r)}`;
    }
  }
  return path;
}

// Monotone cubics on evenly spaced dates. Match curvature across peaks
// by scaling each horizontal handle by the square root of its rise.
export function flowPath(points: { x: number; y: number }[], smooth: number) {
  if (points.length < 2 || smooth <= 0) return straight(points);
  const strength = Math.min(smooth, 1);
  const delta = points.slice(1).map((p, i) => p.y - points[i].y);
  const slope = points.map((_, i) => {
    if (!i || i === delta.length) {
      const a = i ? delta[i - 1] : delta[0],
        b = i ? delta[i - 2] : delta[1];
      return (
        Math.sign(a) *
        Math.min(
          1.65 * Math.abs(a),
          Math.max(0, (Math.sign(a) * (3 * a - (b ?? a))) / 2),
        )
      );
    }
    const a = delta[i - 1],
      b = delta[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const arm = (i: number) => strength * (slope[i] === 0 ? 0.395 : 0.29);
  const rise = (i: number, j: number) =>
    Math.abs(delta[j] - slope[2 * j + 1 - i] * arm(2 * j + 1 - i));
  function handle(i: number, j: number) {
    if (slope[i] || !i || i === delta.length) return arm(i);
    const h = rise(i, j),
      other = rise(i, j === i ? i - 1 : i);
    return arm(i) * (h && other ? Math.sqrt(h / Math.max(h, other)) : 1);
  }
  let d = "M" + points[0].x + " " + points[0].y;
  for (let i = 0; i < delta.length; i++) {
    const p = points[i],
      q = points[i + 1],
      dx = q.x - p.x,
      a = handle(i, i),
      b = handle(i + 1, i);
    d +=
      "C" +
      [
        p.x + dx * a,
        p.y + slope[i] * a,
        q.x - dx * b,
        q.y - slope[i + 1] * b,
        q.x,
        q.y,
      ].join(" ");
  }
  return d;
}

// Each sample has two horizontal handles. Keep both inside its half span.
export function horizontalPath(
  points: { x: number; y: number }[],
  smooth: number,
) {
  if (points.length < 2 || smooth <= 0) return straight(points);
  const length = Math.min(1, smooth) * 0.5;
  let path = "M" + points[0].x + " " + points[0].y;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      h = (b.x - a.x) * length;
    path += "C" + [a.x + h, a.y, b.x - h, b.y, b.x, b.y].join(" ");
  }
  return path;
}
