// Print an HTML page in this folder to PDF with page numbers in the footer.
const { chromium } = require('playwright');
(async () => {
  const [src, out, label] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + __dirname + '/' + src, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const footer = label ? `<div style="width:100%;font:7.5pt sans-serif;color:#3B4668;padding:0 1.05in;display:flex;justify-content:space-between"><span>${label}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>` : '<span></span>';
  await p.pdf({ path: out, format: 'Letter', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: !!label, headerTemplate: '<span></span>', footerTemplate: footer });
  await b.close();
})();
