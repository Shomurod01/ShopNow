const dotenv = require('dotenv')
dotenv.config()
const mongoose = require('mongoose')
const User = require('./models/User')
const Product = require('./models/Product')
const products = require('./data/products')

const seedData = async () => {
  // the passwords below are public, so these accounts must never exist on a live server
  if (process.env.NODE_ENV === 'production') {
    console.error('seed.js is for development only')
    process.exit(1)
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('connected to mongo')

    await User.deleteMany()
    await Product.deleteMany()
    console.log('cleared old data')

    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'admin123',
      role: 'admin'
    })

    await User.create({
      name: 'John Doe',
      email: 'user@example.com',
      password: 'user123',
      role: 'customer'
    })

    console.log('users done')

    for (const p of products) {
      await Product.create(p)
    }

    console.log(`${products.length} products created`)
    console.log('seed done!')
    console.log('admin: admin@example.com / admin123')
    console.log('user: user@example.com / user123')
    process.exit(0)
  } catch (err) {
    console.error('seed failed:', err)
    process.exit(1)
  }
}

seedData()
