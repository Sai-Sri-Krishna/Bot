import fs from 'node:fs';
import path from 'node:path';

function normalizeUrl(raw) {
  let val = (raw || '').trim().replace(/\/+$/, '');
  if (!val) return '';
  if (!val.startsWith('http://') && !val.startsWith('https://')) {
    // Render Blueprint `property: host` yields service slug (e.g. "nec-backend-spring") without ".onrender.com"
    if (!val.includes('.') && !val.startsWith('localhost')) {
      val = `${val}.onrender.com`;
    }
    val = `https://${val}`;
  }
  return val;
}

const springBootUrl = normalizeUrl(process.env.SPRING_BOOT_URL);
const fastApiUrl = normalizeUrl(process.env.FAST_API_URL);

const targetPath = path.resolve(process.cwd(), 'src/environments/environment.prod.ts');
const content = `export const environment = {
  production: true,
  springBootUrl: '${springBootUrl}',
  fastApiUrl: '${fastApiUrl}',
};
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log(`[set-env] Configured environment.prod.ts (springBootUrl=${springBootUrl || '<same-origin>'}, fastApiUrl=${fastApiUrl || '<same-origin>'})`);

