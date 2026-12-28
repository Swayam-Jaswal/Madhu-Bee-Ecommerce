import mongoose from 'mongoose';
import { Category, Coupon, Order, Product } from '../models/Commerce.js';
import { getSettings, orderAvailability } from './settings.js';
const { trusted } = mongoose;
const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
async function check(c, subtotal, user) {
  if (!c?.isActive) return ['COUPON_INVALID', "This code isn't valid"];
  if (c.startsAt && c.startsAt > Date.now())
    return ['COUPON_NOT_STARTED', "This code isn't active yet"];
  if (c.endsAt && c.endsAt < Date.now()) return ['COUPON_EXPIRED', 'This code has expired'];
  if (c.usageLimit != null && c.usedCount >= c.usageLimit)
    return ['COUPON_USED_UP', 'This code has been fully used'];
  if (c.minSubtotal > subtotal)
    return [
      'COUPON_MIN_SUBTOTAL',
      'Add ₹' + money.format((c.minSubtotal - subtotal) / 100) + ' more to use this code',
    ];
  if (user) {
    const filter = {
      user: user._id,
      status: trusted({ $in: ['paid', 'shipped', 'delivered', 'refunded'] }),
    };
    if ((await Order.countDocuments({ ...filter, 'coupon.code': c.code })) >= c.perUserLimit)
      return ['COUPON_ALREADY_USED', "You've already used this code"];
    if (c.firstOrderOnly && (await Order.exists(filter)))
      return ['COUPON_FIRST_ORDER_ONLY', 'This code is for first orders only'];
  }
}
export async function priceCart({ items, couponCode, user }) {
  const merged = new Map();
  for (const item of items) {
    const key = item.variantId.toLowerCase();
    const prev = merged.get(key);
    if (!prev && merged.size >= 20) continue;
    merged.set(key, {
      productId: item.productId.toLowerCase(),
      variantId: key,
      qty: Math.min(10, (prev?.qty ?? 0) + Math.max(1, Math.trunc(item.qty))),
    });
  }
  const code = couponCode?.trim().toUpperCase();
  const [settings, products, c] = await Promise.all([
    getSettings(),
    Product.find({
      _id: trusted({ $in: [...merged.values()].map((i) => i.productId) }),
      isActive: true,
    })
      .populate({ path: 'category', model: Category, match: { isActive: true }, select: '_id' })
      .lean(),
    code ? Coupon.findOne({ code }).lean() : null,
  ]);
  const lines = [...merged.values()].map((item) => {
    const p = products.find((p) => String(p._id) === item.productId && p.category);
    const v = p?.variants.find((v) => String(v._id) === item.variantId && v.isActive);
    if (!v || p.comingSoon || !v.stock || v.price < 100)
      return {
        ...item,
        qty: 0,
        maxQty: 0,
        issue: v ? 'OUT_OF_STOCK' : 'UNAVAILABLE',
        lineSubtotal: 0,
        lineDiscount: 0,
        lineTotal: 0,
      };
    const qty = Math.min(item.qty, v.stock);
    const image = p.images.find((i) => v.optionValues.includes(i.optionValue)) ?? p.images[0];
    return {
      ...item,
      qty,
      maxQty: Math.min(10, v.stock),
      issue: item.qty > qty ? 'QTY_REDUCED' : null,
      slug: p.slug,
      name: p.name,
      isSample: !!p.isSample,
      variantLabel: [...v.optionValues, ...(p.packSize > 1 ? ['Pack of ' + p.packSize] : [])].join(
        ' / ',
      ),
      image: image?.url,
      unitPrice: v.price,
      unitMrp: v.mrp,
      lineSubtotal: v.price * qty,
      lineDiscount: 0,
      lineTotal: v.price * qty,
      sku: v.sku,
      weightGrams: v.weightGrams,
      hsnCode: p.hsnCode,
      gstRate: p.gstRate,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.lineSubtotal, 0);
  let coupon = null,
    discount = 0;
  if (code) {
    const issue = await check(c, subtotal, user);
    if (issue) coupon = { code, applied: false, error: { code: issue[0], message: issue[1] } };
    else {
      coupon = { code, applied: true, description: c.description, type: c.type, value: c.value };
      if (c.type === 'percent')
        discount = Math.min(Math.floor((subtotal * c.value) / 100), c.maxDiscount ?? Infinity);
      if (c.type === 'flat') discount = c.value;
      discount = Math.max(0, Math.min(discount, subtotal - 100));
    }
  }
  if (discount) {
    let largest = lines[0],
      remaining = discount;
    for (const l of lines) {
      if (l.lineSubtotal > largest.lineSubtotal) largest = l;
      l.lineDiscount = Number((BigInt(l.lineSubtotal) * BigInt(discount)) / BigInt(subtotal));
      remaining -= l.lineDiscount;
    }
    largest.lineDiscount += remaining;
    for (const l of lines) l.lineTotal -= l.lineDiscount;
  }
  const freeShippingRemaining =
    coupon?.type === 'free_shipping'
      ? 0
      : Math.max(0, settings.shipping.freeAbove - subtotal + discount);
  const shippingFee = subtotal && freeShippingRemaining ? settings.shipping.flatFee : 0;
  const { storeOpen } = orderAvailability(settings);
  return {
    lines,
    subtotal,
    discount,
    shippingFee,
    total: subtotal - discount + shippingFee,
    coupon,
    freeShippingRemaining,
    storeOpen,
    canCheckout:
      storeOpen &&
      subtotal > 0 &&
      !lines.some((l) => l.issue || l.isSample) &&
      coupon?.applied !== false,
  };
}
