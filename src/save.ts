// 시제품 저장: 브라우저 안(localStorage). 모양은 docs/DB구조.md 의 students 한 줄 + days 줄 목록과 같다.
import { START_CASH, TABLES } from './engine/config.ts';
import type { UpgradeId } from './engine/config.ts';
import type { Action, DayResult, Plan } from './engine/day.ts';

export type Stage = 'math' | 'plan' | 'play' | 'report'; // 하루 순서: 영업 계획서 → 영업 준비 → 영업 → 보고서
export type Student = {
  shop_name: string; sign_color: string;
  day: number; stage: Stage; cash: number; owned: UpgradeId[]; retries: number;
  tables?: number; // 가진 테이블 (없으면 처음 수)
};
export type Ans = (number | null)[];
export type DayRow = {
  day: number; active: boolean; plan: Plan; // 영업 준비를 내기 전(수학만 낸 때)에는 planned가 없다
  planned?: boolean;
  math_answers?: Ans[]; math_result?: (boolean | null)[]; // null: 채점하지 않는 문항
  math_tries?: number[]; // 문항마다 틀린 횟수 (지원금 계산). 없으면 지원금이 생기기 전 기록
  actions?: Action[];
  result?: DayResult; profit?: number; cash_after?: number;
  filled?: boolean; // 기록이 없어져 보통 성적으로 채운 날 (순위표에 보내지 않는다)
};
export type Run = { cash: number; days: DayRow[] }; // 15일을 마친 지난 회차 (보기만 한다)
export type Save = { student: Student; days: DayRow[]; history?: Run[]; rescued?: boolean; rev?: number }; // rev: 저장할 때마다 1씩 커진다 (기기와 서버 중 새것 고르기)

// 키 이름을 바꾸면 저장된 기록을 못 읽는다.
const KEY = 'burger_tycoon_save_v1';

export const SHOP_NAME = '버거 한입'; // 가게 이름과 간판 색은 모두 같게 (2026-12-17 결정)
export const SIGN_COLOR = '#E04B3F';
export function load(): Save | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  const s = JSON.parse(raw) as Save;
  s.student.shop_name = SHOP_NAME;
  s.student.sign_color = SIGN_COLOR;
  return s;
}
export function clearSave() {
  localStorage.removeItem(KEY);
}
// 이 기록의 주인 (학생 계정 id 또는 'guest'). 다른 계정으로 로그인하면 앞 학생 기록은 따로 보관하고, 그 학생이 다시 로그인하면 돌려준다.
const OWNER_KEY = 'burger_tycoon_owner';
export function adoptSave(owner: string): boolean { // 화면의 기록이 바뀌었으면 true
  const was = localStorage.getItem(OWNER_KEY);
  localStorage.setItem(OWNER_KEY, owner);
  if (was && was !== owner) {
    const raw = localStorage.getItem(KEY);
    if (raw) localStorage.setItem(`${KEY}:${was}`, raw); // 공용 컴퓨터에서 지난 회차 기록이 사라지지 않게
    const mine = localStorage.getItem(`${KEY}:${owner}`);
    if (mine) localStorage.setItem(KEY, mine); else clearSave();
    return true;
  }
  return false; // 주인이 없던 기록(예전 기록)은 그대로 이어 받는다
}
// 서버의 더 새로운 기록으로 바꾸기 전에 이 기기의 기록을 따로 남겨 둔다
export function stashSave() {
  const raw = localStorage.getItem(KEY);
  try { if (raw) localStorage.setItem(`${KEY}:${localStorage.getItem(OWNER_KEY)}:before`, raw); } catch { /* 저장 공간이 없으면 남기지 않는다 */ }
}
export function forgetOwner() {
  localStorage.removeItem(OWNER_KEY);
}
export function store(s: Save) {
  localStorage.setItem(KEY, JSON.stringify(s));
}
export function newSave(_shop_name?: string, _sign_color?: string): Save {
  return { student: { shop_name: SHOP_NAME, sign_color: SIGN_COLOR, day: 1, stage: 'math', cash: START_CASH, owned: [], retries: 0, tables: TABLES.start }, days: [] };
}
// 15일을 마치고 처음부터: 끝난 회차를 보관하고 새 기록을 만든다. 행동 기록은 화면에 안 쓰여 빼고 저장한다 (저장 공간).
export function restart(s: Save): Save {
  const days = s.days.filter((d) => d.active).map(({ actions: _, ...d }) => d);
  return { ...newSave(), history: [...(s.history ?? []), { cash: s.student.cash, days }] };
}
// 날마다 가장 높았던 순이익 (지난 회차 포함) — 서버의 일별 순위표로 보낸다
export function bestProfits(s: Save): [number, number][] {
  const best = new Map<number, number>();
  for (const d of [...(s.history ?? []).flatMap((r) => r.days), ...s.days.filter((d) => d.active)]) {
    if (d.profit != null && !d.filled) best.set(d.day, Math.max(d.profit, best.get(d.day) ?? -Infinity));
  }
  return [...best];
}
export const todayRow = (s: Save) => s.days.find((d) => d.active && d.day === s.student.day);
export const lastPlan = (s: Save) => s.days.filter((d) => d.active && d.day < s.student.day).at(-1)?.plan;
// 오늘 전까지의 결과 (오래된 것부터) — 수학 문제가 지난 기록을 쓴다
export const pastResults = (s: Save, day: number) =>
  s.days.filter((d) => d.active && d.day < day && d.result).sort((a, b) => a.day - b.day).map((d) => d.result!);
