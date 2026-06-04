import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const doc = YAML.parse(readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8'));

if (!doc.openapi || !doc.paths || !doc.components?.securitySchemes?.bearerAuth) {
  throw new Error('openapi.yaml is missing required top-level fields');
}

console.log('openapi.yaml is valid enough for local contract checks');
