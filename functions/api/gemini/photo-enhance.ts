import {GeminiEnv, handlePhotoEnhance} from '../../_lib/geminiHandlers';

export const onRequestPost: PagesFunction<GeminiEnv> = async (context) => {
  return handlePhotoEnhance(context.request, context.env);
};
