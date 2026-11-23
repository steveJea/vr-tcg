// Supabase Edge Function: identity-verify (Verify JWT ON). 배포는 형님이 대시보드에서. 지금은 배포하지 않음.
import { createHandler } from './handler.mjs';
Deno.serve(createHandler(Deno.env.toObject()));
