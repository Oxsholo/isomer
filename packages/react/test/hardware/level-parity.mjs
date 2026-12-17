// Refresh web evidence against an existing, explicitly supplied iPhone simulator reference. Never starts a simulator.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { REPO, OUT } from './lib.mjs';
if (!process.env.IOS_REFERENCE) throw new Error('Set IOS_REFERENCE to the preserved iPhone level t=0 PNG');
const fixture = JSON.parse(readFileSync(REPO+'/effects/level/fixture.json'));
const results = {};
for (const browser of ['chromium','webkit']) {
  results[browser] = [];
  for (const variant of [{ name:'base', knobs:fixture.knobs }, ...fixture.variants]) {
    const dir = OUT+'/level-parity/'+browser+'/'+variant.name; mkdirSync(dir,{recursive:true});
    const cap = spawnSync(process.execPath, ['packages/checker/web/capture.mjs','level','0',dir,JSON.stringify(variant.knobs)], { cwd:REPO, env:{...process.env,ISOMER_GPU:'1',ISOMER_BROWSER:browser}, encoding:'utf8' });
    if (cap.status) throw new Error(cap.stderr+cap.stdout);
    const score = spawnSync(process.execPath,['packages/checker/score/score.mjs',process.env.IOS_REFERENCE,dir+'/web-level-t0.png','--mask-top','420','--mask-bottom','102','--json'], {cwd:REPO,encoding:'utf8'});
    if (score.status) throw new Error(score.stderr);
    const r = {t:0,variant:variant.name,...JSON.parse(score.stdout)};
    results[browser].push(r); console.log(browser,variant.name,r.headline);
  }
}
writeFileSync(OUT+'/level-parity.json',JSON.stringify(results,null,2));
if (Object.values(results).some(rs => rs[0].headline < 95 || rs.slice(1).some(r => r.headline >=95))) process.exitCode=1;
