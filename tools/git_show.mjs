// Historical `git show <sha>:<path>` for tests. Cloudflare Workers Builds clones only the
// pushed commit (shallow), so those SHAs are missing there; fixtures fill that gap.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

export function fixturePath(commit, path) {
  return join(root, 'tools/fixtures', `${commit}__${path.replaceAll('/', '__')}`);
}

export function gitShow(commit, path) {
  let fromGit = null, gitErr = null;
  try {
    fromGit = execFileSync('git', ['show', `${commit}:${path}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    gitErr = e;
  }
  let fromFix = null;
  try { fromFix = readFileSync(fixturePath(commit, path), 'utf8'); } catch { /* no fixture */ }
  if (fromGit != null && fromFix != null && fromGit !== fromFix) {
    throw new Error(`stale fixture for ${commit}:${path}; regenerate tools/fixtures`);
  }
  if (fromGit != null) return fromGit;
  if (fromFix != null) return fromFix;
  throw gitErr;
}
