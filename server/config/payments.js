const stripeKey = process.env.STRIPE_SECRET_KEY || '';
const hasStripe = stripeKey !== '' && !stripeKey.includes('YOUR_STRIPE');

module.exports = {
  // null when no real key is configured
  stripe: hasStripe ? require('stripe')(stripeKey) : null,

  // orders without a payment are only for development and the public demo
  allowMockPayments:
    !hasStripe && (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production'),
};
