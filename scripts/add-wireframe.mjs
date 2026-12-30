// Vercel build step: put the wireframe branch under dist/wireframe, as the GitHub Pages workflow does.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
const url = 'https://codeload.github.com/phitany-ui/mywomb/tar.gz/refs/heads/wireframe';
execSync(`mkdir -p dist/wireframe && curl -fsSL ${url} | tar -xz --strip-components=1 -C dist/wireframe`, { stdio: 'inherit' });
rmSync('dist/wireframe/.github', { recursive: true, force: true });
console.log('wireframe added under dist/wireframe');
