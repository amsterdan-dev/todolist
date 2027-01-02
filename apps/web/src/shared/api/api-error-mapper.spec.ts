import { describe, expect, it } from 'vite-plus/test';
import {
  ApiProblemError,
  isApiProblemError,
  normalizeHumaErrors,
  toApiProblemError,
} from './api-error-mapper';

describe('api-error-mapper', () => {
  it('normalizes Huma v2 []*ErrorDetail locations into fieldErrors map', () => {
    expect(normalizeHumaErrors(undefined)).toEqual({});
    expect(normalizeHumaErrors(null)).toEqual({});
    expect(normalizeHumaErrors([])).toEqual({});

    const fieldErrors = normalizeHumaErrors([
      { location: '  body.title  ', message: ' must not be empty ' },
      { location: 'body.title', message: 'too short' },
      { location: 'query.status', message: 'invalid enum' },
      { location: 'path.listId', message: 'invalid uuid' },
      { location: 'header.X-Test', message: 'bad header' },
      { location: 'nested.body.keep', message: 'keep prefix' },
      { location: '', message: 'root failure' },
      { location: undefined, message: 'undefined loc' },
      { location: 'body.ignored', message: '   ' },
      { location: 'body.noMsg' },
    ]);

    expect(fieldErrors).toEqual({
      title: ['must not be empty', 'too short'],
      status: ['invalid enum'],
      listId: ['invalid uuid'],
      'X-Test': ['bad header'],
      'nested.body.keep': ['keep prefix'],
      _root: ['root failure', 'undefined loc'],
    });
  });

  it('constructs ApiProblemError from full RFC 9457 payload, trimming fields and parsing Retry-After', () => {
    const err = toApiProblemError(
      {
        status: 422,
        code: '  VALIDATION_FAILED  ',
        detail: '  validation failed  ',
        requestId: 'req-422',
        errors: [{ location: 'body.idToken', message: 'expected length >= 1' }],
      },
      422,
      ' 5 ',
    );

    expect(isApiProblemError(err)).toBe(true);
    expect(isApiProblemError(new Error('other'))).toBe(false);
    expect(err.name).toBe('ApiProblemError');
    expect(err.status).toBe(422);
    expect(err.code).toBe('VALIDATION_FAILED');
    expect(err.detail).toBe('validation failed');
    expect(err.message).toBe('validation failed');
    expect(err.requestId).toBe('req-422');
    expect(err.fieldErrors).toEqual({ idToken: ['expected length >= 1'] });
    expect(err.retryAfterSeconds).toBe(5);

    const zeroRetry = toApiProblemError({ code: '  ', detail: '   ', requestId: 99 }, 429, '0');
    expect(zeroRetry.code).toBe('TOO_MANY_REQUESTS');
    expect(zeroRetry.detail).toBe('Unexpected API error.');
    expect(zeroRetry.requestId).toBeUndefined();
    expect(zeroRetry.retryAfterSeconds).toBe(0);

    const negativeRetry = toApiProblemError({}, 503, '-1');
    expect(negativeRetry.retryAfterSeconds).toBeUndefined();
  });

  it('falls back cleanly by HTTP status when problem payload is missing or non-object', () => {
    const cases: Array<[number, string]> = [
      [401, 'UNAUTHORIZED'],
      [403, 'FORBIDDEN'],
      [413, 'PAYLOAD_TOO_LARGE'],
      [422, 'VALIDATION_FAILED'],
      [429, 'TOO_MANY_REQUESTS'],
      [502, 'UPSTREAM_UNAVAILABLE'],
      [503, 'UPSTREAM_UNAVAILABLE'],
      [504, 'UPSTREAM_UNAVAILABLE'],
      [500, 'INTERNAL_SERVER_ERROR'],
    ];

    for (const [status, expectedCode] of cases) {
      const err = toApiProblemError(null, status, 'bad-num');
      expect(err.status).toBe(status);
      expect(err.code).toBe(expectedCode);
      expect(err.detail).toBe('Unexpected API error.');
      expect(err.retryAfterSeconds).toBeUndefined();
    }

    const emptyDetail = new ApiProblemError({ status: 400, code: 'INVALID_ID', detail: '' });
    expect(emptyDetail.message).toBe('INVALID_ID');
    expect(emptyDetail.fieldErrors).toEqual({});
  });
});
