import { defineConfig } from 'vite';

// Saat dev, jalankan api/*.js lewat middleware Vite (di Vercel berjalan sebagai Function).
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/leaderboard', async (req, res) => {
      const { default: handler } = await server.ssrLoadModule('/api/leaderboard.js');
      let body = '';
      for await (const c of req) body += c;
      req.body = body;
      req.url = '/api/leaderboard' + (req.url === '/' ? '' : req.url);
      res.status = code => ((res.statusCode = code), res);
      res.json = obj => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
      await handler(req, res);
    });
  },
};

// three.js memang besar (~750 kB): naikkan batas supaya peringatan chunk tidak muncul
export default defineConfig({ plugins: [devApi], build: { chunkSizeWarningLimit: 1000 } });
