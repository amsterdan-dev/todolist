import { describe, expect, it } from 'vite-plus/test';
import {
  isValidNonNilUuid,
  MAX_USER_ID_CODE_POINTS,
  parseListId,
  parseTaskId,
  parseUserId,
} from './ids';

const VALID_UUID_UPPER = '01951F84-7C90-7A11-8B22-1234567890AB';
const VALID_UUID_LOWER = '01951f84-7c90-7a11-8b22-1234567890ab';
const NIL_UUID = '00000000-0000-0000-0000-000000000000';

describe('shared/kernel/ids', () => {
  it('validates non-nil UUID strings strictly', () => {
    expect(isValidNonNilUuid(`  ${VALID_UUID_UPPER}  `)).toBe(true);
    expect(isValidNonNilUuid(VALID_UUID_LOWER)).toBe(true);
    expect(isValidNonNilUuid(NIL_UUID)).toBe(false);
    expect(isValidNonNilUuid('not-a-uuid')).toBe(false);
    expect(isValidNonNilUuid(`x${VALID_UUID_LOWER}`)).toBe(false);
    expect(isValidNonNilUuid(`${VALID_UUID_LOWER}x`)).toBe(false);
    expect(isValidNonNilUuid('')).toBe(false);
  });

  it('parses UserId respecting trim and 1..128 code point bounds', () => {
    expect(parseUserId('  firebase-uid-123  ')).toBe('firebase-uid-123');
    expect(parseUserId('a'.repeat(MAX_USER_ID_CODE_POINTS))).toBe(
      'a'.repeat(MAX_USER_ID_CODE_POINTS),
    );
    expect(parseUserId('😀'.repeat(MAX_USER_ID_CODE_POINTS))).toBe(
      '😀'.repeat(MAX_USER_ID_CODE_POINTS),
    );
    expect(parseUserId('a'.repeat(MAX_USER_ID_CODE_POINTS + 1))).toBeNull();
    expect(parseUserId('')).toBeNull();
    expect(parseUserId('   ')).toBeNull();
  });

  it('parses ListId normalizing case and trimming whitespace', () => {
    expect(parseListId(`  ${VALID_UUID_UPPER}  `)).toBe(VALID_UUID_LOWER);
    expect(parseListId(NIL_UUID)).toBeNull();
    expect(parseListId('invalid')).toBeNull();
  });

  it('parses TaskId normalizing case and trimming whitespace', () => {
    expect(parseTaskId(`  ${VALID_UUID_UPPER}  `)).toBe(VALID_UUID_LOWER);
    expect(parseTaskId(NIL_UUID)).toBeNull();
    expect(parseTaskId('invalid')).toBeNull();
  });
});
