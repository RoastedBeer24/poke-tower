// 친구 소식: sends a player's events (game/feed.ts) to the server, fire-and-forget. Offline or a failed call = nothing
// is shared (owner's call: not worth a queue); the server drops repeats and keeps a daily cap.
import { api } from '../net/api';
import { getState } from './store';
import type { FeedPost } from '../game/feed';

export function postFeed(posts: (FeedPost | null | undefined)[]) {
  const acc = getState().account;
  if (!acc || acc.offline) return;
  for (const p of posts) if (p) void api.postFeed(p.kind, p.data).catch(() => undefined);
}
