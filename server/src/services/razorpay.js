import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
let sdk;
async function call(run, refund = false) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)
    throw new AppError(
      503,
      'PAYMENT_UNAVAILABLE',
      'Payments are not configured yet. Your cart is saved.',
    );
  sdk ??= new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  let timer;
  try {
    return await Promise.race([
      run(sdk),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('timeout')), 15000);
      }),
    ]);
  } catch (error) {
    if (refund && !(error?.statusCode >= 400 && error.statusCode < 500))
      throw new AppError(
        502,
        'REFUND_UNCONFIRMED',
        'Razorpay did not confirm this refund. Check the payment in Razorpay before trying again.',
      );
    throw new AppError(
      502,
      'PAYMENT_PROVIDER_ERROR',
      'Razorpay could not confirm this request. Please check the payment status.',
    );
  } finally {
    clearTimeout(timer);
  }
}
export const createPayment = (data) => call((r) => r.orders.create(data));
export const refundPayment = (id, data) => call((r) => r.payments.refund(id, data), true);
