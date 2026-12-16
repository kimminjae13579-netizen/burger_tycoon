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
  waveA: { L: ARM.down.L, R: [[161, 146], [190, 136], [188, 102]] }, // 첫 화면 손 흔들기 2칸
  waveB: { L: ARM.down.L, R: [[161, 146], [190, 136], [206, 108]] },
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

// ================= 움직이는 사람: 앞·뒤·옆 걷기, 앉기, 먹기 =================
// 한 사람 = 그림 15칸을 가로로 이은 한 장 (public/art/walk/<이름>.svg). 칸 순서는 WALK_FRAMES (src/art.tsx 와 같게)
// 걷기는 [서기, 걷기1, 서기, 걷기2] 4칸을 차례로 보여 준다. 옆모습은 오른쪽을 보고, 왼쪽으로 갈 때는 화면에서 뒤집는다.
type Spec = {
  hair: string; bangs: keyof typeof BANGS; shirt: string; sleeve?: string; short?: boolean;
  legs: 'pants' | 'bare'; legColor?: string; shoe: string; skirt?: string; shorts?: string;
  over?: string; behindBody?: string; behindHead?: string; // 앞모습
  back?: string; backBehind?: string; backHead?: string; // 뒷모습: 몸 위 / 머리 뒤 / 머리 위
  sideTorso?: string; sideOver?: string; sideBehind?: string; sideHeadBehind?: string; // 옆모습
  hat?: { front: string; back: string; side: string };
  glasses?: boolean; mouth?: keyof typeof MOUTH; prop?: string; propHand?: 'L' | 'R';
};
export const WALK_FRAMES = ['front', 'front_w1', 'front', 'front_w2', 'back', 'back_w1', 'back', 'back_w2', 'side', 'side_w1', 'side', 'side_w2', 'sit', 'eat1', 'eat2'];

const limb = (pts: Pt[], s: Spec) => {
  const cloth = s.sleeve ?? s.shirt;
  if (!s.short) return arm(pts, cloth);
  const [a, b] = pts;
  const m: Pt = [a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45];
  return arm(pts, SKIN) + `<path d="M${a.join(' ')} L${m.join(' ')}" stroke="${LINE}" stroke-width="24" stroke-linecap="round"/><path d="M${a.join(' ')} L${m.join(' ')}" stroke="${cloth}" stroke-width="17" stroke-linecap="round"/>`;
};
const rot = (deg: number, cx: number, cy: number, body: string) => (deg ? `<g transform="rotate(${deg} ${cx} ${cy})">${body}</g>` : body);

// 앞·뒤 다리 (한 쪽씩, 걸을 때 번갈아 든다)
const shoeL = (c: string) => `<path d="M103 219C108 218 114 218 122 219L125 230C124 233 122 234 119 234H96C93 233 92 231 94 227C96 224 99 221 103 219Z" fill="${c}" ${o()}/>`;
const shoeR = (c: string) => `<path d="M138 219C145 218 151 218 156 220C163 223 166 226 166 230C166 233 164 234 161 234H140C137 233 135 231 136 228L138 219Z" fill="${c}" ${o()}/>`;
const legFB = (s: Spec, left: boolean) => (s.legs === 'pants'
  ? `<path d="${left ? 'M101 184L125 186L123 224L103 224Z' : 'M134 186L157 184L156 224L137 224Z'}" fill="${s.legColor}" ${o()}/>`
  : `<path d="${left ? 'M104 187L123 188L122 218C116 223 110 222 104 217V187Z' : 'M136 188L154 187L155 217C150 222 144 222 138 218L136 188Z'}" fill="${SKIN}" ${o()}/>
<path d="${left ? 'M103 210H123V223L103 224V210Z' : 'M137 210H155L158 223L138 224L137 210Z'}" fill="#FFFFFF" ${o()}/>`) + (left ? shoeL(s.shoe) : shoeR(s.shoe));
const lowerFB = (s: Spec) => (s.skirt ? `<path d="M100 184L157 184L168 216C142 223 115 223 89 216Z" fill="${s.skirt}" ${o()}/>` : '')
  + (s.shorts ? `<path d="M99 182L158 182L160 202L131 204L129 196L127 204L97 202Z" fill="${s.shorts}" ${o()}/>` : '');
const legsFB = (s: Spec, ph: number) => `<g transform="translate(0 ${ph > 0 ? -6 : 0})">${legFB(s, true)}</g><g transform="translate(0 ${ph < 0 ? -6 : 0})">${legFB(s, false)}</g>${lowerFB(s)}`;
const ARM_L: Pt[] = [[95, 146], [84, 168], [82, 186]], ARM_R: Pt[] = [[161, 146], [172, 168], [174, 186]];

// 머리
const headFront = (s: Spec) => `<path d="${HAIR_BACK}" fill="${s.hair}" ${o()}/>${EARS}${FACE}
<path d="${BANGS[s.bangs]}" fill="${s.hair}" ${o()}/>${eyes(s.glasses)}${MOUTH[s.mouth ?? 'smile']}${s.hat?.front ?? ''}`;
const headBack = (s: Spec) => `${EARS}<path d="M80 96C76 68 94 46 129 45C164 46 182 68 178 96L177 116C171 132 152 141 129 141C106 141 87 132 81 116Z" fill="${s.hair}" ${o()}/>
<path d="M104 128C112 134 120 136 129 136C138 136 146 134 154 128" stroke="#00000022" stroke-width="4" stroke-linecap="round"/>${s.backHead ?? ''}${s.hat?.back ?? ''}`;
const headSide = (s: Spec, mouth: 'smile' | 'open' | 'chew') => `${s.sideHeadBehind ?? ''}
<path d="M98 76C108 58 146 52 166 70C175 79 178 90 177 100L183 108C185 111 183 114 179 114L177 117C173 131 157 141 135 141C113 141 98 129 96 110Z" fill="${SKIN}" ${o()}/>
<path d="M100 114C108 128 120 135 136 135C152 135 166 129 175 118C170 133 155 140 135 140C115 140 103 130 100 114Z" fill="${SKIN_SH}"/>
<path d="M82 104C76 72 96 46 128 44C152 43 168 54 174 70C162 64 148 64 138 69C131 73 127 84 126 98L120 116C108 122 94 120 86 114Z" fill="${s.hair}" ${o()}/>
<path d="M124 66C138 52 160 52 173 64C178 70 179 78 177 86L171 79L167 89L161 78L155 88L150 77L143 85L140 74C134 80 128 84 124 84Z" fill="${s.hair}" ${o()}/>
<ellipse cx="121" cy="104" rx="8" ry="10" fill="${SKIN}" ${o(3.5)}/>
<ellipse cx="158" cy="101" rx="3.5" ry="4.5" fill="${LINE}"/><ellipse cx="156" cy="114" rx="8" ry="5.5" fill="${BLUSH}"/>
${s.glasses ? `<circle cx="158" cy="101" r="10" ${o(3)} fill="#FFFFFF" fill-opacity="0.25"/><path d="M148 99L127 98" ${o(3)}/>` : ''}
${mouth === 'smile' ? `<path d="M165 121C168 124 172 124 175 121" ${o(3)}/>` : mouth === 'open' ? `<path d="M164 119C165 127 173 128 176 119Z" fill="#E07A6E" ${o(3)}/>` : `<path d="M166 122H175" ${o(3)}/>`}
${s.hat?.side ?? ''}`;

// 옆모습 몸·다리
const SIDE_TORSO = 'M114 127C107 130 104 138 104 150L106 188C120 192 140 192 154 188L154 150C154 138 150 130 143 127Z';
const SIDE_NECK = `<path d="M120 120V134C126 138 134 138 140 134V120Z" fill="${SKIN}" ${o()}/>`;
const sideShoe = (x: number, c: string) => `<path d="M${x - 11} 219H${x + 6}C${x + 16} 219 ${x + 23} 224 ${x + 23} 229C${x + 23} 233 ${x + 21} 234 ${x + 18} 234H${x - 9}C${x - 12} 234 ${x - 13} 232 ${x - 12} 228Z" fill="${c}" ${o()}/>`;
const sideLeg = (s: Spec, x: number) => (s.legs === 'pants'
  ? `<path d="M${x - 10} 184H${x + 10}V224H${x - 10}Z" fill="${s.legColor}" ${o()}/>`
  : `<path d="M${x - 9} 186H${x + 9}V222H${x - 9}Z" fill="${SKIN}" ${o()}/><path d="M${x - 9} 211H${x + 9}V223H${x - 9}Z" fill="#FFFFFF" ${o()}/>`) + sideShoe(x, s.shoe);
const lowerSide = (s: Spec) => (s.skirt ? `<path d="M106 184H154L164 214C144 220 118 220 100 214Z" fill="${s.skirt}" ${o()}/>` : '')
  + (s.shorts ? `<path d="M106 182H154L156 204H104Z" fill="${s.shorts}" ${o()}/>` : '');
const sitLeg = (s: Spec, dx: number) => `<path d="M${112 + dx} 180H${164 + dx}C${170 + dx} 180 ${173 + dx} 184 ${173 + dx} 190V224H${153 + dx}V202H${112 + dx}Z" fill="${s.legs === 'pants' ? s.legColor : SKIN}" ${o()}/>`
  + (s.legs === 'bare' ? `<path d="M${153 + dx} 211H${173 + dx}V223H${153 + dx}Z" fill="#FFFFFF" ${o()}/>` : '') + sideShoe(164 + dx, s.shoe);
const lowerSit = (s: Spec) => (s.skirt ? `<path d="M106 178H168L172 205H104Z" fill="${s.skirt}" ${o()}/>` : '')
  + (s.shorts ? `<path d="M108 180H164L166 200H106Z" fill="${s.shorts}" ${o()}/>` : '');
const BURGER = (x: number, y: number) => `<g transform="translate(${x} ${y})">
<path d="M-13 -1C-13 -12 13 -12 13 -1Z" fill="#E9A23B" ${o(3)}/><path d="M-14 -1H14V3H-14Z" fill="#7DB547" ${o(2.5)}/>
<path d="M-13 3H13V8H-13Z" fill="#7A4A2E" ${o(2.5)}/><path d="M-13 8H13C13 13 -13 13 -13 8Z" fill="#E9A23B" ${o(3)}/></g>`;
const shadow = (rx = 54) => `<ellipse cx="129" cy="234" rx="${rx}" ry="7" fill="#EAE3D6"/>`;

function walkFrames(s: Spec): Record<string, string> {
  const out: Record<string, string> = {};
  const sideArm: Pt[] = [[134, 146], [135, 168], [137, 186]];
  const propL = s.propHand === 'L', prop = s.prop ?? '';
  for (const [n, ph] of [['front', 0], ['front_w1', 1], ['front_w2', -1]] as const) {
    out[n] = `${shadow()}${s.behindBody ?? ''}${legsFB(s, ph)}
${rot(ph * 10, 95, 146, limb(ARM_L, s))}${rot(-ph * 10, 161, 146, limb(ARM_R, s))}
<path d="${SHIRT}" fill="${s.shirt}" ${o()}/>${NECK}${s.over ?? ''}${s.behindHead ?? ''}${headFront(s)}
${propL ? rot(ph * 10, 95, 146, prop) : rot(-ph * 10, 161, 146, prop)}`;
  }
  for (const [n, ph] of [['back', 0], ['back_w1', 1], ['back_w2', -1]] as const) {
    out[n] = `${shadow()}${legsFB(s, ph)}
${rot(-ph * 10, 95, 146, limb(ARM_L, s))}${rot(ph * 10, 161, 146, limb(ARM_R, s))}
<path d="${SHIRT}" fill="${s.shirt}" ${o()}/>${s.back ?? ''}${s.backBehind ?? ''}${headBack(s)}`;
  }
  for (const [n, ph] of [['side', 0], ['side_w1', 1], ['side_w2', -1]] as const) {
    out[n] = `${shadow()}${s.sideBehind ?? ''}
${rot(-ph * 26, 129, 188, sideLeg(s, 129))}${rot(-ph * 24, 128, 146, limb(sideArm.map(([x, y]) => [x - 6, y]) as Pt[], s))}
${rot(ph * 26, 129, 188, sideLeg(s, 129))}${lowerSide(s)}
<path d="${SIDE_TORSO}" fill="${s.sideTorso ?? s.shirt}" ${o()}/>${SIDE_NECK}${s.sideOver ?? ''}${headSide(s, s.mouth === 'open' ? 'open' : 'smile')}
${rot(ph * 24, 134, 146, limb(sideArm, s))}`;
  }
  const sit = (armPts: Pt[], mouth: 'smile' | 'open' | 'chew', food = '') => `${shadow(46)}${s.sideBehind ?? ''}
${sitLeg(s, -6)}${sitLeg(s, 0)}${lowerSit(s)}
<path d="${SIDE_TORSO}" fill="${s.sideTorso ?? s.shirt}" ${o()}/>${SIDE_NECK}${s.sideOver ?? ''}${headSide(s, mouth)}
${limb(armPts, s)}${food}`;
  out.sit = sit([[134, 146], [142, 170], [164, 172]], 'smile');
  out.eat1 = sit([[134, 146], [152, 164], [166, 132]], 'open', BURGER(176, 124));
  out.eat2 = sit([[134, 146], [150, 166], [164, 140]], 'chew', BURGER(173, 134));
  return out;
}
const one = (body: string) => `<svg width="172" height="242" viewBox="43 4 172 242" fill="none" xmlns="http://www.w3.org/2000/svg">\n${body}</svg>\n`;
const sheet = (f: Record<string, string>) => `<svg width="${172 * WALK_FRAMES.length}" height="242" viewBox="0 0 ${172 * WALK_FRAMES.length} 242" fill="none" xmlns="http://www.w3.org/2000/svg">
${WALK_FRAMES.map((n, k) => `<svg x="${k * 172}" y="0" width="172" height="242" viewBox="43 4 172 242">${f[n]}</svg>`).join('\n')}</svg>\n`;

// 뒷모습·옆모습에 쓰는 옷 조각
const apronBack = (c: string) => `<path d="M104 132L152 182M152 132L104 182" stroke="${LINE}" stroke-width="10" stroke-linecap="round"/><path d="M104 132L152 182M152 132L104 182" stroke="${c}" stroke-width="5" stroke-linecap="round"/>
<path d="M100 172H156V182H100Z" fill="${c}" ${o(3)}/><path d="M128 177C118 168 112 172 114 179C116 186 124 182 128 177C132 182 140 186 142 179C144 172 138 168 128 177Z" fill="${c}" ${o(3)}/>`;
const apronSide = (c: string) => `<path d="M140 132L152 136L157 196C150 199 144 199 138 198Z" fill="${c}" ${o()}/><path d="M106 172H150" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/><path d="M106 172H150" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
const coatBack = (c: string) => `<path d="${SHIRT}" fill="${c}" ${o()}/><path d="M128 142V188" ${o(3)}/>`;
const collarSide = (c = '#FFFFFF') => `<path d="M141 128L153 136L146 144Z" fill="${c}" ${o(3)}/>`;
const scarfSide = (c: string) => `<path d="M136 127L152 133L147 143L135 136Z" fill="${c}" ${o(3)}/>`;
const toque = (tall: boolean) => ({ front: TOQUE(tall), back: TOQUE(tall), side: TOQUE(tall) });

const ME_RED = '#D9534A';
const WALKERS: Record<string, Spec> = {
  me: {
    hair: BROWN, bangs: 'boy', shirt: '#FFFFFF', short: true, legs: 'bare', shoe: SHOE,
    over: APRON(ME_RED, '#F2A79E'), back: apronBack(ME_RED), sideOver: apronSide(ME_RED),
    hat: {
      front: CAP('#F5D16D', '#E5B64F'),
      back: `<path d="M86 66C84 42 100 27 129 26C158 27 174 42 172 66C144 58 114 58 86 66Z" fill="#F5D16D" ${o()}/><path d="M118 60C122 52 136 52 140 60" ${o(3)}/>`,
      side: `<path d="M86 70C84 44 102 28 128 27C154 27 170 42 172 64C146 60 112 62 86 70Z" fill="#F5D16D" ${o()}/><path d="M164 60C178 58 192 61 199 67C197 72 186 73 172 70C167 69 163 66 164 60Z" fill="#E5B64F" ${o()}/>`,
    },
  },
  alba: {
    hair: DARK, bangs: 'girl', shirt: '#FFF4E0', legs: 'bare', shoe: SHOE, prop: CLOTH,
    over: APRON('#F28C7C', '#F6B9AE'), behindHead: PONYTAIL(DARK), back: apronBack('#F28C7C'), sideOver: apronSide('#F28C7C'),
    backHead: `<path d="M118 112C112 130 116 152 129 160C142 152 146 130 140 112Z" fill="${DARK}" ${o()}/><path d="M121 116H137" stroke="#F28C7C" stroke-width="6" stroke-linecap="round"/>`,
    sideHeadBehind: `<path d="M92 74C70 72 60 96 66 118C70 130 80 132 84 124C80 108 84 94 96 86Z" fill="${DARK}" ${o()}/>`,
  },
  // 본점 매니저: 머스터드 조끼·콧수염·높은 요리사 모자 (콧수염은 얼굴 위에 그려지도록 모자 조각에 함께 넣음)
  boss: {
    hair: '#6B4A35', bangs: 'short', shirt: '#FFFFFF', legs: 'pants', legColor: '#7A5A44', shoe: SHOE, mouth: 'open',
    over: VEST('#F2C14E'), back: coatBack('#F2C14E'), sideOver: `<path d="M138 132L152 136L156 190C149 192 143 192 136 191Z" fill="#F2C14E" ${o()}/>`,
    hat: { front: MUSTACHE + TOQUE(true), back: TOQUE(true), side: `<path d="M156 116C160 110 168 110 173 115C168 119 161 119 156 116Z" fill="#7A5A44" ${o(3)}/>` + TOQUE(true) },
  },
  cook: { hair: BROWN, bangs: 'short', shirt: '#FFFFFF', legs: 'pants', legColor: '#5B4636', shoe: SHOE, over: CHEF_JACKET('#F28C7C'), sideOver: scarfSide('#F28C7C'), hat: toque(true) },
  staff: { hair: DARK, bangs: 'boy', shirt: '#FFFFFF', legs: 'pants', legColor: '#5B4636', shoe: SHOE, over: CHEF_JACKET('#4FB3A9'), sideOver: scarfSide('#4FB3A9'), hat: toque(false) },
  student: {
    hair: DARK, bangs: 'neat', shirt: '#FFFFFF', sleeve: '#3D4A6B', legs: 'pants', legColor: '#3D4A6B', shoe: SHOE,
    behindBody: BACKPACK('#F2C14E'), over: BLAZER('#3D4A6B', '#F28C7C') + STRAPS('#E0AE3C'),
    back: `<rect x="94" y="130" width="70" height="58" rx="15" fill="#F2C14E" ${o()}/><rect x="108" y="154" width="42" height="24" rx="7" fill="#E0AE3C" ${o(3)}/><path d="M108 162H150" ${o(2.5)}/>`,
    sideTorso: '#3D4A6B', sideBehind: `<rect x="86" y="132" width="26" height="54" rx="9" fill="#F2C14E" ${o()}/>`,
    sideOver: collarSide() + `<path d="M112 130L110 180" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/><path d="M112 130L110 180" stroke="#E0AE3C" stroke-width="4" stroke-linecap="round"/>`,
  },
  office: {
    hair: '#4A3A32', bangs: 'neat', shirt: '#FFFFFF', sleeve: '#8A8F99', legs: 'pants', legColor: '#6E737C', shoe: '#4A3A32',
    over: BLAZER('#8A8F99', '#4FB3A9'), prop: BRIEFCASE, back: coatBack('#8A8F99'), sideTorso: '#8A8F99', sideOver: collarSide(),
  },
  grandma: {
    hair: GRAY, bangs: 'girl', shirt: '#FFF4E0', sleeve: '#B9A3D9', legs: 'bare', shoe: SHOE, skirt: '#E8DCC8',
    over: CARDIGAN('#B9A3D9'), behindHead: BUN(GRAY), glasses: true, prop: CANE, back: coatBack('#B9A3D9'),
    backHead: `<circle cx="129" cy="56" r="17" fill="${GRAY}" ${o()}/>`, sideTorso: '#B9A3D9', sideOver: collarSide('#FFF4E0'),
    sideHeadBehind: `<circle cx="94" cy="56" r="16" fill="${GRAY}" ${o()}/>`,
  },
  child: {
    hair: '#6B4A35', bangs: 'girl', shirt: '#F2C14E', legs: 'bare', shoe: '#F28C7C', shorts: '#F28C7C', mouth: 'open',
    behindHead: PIGTAILS('#6B4A35'), backBehind: PIGTAILS('#6B4A35'), sideHeadBehind: `<circle cx="88" cy="90" r="15" fill="#6B4A35" ${o()}/>`,
  },
  sporty: {
    hair: DARK, bangs: 'boy', shirt: '#4FB3A9', legs: 'pants', legColor: '#4FB3A9', shoe: '#FFFFFF', over: STRIPES, mouth: 'open',
    sideOver: `<path d="M112 150L113 186" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`,
    hat: { front: BAND('#F28C7C'), back: BAND('#F28C7C'), side: `<path d="M84 74C112 62 150 60 177 70L177 81C150 71 112 73 84 85Z" fill="#F28C7C" ${o(3)}/>` },
  },
  mom: {
    hair: '#8A5A3C', bangs: 'girl', shirt: '#FFF4E0', sleeve: '#F28C7C', legs: 'bare', shoe: SHOE, skirt: '#C9B8A5',
    behindBody: LONG('#8A5A3C'), over: CARDIGAN('#F28C7C'), prop: BAG, propHand: 'L', back: coatBack('#F28C7C'),
    backHead: `<path d="M84 108C80 136 84 158 94 166H164C174 158 178 136 174 108Z" fill="#8A5A3C" ${o()}/>`,
    sideTorso: '#F28C7C', sideOver: `<path d="M84 104C78 132 84 156 98 166H118L122 112Z" fill="#8A5A3C" ${o()}/>` + collarSide('#FFF4E0'),
  },
};

// 첫 화면에서 손 흔드는 2칸 (public/art/hello/<이름>.svg, 가로로 이은 한 장)
const HELLO: Record<string, string[]> = { boss: [boss('waveA', 'open'), boss('waveB', 'open')] };
fs.mkdirSync('public/art/walk', { recursive: true });
fs.mkdirSync('public/art/hello', { recursive: true });
for (const [name, svg] of Object.entries(PEOPLE)) fs.writeFileSync(`public/art/${name}.svg`, svg);
for (const [name, spec] of Object.entries(WALKERS)) {
  const f = walkFrames(spec);
  fs.writeFileSync(`public/art/walk/${name}.svg`, sheet(f));
  if (name === 'me') fs.writeFileSync('public/art/me.svg', one(f.front)); // 정면 한 장도 같은 그림으로 (예전 Figma 그림 대신)
  if (name === 'me') HELLO.me = (['waveA', 'waveB'] as const).map((w) => one(f.front.replace(rot(0, 161, 146, limb(ARM_R, spec)), limb(POSE[w].R, spec))));
}
for (const [name, fr] of Object.entries(HELLO)) fs.writeFileSync(`public/art/hello/${name}.svg`, `<svg width="344" height="242" viewBox="0 0 344 242" fill="none" xmlns="http://www.w3.org/2000/svg">
${fr.map((s, k) => s.replace('<svg width="172"', `<svg x="${k * 172}" width="172"`)).join('')}</svg>
`);
console.log(Object.keys(PEOPLE).join(' '), '| hello:', Object.keys(HELLO).join(' '), '| walk:', Object.keys(WALKERS).join(' '));
