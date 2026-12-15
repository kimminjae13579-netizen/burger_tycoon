// 사람 그림(SVG)을 만든다. '나'(public/art/me.svg, Figma 생성)의 얼굴·비율·선을 본떠 옷·머리·모자·소품만 바꾼다.
// 쓰는 법: node tools/make-people.ts → public/art/<이름>.svg
import fs from 'node:fs';

const LINE = '#5B4636';
const SKIN = '#F8D0AF', SKIN_SH = '#EDB995', BLUSH = '#EEAAA4';
const o = (w = 4) => `stroke="${LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

// 팔: 어깨→팔꿈치→손을 잇는 굵은 관 (테두리 + 속) + 손
type Pt = [number, number];
const ARM = { down: { L: [[95, 146], [84, 168], [82, 186]] as Pt[], R: [[161, 146], [172, 168], [174, 186]] as Pt[] } };
const POSE: Record<string, { L: Pt[]; R: Pt[]; front?: boolean }> = {
  down: ARM.down,
  wave: { L: ARM.down.L, R: [[161, 146], [190, 136], [198, 104]] },
  cheer: { L: [[95, 146], [66, 136], [58, 104]], R: [[161, 146], [190, 136], [198, 104]] },
  think: { L: ARM.down.L, R: [[161, 146], [178, 172], [150, 138]], front: true },
  hold: { L: [[95, 146], [90, 168], [110, 172]], R: [[161, 146], [166, 168], [148, 172]] },
};
const arm = (pts: Pt[], cloth: string) => {
  const d = `M${pts.map((p) => p.join(' ')).join(' L')}`;
  const [hx, hy] = pts.at(-1)!;
  return `<path d="${d}" stroke="${LINE}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${d}" stroke="${cloth}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="${hx}" cy="${hy}" r="8" fill="${SKIN}" ${o(3.5)}/>`;
};

// 몸통 (me.svg의 셔츠 모양)
const SHIRT = 'M109 127C100 128 93 132 88 139L84 152C90 157 95 159 99 160L100 187C118 194 137 193 157 186L156 160C161 159 166 157 172 152L166 139C161 132 154 128 146 127H109Z';
const NECK = `<path d="M113 122V133C122 142 132 142 143 133V122H113Z" fill="${SKIN}" ${o()}/>`;

// 다리
const legsBare = (sock: string, shoe: string) => `
<path d="M104 187L123 188L122 218C116 223 110 222 104 217V187Z" fill="${SKIN}" ${o()}/>
<path d="M136 188L154 187L155 217C150 222 144 222 138 218L136 188Z" fill="${SKIN}" ${o()}/>
<path d="M103 210H123V223L103 224V210Z" fill="${sock}" ${o()}/>
<path d="M137 210H155L158 223L138 224L137 210Z" fill="${sock}" ${o()}/>` + shoes(shoe);
const shoes = (c: string) => `
<path d="M103 219C108 218 114 218 122 219L125 230C124 233 122 234 119 234H96C93 233 92 231 94 227C96 224 99 221 103 219Z" fill="${c}" ${o()}/>
<path d="M138 219C145 218 151 218 156 220C163 223 166 226 166 230C166 233 164 234 161 234H140C137 233 135 231 136 228L138 219Z" fill="${c}" ${o()}/>`;
const pants = (c: string, shoe: string) => `
<path d="M101 184L125 186L123 224L103 224Z" fill="${c}" ${o()}/>
<path d="M134 186L157 184L156 224L137 224Z" fill="${c}" ${o()}/>` + shoes(shoe);
const shorts = (c: string, shoe: string) => legsBare('#FFFFFF', shoe) + `<path d="M99 182L158 182L160 202L131 204L129 196L127 204L97 202Z" fill="${c}" ${o()}/>`;
const skirt = (c: string, shoe: string) => legsBare('#FFFFFF', shoe) + `<path d="M100 184L157 184L168 216C142 223 115 223 89 216Z" fill="${c}" ${o()}/>`;

// 머리 (me.svg의 뒷머리·귀·얼굴·앞머리)
const HAIR_BACK = 'M80 91C75 76 77 62 88 49C99 38 114 34 134 36C153 36 168 43 177 57C184 70 184 85 179 103L171 120L87 119Z';
const EARS = `<path d="M83 95C75 91 71 93 70 101C70 110 75 114 85 115M175 95C182 92 186 95 187 102C187 110 183 114 174 115" fill="${SKIN}" ${o()}/>`;
const FACE = `<path d="M84 76C89 63 104 56 128 55C151 55 167 63 175 79L176 104C176 117 170 126 159 133C150 138 140 141 129 141C116 141 104 137 95 130C86 123 81 115 81 104Z" fill="${SKIN}" ${o()}/>
<path d="M86 111C94 126 109 134 130 134C151 134 166 126 174 111C171 130 157 139 130 139C106 139 91 130 86 111Z" fill="${SKIN_SH}"/>`;
const BANGS: Record<string, string> = {
  boy: 'M83 96C79 85 79 75 84 66C91 52 105 45 126 46C151 46 167 54 175 69L176 95L167 85L164 70C158 75 151 78 143 78L149 66C139 75 129 79 118 79L123 68C112 78 101 83 91 82L88 96Z',
  girl: 'M83 98C78 86 79 74 85 64C93 51 107 45 128 45C150 45 166 53 174 67L177 98L170 88C166 80 160 74 152 70C141 77 128 80 113 79C104 84 96 88 89 89Z',
  neat: 'M83 94C80 82 81 72 87 63C95 51 110 46 129 46C149 46 164 53 172 66L176 92L171 82C165 72 152 66 132 66C118 66 105 70 95 77Z',
  short: 'M84 88C82 76 85 66 92 58C101 50 113 47 129 47C146 47 159 52 167 61C173 69 175 78 174 88C168 76 160 69 148 66L140 72L136 64C124 66 112 68 101 68L96 76Z',
};
const eyes = (glasses = false) => `
<ellipse cx="109" cy="101" rx="3.5" ry="4.5" fill="${LINE}"/><ellipse cx="150" cy="101" rx="3.5" ry="4.5" fill="${LINE}"/>
<ellipse cx="99" cy="114" rx="10" ry="6" fill="${BLUSH}"/><ellipse cx="158" cy="114" rx="10" ry="6" fill="${BLUSH}"/>` + (glasses
  ? `<circle cx="109" cy="101" r="10" ${o(3)} fill="#FFFFFF" fill-opacity="0.25"/><circle cx="150" cy="101" r="10" ${o(3)} fill="#FFFFFF" fill-opacity="0.25"/><path d="M119 101H140" ${o(3)}/>`
  : '');
const MOUTH = {
  smile: `<path d="M122 117C127 122 132 122 137 117" ${o(3)}/>`,
  open: `<path d="M120 115C122 125 136 125 139 115Z" fill="#E07A6E" ${o(3)}/>`,
  o: `<ellipse cx="129.5" cy="119" rx="4" ry="5" fill="#E07A6E" ${o(3)}/>`,
};
const MUSTACHE = `<path d="M112 116C116 108 124 108 129.5 113C135 108 143 108 147 116C141 120 134 119 129.5 116C125 119 118 120 112 116Z" fill="#7A5A44" ${o(3)}/>`;

// 모자·머리 장식
const TOQUE = (tall: boolean) => `<path d="M90 62C86 50 92 40 104 40C104 ${tall ? 18 : 28} 120 ${tall ? 10 : 20} 130 ${tall ? 20 : 28}C138 ${tall ? 10 : 20} 156 ${tall ? 16 : 26} 156 40C168 40 174 50 168 62Z" fill="#FFFFFF" ${o()}/>
<path d="M89 58C112 64 146 64 169 58L168 72C146 77 112 77 90 72Z" fill="#F4EFE6" ${o()}/>`;
const CAP = (c: string, dark: string) => `<path d="M87 59C87 40 96 29 113 26C130 22 144 25 155 35C161 40 165 48 166 57C143 65 116 66 87 59Z" fill="${c}" ${o()}/>
<path d="M91 57C113 52 134 50 155 52C169 53 179 56 184 62C186 65 184 67 179 69C167 73 154 73 140 70C123 66 107 64 91 64C86 63 86 61 91 57Z" fill="${dark}" ${o()}/>`;
const BAND = (c: string) => `<path d="M83 74C110 64 148 64 176 74L176 84C148 74 110 74 83 84Z" fill="${c}" ${o(3)}/>`;
const PONYTAIL = (c: string) => `<path d="M170 64C192 62 200 84 194 104C190 118 182 124 176 120C182 106 182 90 170 78Z" fill="${c}" ${o()}/>`;
const PIGTAILS = (c: string) => `<circle cx="74" cy="84" r="15" fill="${c}" ${o()}/><circle cx="184" cy="84" r="15" fill="${c}" ${o()}/>`;
const BUN = (c: string) => `<circle cx="129" cy="38" r="16" fill="${c}" ${o()}/>`;
const LONG = (c: string) => `<path d="M80 90C70 118 72 146 88 160L170 160C186 146 188 118 178 90Z" fill="${c}" ${o()}/>`;

type P = {
  hair: string; bangs: keyof typeof BANGS; shirt: string; legs: string; mouth?: keyof typeof MOUTH; pose?: keyof typeof POSE;
  sleeve?: string; // 긴소매 색 (없으면 셔츠 색)
  behindHead?: string; hat?: string; overShirt?: string; face?: string; behindBody?: string; front?: string; glasses?: boolean;
};
const person = (p: P) => {
  const pose = POSE[p.pose ?? 'down'];
  const sleeve = p.sleeve ?? p.shirt;
  return `<svg width="172" height="242" viewBox="43 4 172 242" fill="none" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="129" cy="234" rx="54" ry="7" fill="#EAE3D6"/>
${p.behindBody ?? ''}
${p.legs}
${arm(pose.L, sleeve)}${pose.front ? '' : arm(pose.R, sleeve)}
<path d="${SHIRT}" fill="${p.shirt}" ${o()}/>
${NECK}
${p.overShirt ?? ''}
${p.behindHead ?? ''}
<path d="${HAIR_BACK}" fill="${p.hair}" ${o()}/>
${EARS}${FACE}
<path d="${BANGS[p.bangs]}" fill="${p.hair}" ${o()}/>
${eyes(p.glasses)}${MOUTH[p.mouth ?? 'smile']}${p.face ?? ''}
${p.hat ?? ''}
${pose.front ? arm(pose.R, sleeve) : ''}
${p.front ?? ''}
</svg>
`;
};

// 옷 위에 얹는 것
const APRON = (c: string, dark: string) => `<path d="M104 130L113 133V151H144V133L153 130L155 161L162 197C141 204 119 204 96 197L103 161Z" fill="${c}" ${o()}/>
<path d="M115 170H144L143 181C134 188 125 188 116 181Z" fill="${dark}" ${o(3)}/>`;
const CHEF_JACKET = (scarf: string) => `<path d="M128 140V188" ${o(3)}/><circle cx="118" cy="152" r="2.6" fill="${LINE}"/><circle cx="118" cy="166" r="2.6" fill="${LINE}"/><circle cx="139" cy="152" r="2.6" fill="${LINE}"/><circle cx="139" cy="166" r="2.6" fill="${LINE}"/>
<path d="M112 130L128 142L145 130L141 140L128 146L116 140Z" fill="${scarf}" ${o(3)}/>`;
const VEST = (c: string) => `<path d="M100 132L120 138L124 190C115 191 107 189 100 187Z" fill="${c}" ${o()}/><path d="M156 132L136 138L132 190C141 191 149 189 156 187Z" fill="${c}" ${o()}/>
<circle cx="134" cy="160" r="2.6" fill="${LINE}"/><circle cx="134" cy="174" r="2.6" fill="${LINE}"/>`;
const BLAZER = (c: string, tie: string) => `<path d="M118 134L128 158L139 134Z" fill="#FFFFFF" ${o(3)}/><path d="M125 140H132L134 162L128.5 168L123 162Z" fill="${tie}" ${o(3)}/>
<path d="M109 128L128 164V191C118 191 109 189 100 187L99 160Z" fill="${c}" ${o(3)}/><path d="M147 128L129 164V191C139 191 148 189 157 186L157 160Z" fill="${c}" ${o(3)}/>`;
const CARDIGAN = (c: string) => `<path d="M106 130L124 136V190C116 191 108 189 100 187Z" fill="${c}" ${o()}/><path d="M150 130L133 136V190C141 191 149 189 156 187Z" fill="${c}" ${o()}/>
<circle cx="128.5" cy="150" r="2.4" fill="${LINE}"/><circle cx="128.5" cy="164" r="2.4" fill="${LINE}"/>`;
const STRIPES = `<path d="M100 150L101 186M156 150L155 186" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><path d="M128 136V188" ${o(3)}/>`;
const STRAPS = (c: string) => `<path d="M104 130L110 132L113 178L107 178Z" fill="${c}" ${o(3)}/><path d="M152 130L146 132L143 178L149 178Z" fill="${c}" ${o(3)}/>`;
const BACKPACK = (c: string) => `<rect x="90" y="128" width="76" height="56" rx="16" fill="${c}" ${o()}/>`;

// 소품 (손 위치 기준)
const CLOTH = `<path d="M164 184L184 180L186 196L166 200Z" fill="#FFF4E0" ${o(3)}/><path d="M168 189L182 187" stroke="#F6B9AE" stroke-width="3" stroke-linecap="round"/>`;
const BRIEFCASE = `<path d="M168 196V190C168 186 180 186 180 190V196" ${o(3)}/><rect x="160" y="196" width="30" height="22" rx="4" fill="#9B7253" ${o(3)}/><path d="M160 205H190" ${o(2.5)}/>`;
const CANE = `<path d="M176 186L186 236" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/><path d="M176 186L186 236" stroke="#B0855E" stroke-width="5" stroke-linecap="round"/><path d="M168 184C170 174 182 174 180 186" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/><path d="M168 184C170 174 182 174 180 186" stroke="#B0855E" stroke-width="5" stroke-linecap="round"/>`;
const BAG = `<path d="M70 176C68 160 80 158 78 176" ${o(3)}/><path d="M72 178L66 166L70 164L76 176Z" fill="#E8C27A" ${o(3)}/><path d="M80 176L86 158L90 160L86 178" stroke="#7FB069" stroke-width="5" stroke-linecap="round"/><path d="M80 176L86 158" ${o(2)}/>
<path d="M60 176H94L92 210C82 214 72 214 62 210Z" fill="#FFF4E0" ${o()}/><path d="M66 186H88" stroke="#F28C7C" stroke-width="3" stroke-linecap="round"/>`;
const CLIPBOARD = `<rect x="110" y="150" width="38" height="44" rx="4" fill="#B0855E" ${o(3)}/><rect x="115" y="156" width="28" height="34" rx="2" fill="#FFFFFF" ${o(2.5)}/><path d="M120 165H138M120 172H138M120 179H132" stroke="#C9B8A5" stroke-width="2.5" stroke-linecap="round"/><rect x="122" y="147" width="14" height="7" rx="2" fill="#F2C14E" ${o(2.5)}/>`;
const SPARKS = `<path d="M70 70L76 76M64 88H72M190 70L184 76M196 88H188" stroke="#F2C14E" stroke-width="4" stroke-linecap="round"/>`;
const THINK = `<circle cx="188" cy="50" r="5" fill="#FFFFFF" ${o(2.5)}/><circle cx="196" cy="36" r="7" fill="#FFFFFF" ${o(2.5)}/>`;

const DARK = '#3E3230', BROWN = '#876044', GRAY = '#B9B4AE', SHOE = '#79614E';
const boss = (pose: keyof typeof POSE, mouth: keyof typeof MOUTH, extra = '') => person({
  hair: '#6B4A35', bangs: 'short', shirt: '#FFFFFF', legs: pants('#7A5A44', SHOE), pose, mouth,
  overShirt: VEST('#F2C14E'), face: MUSTACHE, hat: TOQUE(true), front: extra,
});

const PEOPLE: Record<string, string> = {
  alba: person({ hair: DARK, bangs: 'girl', shirt: '#FFF4E0', legs: legsBare('#FFFFFF', SHOE), behindHead: PONYTAIL(DARK), overShirt: APRON('#F28C7C', '#F6B9AE'), front: CLOTH }),
  cook: person({ hair: BROWN, bangs: 'short', shirt: '#FFFFFF', legs: pants('#5B4636', SHOE), overShirt: CHEF_JACKET('#F28C7C'), hat: TOQUE(true) }),
  staff: person({ hair: DARK, bangs: 'boy', shirt: '#FFFFFF', legs: pants('#5B4636', SHOE), overShirt: CHEF_JACKET('#4FB3A9'), hat: TOQUE(false) }),
  student: person({ hair: DARK, bangs: 'neat', shirt: '#FFFFFF', sleeve: '#3D4A6B', legs: pants('#3D4A6B', SHOE), behindBody: BACKPACK('#F2C14E'), overShirt: BLAZER('#3D4A6B', '#F28C7C') + STRAPS('#E0AE3C') }),
  office: person({ hair: '#4A3A32', bangs: 'neat', shirt: '#FFFFFF', sleeve: '#8A8F99', legs: pants('#6E737C', '#4A3A32'), overShirt: BLAZER('#8A8F99', '#4FB3A9'), front: BRIEFCASE }),
  grandma: person({ hair: GRAY, bangs: 'girl', shirt: '#FFF4E0', sleeve: '#B9A3D9', legs: skirt('#E8DCC8', SHOE), behindHead: BUN(GRAY), overShirt: CARDIGAN('#B9A3D9'), glasses: true, front: CANE }),
  child: person({ hair: '#6B4A35', bangs: 'girl', shirt: '#F2C14E', legs: shorts('#F28C7C', '#F28C7C'), behindHead: PIGTAILS('#6B4A35'), mouth: 'open' }),
  sporty: person({ hair: DARK, bangs: 'boy', shirt: '#4FB3A9', legs: pants('#4FB3A9', '#FFFFFF'), overShirt: STRIPES, hat: BAND('#F28C7C'), mouth: 'open' }),
  mom: person({ hair: '#8A5A3C', bangs: 'girl', shirt: '#FFF4E0', sleeve: '#F28C7C', legs: skirt('#C9B8A5', SHOE), behindBody: LONG('#8A5A3C'), overShirt: CARDIGAN('#F28C7C'), front: BAG }),
  boss_talk: boss('wave', 'open'),
  boss_report: boss('hold', 'smile', CLIPBOARD),
  boss_cheer: boss('cheer', 'open', SPARKS),
  boss_think: boss('think', 'o', THINK),
};

fs.mkdirSync('public/art', { recursive: true });
for (const [name, svg] of Object.entries(PEOPLE)) fs.writeFileSync(`public/art/${name}.svg`, svg);
console.log(Object.keys(PEOPLE).join(' '));
