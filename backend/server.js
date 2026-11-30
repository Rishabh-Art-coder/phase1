import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { seedAdmin } from './utils/admin.js';
try {
  await connectDB();
  await seedAdmin();
} catch (e) {
  console.error('MongoDB connection failed:', e.message);
  process.exit(1);
}
app.listen(env.PORT, "0.0.0.0", () => console.log(`API listening on http://localhost:${env.PORT}`));
