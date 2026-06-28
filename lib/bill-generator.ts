import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

// Resolve bills directory — override with BILLS_DIR env var on AWS
const BILLS_DIR = process.env.BILLS_DIR || path.join(process.cwd(), 'bills');

export async function generateBillPDF(bill: any): Promise<{ filePath: string; grandTotal: number }> {
  return new Promise((resolve, reject) => {
    try {
      // Create the bills directory if it doesn't exist
      if (!fs.existsSync(BILLS_DIR)) {
        fs.mkdirSync(BILLS_DIR, { recursive: true });
      }

      // Calculate total page height to mimic a direct continuous thermal roll paper
      const baseHeight = 300;
      const itemCount = (bill.items && Array.isArray(bill.items)) ? bill.items.length : 0;
      const itemLinesHeight = itemCount * 24;
      const gstLineHeight = (bill.gstEnabled && bill.gstAmount > 0) ? 18 : 0;
      const discountLineHeight = (bill.discountAmount > 0) ? 18 : 0;
      
      const pageHeight = baseHeight + itemLinesHeight + gstLineHeight + discountLineHeight;
      const pageWidth = 280; // 280pt corresponds perfectly to a high-end 80mm thermal receipt

      const doc = new PDFDocument({
        size: [pageWidth, pageHeight],
        margin: 15
      });
      
      const fileName = `bill_${bill.id}_${Date.now()}.pdf`;
      const filePath = path.join(BILLS_DIR, fileName);
      
      const writeStream = fs.createWriteStream(filePath);
      doc.pipe(writeStream);
      
      // Use Courier font for classic vintage thermal receipt aesthetics
      doc.font('Courier');

      // ─── HEADER SECTION ───
      doc.fontSize(16).font('Courier-Bold').text('QR DINE RESTAURANT', { align: 'center' });
      doc.fontSize(10).font('Courier').text('LIVE COUTURE DINE-IN SERVICE', { align: 'center' });
      doc.fontSize(8).text(`Date & Time: ${new Date(bill.createdAtStr).toLocaleString()}`, { align: 'center' });
      doc.moveDown(0.5);
      
      // Dashed separator line 1
      drawDashedSpacer(doc, pageWidth);
      doc.moveDown(0.5);

      // ─── METADATA SECTION ───
      doc.fontSize(9);
      doc.text(`Invoice:      ${bill.id}`);
      doc.text(`Table:        ${bill.tableName || 'N/A'}`);
      doc.text(`Session Code: ${bill.sessionCode || 'N/A'}`);
      doc.text(`GSTIN:        ${bill.gstNo || bill.gstin || '27AAACR1234F1Z5'}`);
      doc.moveDown(0.5);

      // Dashed separator line 2
      drawDashedSpacer(doc, pageWidth);
      doc.moveDown(0.5);

      // ─── ITEMS SECTION ───
      // Column Headers
      doc.fontSize(9).font('Courier-Bold');
      const headerY = doc.y;
      doc.text('Item', 15, headerY, { width: 170, align: 'left' });
      doc.text('Amount', 185, headerY, { width: 80, align: 'right' });
      doc.moveDown(0.4);
      
      doc.font('Courier');

      if (bill.items && Array.isArray(bill.items)) {
        bill.items.forEach((item: any) => {
          const currentY = doc.y;
          doc.text(`${item.name} x ${item.quantity}`, 15, currentY, { width: 170, align: 'left' });
          doc.text(`₹${item.subtotal}`, 185, currentY, { width: 80, align: 'right' });
          doc.moveDown(0.8);
        });
      }
      
      doc.moveDown(0.2);
      // Dashed separator line 3
      drawDashedSpacer(doc, pageWidth);
      doc.moveDown(0.5);

      // ─── SUMMARY SECTION ───
      doc.fontSize(9);
      
      const subtotalY = doc.y;
      doc.text('Subtotal:', 15, subtotalY, { width: 170, align: 'left' });
      doc.text(`₹${bill.subtotal}`, 185, subtotalY, { width: 80, align: 'right' });
      doc.moveDown(0.8);

      if (bill.discountAmount > 0) {
        const discountY = doc.y;
        const discountLabel = `Discount (${bill.discountType === 'percentage' ? bill.discountValue + '%' : 'Flat'}):`;
        doc.text(discountLabel, 15, discountY, { width: 170, align: 'left' });
        doc.text(`-₹${bill.discountAmount}`, 185, discountY, { width: 80, align: 'right' });
        doc.moveDown(0.8);
      }
      
      if (bill.gstEnabled && bill.gstAmount > 0) {
        const gstY = doc.y;
        const gstLabel = `GST (${bill.gstRate}%):`;
        doc.text(gstLabel, 15, gstY, { width: 170, align: 'left' });
        doc.text(`₹${bill.gstAmount}`, 185, gstY, { width: 80, align: 'right' });
        doc.moveDown(0.8);
      }
      
      doc.moveDown(0.2);
      // Dashed separator line 4
      drawDashedSpacer(doc, pageWidth);
      doc.moveDown(0.5);

      // ─── GRAND TOTAL ───
      const grandY = doc.y;
      doc.fontSize(12).font('Courier-Bold');
      doc.text('GRAND TOTAL:', 15, grandY, { width: 170, align: 'left' });
      doc.text(`₹${bill.grandTotal}`, 185, grandY, { width: 80, align: 'right' });
      doc.font('Courier').fontSize(9);
      
      doc.moveDown(1.2);
      // Dashed separator line 5
      drawDashedSpacer(doc, pageWidth);
      doc.moveDown(0.8);

      // ─── FOOTER SECTION ───
      doc.fontSize(8).font('Courier-Bold').text('Thank You for Dining with Us!', { align: 'center' });
      doc.font('Courier').text('Visit Again • Settle Your Bill Securely', { align: 'center' });
      
      doc.end();
      
      writeStream.on('finish', () => {
        resolve({ filePath, grandTotal: bill.grandTotal });
      });
      writeStream.on('error', (err) => {
        reject(err);
      });
    } catch (error) {
      reject(error);
    }
  });
}

// Helper to draw a dashed horizontal divider line
function drawDashedSpacer(doc: PDFKit.PDFDocument, pageWidth: number) {
  const currentY = doc.y;
  doc.moveTo(15, currentY)
     .lineTo(pageWidth - 15, currentY)
     .dash(3, { space: 2 })
     .stroke()
     .undash();
}
