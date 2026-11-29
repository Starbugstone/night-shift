// The painted outline of an SVG, for tests that compare art with colliders (REGRESSIONS A13). Node has no
// rasteriser, so this reads the shapes themselves: every rect, circle, ellipse, line, polygon and path, through
// its group transforms, painted by its fill or its stroke. A filled region's highest point lies on its outline,
// so the topmost painted point of a column is the highest outline point in it (minus half a stroke).
// Anything inside <defs>, <clipPath>, <mask> or <title> is not painted. Clips are ignored: they only ever hide
// paint, so the top they report is never lower than the drawn one.

export type Matrix = readonly [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const numbers = (s: string): number[] => (s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);

function transform(text: string | undefined): Matrix {
  let m = IDENTITY;
  for (const [, name, args] of (text ?? '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = numbers(args!);
    let t: Matrix = IDENTITY;
    if (name === 'translate') t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0];
    else if (name === 'scale') t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0];
    else if (name === 'matrix') t = [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!];
    else if (name === 'skewX') t = [1, 0, Math.tan((a[0]! * Math.PI) / 180), 1, 0, 0];
    else if (name === 'skewY') t = [1, Math.tan((a[0]! * Math.PI) / 180), 0, 1, 0, 0];
    else if (name === 'rotate') {
      const r = (a[0]! * Math.PI) / 180;
      const [cx, cy] = [a[1] ?? 0, a[2] ?? 0];
      t = multiply(multiply([1, 0, 0, 1, cx, cy], [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else throw new Error(`art-silhouette: unknown transform ${name}`);
    m = multiply(m, t);
  }
  return m;
}

type Polyline = { x: number; y: number }[];

const ARC_STEPS = 24;
const CURVE_STEPS = 16;

function ellipsePoints(cx: number, cy: number, rx: number, ry: number): Polyline {
  return Array.from({ length: 49 }, (_, i) => ({ x: cx + rx * Math.cos((i / 48) * 2 * Math.PI), y: cy + ry * Math.sin((i / 48) * 2 * Math.PI) }));
}

function roundRect(x: number, y: number, w: number, h: number, rx: number, ry: number): Polyline {
  rx = Math.min(rx, w / 2);
  ry = Math.min(ry, h / 2);
  if (rx <= 0 || ry <= 0) return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, { x, y }];
  const out: Polyline = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = from + (i / 8) * (Math.PI / 2);
      out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
    }
  };
  corner(x + w - rx, y + ry, -Math.PI / 2);
  corner(x + w - rx, y + h - ry, 0);
  corner(x + rx, y + h - ry, Math.PI / 2);
  corner(x + rx, y + ry, Math.PI);
  out.push(out[0]!);
  return out;
}

/** SVG endpoint arc to points (spec F.6.5), without its start point. */
function arcPoints(x1: number, y1: number, rx: number, ry: number, phiDeg: number, large: boolean, sweep: boolean, x2: number, y2: number): Polyline {
  if (rx === 0 || ry === 0) return [{ x: x2, y: y2 }];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (phiDeg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (k * rx * yp) / ry;
  const cyp = (-k * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = angle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = angle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const out: Polyline = [];
  for (let i = 1; i <= ARC_STEPS; i++) {
    const t = t1 + (dt * i) / ARC_STEPS;
    out.push({ x: cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, y: cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos });
  }
  return out;
}

function pathPolylines(d: string): Polyline[] {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const out: Polyline[] = [];
  let line: Polyline = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  let [cx, cy] = [0, 0]; // last control point, for S and T
  let prev = '';
  let i = 0;
  const num = () => Number(tokens[i++]);
  const flag = () => {
    // arc flags may be packed ("011"): take one digit
    const t = tokens[i]!;
    if (t.length > 1 && /^[01]/.test(t)) {
      tokens[i] = t.slice(1);
      return t[0] === '1';
    }
    i++;
    return t === '1';
  };
  const start = () => {
    if (line.length > 1) out.push(line);
    line = [{ x, y }];
  };
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    for (let s = 1; s <= CURVE_STEPS; s++) {
      const t = s / CURVE_STEPS;
      const u = 1 - t;
      line.push({ x: u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, y: u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey });
    }
    [cx, cy, x, y] = [x2, y2, ex, ey];
  };
  const quad = (x1: number, y1: number, ex: number, ey: number) => {
    for (let s = 1; s <= CURVE_STEPS; s++) {
      const t = s / CURVE_STEPS;
      const u = 1 - t;
      line.push({ x: u * u * x + 2 * u * t * x1 + t * t * ex, y: u * u * y + 2 * u * t * y1 + t * t * ey });
    }
    [cx, cy, x, y] = [x1, y1, ex, ey];
  };
  let cmd = '';
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    else if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M':
        [x, y] = [ox + num(), oy + num()];
        [sx, sy] = [x, y];
        start();
        break;
      case 'L': x = ox + num(); y = oy + num(); line.push({ x, y }); break;
      case 'H': x = ox + num(); line.push({ x, y }); break;
      case 'V': y = oy + num(); line.push({ x, y }); break;
      case 'C': cubic(ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()); break;
      case 'S': {
        const [rx, ry] = /[CS]/i.test(prev) ? [2 * x - cx, 2 * y - cy] : [x, y];
        cubic(rx, ry, ox + num(), oy + num(), ox + num(), oy + num());
        break;
      }
      case 'Q': quad(ox + num(), oy + num(), ox + num(), oy + num()); break;
      case 'T': {
        const [rx, ry] = /[QT]/i.test(prev) ? [2 * x - cx, 2 * y - cy] : [x, y];
        quad(rx, ry, ox + num(), oy + num());
        break;
      }
      case 'A': {
        const [rx, ry, phi] = [num(), num(), num()];
        const large = flag();
        const sweep = flag();
        const [ex, ey] = [ox + num(), oy + num()];
        line.push(...arcPoints(x, y, rx, ry, phi, large, sweep, ex, ey));
        [x, y] = [ex, ey];
        break;
      }
      case 'Z':
        line.push({ x: sx, y: sy });
        [x, y] = [sx, sy];
        start();
        break;
      default: throw new Error(`art-silhouette: unknown path command ${cmd}`);
    }
    if (!/[CSQT]/i.test(cmd)) [cx, cy] = [x, y];
    prev = cmd;
  }
  if (line.length > 1) out.push(line);
  return out;
}

export interface Segment { ax: number; ay: number; bx: number; by: number; pad: number }

interface Paint {
  m: Matrix;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  hidden: boolean;
}

const attr = (attrs: string, name: string): string | undefined => {
  const match = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs);
  if (match) return match[1];
  const style = /(?:^|\s)style="([^"]*)"/.exec(attrs)?.[1];
  return style ? new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(style)?.[1]?.trim() : undefined;
};

/** Every outline segment an SVG paints, in viewBox units, with the half stroke width it is painted with. */
export class Silhouette {
  readonly width: number;
  readonly height: number;
  private readonly segments: Segment[] = [];

  constructor(svg: string) {
    const head = /<svg\b([^>]*)>/.exec(svg)?.[1] ?? '';
    const box = numbers(attr(head, 'viewBox') ?? '');
    this.width = box[2] ?? Number(attr(head, 'width'));
    this.height = box[3] ?? Number(attr(head, 'height'));
    const root: Paint = { m: box.length === 4 ? [1, 0, 0, 1, -box[0]!, -box[1]!] : IDENTITY, fill: '#000', stroke: 'none', strokeWidth: 1, opacity: 1, hidden: false };
    const stack: Paint[] = [root];
    for (const [, close, name, attrs = '', selfClose] of svg.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g)) {
      if (name === 'svg' && !close) continue;
      if (close) {
        if (name !== 'svg' && stack.length > 1) stack.pop();
        continue;
      }
      const parent = stack[stack.length - 1]!;
      const paint: Paint = {
        m: multiply(parent.m, transform(attr(attrs, 'transform'))),
        fill: attr(attrs, 'fill') ?? parent.fill,
        stroke: attr(attrs, 'stroke') ?? parent.stroke,
        strokeWidth: Number(attr(attrs, 'stroke-width') ?? parent.strokeWidth),
        opacity: parent.opacity * Number(attr(attrs, 'opacity') ?? 1),
        hidden: parent.hidden || /^(defs|clipPath|mask|title|desc|linearGradient|radialGradient|pattern|symbol|filter|style)$/.test(name!) ||
          attr(attrs, 'display') === 'none' || attr(attrs, 'visibility') === 'hidden',
      };
      if (!selfClose) stack.push(paint);
      if (!paint.hidden) this.add(name!, attrs, paint);
    }
  }

  private add(name: string, a: string, paint: Paint): void {
    const n = (key: string, fallback = 0) => Number(attr(a, key) ?? fallback);
    let lines: Polyline[];
    let closed = true;
    switch (name) {
      case 'rect': {
        const rx = attr(a, 'rx') ?? attr(a, 'ry') ?? '0';
        const ry = attr(a, 'ry') ?? rx;
        lines = [roundRect(n('x'), n('y'), n('width'), n('height'), Number(rx), Number(ry))];
        break;
      }
      case 'circle': lines = [ellipsePoints(n('cx'), n('cy'), n('r'), n('r'))]; break;
      case 'ellipse': lines = [ellipsePoints(n('cx'), n('cy'), n('rx'), n('ry'))]; break;
      case 'line': lines = [[{ x: n('x1'), y: n('y1') }, { x: n('x2'), y: n('y2') }]]; closed = false; break;
      case 'polygon':
      case 'polyline': {
        const v = numbers(attr(a, 'points') ?? '');
        const pts: Polyline = [];
        for (let i = 0; i + 1 < v.length; i += 2) pts.push({ x: v[i]!, y: v[i + 1]! });
        if (name === 'polygon' && pts.length) pts.push(pts[0]!);
        lines = [pts];
        break;
      }
      case 'path': lines = pathPolylines(attr(a, 'd') ?? ''); break;
      case 'g': case 'text': case 'image': case 'use': case 'stop':
        if (name === 'image' || name === 'use' || name === 'text') throw new Error(`art-silhouette: <${name}> is not measured`);
        return;
      default: return;
    }
    if (paint.opacity <= 0) return;
    const { m } = paint;
    const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const filled = name !== 'line' && paint.fill !== 'none' && Number(attr(a, 'fill-opacity') ?? 1) > 0;
    const stroked = paint.stroke !== 'none' && paint.strokeWidth > 0 && Number(attr(a, 'stroke-opacity') ?? 1) > 0;
    if (!filled && !stroked) return;
    const pad = stroked ? (paint.strokeWidth * scale) / 2 : 0;
    for (const line of lines) {
      const pts = line.map(p => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] }));
      if (filled && closed && pts.length > 2) pts.push(pts[0]!);
      for (let i = 1; i < pts.length; i++) this.segments.push({ ax: pts[i - 1]!.x, ay: pts[i - 1]!.y, bx: pts[i]!.x, by: pts[i]!.y, pad });
      if (pts.length === 1) this.segments.push({ ax: pts[0]!.x, ay: pts[0]!.y, bx: pts[0]!.x, by: pts[0]!.y, pad });
    }
  }

  /** The highest painted y over the columns from x0 to x1 (viewBox units), or Infinity when nothing is painted there. */
  top(x0: number, x1: number): number {
    return columnTop(this.segments, x0, x1);
  }

  /** The painted outline carried through an affine matrix [a, b, c, d, e, f] (x' = a x + c y + e, y' = b x + d y + f). */
  transformed(m: Matrix): Segment[] {
    const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    return this.segments.map(s => ({
      ax: m[0] * s.ax + m[2] * s.ay + m[4], ay: m[1] * s.ax + m[3] * s.ay + m[5],
      bx: m[0] * s.bx + m[2] * s.by + m[4], by: m[1] * s.bx + m[3] * s.by + m[5], pad: s.pad * scale,
    }));
  }
}

/** The y extent painted by `segments` over the columns x0..x1, toward `dir` (-1: highest point, +1: lowest). */
function columnExtreme(segments: readonly Segment[], x0: number, x1: number, dir: 1 | -1): number {
  let best = dir < 0 ? Infinity : -Infinity;
  for (const s of segments) {
    const lo = x0 - s.pad;
    const hi = x1 + s.pad;
    const minX = Math.min(s.ax, s.bx);
    const maxX = Math.max(s.ax, s.bx);
    if (maxX < lo || minX > hi) continue;
    let a: number;
    let b: number;
    if (maxX - minX < 1e-9) [a, b] = [s.ay, s.by];
    else {
      const at = (x: number) => s.ay + ((s.by - s.ay) * (x - s.ax)) / (s.bx - s.ax);
      [a, b] = [at(Math.max(minX, lo)), at(Math.min(maxX, hi))];
    }
    best = dir < 0 ? Math.min(best, a - s.pad, b - s.pad) : Math.max(best, a + s.pad, b + s.pad);
  }
  return best;
}

/**
 * The drawn edge over the columns x0..x1 nearest `y` (each outline's top there, stroke included), or NaN when none
 * lies within `band` px. A seat drawn in front of a backrest is an inner edge, not the top of the outline.
 */
export function edgeNear(segments: readonly Segment[], x0: number, x1: number, y: number, band: number): number {
  let best = NaN;
  for (const s of segments) {
    const one: Segment[] = [s];
    const top = columnExtreme(one, x0, x1, -1);
    if (Number.isFinite(top) && Math.abs(top - y) <= band && !(Math.abs(best - y) <= Math.abs(top - y))) best = top;
  }
  return best;
}

/** The highest painted y over x0..x1, or Infinity. */
export const columnTop = (segments: readonly Segment[], x0: number, x1: number): number => columnExtreme(segments, x0, x1, -1);
/** The lowest painted y over x0..x1, or -Infinity. */
export const columnBottom = (segments: readonly Segment[], x0: number, x1: number): number => columnExtreme(segments, x0, x1, 1);
