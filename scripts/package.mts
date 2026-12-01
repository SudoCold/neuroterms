import { spawnSync } from 'node:child_process';
import path from 'node:path';

const result=spawnSync(process.execPath,['node_modules/electron-builder/cli.js','--win','portable'],{
  stdio:'inherit',
  env:{...process.env,ELECTRON_BUILDER_CACHE:path.resolve('.cache/electron-builder'),electron_config_cache:path.resolve('.cache/electron')},
});
if(result.error) console.error(result.error.message);
process.exit(result.status??1);
