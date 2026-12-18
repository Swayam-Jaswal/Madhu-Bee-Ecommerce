import mongoose from 'mongoose';

const { Schema } = mongoose;

// One document, _id 'store' (spec §5.6). Defaults marked [EDIT] are placeholders the owner
// changes in admin → Settings.
const imageSchema = new Schema({ url: String, publicId: String }, { _id: false });

const addressSchema = new Schema(
  {
    line1: { type: String, default: '' },
    line2: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    stateCode: { type: String, default: '' },
    pincode: { type: String, default: '' },
  },
  { _id: false },
);

const settingsSchema = new Schema(
  {
    _id: { type: String, default: 'store' },
    store: {
      name: { type: String, default: 'Madhu-Bee' },
      tagline: { type: String, default: 'pure Himalayan beeswax' },
      legalName: { type: String, default: '' }, // [EDIT]
      email: { type: String, default: '' }, // [EDIT]
      phone: { type: String, default: '' }, // [EDIT]
      address: { type: addressSchema, default: () => ({}) }, // [EDIT]
      grievanceOfficer: {
        name: { type: String, default: '' }, // [EDIT]
        email: { type: String, default: '' },
        phone: { type: String, default: '' },
      },
    },
    shipping: {
      flatFee: { type: Number, default: 9900 },
      freeAbove: { type: Number, default: 99900 },
      dispatchText: { type: String, default: 'Ships in 1–2 business days' },
      deliveryText: { type: String, default: 'Delivered in 3–7 business days' },
    },
    gst: {
      enabled: { type: Boolean, default: false },
      gstin: { type: String, default: '' },
      legalName: { type: String, default: '' },
      defaultRate: { type: Number, default: 5 },
      defaultHsn: { type: String, default: '3406' },
      signatureImage: { type: imageSchema, default: null },
    },
    storefront: {
      announcement: {
        text: { type: String, default: 'Free shipping on orders above ₹999' },
        link: { type: String, default: '/shop' },
        isActive: { type: Boolean, default: true },
      },
      storeOpen: { type: Boolean, default: true },
      closedMessage: {
        type: String,
        default: 'We are taking a short break. Orders reopen soon.',
      },
    },
    inventory: {
      lowStockThreshold: { type: Number, default: 5 },
    },
    social: {
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
      whatsapp: { type: String, default: '' }, // 10-digit number; shows a chat button when set
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, minimize: false },
);

export const Settings = mongoose.models.Settings ?? mongoose.model('Settings', settingsSchema);
