import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
const common = {
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: String,
  sortOrder: { type: Number, default: 0 },
};
const image = { url: String, publicId: String };
export const Category = model(
  'Category',
  new Schema(
    {
      ...common,
      name: { type: String, unique: true, required: true },
      image: { type: image, default: null },
      isActive: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);
const product = new Schema(
  {
    ...common,
    category: { type: id, ref: 'Category', required: true },
    packSize: { type: Number, default: 1 },
    genericName: { type: String, default: 'Beeswax candle' },
    shortDescription: String,
    highlights: [String],
    options: [
      { _id: false, name: String, values: [{ _id: false, value: String, swatch: String }] },
    ],
    variants: [
      {
        sku: { type: String, required: true, uppercase: true },
        optionValues: [String],
        price: Number,
        mrp: Number,
        stock: Number,
        weightGrams: Number,
        burnTimeHours: Number,
        dimensions: String,
        isActive: { type: Boolean, default: true },
        retired: Boolean,
      },
    ],
    images: [{ _id: false, ...image, alt: String, optionValue: String }],
    specs: {
      waxType: { type: String, default: '100% pure Himalayan beeswax' },
      wick: String,
      scent: String,
      burnTimeHours: Number,
      dimensions: String,
      care: String,
    },
    tags: [String],
    countryOfOrigin: { type: String, default: 'India' },
    hsnCode: { type: String, default: '3406' },
    gstRate: { type: Number, default: 5 },
    isActive: { type: Boolean, default: false },
    isSample: { type: Boolean, default: false },
    comingSoon: { type: Boolean, default: false },
    isFeatured: Boolean,
    soldCount: { type: Number, default: 0 },
    priceMin: Number,
    priceMax: Number,
    mrpAtMin: Number,
    colorValues: [String],
    seoTitle: String,
    seoDescription: String,
    updatedBy: id,
  },
  { timestamps: true, optimisticConcurrency: true },
);
product.index({ 'variants.sku': 1 }, { unique: true });
product.index({ isActive: 1, category: 1 });
product.index({ colorValues: 1 });
product.index(
  { name: 'text', tags: 'text', shortDescription: 'text', description: 'text' },
  { weights: { name: 10, tags: 5, shortDescription: 3, description: 1 } },
);
export const colorIndex = (p) => p.options.findIndex((o) => /^colou?r$/i.test(o.name));
product.pre('save', function () {
  const active = this.variants.filter((v) => v.isActive).sort((a, b) => a.price - b.price);
  this.priceMin = active[0]?.price ?? 0;
  this.priceMax = active.at(-1)?.price ?? 0;
  this.mrpAtMin = active[0]?.mrp ?? 0;
  const i = colorIndex(this);
  this.colorValues = i < 0 ? [] : [...new Set(active.map((v) => v.optionValues[i].toLowerCase()))];
});
export const Product = model('Product', product);
export const Coupon = model(
  'Coupon',
  new Schema(
    {
      code: { type: String, unique: true, uppercase: true, required: true },
      description: String,
      type: String,
      value: Number,
      maxDiscount: Number,
      minSubtotal: { type: Number, default: 0 },
      startsAt: Date,
      endsAt: Date,
      usageLimit: Number,
      usedCount: { type: Number, default: 0 },
      perUserLimit: { type: Number, default: 1 },
      firstOrderOnly: Boolean,
      isActive: { type: Boolean, default: true },
      updatedBy: id,
    },
    { timestamps: true },
  ),
);
const order = new Schema(
  {
    orderNumber: { type: String, unique: true },
    user: id,
    customer: { name: String, email: String, phone: String },
    items: [
      {
        _id: false,
        product: id,
        variantId: id,
        sku: String,
        name: String,
        variantLabel: String,
        image: String,
        unitPrice: Number,
        unitMrp: Number,
        qty: Number,
        lineSubtotal: Number,
        lineDiscount: Number,
        lineTotal: Number,
        hsnCode: String,
        gstRate: Number,
        weightGrams: Number,
      },
    ],
    shippingAddress: Object,
    giftNote: String,
    coupon: { type: Object, default: null },
    pricing: { subtotal: Number, discount: Number, shippingFee: Number, total: Number },
    status: String,
    checkoutKey: String,
    stockDeducted: { type: Boolean, default: false },
    needsAttention: { type: String, default: null },
    payment: {
      razorpayOrderId: String,
      razorpayPaymentId: String,
      method: String,
      amountPaid: Number,
      paidAt: Date,
    },
    shipment: {
      courier: String,
      trackingNumber: String,
      trackingUrl: String,
      shippedAt: Date,
      deliveredAt: Date,
    },
    refund: { type: Object, default: null },
    refundLock: String,
    invoice: Object,
    creditNote: Object,
    cancelReason: String,
    statusHistory: [
      { _id: false, status: String, at: { type: Date, default: Date.now }, by: id, note: String },
    ],
  },
  { timestamps: true },
);
for (const field of ['payment.razorpayOrderId', 'invoice.number', 'checkoutKey'])
  order.index(
    { ...(field === 'checkoutKey' ? { user: 1 } : {}), [field]: 1 },
    { unique: true, partialFilterExpression: { [field]: { $type: 'string' } } },
  );
order.index({ 'payment.paidAt': -1 });
order.index({ user: 1, createdAt: -1 });
order.index({ status: 1, createdAt: -1 });
order.index({ 'coupon.code': 1, user: 1 });
order.index(
  { needsAttention: 1 },
  { partialFilterExpression: { needsAttention: { $type: 'string' } } },
);
export const Order = model('Order', order);
export const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
export async function nextNumber(key, session) {
  return (
    await Counter.findOneAndUpdate(
      { _id: key },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after', session },
    )
  ).seq;
}
