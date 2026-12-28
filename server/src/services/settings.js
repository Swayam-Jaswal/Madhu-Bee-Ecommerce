import { Settings } from '../models/Settings.js';
import { env } from '../config/env.js';

// getSettings() with a 30-second in-memory cache (spec §3, §18). Creates the document with
// defaults on first read. Call clearSettingsCache() after saving settings.
const TTL_MS = 30_000;
let cache = null; // { value, expiresAt }

export async function getSettings() {
  if (cache && cache.expiresAt > Date.now()) return cache.value;
  let doc = await Settings.findById('store').lean();
  if (!doc) {
    try {
      await Settings.create({ _id: 'store' });
    } catch (err) {
      if (err?.code !== 11000) throw err; // another request created it first
    }
    doc = await Settings.findById('store').lean();
  }
  cache = { value: doc, expiresAt: Date.now() + TTL_MS };
  return doc;
}

export function clearSettingsCache() {
  cache = null;
}

// A deployment preview cannot accept orders, even when the saved admin switch is on.
export function orderAvailability({ storefront }) {
  if (env.STOREFRONT_PREVIEW)
    return { storeOpen: false, closedMessage: 'Store preview. Orders will open soon.' };
  return { storeOpen: storefront.storeOpen, closedMessage: storefront.closedMessage };
}

// Public settings DTO: never includes GSTIN details, inventory thresholds or updatedBy.
export function toPublicSettings(s) {
  return {
    store: {
      name: s.store.name,
      tagline: s.store.tagline,
      legalName: s.store.legalName,
      email: s.store.email,
      phone: s.store.phone,
      address: {
        line1: s.store.address?.line1 ?? '',
        line2: s.store.address?.line2 ?? '',
        city: s.store.address?.city ?? '',
        state: s.store.address?.state ?? '',
        stateCode: s.store.address?.stateCode ?? '',
        pincode: s.store.address?.pincode ?? '',
      },
      grievanceOfficer: {
        name: s.store.grievanceOfficer?.name ?? '',
        email: s.store.grievanceOfficer?.email ?? '',
        phone: s.store.grievanceOfficer?.phone ?? '',
      },
    },
    shipping: {
      flatFee: s.shipping.flatFee,
      freeAbove: s.shipping.freeAbove,
      dispatchText: s.shipping.dispatchText,
      deliveryText: s.shipping.deliveryText,
    },
    announcement: {
      text: s.storefront.announcement?.text ?? '',
      link: s.storefront.announcement?.link ?? '',
      isActive: Boolean(s.storefront.announcement?.isActive),
    },
    ...orderAvailability(s),
    gstEnabled: Boolean(s.gst?.enabled),
    social: {
      instagram: s.social?.instagram ?? '',
      facebook: s.social?.facebook ?? '',
      whatsapp: s.social?.whatsapp ?? '',
    },
  };
}
