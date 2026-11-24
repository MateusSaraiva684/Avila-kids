import { runLocalWrangler } from './d1-local.mjs'

console.log(await runLocalWrangler(['types', 'server/types/d1.generated.d.ts',
  '--env-interface', 'AvilaD1Bindings', '--include-main-module=false']))
