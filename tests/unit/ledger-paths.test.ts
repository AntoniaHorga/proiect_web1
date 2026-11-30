// Review of PR #8, finding 7: every source path a contract names exists (AGENTS.md: the code wins).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('docs/agents/CONTRACTS.md', () => {
  it('names only source files that exist', () => {
    const text = readFileSync('docs/agents/CONTRACTS.md', 'utf8');
    const paths = [...text.matchAll(/`((?:src|tests)\/[^`\s]+\.tsx?)`/g)].map((m) => m[1]!);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => !existsSync(p))).toEqual([]);
  });
});
