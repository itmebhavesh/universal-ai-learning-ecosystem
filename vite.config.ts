import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  handleAiTeacherRequest,
  handleAiTeacherStatusRequest,
} from './server/aiTeacherHandler.mjs';

function aiTeacherApiPlugin() {
  const attachMiddleware = (middlewares) => {
    middlewares.use('/api/ai-teacher', (req, res, next) => {
      const pathOnly = (req.url || '/').split('?')[0];
      if (pathOnly === '/status') {
        handleAiTeacherStatusRequest(req, res);
        return;
      }
      if (pathOnly !== '/' && pathOnly !== '') {
        next();
        return;
      }
      void handleAiTeacherRequest(req, res);
    });
  };

  return {
    name: 'ai-teacher-dev-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), aiTeacherApiPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
