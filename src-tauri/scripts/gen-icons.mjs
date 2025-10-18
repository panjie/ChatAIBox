// Generate Windows .ico from PNG for Tauri build on Windows.
// Usage: node scripts/gen-icons.mjs (run from src-tauri working dir)

import { readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pngToIco from 'png-to-ico';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const pngPath = join(__dirname, '..', 'icons', 'icon.png');
  const icoPath = join(__dirname, '..', 'icons', 'icon.ico');

  try {
    const [pngStat, icoStat] = await Promise.allSettled([stat(pngPath), stat(icoPath)]);

    if (pngStat.status !== 'fulfilled') {
      console.error(`[gen-icons] Missing PNG source: ${pngPath}`);
      process.exit(0); // non-fatal
    }

    const pngMtime = pngStat.value.mtimeMs;
    const icoMtime = icoStat.status === 'fulfilled' ? icoStat.value.mtimeMs : 0;
    if (icoMtime >= pngMtime) {
      console.log('[gen-icons] icon.ico is up to date.');
      return;
    }

    const buf = await readFile(pngPath);
    const ico = await pngToIco(buf);
    await writeFile(icoPath, ico);
    console.log(`[gen-icons] Wrote ${icoPath}`);
  } catch (err) {
    console.error('[gen-icons] Failed to generate icon:', err?.message || err);
    process.exit(0); // non-fatal for dev
  }
}

main();
