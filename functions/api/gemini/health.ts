import {GeminiEnv, handleGeminiHealth} from '../../_lib/geminiHandlers';

export const onRequest: PagesFunction<GeminiEnv> = async (context) => {
  return handleGeminiHealth(context.request, context.env, 'cloudflare-pages-function');
};
