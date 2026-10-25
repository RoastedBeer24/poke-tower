// Placeholder until follower sprites are added: no walking sprite, Town shows the party icon.
import type { Follower } from './screens/Town';
export async function followerSprite(_species: string): Promise<Follower['sheet'] | null> {
  void _species;
  return null;
}
