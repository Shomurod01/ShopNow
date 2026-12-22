const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const { stripe, allowMockPayments } = require('../config/payments');
const { priceItems, takeStock, returnStock } = require('../utils/pricing');

// Asks Stripe about the payment instead of trusting what the browser says about it.
const verifyPayment = async (paymentId, user, totalCents) => {
  const reject = (message) => {
    throw Object.assign(new Error(message), { statusCode: 402 });
  };

  if (!stripe) {
    if (allowMockPayments) {
      return { method: 'mock', result: { status: 'simulated', updateTime: new Date().toISOString() } };
    }
    return reject('Payments are not available');
  }

  if (typeof paymentId !== 'string' || !paymentId.startsWith('pi_')) {
    return reject('Payment required');
  }

  const intent = await stripe.paymentIntents.retrieve(paymentId);
  const isForThisOrder =
    intent.status === 'succeeded' &&
    intent.amount_received === totalCents &&
    intent.metadata.userId === user._id.toString();

  if (!isForThisOrder || (await Order.exists({ 'paymentResult.id': intent.id }))) {
    return reject('Payment could not be confirmed');
  }

  return {
    method: 'stripe',
    result: { id: intent.id, status: intent.status, updateTime: new Date().toISOString() },
  };
};

// place a new order
exports.createOrder = async (req, res, next) => {
  try {
    const { items, shippingAddress, paymentResult } = req.body;

    const { lines, itemsPrice, shippingPrice, taxPrice, totalPrice, totalCents } = await priceItems(items);
    const payment = await verifyPayment(paymentResult?.id, req.user, totalCents);

    const order = new Order({
      user: req.user._id,
      items: lines,
      shippingAddress,
      paymentMethod: payment.method,
      paymentResult: payment.result,
      itemsPrice,
      shippingPrice,
      taxPrice,
      totalPrice,
      isPaid: true,
      paidAt: new Date(),
      status: 'Processing',
    });
    await order.validate();

    await takeStock(lines);
    try {
      await order.save();
    } catch (error) {
      await returnStock(lines);
      throw error;
    }

    // clear the cart after successful order
    await Cart.findOneAndDelete({ user: req.user._id });

    console.log('Order confirmed, order id: ' + order._id);

    res.status(201).json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

// get all orders for the logged in user
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
    res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

// get a single order - users can only see their own
exports.getOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // only the owner or an admin can view the order
    const isOwner = order.user._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

// admin: update order status
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    order.status = status;

    if (status === 'Delivered') {
      order.isDelivered = true;
      order.deliveredAt = new Date();
    }

    // if cancelled, give the stock back
    if (status === 'Cancelled') {
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: item.quantity },
        });
      }
    }

    await order.save();
    res.json({ success: true, order });
  } catch (error) {
    next(error);
  }
};
