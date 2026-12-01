import {GeminiEnv, handleSubtitleTranslate} from '../../_lib/geminiHandlers';

export const onRequestPost: PagesFunction<GeminiEnv> = async (context) => {
  return handleSubtitleTranslate(context.request, context.env);
};
