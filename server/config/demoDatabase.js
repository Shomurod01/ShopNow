// A throwaway MongoDB for the public demo. It lives next to the server and
// starts again from the sample catalogue whenever the server restarts.
const Product = require('../models/Product');
const products = require('../data/products');

exports.start = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const server = await MongoMemoryServer.create({
    instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] },
  });
  return server.getUri('shopnow');
};

exports.fill = async () => {
  await Product.create(products);
};
