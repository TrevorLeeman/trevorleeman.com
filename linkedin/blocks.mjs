/* Writes the site's own blocks for the banner: node blocks.mjs out/blocks.json */
import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
const ts = createRequire(import.meta.url)('typescript');
const from = new URL('../src/components/homepage/landing/shapes.ts', import.meta.url);
const js = ts.transpileModule(readFileSync(from, 'utf8'), { compilerOptions: { module: 'esnext', target: 'es2022' } });
const { buildStages } = await import(`data:text/javascript;base64,${Buffer.from(js.outputText).toString('base64')}`);

/* The last chapter: Trevor with the flag, then people and agents in turn. */
const { rows, targets, traits } = buildStages(6200);
const start = targets.length - rows * 128 * 4;
const blocks = [];
for (let o = start; o < targets.length; o += 4)
  if (targets[o + 3] > 0) blocks.push([...targets.slice(o, o + 4), traits[o], traits[o + 1]].map(n => +n.toFixed(4)));
writeFileSync(process.argv[2], JSON.stringify(blocks));
console.log(blocks.length, 'blocks');
