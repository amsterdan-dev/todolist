import { readdirSync, readFileSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import { join, resolve } from 'node:path';

import { ORPCError, ValidationError } from '@orpc/server';
import { DOMAIN_ERROR_HTTP_STATUS } from '@todolist/contracts';
import { describe, expect, it } from 'vite-plus/test';

import { ListNotFoundError } from '../../domain/errors/list-not-found.error';
import { handleOrpcError, mapToOrpcError } from './domain-error.mapper';

function expandEntry(dir: string, entry: Dirent): string[] {
  const fullPath = join(dir, entry.name);
  if (entry.isDirectory()) {
    return collectDomainErrorFiles(fullPath);
  }
  const isDomainError = entry.name.endsWith('.error.ts') && entry.name !== 'domain.error.ts';
  return isDomainError ? [fullPath] : [];
}

function collectDomainErrorFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => expandEntry(dir, entry));
}

function extractDomainErrorInfo(filePath: string): [string, string] {
  const content = readFileSync(filePath, 'utf8');
  const classMatch = /export class (\w+Error) extends DomainError/.exec(content);
  const codeMatch = /readonly code = '([A-Z_]+)'/.exec(content);
  expect(classMatch?.[1], `Missing class in ${filePath}`).toBeTruthy();
  expect(codeMatch?.[1], `Missing code in ${filePath}`).toBeTruthy();
  return [codeMatch?.[1] ?? '', classMatch?.[1] ?? ''];
}

function parseErrorCatalogSections1To3(
  markdown: string,
): Map<string, { className: string; http: number }> {
  const section4Index = markdown.indexOf('## 4.');
  const domainPart = section4Index === -1 ? markdown : markdown.slice(0, section4Index);
  const rowPattern = /^\|\s*`([A-Z_]+)`\s*\|\s*`([A-Za-z]+Error)`\s*\|[^|]+\|\s*(\d{3})\s*\|$/gm;
  const entries = [...domainPart.matchAll(rowPattern)].map(
    (match) => [match[1] ?? '', { className: match[2] ?? '', http: Number(match[3]) }] as const,
  );
  return new Map(entries);
}

describe('Live Error Catalog Synchronization (docs/error-codes.md)', () => {
  it('matches all 15 domain error classes 1:1 with contracts and docs/error-codes.md Sections 1-3', () => {
    const srcRoot = resolve(process.cwd(), 'src');
    const docsPath = resolve(process.cwd(), '../../docs/error-codes.md');
    const codeToClass = new Map(collectDomainErrorFiles(srcRoot).map(extractDomainErrorInfo));
    const catalogRows = parseErrorCatalogSections1To3(readFileSync(docsPath, 'utf8'));
    const contractCodes = Object.keys(DOMAIN_ERROR_HTTP_STATUS).sort();

    expect(codeToClass.size).toBe(15);
    expect([...codeToClass.keys()].sort()).toEqual(contractCodes);
    expect([...catalogRows.keys()].sort()).toEqual(contractCodes);

    for (const [code, meta] of catalogRows.entries()) {
      expect(codeToClass.get(code)).toBe(meta.className);
      expect(DOMAIN_ERROR_HTTP_STATUS[code as keyof typeof DOMAIN_ERROR_HTTP_STATUS]).toBe(
        meta.http,
      );
    }
  });

  it('maps DomainError and ValidationError to typed ORPCError codes', () => {
    expect(() => mapToOrpcError(new ListNotFoundError('missing'))).toThrowError(
      expect.objectContaining({ code: 'LIST_NOT_FOUND', status: 404 }),
    );

    const validationErr = new ValidationError({
      message: 'Invalid',
      issues: [{ message: 'Too short', path: [{ key: 'title' }] }],
    });
    const wrapped = new ORPCError('BAD_REQUEST', { cause: validationErr });
    expect(() => handleOrpcError(wrapped)).toThrowError(
      expect.objectContaining({
        code: 'VALIDATION_FAILED',
        status: 400,
        data: { details: { title: ['Too short'] } },
      }),
    );
  });
});
