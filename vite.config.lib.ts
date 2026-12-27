import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue2';
import { resolve } from 'path';

// Peers stay external; cropperjs + mime are bundled (they are the implementation core,
// and bundling cropperjs pulls its CSS into the single style.css).
const EXTERNAL = new Set([
  'vue',
  'vue-demi',
  '@vue/composition-api',
  'bootstrap-vue',
  'portal-vue',
]);

export default defineConfig({
  plugins: [vue()],
  esbuild: {
    pure: ['console.log', 'console.debug', 'console.info'],
  },
  // Inline (empty) PostCSS config so Vite does not climb to the app's postcss.config.js.
  css: {
    postcss: {},
  },
  build: {
    lib: {
      entry: resolve(__dirname, 'index.ts'),
      name: 'VueImageCrop',
      formats: ['es', 'cjs'],
      fileName: (format) => `vue-image-crop.${format === 'es' ? 'es' : 'cjs'}.js`,
    },
    cssCodeSplit: false,
    rollupOptions: {
      external: (id) => EXTERNAL.has(id) || id.startsWith('bootstrap-vue/'),
      output: {
        globals: {
          vue: 'Vue',
          'vue-demi': 'VueDemi',
        },
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.css')) return 'style.css';
          return 'assets/[name][extname]';
        },
      },
    },
  },
});
