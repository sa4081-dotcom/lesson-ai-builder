import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import handleAnalyzeLesson from './api/analyze-lesson.ts';
import handleAskLesson from './api/ask-lesson.ts';
import handleGenerate from './api/generate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createServer() {
  const app = express();
  app.use(express.json({limit: '60mb'}));

  app.all(['/api/generate', '/lesson-ai-builder/api/generate'], handleGenerate);
  app.all(['/api/analyze-lesson', '/lesson-ai-builder/api/analyze-lesson'], handleAnalyzeLesson);
  app.all(['/api/ask-lesson', '/lesson-ai-builder/api/ask-lesson'], handleAskLesson);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use('/lesson-ai-builder', express.static(distPath));
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
