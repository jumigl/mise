import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// The icon already has its own cream ground and safe margins, so no extra padding.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, padding: 0.1, resizeOptions: { background: '#F2E9D6' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#F2E9D6' } },
  },
  images: ['public/favicon.svg'],
})
