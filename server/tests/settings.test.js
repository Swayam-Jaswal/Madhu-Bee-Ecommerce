import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Settings } from '../src/models/Settings.js';
import { clearSettingsCache } from '../src/services/settings.js';

describe('GET /api/settings/public', () => {
  it('creates the settings document with the defaults on first read', async () => {
    clearSettingsCache();
    expect(await Settings.countDocuments()).toBe(0);
    const res = await request(createApp()).get('/api/settings/public');
    expect(res.status).toBe(200);
    expect(await Settings.countDocuments()).toBe(1);
    expect(res.body.store.name).toBe('Madhu-Bee');
    expect(res.body.store.tagline).toBe('pure Himalayan beeswax');
    expect(res.body.shipping).toEqual({
      flatFee: 9900,
      freeAbove: 99900,
      dispatchText: 'Ships in 1–2 business days',
      deliveryText: 'Delivered in 3–7 business days',
    });
    expect(res.body.storeOpen).toBe(true);
    expect(res.body.closedMessage).toBe('We are taking a short break. Orders reopen soon.');
    expect(res.body.gstEnabled).toBe(false);
    expect(res.body.store.grievanceOfficer).toEqual({ name: '', email: '', phone: '' });
    expect(res.body.social).toEqual({ instagram: '', facebook: '', whatsapp: '' });
  });

  it('never exposes GSTIN details, inventory or updatedBy', async () => {
    await Settings.updateOne(
      { _id: 'store' },
      {
        $set: {
          'gst.gstin': '27ABCDE1234F1Z5',
          'gst.legalName': 'Secret Pvt Ltd',
          'inventory.lowStockThreshold': 9,
        },
      },
    );
    clearSettingsCache();
    const res = await request(createApp()).get('/api/settings/public');
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('27ABCDE1234F1Z5');
    expect(text).not.toContain('Secret Pvt Ltd');
    expect(res.body).not.toHaveProperty('gst');
    expect(res.body).not.toHaveProperty('inventory');
    expect(res.body).not.toHaveProperty('updatedBy');
    expect(res.body).not.toHaveProperty('_id');
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'announcement',
        'closedMessage',
        'gstEnabled',
        'shipping',
        'social',
        'store',
        'storeOpen',
      ].sort(),
    );
  });
});
