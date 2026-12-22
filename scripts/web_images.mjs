// Optional asset preparation. Keep the six-panel masters for studio exports.
// Run only when the brand mark, source sheets or scene order changes.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../assets/brand/', import.meta.url)));
const { sheets } = JSON.parse(readFileSync(new URL('illustrations.json', import.meta.url)));
const exportWebP = (source, operations, target, quality) =>
  execFileSync('convert', [source, ...operations, '-strip', '-quality', String(quality),
    '-define', 'webp:method=6', target]);

exportWebP('ash-tra-logo.png', ['-resize', '160x160'], 'masthead.webp', 90);
mkdirSync('illustrations/frames', { recursive: true });
for (const [sheet, scenes] of Object.entries(sheets)) {
  if (scenes.length !== 6) throw Error(sheet);
  scenes.forEach((scene, index) => {
    // Match the original 3% bleed to keep neighbouring panels out of view.
    const x = (index % 3) * 512 + 8;
    const y = Math.floor(index / 3) * 512 + 8;
    const crop = ['-crop', `496x496+${x}+${y}`, '+repage'];
    const original = `illustrations/prints/${sheet}.webp`;
    const output = `illustrations/frames/${scene}`;
    exportWebP(original, crop, output + '.webp', 86);
    exportWebP(original, [...crop, '-resize', '224x224'], output + '-m.webp', 80);
  });
}

// Transcode the approved mobile crops without changing their framing or credits.
for (const photo of ['edition/mantiqueira','edition/moher','edition/lencois',
  'features/paraty','features/gabinete','features/longroom','features/brasilia','features/lake',
  'features/ashlyn-about','features/ashlyn-teaching']) {
  const base = '../../media/' + photo + '-m';
  execFileSync('ffmpeg', ['-loglevel','error','-y','-i',base+'.webp','-frames:v','1',
    '-c:v','libaom-av1','-still-picture','1','-cpu-used','4','-crf','32',base+'.avif']);
}
