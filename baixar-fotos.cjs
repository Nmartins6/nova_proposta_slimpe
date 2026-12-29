const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);

async function main() {
  const files = ['index.html', 'slimpe-portatil.html'];
  const pages = files.map(file => fs.readFileSync(file, 'utf8'));
  const pattern = /<img src="(https:\/\/slimpe\.com\/(?:images\/tratamentos|assets)\/[\w-]+\.webp)"/g;
  const urls = [...new Set(Array.from(pages[0].matchAll(pattern), m => m[1]))];
  if (!urls.length && pages[0].includes('src="assets/slimpe/')) {
    console.log('As fotos ja foram incorporadas.');
    return;
  }
  if (urls.length !== 17 || !urls.every(url => pages[1].includes(url)))
    throw Error('Confira os enderecos das 17 fotos nos dois HTMLs.');
  const photos = new Map();
  const pending = urls.slice();
  async function download() {
    while (pending.length) {
      const url = pending.shift();
      const response = await fetch(url, {signal: AbortSignal.timeout(30000)});
      if (!response.ok) throw Error(url + ' HTTP ' + response.status);
      const data = Buffer.from(await response.arrayBuffer());
      if (data.toString('ascii',0,4) !== 'RIFF' || data.toString('ascii',8,12) !== 'WEBP'
          || data.length < 32 || data.readUInt32LE(4) + 8 !== data.length)
        throw Error('WebP invalido: ' + url);
      if ([...photos.values()].some(other => other.equals(data)))
        throw Error('Foto repetida: ' + url);
      photos.set(url, data);
      console.log(photos.size + '/17', path.basename(url));
    }
  }
  await Promise.all([download(), download(), download()]);
  fs.mkdirSync('assets/slimpe', {recursive:true});
  for (const [url, data] of photos) {
    const src = 'assets/slimpe/' + path.basename(url);
    fs.writeFileSync(src, data);
    pages[0] = pages[0].replaceAll(url, src);
    pages[1] = pages[1].replaceAll(url, 'data:image/webp;base64,' + data.toString('base64'));
  }
  files.forEach((file,i) => fs.writeFileSync(file + '.tmp', pages[i]));
  files.forEach(file => fs.renameSync(file + '.tmp', file));
  console.log('12 fotos dos tratamentos e 5 dos exames salvas nos dois HTMLs.');
}
main().catch(error => { console.error(error.cause || error); process.exitCode = 1; });
