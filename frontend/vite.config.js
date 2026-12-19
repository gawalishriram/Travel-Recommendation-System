import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function attachProxyErrorHandler(proxy) {
  proxy.on('error', (_err, _req, res) => {
    if (!res.headersSent) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        success: false,
        message: 'Backend server is unreachable on port 8080. Please start the Spring Boot server and try again.',
      })
    );
  });
}

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-leaflet': ['leaflet'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/backend': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/backend/, ''),
        configure: attachProxyErrorHandler,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/backend': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/backend/, ''),
        configure: attachProxyErrorHandler,
      },
    },
  },
});
