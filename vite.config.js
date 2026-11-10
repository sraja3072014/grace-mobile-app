import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const moduleId = id.replaceAll('\\', '/');

          if (moduleId.includes('/node_modules/@supabase/supabase-js/')) {
            return 'supabase';
          }

          if (moduleId.includes('/node_modules/lucide-react/')) {
            return 'lucide';
          }

          if (moduleId.includes('/node_modules/react-dom/')) {
            return 'react-dom';
          }

          if (moduleId.includes('/src/pages/')) {
            return `page-${moduleId.split('/src/pages/')[1].split('/')[0]}`;
          }

          if (moduleId.includes('/src/components/')) {
            const componentPath = moduleId.split('/src/components/')[1];
            const componentGroup = componentPath.includes('/')
              ? componentPath.split('/')[0]
              : 'root';
            return `components-${componentGroup}`;
          }

          if (moduleId.includes('/src/services/')) {
            return 'services';
          }
        },
      },
    },
  },
})
