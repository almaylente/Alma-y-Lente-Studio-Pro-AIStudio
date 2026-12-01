import {GeminiEnv, handlePhotoRetouch} from '../../_lib/geminiHandlers';

export const onRequestPost: PagesFunction<GeminiEnv> = async (context) => {
  return handlePhotoRetouch(context.request, context.env);
};
