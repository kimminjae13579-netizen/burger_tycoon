// 그림 모음 (개발용, 주소에 ?design): 게임에 들어가는 그림을 하나씩 따로 보여 준다. 게임과 같은 코드·CSS로 그린다.
import type { CSSProperties, ReactNode } from 'react';
import { ADS, DRINKS, MENUS, SIDES, UPGRADES } from './engine/config.ts';
import type { ItemId, MenuId, SideId } from './engine/config.ts';
import { ICON, itemName } from './plan.tsx';
import { Boss, Person, Walker } from './art.tsx';
import type { Who } from './art.tsx';

function Card({ name, note, w = 170, h = 130, children }: { name: string; note?: string; w?: number; h?: number; children?: ReactNode }) {
  return (
    <div className="sheetCard">
      <div className="sheetArt" style={{ width: w, height: h }}>{children ?? <span className="none">아직 없음</span>}</div>
      <b>{name}</b>
      {note && <span className="muted small">{note}</span>}
    </div>
  );
}
const at = (w: number, h: number): CSSProperties => ({ left: 0, top: 0, width: w, height: h });
const pill: CSSProperties = { position: 'relative', left: 0, top: 0, right: 'auto', bottom: 'auto', transform: 'none' };
const Tall = ({ who }: { who: Who }) => <div style={{ height: 120 }}><Person who={who} /></div>;
const Img = ({ src }: { src: string }) => <img src={`/docs/시안/${src}`} alt="" style={{ maxWidth: '100%', maxHeight: '100%' }} />;

function Table({ state, label, carry }: { state: string; label: string; carry?: boolean }) {
  const busy = ['wait', 'ready', 'eating'].includes(state);
  return (
    <Card name={label} w={170} h={90}>
      <div className={`table ${state}${carry ? ' target' : ''}`} style={{ left: 30, top: 10, width: 110, height: 70 }}>
        <span className="chair l" /><span className="chair r" /><span className="tno">1</span>
        {busy && <div style={{ position: 'absolute', left: -32, top: -4 }}><Walker who={{ customer: 1 }} small frame={state === 'eating' ? 13 : 12} /></div>}
        {state === 'dirty' && <><img className="crumbs" src="/art/trash.svg" alt="" /><span className="alert">!</span></>}
        {state === 'cleaning' && <img className="sparkle" src="/art/sparkle.svg" alt="" />}
      </div>
    </Card>
  );
}

const menus = Object.keys(MENUS) as MenuId[];
const sides = Object.keys(SIDES) as SideId[];
const unlock = (it: ItemId) => (it in MENUS ? MENUS[it as MenuId].unlock : SIDES[it as SideId].unlock);

export function Sheet() {
  return (
    <div className="sheet">
      <h1 className="jua">버거 타이쿤 그림 모음</h1>
      <p className="muted">지금 게임에 들어간 그림이에요. 메뉴는 Figma에서 만든 그림, 사람과 가게 물건은 코드로 그린 그림(tools/make-people.ts · make-shop.ts)이에요.</p>

      <h2 className="jua">1. 사람</h2>
      <div className="sheetGrid">
        {(['talk', 'report', 'cheer', 'think'] as const).map((p, i) => (
          <Card key={p} name={`사장님: ${['말하기', '보고서 들기', '환호', '생각하기'][i]}`} note={['아침 이야기·계획서', '보고서 (번 날)', '15일 끝', '수학 계획서·손해 본 날'][i]} w={150} h={150}><Boss size={140} pose={p} /></Card>
        ))}
        <Card name="나 (견습생)"><Tall who="me" /></Card>
        <Card name="요리사" note="주방"><Tall who="cook" /></Card>
        <Card name="일반 직원 (7일)" note="주방, 짧은 모자"><Tall who="staff" /></Card>
        <Card name="알바 (4일)" note="청소·계산대"><Tall who="alba" /></Card>
        {['학생', '직장인', '할머니', '어린이', '운동복 학생', '장바구니 든 엄마'].map((n, i) => <Card key={n} name={`손님: ${n}`}><Tall who={{ customer: i }} /></Card>)}
      </div>

      <h2 className="jua">1-2. 움직이는 사람</h2>
      <p className="muted">한 사람 그림 15칸: 앞 걷기 4칸 · 뒤 걷기 4칸 · 옆 걷기 4칸 (왼쪽은 뒤집음) · 앉기 · 먹기 2칸</p>
      <div className="sheetGrid">
        {(['me', 'alba', 'cook', 'staff', 'student', 'office', 'grandma', 'child', 'sporty', 'mom'] as const).map((n) => (
          <Card key={n} name={n} w={860} h={92}><img src={`/art/walk/${n}.svg`} alt="" style={{ height: 88 }} /></Card>
        ))}
      </div>

      <h2 className="jua">2. 메뉴</h2>
      <div className="sheetGrid">
        {[...menus, ...sides].map((it) => (
          <Card key={it} name={itemName(it)} note={`${unlock(it)}일${DRINKS.includes(it as SideId) ? ' · 음료' : ''} · 지금은 이모지`} h={90}>
            <span style={{ fontSize: 56 }}>{ICON[it]}</span>
          </Card>
        ))}
        <Card name="세트 (버거 + 음료)" note="손님 말풍선" h={90}><span className="ask" style={{ fontSize: 32 }}>{ICON.basic}{ICON.soda}</span></Card>
      </div>

      <h2 className="jua">3. 가게 물건</h2>
      <div className="sheetGrid">
        <Card name="벽과 차양" w={320} h={110}><div className="wall" style={{ position: 'absolute', inset: 0, height: 92 }}><div className="awning" /></div></Card>
        <Card name="바닥" w={220} h={110}><div className="floor" /></Card>
        <Card name="주방" note="그릴 · 튀김기 · 재료대 · 음료 기계 · 냉장고" w={480} h={140}><div className="kitchen" style={at(460, 130)} /></Card>
        <Card name="주방 앞 선반" note="음식이 칸마다 나옴, 그 앞에서 Space" w={480} h={60}><div className="shelf" style={at(460, 38)} />{[0, 1].map((k) => <div key={k} className="dish ready" style={{ left: 8 + k * 75, top: 0, width: 68, height: 38 }}>{ICON.basic}<b>{k + 3}</b></div>)}</Card>
        <Card name="계산대" w={320} h={60}><div className="counter" style={{ left: 10, top: 8, width: 300, height: 42 }}><span>계산대</span></div></Card>
        <Card name="재료 주문 📦" note="영업 중 재료 추가" w={140} h={90}><div className="store" style={{ left: 15, top: 10, width: 110, height: 70 }} /></Card>
        <Card name="문" w={120} h={40}><div className="floorDoor" style={{ left: 15, bottom: 0 }} /></Card>
        <Table state="clean" label="테이블: 빈 자리" />
        <Table state="wait" label="테이블: 버거 기다림" />
        <Table state="ready" carry label="테이블: 내가 버거 든 자리" />
        <Table state="eating" label="테이블: 먹는 중" />
        <Table state="dirty" label="테이블: 더러움" />
        <Table state="cleaning" label="테이블: 치우는 중" />
        <Card name="가게 앞 (첫 화면)" w={300} h={230}>
          <div className="shopFront" style={{ position: 'absolute', left: 20, top: 20, transform: 'scale(0.5)', transformOrigin: 'top left' }}>
            <div className="signboard" style={{ background: '#4FB3A9' }}>민트버거</div>
          </div>
        </Card>
        {(Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).map((u) => <Card key={u} name={`${UPGRADES[u].name} (${UPGRADES[u].unlock}일)`} note="가게 그림에 보일 모습" />)}
        {(Object.keys(ADS) as (keyof typeof ADS)[]).map((a) => <Card key={a} name={`${ADS[a].name} 광고 (${ADS[a].unlock}일)`} note="광고 그림" />)}
      </div>

      <h2 className="jua">4. 영업 화면의 정보 칸</h2>
      <div className="sheetGrid">
        <Card name="날짜" h={90}><div className="pill dayPill" style={pill}><small>DAY</small>3일차</div></Card>
        <Card name="시계" note="하루 지난 만큼 아래 빨간 줄이 참" h={110}><div className="clockBadge" style={{ ...pill, '--p': '45%' } as CSSProperties}><small>TIME</small>14:30</div></Card>
        <Card name="오늘 매출 + 멈춤" w={260} h={90}><div className="pill salesPill" style={pill}><div><small>오늘 매출</small>168,000원</div><button className="sq">❚❚</button></div></Card>
        <Card name="매출 튀어오름" h={70}><div className="pop" style={{ position: 'relative', right: 0, top: 0, animation: 'none' }}>+4,000원</div></Card>
        <Card name="알림 도장" w={280} h={70}><div className="pill banner" style={pill}>추가 재료가 도착했어요</div></Card>
        <Card name="남은 재료" w={420} h={70}><div className="pill stockPill" style={pill}>
          <div className="row">{ICON.basic} <span className="meter"><i style={{ width: '60%' }} /></span> 30</div>
          <div className="row">{ICON.soda} <span className="meter"><i style={{ width: '30%' }} /></span> 9</div>
        </div></Card>
        <Card name="Space 표시 + 든 버거" w={220} h={120}>
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 30 }}>
            <span className="prompt"><b>Space</b> 가져다주기</span><span className="carry">{ICON.basic} 3번</span>
          </div>
        </Card>
        <Card name="손님 기다림 막대" h={120}><div className="spot" style={{ position: 'relative', transform: 'none' }}><span className="ask">{ICON.basic}</span><Person who={{ customer: 3 }} small /><span className="wait"><i style={{ width: '60%' }} /></span></div></Card>
        <Card name="영업 끝!" w={360} h={120}><div className="endText">영업 끝!</div></Card>
      </div>

      <h2 className="jua">5. 버튼</h2>
      <div className="sheetGrid">
        <Card name="영수증 빨강" note="제출·내기·시작" w={220} h={100}><button className="btn">수학 계획서 내기</button></Card>
        <Card name="영수증 초록" note="다음 날로·영업 마치기" w={220} h={100}><button className="btn teal">다음 날로 →</button></Card>
        <Card name="영수증 베이지" note="이전·취소·다시하기" w={220} h={100}><button className="btn sub">← 이전</button></Card>
        <Card name="아주 큰 영수증" note="첫 화면" w={300} h={120}><button className="btn huge">오늘 영업 시작</button></Card>
        <Card name="상자 −/+" w={170} h={100}><div className="stepper"><button className="sq">−</button><span className="jua big">4,000원</span><button className="sq">+</button></div></Card>
        <Card name="상자 스위치" note="꺼짐 · 켜짐" w={170} h={100}><div className="row"><button className="toggle" /><button className="toggle on" /></div></Card>
        <Card name="상자 보기" note="보기 · 고른 것" w={260} h={100}><div className="row"><button className="chip">전단지</button><button className="chip picked">온라인</button></div></Card>
        <Card name="작은 상자 버튼" note="보고서 다시 풀기" w={200} h={100}><button className="mini">다시 풀어 보기</button></Card>
      </div>

      <h2 className="jua">6. 예전 Canva 시안 (참고, 작은 미리보기)</h2>
      <div className="sheetGrid">
        {['D_아이소메트릭.png', 'D1_영업화면.png', 'D2_캐릭터.png', 'D3_메뉴.png', 'D4_업그레이드.png', 'A_파스텔플랫.png', 'B_손그림동화.png', 'C_동물가게.png'].map((f) => (
          <Card key={f} name={f.replace('.png', '')} w={240} h={140}><Img src={f} /></Card>
        ))}
      </div>
    </div>
  );
}
