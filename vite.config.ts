import { defineConfig } from 'vite'

// The aliases come from the `paths` block in tsconfig.json.
export default defineConfig({
    resolve: { tsconfigPaths: true },
    // The plain page and the ranch (ADR 0019). `lab.html` is for development and is not built.
    build: { rolldownOptions: { input: ['index.html', 'ranch.html'] } },
})
