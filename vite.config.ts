import { defineConfig } from 'vite'

// The aliases come from the `paths` block in tsconfig.json.
export default defineConfig({
    resolve: { tsconfigPaths: true },
    // The ranch, and the forward from its older address (ADR 0021). `lab.html` is for development and is not built.
    build: { rolldownOptions: { input: ['index.html', 'ranch.html'] } },
})
