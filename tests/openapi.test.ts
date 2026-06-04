import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';

describe('OpenAPI documentation', () => {
  it('documents the public enrollment and admin APIs', () => {
    const doc = YAML.parse(readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8'));

    expect(doc.openapi).toMatch(/^3\./);
    expect(doc.paths['/api/enrollments'].post).toBeDefined();
    expect(doc.paths['/api/pre-cart/apply-all'].post).toBeDefined();
    expect(doc.paths['/api/admin/courses'].post).toBeDefined();
    expect(doc.components.securitySchemes.bearerAuth.type).toBe('http');
  });
});
