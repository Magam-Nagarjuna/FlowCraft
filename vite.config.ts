import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//,
              priority: 25,
            },
            {
              name: 'supabase-vendor',
              test: /node_modules\/@supabase\//,
              priority: 20,
            },
            {
              name: 'xyflow-vendor',
              test: /node_modules\/@xyflow\//,
              priority: 15,
            },
            {
              name: 'icons-vendor',
              test: /node_modules\/lucide-react\//,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
