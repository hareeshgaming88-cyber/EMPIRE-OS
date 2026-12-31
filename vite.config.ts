import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'next/image': path.resolve(__dirname, 'lib/next-shims/image.tsx'),
        'next/link': path.resolve(__dirname, 'lib/next-shims/link.tsx'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: false,
      ws: false as const,
      watch: null,
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/three/')) return 'vendor-three';
            if (id.includes('/lucide-react/')) return 'vendor-icons';
            if (id.includes('/framer-motion/') || id.includes('/motion/')) return 'vendor-motion';
            if (id.includes('/jszip/') || id.includes('/react-markdown/')) return 'vendor-docs';
            if (id.includes('/react/') || id.includes('/react-dom/')) return 'vendor-react';
            return undefined;
          },
        },
      },
    },
  };
});
