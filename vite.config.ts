import { defineConfig } from 'vite'

// The aliases come from the `paths` block in tsconfig.json.
export default defineConfig({
    resolve: { tsconfigPaths: true },
})
