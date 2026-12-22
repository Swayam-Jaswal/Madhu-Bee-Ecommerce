// Compare PNGs in CSS pixels. This is a review aid, not an assertion that fixtures
// with different text, stock, provider controls or totals should be identical.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function compare(browser, root, out, refs, rows) {
  const sheet = await browser.newPage();
  const docs = join(root, 'Docs/design files/madhu-bee-design');
  const source = existsSync(join(docs, 'pages.json')) ? docs : join(root, 'design');
  const results = [];
  const panels = [];
  for (const d of refs)
    for (const x of [d, ...d.states]) {
      const key = basename(x.screenshot, '.png');
      const reference = join(source, x.screenshot),
        actual = join(out, key + '.png');
      const brand = d.group === '01-brand';
      const available = brand
        ? key !== 'Main' && existsSync(actual)
        : rows.some((r) => r.key === key);
      const stats = available
        ? await sheet.evaluate(
            async ({ urls, width }) => {
              const images = await Promise.all(
                urls.map(async (src) => {
                  const img = new globalThis.Image();
                  img.src = src;
                  await img.decode();
                  return img;
                }),
              );
              const heights = images.map((img) => Math.round((img.height * width) / img.width));
              const height = Math.max(...heights);
              const [a, b] = images.map((img, i) => {
                const canvas = globalThis.document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const c = canvas.getContext('2d');
                c.drawImage(img, 0, 0, width, heights[i]);
                return c.getImageData(0, 0, width, height).data;
              });
              let different = 0;
              for (let j = 0; j < a.length; j += 4) {
                if (
                  Math.max(
                    Math.abs(a[j] - b[j]),
                    Math.abs(a[j + 1] - b[j + 1]),
                    Math.abs(a[j + 2] - b[j + 2]),
                    Math.abs(a[j + 3] - b[j + 3]),
                  ) > 24
                )
                  different++;
              }
              return {
                heights,
                changedPercent: Math.round((different * 1000) / (width * height)) / 10,
              };
            },
            {
              width: d.designWidth,
              urls: [reference, actual].map(
                (path) => 'data:image/png;base64,' + readFileSync(path).toString('base64'),
              ),
            },
          )
        : null;
      results.push({ key, ...stats });
      const summary = stats
        ? stats.heights.join(' / ') + ' px high · ' + stats.changedPercent + '% changed'
        : brand
          ? 'Brand board, reference only'
          : 'Capture missing';
      const src = pathToFileURL(reference).href;
      panels.push(
        '<section id="' +
          key +
          '"><h2>' +
          key +
          ' <small>' +
          summary +
          '</small></h2><div><a href="' +
          src +
          '"><img loading="lazy" src="' +
          src +
          '" alt="Design"></a>' +
          (available
            ? '<a href="' + key + '.png"><img loading="lazy" src="' + key + '.png" alt="Site"></a>'
            : '') +
          '</div></section>',
      );
    }
  await sheet.close();
  const report = join(out, 'index.html');
  writeFileSync(join(out, 'comparison.json'), JSON.stringify(results, null, 2));
  writeFileSync(
    report,
    `<!doctype html><html lang="en"><meta charset="UTF-8"><title>Madhu-Bee design review</title>
 <style>body{margin:0;background:#fbf7ef;color:#2b2016;font:16px system-ui}header{background:#2b2016;color:#fbf7ef;padding:20px 4vw}section{padding:12px 4vw;border-bottom:1px solid #ddd}h2{font-size:20px}div{display:grid;grid-template-columns:1fr 1fr;gap:16px}img{display:block;width:100%;max-width:900px;margin:auto;box-shadow:0 0 0 1px #e4d9c6}small{font-size:14px;color:#6e5f4e}input{padding:10px;min-width:240px}</style>
 <header><h1>Madhu-Bee design review</h1><p>Left is the design. Right is the local build with synthetic shop data. Click an image for full size.</p>
 <p>Images are scaled to the design width. The difference counts pixels where any channel differs by more than 24 out of 255. It includes height, text, inventory and image changes. It does not measure usability or accuracy of the business logic.</p>
 <input type="search" aria-label="Filter pages" placeholder="Filter pages" oninput="for(const s of document.querySelectorAll('section'))s.hidden=!s.id.toLowerCase().includes(this.value.toLowerCase())"></header>` +
      panels.join('') +
      '</html>',
  );
  console.log(report);
}
