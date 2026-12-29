// How every minigame looks (game/games/party/minis.ts has the rules under the same ids).
import type { View } from './stage';
import { view as ice } from './mini/ice';
export const VIEWS: Record<string, View> = { ice } as unknown as Record<string, View>;
