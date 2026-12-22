const { stripe } = require('../config/payments');
const { priceItems } = require('../utils/pricing');

// create a stripe payment intent
exports.createPaymentIntent = async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(503).json({ success: false, message: 'Payments are not configured' });
    }

    const { lines, totalCents } = await priceItems(req.body.items);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: totalCents,
      currency: 'usd',
      metadata: {
        userId: req.user._id.toString(),
        itemCount: lines.length.toString(),
      },
    });

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      amount: totalCents,
    });
  } catch (error) {
    next(error);
  }
};
