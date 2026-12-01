import {GeminiEnv, handlePhotoAnalyze} from '../../_lib/geminiHandlers';

export const onRequestPost: PagesFunction<GeminiEnv> = async (context) => {
  return handlePhotoAnalyze(context.request, context.env);
};
