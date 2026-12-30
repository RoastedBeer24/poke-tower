// 성장 상담 · AI 추천 파티: the player's own Claude API key, kept ONLY in this device's localStorage (never in the save,
// never sent to our server: the browser talks to api.anthropic.com directly). Model: Sonnet 5.6 by default, Opus 5.6 by
// choice. Answers come as JSON (structured outputs, game/coach.ts PLAN_SCHEMA) so a plan can be applied; anything the model
// names is checked again by game/coach.ts cleanPlan before it is shown or applied. Loaded lazily (the SDK is a big chunk).
import Anthropic from '@anthropic-ai/sdk';
import type { Mon } from '../game/types';
import { cardBook, cleanAnswer, DECK_SCHEMA, DECK_SYSTEM, type DeckAnswer } from '../game/games/tcg/talk';
import { TALK_SCHEMA, TALK_SYSTEM, type TalkAnswer } from '../game/farm/talk';
import { GAME_RULES, PLAN_SCHEMA, PARTY_SCHEMA, monBrief, boxLine, type CoachAnswer, type PartyAnswer } from '../game/coach';

export const AI_MODELS = [
  { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6 (기본)', note: '빠르고 저렴해요.' },
  { id: 'claude-opus-5-6', name: 'Claude Opus 5.6', note: '더 깊게 생각해요. 비용이 약 2배이고, 30일 데이터 보관을 허용한 API 조직에서만 쓸 수 있어요.' },
] as const;
export type AiModel = typeof AI_MODELS[number]['id'];
const KEY = 'pt:claude:key', MODEL = 'pt:claude:model';

export function aiKey(): string { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } }
export function setAiKey(k: string) { try { if (k.trim()) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY); } catch { /* no storage */ } }
export function aiModel(): AiModel { try { const m = localStorage.getItem(MODEL); return AI_MODELS.some(x => x.id === m) ? m as AiModel : 'claude-sonnet-5-6'; } catch { return 'claude-sonnet-5-6'; } }
export function setAiModel(m: AiModel) { try { localStorage.setItem(MODEL, m); } catch { /* no storage */ } }

const SYSTEM = [
  '너는 포켓몬 배틀 육성 전문가다. 플레이어가 가진 포켓몬을 어떻게 키울지 한국어로 조언한다.',
  ...GAME_RULES,
  '기술 · 특성 · 도구 · 성격은 반드시 주어진 목록의 id를 그대로 쓴다. 목록에 없는 것은 고를 수 없다.',
  '스탯 포인트는 합계 66 이하, 한 능력치에 32 이하.',
  '설명(advice)은 한국어 공식 명칭을 쓰고, 마크다운 대신 짧은 문단과 「-」 목록으로 쓴다. 600자 안팎.',
].join('\n');

/** Thrown with a Korean message the window can show as it is. */
export class AiError extends Error {}
/** The window was closed mid-answer: the request was cancelled, nothing to show. */
export class AiAborted extends Error {}

function client() {
  const apiKey = aiKey();
  if (!apiKey) throw new AiError('먼저 Claude API 키를 넣어 주세요.');
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
}

export interface AiTurn { role: 'user' | 'assistant'; content: string }
async function ask(user: string | AiTurn[], schema: object, onText?: (n: number) => void, signal?: AbortSignal, system: string | { fixed: string } = SYSTEM): Promise<string> {
  try {
    const stream = client().beta.messages.stream({
      model: aiModel(),
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: schema as Record<string, unknown> } },
      /* a long unchanging part is cached by the API: the next question of a talk costs a tenth of it */
      system: typeof system === 'string' ? system : [{ type: 'text', text: system.fixed, cache_control: { type: 'ephemeral' } }],
      messages: typeof user === 'string' ? [{ role: 'user', content: user }] : user,
    }, { signal });
    let n = 0;
    stream.on('text', t => { n += t.length; onText?.(n); });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new AiError('모델이 이 질문에는 답하지 않았어요. 질문을 바꿔 보세요.');
    if (msg.stop_reason === 'schema_enforcement_failed') throw new AiError('답을 정리하지 못했어요. 한 번 더 시도해 주세요.');
    if (msg.stop_reason === 'max_tokens') throw new AiError('답이 너무 길어 끊겼어요. 질문을 줄여 다시 시도해 주세요.');
    return msg.content.map(b => (b.type === 'text' ? b.text : '')).join('');
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.APIUserAbortError || signal?.aborted) throw new AiAborted('closed');
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('API 키가 올바르지 않아요. 키를 다시 확인해 주세요.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new AiError('이 키로는 이 모델을 쓸 수 없어요. (Opus 5.6은 30일 데이터 보관이 필요해요) 다른 모델을 골라 보세요.');
    if (e instanceof Anthropic.RateLimitError) throw new AiError('요청이 너무 많아요. 잠시 후에 다시 시도해 주세요.');
    if (e instanceof Anthropic.BadRequestError) throw new AiError(`요청이 거절됐어요: ${e.message}`);
    if (e instanceof Anthropic.APIConnectionError) throw new AiError('Claude API에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
    if (e instanceof Anthropic.APIError) throw new AiError(`Claude API 오류 (${e.status ?? '?'}): ${e.message}`);
    throw new AiError((e as Error).message || '알 수 없는 오류가 났어요.');
  }
}
function parse<T>(text: string): T {
  try { return JSON.parse(text) as T; } catch { throw new AiError('답을 읽지 못했어요. 한 번 더 시도해 주세요.'); }
}

/** 성장 상담: one Pokemon, an optional question from the player. */
export async function askGrowth(m: Mon, question: string, onText?: (n: number) => void, signal?: AbortSignal): Promise<CoachAnswer> {
  const q = question.trim() || '레벨 50 싱글 배틀 기준으로 가장 좋은 육성 방법을 추천해 줘.';
  return parse<CoachAnswer>(await ask(`${monBrief(m)}\n\n플레이어의 질문: ${q}`, PLAN_SCHEMA, onText, signal));
}

/** AI 추천 파티: the box in short lines; the answer names the party by uid (checked against the box here). */
export async function askParty(mons: Mon[], size: number, question: string, onText?: (n: number) => void, signal?: AbortSignal): Promise<PartyAnswer> {
  const q = question.trim() || `레벨 50 기준으로 ${size}마리 파티를 추천해 줘.`;
  const user = [
    `박스의 포켓몬 (${mons.length}마리):`, ...mons.map(boxLine), '',
    `플레이어의 질문: ${q}`,
    `정확히 ${size}마리를 골라 uids에 넣고, advice에 각 포켓몬의 역할과 고른 이유, 함께 쓰는 법을 설명해. 시설 · PvP 규칙(같은 포켓몬 · 도구 하나, 600족 · 준전설 · 희귀 합쳐 하나, 초전설 하나)을 지켜.`,
  ].join('\n');
  const a = parse<PartyAnswer>(await ask(user, PARTY_SCHEMA, onText, signal));
  const uids = [...new Set(a.uids)].filter(u => mons.some(m => m.uid === u)).slice(0, size);
  return { advice: a.advice, uids };
}

/** AI 상담 of the farm (game/farm/talk.ts): the talk so far, the last turn with the farm's state. */
export async function askFarm(turns: AiTurn[], onText?: (n: number) => void, signal?: AbortSignal): Promise<TalkAnswer> {
  const a = parse<TalkAnswer>(await ask(turns, TALK_SCHEMA, onText, signal, TALK_SYSTEM)); return { answer: String(a.answer ?? ''), orders: Array.isArray(a.orders) ? a.orders.slice(0, 60) : [] };
}

/** AI 덱 상담 of the card battle (game/games/tcg/talk.ts): the talk so far, the last turn with the deck as it stands. */
export async function askDeck(turns: AiTurn[], onText?: (n: number) => void, signal?: AbortSignal): Promise<DeckAnswer> {
  return cleanAnswer(parse<DeckAnswer>(await ask(turns, DECK_SCHEMA, onText, signal, { fixed: `${DECK_SYSTEM}\n\n${cardBook()}` })));
}
