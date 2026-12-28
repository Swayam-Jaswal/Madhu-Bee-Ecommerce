import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Order, Product } from '../../models/Commerce.js';
import { User } from '../../models/User.js';
import { validate } from '../../middleware/validate.js';
import { getSettings } from '../../services/settings.js';
import { dto } from '../catalog/routes.js';
export const dashboard = Router();
const day = 86400000;
export const istDate = (d) => new Date(+d + 19800000).toISOString().slice(0, 10);
export async function stats(range, now = new Date()) {
  const n = range === 'today' ? 1 : parseInt(range, 10);
  const start = new Date(istDate(now) + 'T00:00:00+05:30');
  const from = new Date(+start - (n - 1) * day);
  const date = { $gte: from, $lte: now };
  const threshold = (await getSettings()).inventory.lowStockThreshold;
  const orders = (f, sort) =>
    Order.find(
      f,
      'orderNumber customer.name createdAt payment.paidAt items.qty needsAttention pricing status',
    )
      .sort(sort)
      .limit(8)
      .lean()
      .then((xs) => xs.map(dto));
  const [[sales], newCustomers, refunds, toShip, attention, lowStock, recent] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $in: ['paid', 'shipped', 'delivered'] }, 'payment.paidAt': date } },
      {
        $facet: {
          days: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: '%Y-%m-%d',
                    date: '$payment.paidAt',
                    timezone: 'Asia/Kolkata',
                  },
                },
                orders: { $sum: 1 },
                revenue: { $sum: '$pricing.total' },
              },
            },
          ],
          products: [
            { $unwind: '$items' },
            {
              $group: {
                _id: '$items.product',
                name: { $first: '$items.name' },
                units: { $sum: '$items.qty' },
              },
            },
            { $sort: { units: -1 } },
            { $limit: 8 },
          ],
          coupons: [
            { $match: { 'coupon.code': { $type: 'string', $ne: '' } } },
            {
              $group: {
                _id: '$coupon.code',
                uses: { $sum: 1 },
                discount: { $sum: '$pricing.discount' },
              },
            },
            { $sort: { uses: -1 } },
            { $limit: 8 },
          ],
        },
      },
    ]),
    User.countDocuments({ role: 'customer', createdAt: mongoose.trusted({ ...date }) }),
    Order.aggregate([
      { $match: { 'refund.processedAt': date, 'refund.status': 'processed' } },
      { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$refund.amount' } } },
    ]),
    orders({ status: 'paid' }, { 'payment.paidAt': 1 }),
    orders({ needsAttention: mongoose.trusted({ $ne: null }) }, { updatedAt: -1 }),
    Product.aggregate([
      { $match: { isActive: true, isSample: { $ne: true }, comingSoon: { $ne: true } } },
      { $unwind: '$variants' },
      { $match: { 'variants.isActive': true, 'variants.stock': { $lte: threshold } } },
      { $sort: { 'variants.stock': 1 } },
      { $limit: 12 },
      {
        $project: {
          name: 1,
          sku: '$variants.sku',
          label: '$variants.optionValues',
          stock: '$variants.stock',
        },
      },
    ]),
    orders({ 'payment.paidAt': mongoose.trusted({ $type: 'date' }) }, { 'payment.paidAt': -1 }),
  ]);
  const days = Array.from({ length: n }, (_, i) => {
    const date = istDate(+from + i * day),
      row = sales.days.find((x) => x._id === date);
    return { date, orders: row?.orders || 0, revenue: row?.revenue || 0 };
  });
  const revenue = days.reduce((sum, d) => sum + d.revenue, 0),
    count = days.reduce((sum, d) => sum + d.orders, 0);
  return {
    days,
    revenue,
    orders: count,
    average: count ? Math.round(revenue / count) : 0,
    newCustomers,
    refunds: refunds[0] || { amount: 0, count: 0 },
    products: sales.products,
    coupons: sales.coupons,
    toShip,
    attention,
    lowStock,
    recent,
  };
}
dashboard.get(
  '/stats',
  validate({ query: z.object({ range: z.enum(['today', '7d', '30d', '90d']).default('30d') }) }),
  async (req, res) => res.json(await stats(req.valid.query.range)),
);
