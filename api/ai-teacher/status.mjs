import { handleAiTeacherStatusRequest } from '../../server/aiTeacherHandler.mjs';

/**
 * Vercel Serverless Function entrypoint for GET /api/ai-teacher/status.
 */
export default function handler(req, res) {
  return handleAiTeacherStatusRequest(req, res);
}
