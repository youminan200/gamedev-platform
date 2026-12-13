// Generate native assets from the existing logo without modifying the web icon.
const fs = require('node:fs');
const { PNG } = require('pngjs');
const src = PNG.sync.read(fs.readFileSync('assets/icon.png'));
if (src.width !== src.height) throw Error('Expected square assets/icon.png');

function render(filename, inset, opaque) {
  const size = 1024;
  const out = new PNG({ width: size, height: size });
  out.data.fill(0);
  for (let y = inset; y < size - inset; ++y) {
    const sy = Math.floor((y - inset) * src.height / (size - 2 * inset));
    for (let x = inset; x < size - inset; ++x) {
      const sx = Math.floor((x - inset) * src.width / (size - 2 * inset));
      const i = (sy * src.width + sx) * 4;
      const j = (y * size + x) * 4;
      const alpha = opaque ? src.data[i + 3] / 255 : 1;
      for (let c = 0; c < 3; ++c) {
        out.data[j + c] = Math.round(src.data[i + c] * alpha + [15, 19, 26][c] * (1 - alpha));
      }
      out.data[j + 3] = opaque ? 255 : src.data[i + 3];
    }
  }
  fs.writeFileSync(filename, PNG.sync.write(out, { colorType: opaque ? 2 : 6 }));
}

render('assets/store-icon.png', 0, true);
render('assets/store-foreground.png', 210, false);
