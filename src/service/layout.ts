// 좌표는 발밑 기준이다. 직접 조작, 클릭 이동, 자동 지원이 같은 경계와 접근 범위를 쓴다.
export type Point = { x: number; y: number };
export type Task = { kind: 'order' } | { kind: 'store' } | { kind: 'pick' | 'serve' | 'clean'; seat: number };
export type Duty = 'serve' | 'clean' | 'order';
export const door = { x: 128, y: 724 };
export const lineSpot = (i: number) => ({ x: 53 + (i % 3) * 72, y: 583 + Math.floor(i / 3) * 91 });
export const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
const size = 8,
  cols = 188,
  rows = 89;
const index = ({ x, y }: Point) => Math.round(y / size) * cols + Math.round(x / size);
const coord = (id: number) => ({ x: (id % cols) * size, y: Math.floor(id / cols) * size });

export function layout(count: number) {
  const wide = count <= 8;
  const half = wide ? 104 : 92;
  const booths = Array.from({ length: count }, (_, i) => ({
    x: (wide ? 898 : 766) + Math.floor(i / 4) * (wide ? 344 : 268),
    y: 206 + (i % 4) * 140,
  }));
  const blocked = (p: Point) =>
    p.x < 26 ||
    p.x > 1436 ||
    p.y < 124 ||
    p.y > 691 ||
    (p.x < 514 && (p.y < 234 || (p.y > 358 && p.y < 488))) ||
    (p.x >= 354 && p.x <= 491 && p.y >= 611) ||
    booths.some((b) => Math.abs(p.x - b.x) < half + 10 && Math.abs(p.y - b.y) < 42);
  const valid = new Uint8Array(cols * rows);
  for (let i = 0; i < valid.length; i++) valid[i] = +!blocked(coord(i));
  function goal(job: Task) {
    if (job.kind === 'order') return { x: 136, y: 320 };
    if (job.kind === 'store') return { x: 422, y: 591 };
    if (job.kind === 'pick') return { x: 423, y: 328 };
    const b = booths[job.seat];
    return { x: b.x - half - 27, y: b.y };
  }
  function near(p: Point, job: Task) {
    if (job.kind === 'order') return p.y >= 277 && p.y <= 358 && p.x >= 26 && p.x <= 242;
    if (job.kind === 'pick') return p.y <= 358 && p.x >= 276 && p.x <= 501 && p.y >= 277;
    if (job.kind === 'store') return p.x >= 315 && p.x <= 522 && p.y > 564;
    const b = booths[job.seat];
    return Math.hypot(Math.max(0, Math.abs(p.x - b.x) - half), Math.max(0, Math.abs(p.y - b.y) - 32)) < 50;
  }
  // 짧은 길을 찾아 꺾이는 지점만 남긴다. 테이블 모서리 대각선 통과는 막는다.
  function path(from: Point, to: Point): Point[] {
    const start = index(from),
      end = index(to);
    if (!valid[end]) return [];
    const prev = new Int32Array(valid.length).fill(-1);
    const queue = [start];
    prev[start] = start;
    for (let k = 0; k < queue.length && prev[end] === -1; k++) {
      const u = queue[k];
      for (const d of [1, -1, cols, -cols, cols + 1, cols - 1, 1 - cols, -cols - 1]) {
        const v = u + d;
        if (!valid[v] || prev[v] !== -1) continue;
        if (Math.abs(d) > 1 && Math.abs(d) !== cols) {
          const dy = Math.sign(d) * cols;
          if (!valid[u + dy] || !valid[v - dy]) continue;
        }
        prev[v] = u;
        queue.push(v);
      }
    }
    if (prev[end] === -1) return [];
    const result = [to];
    let dir = 0;
    for (let v = end; v !== start; v = prev[v]) {
      if (dir && v - prev[v] !== dir) result.push(coord(v));
      dir = v - prev[v];
    }
    return result.reverse();
  }
  function chair(i: number) {
    const b = booths[i];
    return { x: b.x - half * 0.78, y: b.y + 36 };
  }
  return { booths, half, blocked, goal, near, path, chair };
}
export type Layout = ReturnType<typeof layout>;

export function advance(p: Point, route: Point[], step: number) {
  const x = p.x,
    y = p.y;
  while (route.length && step > 0) {
    const q = route[0],
      d = distance(p, q);
    if (d <= step) {
      p.x = q.x;
      p.y = q.y;
      route.shift();
      step -= d;
    } else {
      p.x += ((q.x - p.x) * step) / d;
      p.y += ((q.y - p.y) * step) / d;
      break;
    }
  }
  return { dx: p.x - x, dy: p.y - y };
}
