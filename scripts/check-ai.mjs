// Sends two real sentences to Claude to check your key works, and shows what came back.
//   npm run check:ai      (put ANTHROPIC_API_KEY in .env first; costs a few cents at most)
import { createClaudeTranslator } from '../server/translator/claude.mjs';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* optional */ }
if (!process.env.ANTHROPIC_API_KEY) {
  console.log('No key found. The app works without one, using the free local models.\nTo use Claude, create a file called .env with this line:\n\n  ANTHROPIC_API_KEY=your-key');
  process.exit(1);
}
const claude = createClaudeTranslator();
console.log(`Asking ${claude.name}`);
for (const text of ['Se me rompió el hervidor y tengo un bebé en casa, alguien me ayuda a arreglarlo?', 'Mañana paso a las seis con mis herramientas.']) {
  const start = Date.now();
  const result = await claude.translate({ text, from: 'es', to: ['ar', 'hi', 'tr', 'tl'] });
  console.log(`\nes  ${text}`);
  for (const [lang, words] of Object.entries(result)) console.log(`${lang}  ${words}`);
  console.log(`    ${((Date.now() - start) / 1000).toFixed(1)} seconds`);
}
