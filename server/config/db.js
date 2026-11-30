import mongoose from 'mongoose';

export async function connectDB() {
  const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/college_placement';

  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
    });
    const maskedUri = MONGO_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
    console.log(`[DB] ✅ MongoDB Connected successfully to: ${conn.connection.name} (${maskedUri})`);
    return true;
  } catch (err) {
    console.error(`[DB] ❌ MongoDB Connection Error: ${err.message}`);
    return false;
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[DB] ⚠️ MongoDB disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  console.error('[DB] ❌ MongoDB Connection Error:', err.message);
});

export default connectDB;
