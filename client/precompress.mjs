// Derlemeden sonra büyük dosyaların .br kopyasını üretir; sunucu her istekte yeniden sıkıştırmaz.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const dir = new URL('./dist/assets/', import.meta.url);
for (const name of readdirSync(dir).filter((f) => /\.(wasm|js|css)$/.test(f))) {
  const source = readFileSync(new URL(name, dir));
  const packed = brotliCompressSync(source, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: source.length },
  });
  writeFileSync(new URL(`${name}.br`, dir), packed);
}
