const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const os = require('os');
const app = require('./app');
const { connectDB } = require('../02_Database_Management/db');
const { mallConfig } = require('./mallConfig');

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

function getNetworkUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const addrs of Object.values(interfaces)) {
    for (const addr of addrs || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  return urls;
}

async function startServer() {
  try {
    await connectDB(process.env.MONGODB_URI);
    console.log(`Connected to MongoDB and verified 3 fixed halls for ${mallConfig.mallName}.`);

    app.listen(PORT, HOST, () => {
      console.log(`MallCine server running on:`);
      console.log(`  Local:   http://localhost:${PORT}`);
      const networkUrls = getNetworkUrls(PORT);
      for (const url of networkUrls) {
        console.log(`  Network: ${url}`);
      }
    });
  } catch (err) {
    console.error('Failed to start MallCine server:', err.message);
    process.exit(1);
  }
}

startServer();
