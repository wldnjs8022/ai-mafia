import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // claude.ai 페이지에서도 그대로 열리도록 상대 경로로 부른다
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2023',
    // 연습 모드 대본이 크다. 내 컴퓨터에서 한 번 여는 화면이라 나누지 않는다
    chunkSizeWarningLimit: 1000,
  },
});
