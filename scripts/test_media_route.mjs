import { getOrPrepareMedia } from '../lib/mediaService.ts';
import fs from 'fs';

async function main() {
  console.log('Testing Part 2 media extraction...');
  // File from Part 2: 1A1201.wmv (requested as 1A1201.mp4)
  const p2File = await getOrPrepareMedia('1A1201.mp4');
  console.log('Part 2 result path:', p2File, 'Size:', p2File ? fs.statSync(p2File).size : 'null');

  console.log('\nTesting Part 1 media extraction...');
  // File from Part 1: AK_D05_06_org.wmv (requested as AK_D05_06_org.mp4)
  const p1File = await getOrPrepareMedia('AK_D05_06_org.mp4');
  console.log('Part 1 result path:', p1File, 'Size:', p1File ? fs.statSync(p1File).size : 'null');

  console.log('\nTesting Image extraction...');
  // Image file: PJ1.jpg
  const imgFile = await getOrPrepareMedia('PJ1.jpg');
  console.log('Image result path:', imgFile, 'Size:', imgFile ? fs.statSync(imgFile).size : 'null');
}

main().catch(console.error);
