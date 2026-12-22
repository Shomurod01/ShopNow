const mongoose = require('mongoose');

// connects to mongodb, exits if it fails
const connectDB = async () => {
  try {
    const uri = process.env.DEMO_MODE === 'true'
      ? await require('./demoDatabase').start()
      : process.env.MONGODB_URI;

    const conn = await mongoose.connect(uri);
    console.log('MongoDB connected: ' + conn.connection.host);

    if (process.env.DEMO_MODE === 'true') {
      await require('./demoDatabase').fill();
    }
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
