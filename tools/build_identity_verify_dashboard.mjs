import {readFile,writeFile} from 'node:fs/promises';
const dir=new URL('../supabase/functions/identity-verify/',import.meta.url);
const out='// Generated from handler.mjs (node tools/build_identity_verify_dashboard.mjs). Dashboard single file; Verify JWT ON.\n'+await readFile(new URL('handler.mjs',dir),'utf8')+'\nDeno.serve(createHandler(Deno.env.toObject()));\n';
if(process.argv.includes('--check')){if(out!==await readFile(new URL('dashboard_single_file.ts',dir),'utf8'))throw Error('identity-verify dashboard drift');}else await writeFile(new URL('dashboard_single_file.ts',dir),out);
console.log('Identity-verify dashboard single-file parity OK');
