const mongoose = require('mongoose');
const Product = require('../models/Product');

const MAX_LINES = 50;
const MAX_QUANTITY = 99;

const badRequest = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

// Turns the items a browser sent into order lines with prices from the database.
exports.priceItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw badRequest('No order items');
  }
  if (items.length > MAX_LINES) {
    throw badRequest('Too many order items');
  }

  const lines = [];
  for (const item of items) {
    const id = item?.product?._id || item?.product;
    const quantity = item?.quantity;

    if (!mongoose.isValidObjectId(id)) {
      throw badRequest('Invalid product');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw badRequest('Invalid quantity');
    }

    const product = await Product.findById(id);
    if (!product) {
      throw badRequest('Product not found: ' + id, 404);
    }
    if (product.stock < quantity) {
      throw badRequest('Not enough stock for ' + product.name);
    }

    lines.push({
      product: product._id,
      name: product.name,
      quantity,
      price: product.price,
      image: product.images[0]?.url || '',
    });
  }

  // work in cents so the amounts add up exactly
  const itemsCents = lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0);
  const shippingCents = itemsCents > 10000 ? 0 : 999; // free shipping over 100
  const taxCents = Math.round(itemsCents * 0.08);

  return {
    lines,
    itemsPrice: itemsCents / 100,
    shippingPrice: shippingCents / 100,
    taxPrice: taxCents / 100,
    totalPrice: (itemsCents + shippingCents + taxCents) / 100,
    totalCents: itemsCents + shippingCents + taxCents,
  };
};

// Takes the ordered quantities out of stock, all of them or none.
exports.takeStock = async (lines) => {
  const taken = [];
  for (const line of lines) {
    const updated = await Product.findOneAndUpdate(
      { _id: line.product, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity } }
    );
    if (!updated) {
      await exports.returnStock(taken);
      throw badRequest('Not enough stock for ' + line.name);
    }
    taken.push(line);
  }
};

exports.returnStock = async (lines) => {
  for (const line of lines) {
    await Product.updateOne({ _id: line.product }, { $inc: { stock: line.quantity } });
  }
};
