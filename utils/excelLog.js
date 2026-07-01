// utils/excelLog.js
// Keeps data/orders.xlsx up to date: one row is appended for every order placed.
// SQLite (db.js) remains the real source of truth; this file is a live,
// human-friendly export that shop staff can open directly in Excel.
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const FILE_PATH = path.join(__dirname, '..', 'data', 'orders.xlsx');
const HEADERS = [
  { header: 'Order Number', key: 'orderNumber', width: 18 },
  { header: 'Date', key: 'date', width: 20 },
  { header: 'Customer Name', key: 'name', width: 22 },
  { header: 'Email / Phone', key: 'identifier', width: 22 },
  { header: 'Items', key: 'items', width: 45 },
  { header: 'Subtotal (₹)', key: 'subtotal', width: 14 },
  { header: 'Delivery (₹)', key: 'delivery', width: 13 },
  { header: 'Total (₹)', key: 'total', width: 13 },
  { header: 'Payment Method', key: 'paymentMethod', width: 16 },
  { header: 'Delivery Address', key: 'address', width: 45 },
  { header: 'Status', key: 'status', width: 12 },
];

let workbook = null;
let sheet = null;
// Simple write queue so concurrent orders never corrupt the file.
let queue = Promise.resolve();

async function loadOrCreate() {
  workbook = new ExcelJS.Workbook();
  if (fs.existsSync(FILE_PATH)) {
    await workbook.xlsx.readFile(FILE_PATH);
    sheet = workbook.getWorksheet('Orders') || workbook.addWorksheet('Orders');
    if (sheet.columns == null || sheet.columns.length === 0) sheet.columns = HEADERS;
  } else {
    sheet = workbook.addWorksheet('Orders');
    sheet.columns = HEADERS;
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }
}

function formatItems(items) {
  return items.map(i => `${i.name} x${i.qty} (₹${i.price})`).join('; ');
}

function formatAddress(addr) {
  if (!addr) return '';
  return [addr.name, addr.phone, addr.line1, addr.line2, addr.city, addr.state, addr.pincode]
    .filter(Boolean).join(', ');
}

async function appendOrder(order) {
  queue = queue.then(async () => {
    if (!workbook) await loadOrCreate();
    sheet.addRow({
      orderNumber: order.orderNumber,
      date: new Date(order.createdAt).toLocaleString('en-IN'),
      name: order.userName,
      identifier: order.userIdentifier,
      items: formatItems(order.items),
      subtotal: order.subtotal,
      delivery: order.delivery,
      total: order.total,
      paymentMethod: order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card / UPI',
      address: formatAddress(order.address),
      status: order.status,
    });
    await workbook.xlsx.writeFile(FILE_PATH);
  }).catch(err => {
    console.error('Failed to write order to Excel:', err);
  });
  return queue;
}

function getFilePath() {
  return FILE_PATH;
}

module.exports = { appendOrder, getFilePath };
