// Figma에서 받은 생성 그림 SVG의 배경(캔버스 전체를 덮는 사각형)을 지운다. clipPath 안의 사각형은 남긴다.
// 쓰는 법: node tools/clean-svg.ts public/art/새그림.svg ...
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8');
  const [, w, h] = s.match(/<svg width="(\d+)" height="(\d+)"/) ?? [];
  const full = [`M${w} 0H0V${h}H${w}V0Z`, `M0 0H${w}V${h}H0V0Z`];
  const out = s.split('\n').filter((l) => !(full.some((d) => l.includes(`d="${d}"`)) || /^<rect width="\d+" height="\d+" fill="#/.test(l.trim())));
  fs.writeFileSync(f, out.join('\n'));
}
