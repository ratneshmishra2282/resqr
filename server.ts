import express from 'express';
import next from 'next';
import { parse } from 'url';
import path from 'path';
import { connectToWhatsApp, sendBill, isConnected, latestQr } from './lib/wa-service';
import { generateBillPDF } from './lib/bill-generator';
import fs from 'fs';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

// Resolve persistent data directories from env vars (important for AWS deployments)
// Set DATA_DIR, BILLS_DIR, or SESSIONS_DIR in your EC2 / ECS environment
const DATA_DIR     = process.env.DATA_DIR     || path.resolve(__dirname, '..');
export const BILLS_DIR    = process.env.BILLS_DIR    || path.join(DATA_DIR, 'bills');
export const SESSIONS_DIR = process.env.SESSIONS_DIR || path.join(DATA_DIR, 'sessions');

// Ensure required directories exist
if (!fs.existsSync(BILLS_DIR))    fs.mkdirSync(BILLS_DIR,    { recursive: true });
if (!fs.existsSync(SESSIONS_DIR)) fs.mkdirSync(SESSIONS_DIR, { recursive: true });

// Start WhatsApp connection on boot
connectToWhatsApp().catch(err => {
  console.error("❌ Failed to connect to WhatsApp on boot:", err);
});

// when using middleware `hostname` and `port` must be provided below
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = express();

  // CORS Middleware for external frontend connections (e.g. Vercel)
  server.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Health check — your dashboard can poll this
  server.get('/status', (req, res) => {
      res.json({ connected: isConnected() });
  });

  server.get('/api/wa-qr', (req, res) => {
      res.json({ qr: latestQr });
  });

  // Send bill endpoint
  server.post('/api/send-bill', express.json(), async (req, res) => {
      const { phone, bill } = req.body;

      try {
          // 1. Generate PDF
          const { filePath, grandTotal } = await generateBillPDF(bill);

          // 2. Format text message
          const text =
`🍽️ *Thank you for dining with us!*

📋 *Bill - Invoice #${bill.id}*
🪑 Table: ${bill.tableName}

${bill.items.map((i: any) => `• ${i.name} x${i.quantity}  ₹${i.subtotal}`).join('\n')}

━━━━━━━━━━━━
🍱 Subtotal: ₹${bill.subtotal}
${bill.discountAmount > 0 ? `📉 Discount (${bill.discountType === 'percentage' ? bill.discountValue + '%' : 'Flat'}): ₹${bill.discountAmount}\n` : ''}${bill.gstEnabled && bill.gstAmount > 0 ? `🏷️ GST (${bill.gstRate}%): ₹${bill.gstAmount}\n` : ''}💰 *Grand Total: ₹${bill.grandTotal}*
━━━━━━━━━━━━
_Detailed PDF attached below_ 👇`;

          // 3. Send both
          await sendBill(phone, text, filePath);

          // 4. Cleanup PDF
          setTimeout(() => {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          }, 30000);

          res.json({ success: true });

      } catch (err: any) {
          console.error(err);
          if (err.message.includes('not connected')) {
              res.status(400).json({ success: false, error: 'WhatsApp is not connected. Please ensure you have scanned the QR code on the dashboard.' });
          } else {
              res.status(500).json({ success: false, error: err.message });
          }
      }
  });

  // Default Catch-all to let Next.js handle all other requests
  server.all(/.*/, (req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  server.listen(port, (err?: any) => {
    if (err) throw err;
    console.log(`> Ready on http://${hostname}:${port}`);
  });
}).catch((err) => {
  console.error("Error during Next.js app preparation:", err);
  process.exit(1);
});
