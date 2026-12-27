import {defineConfig} from 'vite'
export default defineConfig({
  base:'./',
  // The offline package contains one module, including Three and the inline
  // armour worker. Splitting it into remote chunks breaks file:// launches.
  build:{target:'es2022',assetsInlineLimit:0,chunkSizeWarningLimit:1300,minify:'esbuild'},
  server:{host:'127.0.0.1',watch:{ignored:['**/.tmp/**','**/design/**','**/tests/captures/**','**/Koenigsfall.html','**/Koenigsfall.html.next']}}
})
