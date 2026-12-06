import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built folder also works when opened from any sub-path
export default defineConfig({ plugins: [react()], base: './' });
