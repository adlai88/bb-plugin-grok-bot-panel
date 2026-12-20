import { existsSync } from 'node:fs';
import { join } from 'node:path';

// A machine can run several BB installs (one data dir per server under ~/.bb-machines).
// The plain `bb` on PATH may belong to another server, so prefer the CLI of the install
// whose host daemon launched this worker. Its data dir is the prefix of the worker script.
export function bbFromWorkerPath(workerPath: string | undefined, exists: (p: string) => boolean = existsSync): string | null {
  if (!workerPath) return null;
  const m = /^(.*)[\\/]npm[\\/]lib[\\/]node_modules[\\/]bb-app[\\/]/.exec(workerPath);
  if (!m) return null;
  for (const candidate of [join(m[1], 'npm', 'bin', 'bb'), join(m[1], 'npm', 'bb.cmd')]) {
    if (exists(candidate)) return candidate;
  }
  return null;
}
