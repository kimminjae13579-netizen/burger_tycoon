// 그림 모음 (개발용, 주소에 ?design): 게임에 들어가는 그림을 하나씩 따로 보여 준다. 게임과 같은 코드·CSS로 그린다.
import type { CSSProperties, ReactNode } from 'react';
import { ADS, DRINKS, MENUS, SIDES, UPGRADES } from './engine/config.ts';
import type { ItemId, MenuId, SideId } from './engine/config.ts';
import { ICON, itemName } from './plan.tsx';
import { Chibi } from './play.tsx';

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
const Big = ({ children }: { children: ReactNode }) => <div style={{ transform: 'scale(1.8) translateY(8px)' }}>{children}</div>;
const Img = ({ src }: { src: string }) => <img src={`/docs/시안/${src}`} alt="" style={{ maxWidth: '100%', maxHeight: '100%' }} />;

function Table({ state, label, carry }: { state: string; label: string; carry?: boolean }) {
  const busy = ['wait', 'ready', 'eating'].includes(state);
  return (
    <Card name={label} w={170} h={90}>
      <div className={`table ${state}${carry ? ' target' : ''}`} style={{ left: 30, top: 10, width: 110, height: 70 }}>
        <span className="chair l" /><span className="chair r" /><span className="tno">1</span>
        {busy && <div className="seated"><Chibi n={7} small />{state === 'eating' ? <span className="plate">🍔</span> : <span className="ask">⏳</span>}</div>}
        {state === 'dirty' && <><span className="crumbs">🍟🥤</span><span className="alert">!</span></>}
        {state === 'cleaning' && <span className="sparkle">✨</span>}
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
      <p className="muted">지금 게임에 들어간 그림이에요. 사람·가구는 CSS로 그린 임시 그림, 메뉴는 이모지예요. 9-6에서 진짜 그림으로 바꿔요.</p>

      <h2 className="jua">1. 사람</h2>
      <div className="sheetGrid">
        <Card name="사장님" note="아침 이야기·계획서·보고서 (임시 그림)" w={170} h={170}><div className="boss" style={{ width: 150, height: 150 }} /></Card>
        <Card name="사장님 시안" note="Canva 시안 (작은 미리보기)" w={220} h={170}><Img src="D5_사장님.png" /></Card>
        <Card name="나 (견습생)" note="틸 옷 + 노란 모자"><Big><Chibi n={3} shirt="#4FB3A9" hat="cap" /></Big></Card>
        <Card name="요리사" note="주방에서 버거 만듦"><Big><Chibi n={40} hat="chef" shirt="#fff" /></Big></Card>
        <Card name="일반 직원 (7일)" note="지금은 요리사와 같은 모습"><Big><Chibi n={41} hat="chef" shirt="#fff" /></Big></Card>
        <Card name="알바 (5일)" note="코랄 옷, 청소·계산대"><Big><Chibi n={90} shirt="#F28C7C" hair="#5B4636" /></Big></Card>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Card key={i} name={`손님 ${i + 1}`} note={i === 0 ? '얼굴·머리·옷 색만 다름' : undefined}><Big><Chibi n={i * 11 + 2} /></Big></Card>
        ))}
        {['학생', '직장인', '할머니', '어린이', '운동복 학생', '장바구니 든 엄마'].map((n) => <Card key={n} name={`손님: ${n}`} note="설계에만 있음" />)}
      </div>

      <h2 className="jua">2. 메뉴</h2>
      <div className="sheetGrid">
        {[...menus, ...sides].map((it) => (
          <Card key={it} name={itemName(it)} note={`${unlock(it)}일${DRINKS.includes(it as SideId) ? ' · 음료' : ''} · 지금은 이모지`} h={90}>
            <span style={{ fontSize: 56 }}>{ICON[it]}</span>
          </Card>
        ))}
        <Card name="세트 (버거 + 음료)" note="손님 말풍선" h={90}><span className="ask" style={{ fontSize: 32 }}>🍔🥤</span></Card>
      </div>

      <h2 className="jua">3. 가게 물건</h2>
      <div className="sheetGrid">
        <Card name="벽과 차양" w={320} h={110}><div className="wall" style={{ position: 'absolute', inset: 0, height: 92 }}><div className="awning" /></div></Card>
        <Card name="바닥" w={220} h={110}><div className="floor" /></Card>
        <Card name="주방 (그릴)" w={420} h={110}><div className="kitchen" style={at(400, 96)}><div className="grill" /></div></Card>
        <Card name="주방 창구 (버거 나옴)" w={140} h={50}><div className="pass ready" style={{ left: 10, top: 10, width: 114, height: 26 }}>🍔🍔</div></Card>
        <Card name="계산대" w={320} h={60}><div className="counter" style={{ left: 10, top: 8, width: 300, height: 42 }}><span>계산대</span></div></Card>
        <Card name="재료 주문 📦" note="영업 중 재료 추가" w={140} h={90}><div className="store" style={{ left: 15, top: 10, width: 110, height: 70 }}>📦📞</div></Card>
        <Card name="문" w={120} h={40}><div className="floorDoor" style={{ left: 15, bottom: 0 }} /></Card>
        <Table state="clean" label="테이블: 빈 자리" />
        <Table state="wait" label="테이블: 버거 기다림" />
        <Table state="ready" carry label="테이블: 내가 버거 든 자리" />
        <Table state="eating" label="테이블: 먹는 중" />
        <Table state="dirty" label="테이블: 더러움" />
        <Table state="cleaning" label="테이블: 치우는 중" />
        <Card name="가게 앞 (첫 화면)" w={300} h={230}>
          <div className="shopFront" style={{ position: 'absolute', left: 20, top: 20, transform: 'scale(0.5)', transformOrigin: 'top left' }}>
            <div className="signboard" style={{ background: '#4FB3A9' }}>민트버거</div><div className="door">🍔</div>
          </div>
        </Card>
        {(Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).map((u) => <Card key={u} name={`${UPGRADES[u].name} (${UPGRADES[u].unlock}일)`} note="가게 그림에 보일 모습" />)}
        {(Object.keys(ADS) as (keyof typeof ADS)[]).map((a) => <Card key={a} name={`${ADS[a].name} 광고 (${ADS[a].unlock}일)`} note="광고 그림" />)}
      </div>

      <h2 className="jua">4. 영업 화면의 정보 칸</h2>
      <div className="sheetGrid">
        <Card name="날짜" h={70}><div className="pill dayPill" style={pill}>3일차</div></Card>
        <Card name="시계" note="하루 지난 만큼 테두리가 참" h={110}><div className="clockBadge" style={{ ...pill, '--p': '45%' } as CSSProperties}><span>14:30</span></div></Card>
        <Card name="오늘 매출 + 멈춤" w={260} h={70}><div className="pill salesPill" style={pill}><span className="coin" />168,000원<button className="sq">❚❚</button></div></Card>
        <Card name="매출 튀어오름" h={70}><div className="pop" style={{ position: 'relative', right: 0, top: 0, animation: 'none' }}>+4,000원</div></Card>
        <Card name="알림" w={280} h={70}><div className="pill banner" style={pill}>추가 재료가 도착했어요</div></Card>
        <Card name="남은 재료" w={420} h={70}><div className="pill stockPill" style={pill}>
          <div className="row">🍔 <span className="meter"><i style={{ width: '60%' }} /></span> 30</div>
          <div className="row">🥤 <span className="meter"><i style={{ width: '30%' }} /></span> 9</div>
        </div></Card>
        <Card name="Space 표시 + 든 버거" w={220} h={120}>
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 30 }}>
            <span className="prompt"><b>Space</b> 가져다주기</span><span className="carry">🍔 3번</span>
          </div>
        </Card>
        <Card name="손님 기다림 막대" h={120}><div className="spot" style={{ position: 'relative', transform: 'none' }}><span className="ask">🍔</span><Chibi n={9} small /><span className="wait"><i style={{ width: '60%' }} /></span></div></Card>
        <Card name="영업 끝!" w={360} h={120}><div className="endText">영업 끝!</div></Card>
      </div>

      <h2 className="jua">5. 예전 Canva 시안 (참고, 작은 미리보기)</h2>
      <div className="sheetGrid">
        {['D_아이소메트릭.png', 'D1_영업화면.png', 'D2_캐릭터.png', 'D3_메뉴.png', 'D4_업그레이드.png', 'A_파스텔플랫.png', 'B_손그림동화.png', 'C_동물가게.png'].map((f) => (
          <Card key={f} name={f.replace('.png', '')} w={240} h={140}><Img src={f} /></Card>
        ))}
      </div>
    </div>
  );
}
