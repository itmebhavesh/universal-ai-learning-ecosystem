import { handleAiTeacherRequest } from '../server/aiTeacherHandler.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * Vercel Serverless Function entrypoint for POST /api/ai-teacher (and OPTIONS).
 */
export default async function handler(req, res) {
  return handleAiTeacherRequest(req, res);
}
