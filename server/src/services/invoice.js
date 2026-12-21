import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';
import { nextNumber } from '../models/Commerce.js';
import { env } from '../config/env.js';
export function financialYear(date) {
  const local = new Date(+date + 19800000);
  const y = local.getUTCFullYear() - (local.getUTCMonth() < 3 ? 1 : 0);
  return String(y).slice(-2) + '-' + String(y + 1).slice(-2);
}
export async function documentNumber(credit, session, date = new Date()) {
  const fy = financialYear(date);
  const seq = await nextNumber((credit ? 'creditnote-' : 'invoice-') + fy, session);
  return { number: (credit ? 'CN/' : 'MB/') + fy + '/' + String(seq).padStart(5, '0'), date };
}
const small =
  'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(
    ' ',
  );
function words(n) {
  if (n < 20) return small[n];
  const [scale, label] = [
    [10000000, 'Crore'],
    [100000, 'Lakh'],
    [1000, 'Thousand'],
    [100, 'Hundred'],
    [10, ''],
  ].find(([s]) => n >= s);
  const prefix =
    scale === 10
      ? '_ _ Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ')[Math.floor(n / 10)]
      : words(Math.floor(n / scale)) + ' ' + label;
  return prefix + (n % scale ? ' ' + words(n % scale) : '');
}
export function invoiceData(o, { store, gst }) {
  const a = o.shippingAddress;
  const isInterState = gst.gstin.slice(0, 2) !== a.stateCode;
  const items = [...o.items];
  if (o.pricing.shippingFee)
    items.push({
      name: 'Shipping',
      hsnCode: gst.defaultHsn,
      qty: 1,
      unitPrice: o.pricing.shippingFee,
      lineDiscount: 0,
      lineTotal: o.pricing.shippingFee,
      gstRate: gst.defaultRate,
    });
  const lines = items.map((l) => {
    const total = l.lineTotal,
      rate = l.gstRate,
      taxable = Math.round((total * 100) / (100 + rate)),
      tax = total - taxable,
      cgst = isInterState ? 0 : Math.round(tax / 2);
    return {
      description: [l.name, l.variantLabel].filter(Boolean).join(' · '),
      hsn: l.hsnCode,
      qty: l.qty,
      unitPrice: l.unitPrice,
      discount: l.lineDiscount,
      taxable,
      rate,
      cgst,
      sgst: isInterState ? 0 : tax - cgst,
      igst: isInterState ? tax : 0,
      total,
    };
  });
  const totals = Object.fromEntries(
    ['taxable', 'cgst', 'sgst', 'igst', 'total'].map((k) => [
      k,
      lines.reduce((s, l) => s + l[k], 0),
    ]),
  );
  return {
    supplier: {
      legalName: gst.legalName,
      gstin: gst.gstin,
      address: store.address,
      email: store.email,
      phone: store.phone,
      signature: gst.signatureImage?.url,
    },
    recipient: { name: a.fullName, address: a, state: a.state, stateCode: a.stateCode },
    placeOfSupply: { state: a.state, stateCode: a.stateCode },
    isInterState,
    lines,
    totals,
    amountInWords:
      'Rupees ' +
      words(Math.floor(totals.total / 100)) +
      (totals.total % 100 ? ' and ' + words(totals.total % 100) + ' Paise' : '') +
      ' Only',
  };
}
const date = (d) =>
  new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
const money = (n) => (n / 100).toFixed(2);
const address = (a) =>
  [a.line1, a.line2, a.landmark, a.city, a.state, a.stateCode && '(' + a.stateCode + ')', a.pincode]
    .filter(Boolean)
    .join(', ');
async function signature(url) {
  if (
    !url?.startsWith('https://res.cloudinary.com/' + env.CLOUDINARY_CLOUD_NAME + '/image/upload/')
  )
    return;
  try {
    const r = await fetch(url.replace('/image/upload/', '/image/upload/w_360,f_png/'), {
      signal: AbortSignal.timeout(4000),
      redirect: 'error',
    });
    if (r.ok && r.headers.get('content-type') === 'image/png')
      return Buffer.from(await r.arrayBuffer());
  } catch {
    /* Optional image. The document remains available during media outages. */
  }
}
export async function pdf(o, credit = false) {
  const i = o.invoice,
    d = credit ? o.creditNote : i,
    s = i.supplier;
  const img = await signature(s.signature);
  const doc = new PDFDocument({ size: 'A4', margin: 34 });
  const chunks = [];
  const result = new Promise((resolve, reject) => {
    doc.on('data', (v) => chunks.push(v));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  doc
    .font(fileURLToPath(new URL('../../fonts/Inter_400Regular.ttf', import.meta.url)))
    .fillColor('#2b2016');
  doc
    .fontSize(22)
    .text(credit ? 'Credit Note' : 'Tax Invoice')
    .moveDown(0.3);
  doc.fontSize(11).text(d.number + '   ·   ' + date(d.date) + '   ·   Order ' + o.orderNumber);
  if (credit) doc.text('Against invoice ' + i.number + ' dated ' + date(i.date));
  doc
    .moveDown()
    .fontSize(10)
    .text(s.legalName + '   ·   GSTIN ' + s.gstin)
    .text(address(s.address))
    .moveDown();
  doc
    .text('Bill to / Ship to   ·   ' + i.recipient.name)
    .text(address(i.recipient.address))
    .text('Place of supply   ·   ' + i.placeOfSupply.state + ' (' + i.placeOfSupply.stateCode + ')')
    .moveDown();
  doc.text('All amounts in ₹').moveDown(0.5);
  const widths = [129, 43, 24, 55, 54, 58, 36, 65, 62];
  function row(cells, shade = false) {
    doc.fontSize(8);
    const height =
      Math.max(...cells.map((c, j) => doc.heightOfString(String(c), { width: widths[j] - 6 }))) +
      14;
    if (doc.y + height > 780) {
      doc.addPage();
      header();
    }
    const y = doc.y;
    if (shade) doc.rect(34, y, 526, height).fill('#f3ebdd').fillColor('#2b2016');
    let x = 34;
    cells.forEach((c, j) => {
      doc.text(String(c), x + 3, y + 6, { width: widths[j] - 6, align: j < 2 ? 'left' : 'right' });
      x += widths[j];
    });
    doc
      .moveTo(34, y + height)
      .lineTo(560, y + height)
      .strokeColor('#e4d9c6')
      .stroke();
    doc.x = 34;
    doc.y = y + height;
  }
  function header() {
    row(
      [
        'Description',
        'HSN',
        'Qty',
        'Unit',
        'Discount',
        'Taxable',
        'GST',
        i.isInterState ? 'IGST' : 'CGST / SGST',
        'Total',
      ],
      true,
    );
  }
  const taxes = (l) => (i.isInterState ? money(l.igst) : money(l.cgst) + ' / ' + money(l.sgst));
  header();
  for (const l of i.lines)
    row([
      l.description,
      l.hsn,
      l.qty,
      money(l.unitPrice),
      money(l.discount),
      money(l.taxable),
      l.rate + '%',
      taxes(l),
      money(l.total),
    ]);
  row(
    ['Total', '', '', '', '', money(i.totals.taxable), '', taxes(i.totals), money(i.totals.total)],
    true,
  );
  if (doc.y > 625) doc.addPage();
  doc
    .fontSize(10)
    .moveDown()
    .text(i.amountInWords)
    .moveDown()
    .text('Tax payable on reverse charge: No');
  if (img) doc.image(img, 420, doc.y, { fit: [120, 42] });
  doc
    .moveDown(4)
    .text('Authorised Signatory', { align: 'right' })
    .moveDown()
    .fontSize(9)
    .text([s.email, s.phone].filter(Boolean).join(' · '));
  doc.end();
  return result;
}
