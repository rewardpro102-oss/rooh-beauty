// utils/receipt.js — generates a printable PDF receipt for one order.
const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');

const RECEIPT_DIR = path.join(__dirname, '..', 'data', 'receipts');
if (!fs.existsSync(RECEIPT_DIR)) fs.mkdirSync(RECEIPT_DIR, { recursive: true });

function receiptPath(orderNumber) {
  return path.join(RECEIPT_DIR, `${orderNumber}.pdf`);
}

function generateReceipt(order) {
  return new Promise((resolve, reject) => {
    const filePath = receiptPath(order.orderNumber);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const shopName = process.env.SHOP_NAME || 'Rooh Beauty';
    const tagline = process.env.SHOP_TAGLINE || 'Skincare, Makeup, Haircare & Fragrance';
    const supportEmail = process.env.SHOP_SUPPORT_EMAIL || '';

    doc.fontSize(20).text(shopName, { align: 'left' });
    doc.fontSize(10).fillColor('#555').text(tagline);
    doc.moveDown(1.2);

    doc.fillColor('#000').fontSize(14).text('Order Receipt', { underline: true });
    doc.moveDown(0.6);

    doc.fontSize(10);
    doc.text(`Order Number: ${order.orderNumber}`);
    doc.text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`);
    doc.text(`Customer: ${order.userName} (${order.userIdentifier})`);
    doc.text(`Payment Method: ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card / UPI'}`);
    doc.text(`Status: ${order.status}`);
    doc.moveDown(0.8);

    if (order.address) {
      doc.font('Helvetica-Bold').text('Delivery Address');
      doc.font('Helvetica').text(
        [order.address.name, order.address.phone, order.address.line1, order.address.line2,
          order.address.city, order.address.state, order.address.pincode].filter(Boolean).join(', ')
      );
      doc.moveDown(0.8);
    }

    doc.font('Helvetica-Bold').text('Items');
    doc.moveDown(0.3);

    const tableTop = doc.y;
    const col = { name: 50, qty: 320, price: 380, total: 460 };
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Item', col.name, tableTop);
    doc.text('Qty', col.qty, tableTop);
    doc.text('Price', col.price, tableTop);
    doc.text('Amount', col.total, tableTop);
    doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).strokeColor('#ccc').stroke();

    let y = tableTop + 22;
    doc.font('Helvetica');
    order.items.forEach(item => {
      doc.text(item.name, col.name, y, { width: 260 });
      doc.text(String(item.qty), col.qty, y);
      doc.text(`Rs ${item.price}`, col.price, y);
      doc.text(`Rs ${item.price * item.qty}`, col.total, y);
      y += 20;
    });

    y += 10;
    doc.moveTo(50, y).lineTo(545, y).strokeColor('#ccc').stroke();
    y += 12;
    doc.text(`Subtotal: Rs ${order.subtotal}`, col.price, y); y += 16;
    doc.text(`Delivery: ${order.delivery === 0 ? 'Free' : 'Rs ' + order.delivery}`, col.price, y); y += 16;
    doc.font('Helvetica-Bold').text(`Total: Rs ${order.total}`, col.price, y);

    doc.moveDown(3);
    doc.font('Helvetica').fontSize(9).fillColor('#777')
      .text(`Thank you for shopping with ${shopName}!` + (supportEmail ? ` Questions? ${supportEmail}` : ''), 50, doc.y, { width: 495, align: 'center' });

    doc.end();
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}

module.exports = { generateReceipt, receiptPath };
