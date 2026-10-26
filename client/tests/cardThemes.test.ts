import { describe, it, expect } from 'vitest';
import { CARD_THEMES } from '../src/game/cardThemes';
import { ACHIEVEMENTS } from '../src/game/meta';

describe('card themes', () => {
  it('one background per achievement, each a CSS string', () => {
    expect(CARD_THEMES.filter(t => t.ach)).toHaveLength(ACHIEVEMENTS.length);
    for (const t of CARD_THEMES) expect(typeof t.bg).toBe('string');
  });
});
