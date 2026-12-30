import { API_ERROR_CODES, LIST_COLORS, LIST_ILLUSTRATIONS } from '@todolist/contracts';
import { describe, expect, it } from 'vite-plus/test';

import { ILLUSTRATION_REGISTRY } from '../illustrations/index';
import { cn } from './cn';
import { API_ERROR_MESSAGES, getApiErrorMessage, getOAuthErrorMessage } from './error-messages';
import { LIST_COLOR_PALETTE } from './list-palette';
import { parseThemePreference, resolveEffectiveTheme } from './theme';

describe('Frontend Visual Foundation (4.1)', () => {
  it('registers all 15 2D SVG illustrations and all 6 AA list colors', () => {
    expect(Object.keys(ILLUSTRATION_REGISTRY).sort()).toEqual([...LIST_ILLUSTRATIONS].sort());
    expect(Object.keys(LIST_COLOR_PALETTE).sort()).toEqual([...LIST_COLORS].sort());
  });

  it('provides pt-BR messages for every ApiErrorCode and OAuth callback error', () => {
    for (const code of API_ERROR_CODES) {
      expect(API_ERROR_MESSAGES[code].length).toBeGreaterThan(5);
    }
    expect(getApiErrorMessage({ code: 'LIST_NOT_FOUND' })).toBe(API_ERROR_MESSAGES.LIST_NOT_FOUND);
    expect(getApiErrorMessage(new Error('unknown'))).toBe(API_ERROR_MESSAGES.INTERNAL_SERVER_ERROR);
    expect(getOAuthErrorMessage('account_not_linked')).toContain('e-mail e senha');
    expect(getOAuthErrorMessage(undefined)).toBeNull();
  });

  it('resolves theme preferences and merges Tailwind classes via cn', () => {
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('invalid')).toBe('system');
    expect(resolveEffectiveTheme('system', true)).toBe('dark');
    expect(resolveEffectiveTheme('light', true)).toBe('light');
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });
});
