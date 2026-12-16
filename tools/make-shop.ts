// 가게 물건 그림(SVG)을 만든다. 사람 그림(make-people.ts)과 같은 선(#5B4636, 굵기 3~4)·색으로,
// 영업 화면의 칸 크기(src/play.tsx의 KITCHEN·PASS·COUNTER·STORE·tableRect)에 딱 맞게 그린다.
// 쓰는 법: node tools/make-shop.ts → public/art/<이름>.svg
import fs from 'node:fs';

const L = '#5B4636';
const o = (w = 4) => `stroke="${L}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const svg = (w: number, h: number, body: string) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" xmlns="http://www.w3.org/2000/svg">\n${body}\n</svg>\n`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// 주방 460×130: 뒤 벽에 기구(그릴·튀김기·재료대·음료 기계·냉장고), 앞은 요리사가 서는 바닥
const kitchen = svg(460, 130, `
<rect x="2" y="2" width="456" height="126" rx="14" fill="#E4ECEC" ${o()}/>
${range(17).map((i) => `<path d="M${26 + i * 25} 6V20" stroke="#FFFFFF" stroke-width="2"/>`).join('')}<path d="M6 20H454" stroke="#FFFFFF" stroke-width="2"/>
<path d="M4 74H456V116C456 123 451 126 444 126H16C9 126 4 123 4 116Z" fill="#D7DEDF"/>
${range(18).map((i) => range(2).map((j) => (i + j) % 2 ? '' : `<rect x="${6 + i * 25}" y="${78 + j * 24}" width="25" height="24" fill="#C9D3D6"/>`).join('')).join('')}
<path d="M4 74H456" ${o(3)}/>
<rect x="10" y="22" width="440" height="52" rx="6" fill="#B8C3C6" ${o(3.5)}/>
<path d="M14 30H446" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
<rect x="18" y="34" width="122" height="34" rx="6" fill="#4A403C" ${o(3.5)}/>
${range(10).map((i) => `<path d="M${28 + i * 11} 38V64" stroke="#7A6E68" stroke-width="3" stroke-linecap="round"/>`).join('')}
<ellipse cx="44" cy="50" rx="14" ry="8" fill="#936044" ${o(3)}/><ellipse cx="80" cy="46" rx="14" ry="8" fill="#936044" ${o(3)}/><ellipse cx="114" cy="54" rx="13" ry="7.5" fill="#936044" ${o(3)}/>
<path d="M38 48H50M74 44H86" stroke="#B8815A" stroke-width="2.5" stroke-linecap="round"/>
<path d="M28 30C31 24 34 30 37 24M66 30C69 24 72 30 75 24M104 30C107 24 110 30 113 24" stroke="#F28C7C" stroke-width="3" stroke-linecap="round"/>
<rect x="150" y="34" width="62" height="34" rx="6" fill="#DDE3E4" ${o(3.5)}/><rect x="156" y="40" width="22" height="22" rx="3" fill="#F2C14E" ${o(3)}/><rect x="184" y="40" width="22" height="22" rx="3" fill="#F2C14E" ${o(3)}/>
<path d="M160 46H174M160 52H174M188 46H202M188 52H202" stroke="#D9A42F" stroke-width="2.5" stroke-linecap="round"/><path d="M167 40V30M195 40V30" ${o(3)}/>
<rect x="222" y="36" width="86" height="32" rx="5" fill="#E8C9A0" ${o(3.5)}/>
<path d="M230 52C230 44 246 44 246 52Z" fill="#E9A23B" ${o(2.5)}/><path d="M250 52C250 44 266 44 266 52Z" fill="#E9A23B" ${o(2.5)}/>
<circle cx="280" cy="48" r="7" fill="#7DB547" ${o(2.5)}/><circle cx="296" cy="50" r="6" fill="#E2563F" ${o(2.5)}/><path d="M228 60H300" stroke="#C9A77C" stroke-width="3" stroke-linecap="round"/>
<rect x="318" y="26" width="58" height="42" rx="6" fill="#F28C7C" ${o(3.5)}/><rect x="324" y="32" width="46" height="12" rx="3" fill="#FFF4E0" ${o(2.5)}/>
<path d="M332 44V52M347 44V52M362 44V52" ${o(3)}/><path d="M340 56H354L352 66H342Z" fill="#FFFFFF" ${o(2.5)}/>
<rect x="386" y="8" width="62" height="62" rx="6" fill="#F4F6F6" ${o(3.5)}/><path d="M417 8V70" ${o(3)}/><path d="M410 30V46M424 30V46" ${o(3.5)}/>
`);

// 주방 앞 선반 460×38: 완성된 음식이 놓이는 스테인리스 선반, 칸 6개 (src/play.tsx slotRect 와 같은 자리)
const shelf = svg(460, 38, `
<path d="M2 2H458V28C458 33 454 36 449 36H11C6 36 2 33 2 28Z" fill="#F4F6F6" ${o(3.5)}/>
<path d="M4 8H456" stroke="#C9D3D6" stroke-width="3"/>
${range(6).map((k) => `<rect x="${8 + k * 75}" y="12" width="68" height="20" rx="6" fill="#E4ECEC" stroke="#C9D3D6" stroke-width="2.5"/>`).join('')}
`);

// 계산대 300×42: 나무 상판 + 코랄 줄무늬 앞판 + 계산기
const counter = svg(300, 42, `
<rect x="2" y="2" width="296" height="38" rx="10" fill="#F6B9AE" ${o()}/>
${range(6).map((i) => `<path d="M${14 + i * 52} 15H${40 + i * 52}V36H${14 + i * 52}Z" fill="#F28C7C"/>`).join('')}
<path d="M4 15H296" ${o(3)}/><path d="M4 4H296V15H4Z" fill="#E8C49A"/><path d="M4 15H296" ${o(3)}/>
<path d="M12 9H40" stroke="#FFF4E0" stroke-width="2.5" stroke-linecap="round"/>
<rect x="250" y="3" width="36" height="14" rx="4" fill="#7FC8C0" ${o(3)}/><rect x="256" y="6" width="16" height="5" rx="1.5" fill="#E8F6F3" ${o(2)}/>
<path d="M278 7V12" ${o(2.5)}/>
`);

// 테이블 110×70 + 의자 18×30
const table = svg(110, 70, `
<rect x="2" y="2" width="106" height="66" rx="16" fill="#C98F5A" ${o()}/>
<path d="M8 50C8 58 13 62 20 62H90C97 62 102 58 102 50V58C102 63 98 66 92 66H18C12 66 8 63 8 58Z" fill="#A9733F"/>
<path d="M18 16C40 12 70 12 92 16M16 36C42 32 64 34 94 32M22 50C46 47 70 48 88 50" stroke="#B5804C" stroke-width="2.5" stroke-linecap="round"/>
<path d="M14 10C18 7 24 6 30 6" stroke="#E2B07F" stroke-width="3" stroke-linecap="round"/>
`);
const chair = svg(18, 30, `
<rect x="1.5" y="1.5" width="15" height="27" rx="6" fill="#4FB3A9" ${o(3)}/>
<rect x="5" y="5" width="8" height="19" rx="3" fill="#83CFC3"/>
`);

// 더러운 자리 위 쓰레기 44×30, 반짝 28×28, 기다림(모래시계) 16×20
const trash = svg(44, 30, `
<path d="M4 20L10 10L20 13L24 6L30 16L22 22L14 24Z" fill="#FFF4E0" ${o(2.5)}/><path d="M11 15L19 18M16 12L21 20" stroke="#E3CFAE" stroke-width="2" stroke-linecap="round"/>
<path d="M28 8L40 12L36 26L24 22Z" fill="#F28C7C" ${o(2.5)}/><path d="M27 14L37 17" stroke="#FFFFFF" stroke-width="2"/>
<path d="M38 10L43 2" ${o(2.5)}/>
<circle cx="8" cy="26" r="2" fill="#F2C14E"/><circle cx="18" cy="28" r="1.6" fill="#F2C14E"/><ellipse cx="32" cy="28" rx="4" ry="1.6" fill="#E07A6E"/>
`);
const star = (x: number, y: number, r: number) => `<path d="M${x} ${y - r}C${x + r * 0.2} ${y - r * 0.2} ${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y}C${x + r * 0.2} ${y + r * 0.2} ${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r}C${x - r * 0.2} ${y + r * 0.2} ${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y}C${x - r * 0.2} ${y - r * 0.2} ${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r}Z" fill="#F2C14E" ${o(2)}/>`;
const sparkle = svg(28, 28, star(11, 15, 10) + star(22, 6, 5) + star(23, 22, 4));
const wait = svg(16, 20, `
<path d="M3 2H13M3 18H13" ${o(2.5)}/><path d="M4 2C4 7 8 8 8 10C8 12 4 13 4 18H12C12 13 8 12 8 10C8 8 12 7 12 2Z" fill="#FFF4E0" ${o(2)}/>
<path d="M6 16C6 14 8 13 8 13C8 13 10 14 10 16Z" fill="#F2C14E"/>
`);

// 재료 주문 110×70: 재료 상자 두 개 + 전화기
const store = svg(110, 70, `
<rect x="2" y="2" width="106" height="66" rx="12" fill="#F3D6A8" ${o()}/>
<path d="M12 26H50V60H12Z" fill="#E3B97F" ${o(3)}/><path d="M12 26L18 18H56L50 26" fill="#EFCB95" ${o(3)}/><path d="M50 26L56 18V52L50 60" fill="#C99A5E" ${o(3)}/>
<path d="M27 26V40" stroke="#C99A5E" stroke-width="4"/><path d="M20 12C22 4 30 4 30 14M30 14C34 6 42 8 40 18" fill="#A5C879" ${o(2.5)}/>
<path d="M30 40H48V60H30Z" fill="#E3B97F" ${o(3)}/><path d="M36 46H42" stroke="#C99A5E" stroke-width="3" stroke-linecap="round"/>
<path d="M66 40C66 34 70 32 74 32H92C96 32 100 34 100 40V58H66Z" fill="#F28C7C" ${o(3)}/>
<circle cx="83" cy="47" r="7" fill="#FFF4E0" ${o(2.5)}/><circle cx="83" cy="47" r="2" fill="${L}"/>
<path d="M64 26C64 20 70 18 74 22H92C96 18 102 20 102 26C102 30 98 30 96 28H70C68 30 64 30 64 26Z" fill="#F28C7C" ${o(3)}/>
<path d="M70 28C72 34 76 32 76 32M96 28C94 34 90 32 90 32" ${o(2)}/>
`);

// 문 앞 발판 90×16
const mat = svg(90, 16, `
<path d="M2 16V8C2 4 5 2 9 2H81C85 2 88 4 88 8V16" fill="#4FB3A9" ${o()}/>
${range(7).map((i) => `<path d="M${14 + i * 10} 6V14" stroke="#83CFC3" stroke-width="3" stroke-linecap="round"/>`).join('')}
`);

// 첫 화면 가게 앞모습 520×380 (간판 글자는 화면 코드가 위에 얹는다)
const scallops = range(13).map((i) => `M${i * 40} 0H${i * 40 + 40}V30C${i * 40 + 40} 41 ${i * 40 + 31} 48 ${i * 40 + 20} 48C${i * 40 + 9} 48 ${i * 40} 41 ${i * 40} 30Z`);
const shopfront = svg(520, 380, `
<rect x="2" y="2" width="516" height="376" rx="18" fill="#FFF4E0" ${o()}/>
${range(12).map((i) => `<path d="M${42 + i * 40} 6V376" stroke="#FBE7C6" stroke-width="20"/>`).join('')}
<rect x="40" y="16" width="440" height="84" rx="14" fill="#7A5A44" ${o()}/>
<g transform="translate(0 112)">${scallops.map((d, i) => `<path d="${d}" fill="${i % 2 ? '#FFFFFF' : '#F28C7C'}" ${o(3.5)}/>`).join('')}</g>
<path d="M4 112H516" ${o()}/>
${[40, 352].map((x) => `<rect x="${x}" y="188" width="128" height="104" rx="10" fill="#FFE3A3" ${o()}/>
<path d="M${x + 64} 188V292M${x} 240H${x + 128}" ${o(3.5)}/>
<path d="M${x + 12} 200L${x + 30} 200M${x + 12} 210L${x + 22} 210" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
<rect x="${x - 6}" y="292" width="140" height="10" rx="4" fill="#E8C49A" ${o(3)}/>`).join('')}
${[52, 456].map((x) => `<path d="M${x} 340H${x + 24}L${x + 20} 374H${x + 4}Z" fill="#E07A6E" ${o(3)}/>
<circle cx="${x + 12}" cy="326" r="16" fill="#A5C879" ${o(3)}/><circle cx="${x + 4}" cy="318" r="4" fill="#C3DCA0"/>`).join('')}
<rect x="196" y="214" width="128" height="164" rx="12" fill="#4FB3A9" ${o()}/>
<rect x="214" y="232" width="92" height="64" rx="32" fill="#E8F6F3" ${o(3.5)}/>
<path d="M226 262C240 246 280 246 294 262" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
<circle cx="300" cy="322" r="6" fill="#F2C14E" ${o(3)}/>
<path d="M196 376H324" ${o(5)}/>
`);

const SHOP = { kitchen, shelf, counter, table, chair, trash, sparkle, wait, store, mat, shopfront };
fs.mkdirSync('public/art', { recursive: true });
for (const [name, s] of Object.entries(SHOP)) fs.writeFileSync(`public/art/${name}.svg`, s);
console.log(Object.keys(SHOP).join(' '));
