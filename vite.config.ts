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
  build: {
    // pdfjs-dist runtime chunk (~501 kB minified / ~150 kB gzip) is loaded dynamically
    // on-demand only when PDF extraction runs; main entry and all route chunks are < 225 kB.
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
});
