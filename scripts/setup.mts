import { spawnSync } from 'node:child_process';
import path from 'node:path';

for (const file of ['node_modules/electron/install.js','scripts/create-icon.mts']) {
  const result=spawnSync(process.execPath,[file],{
    stdio:'inherit',
    env:{...process.env,electron_config_cache:path.resolve('.cache/electron')},
  });
  if (result.status!==0) process.exit(result.status||1);
}
