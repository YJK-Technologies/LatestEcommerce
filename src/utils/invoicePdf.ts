import { jsPDF } from 'jspdf';
import { Order, StoreSettings } from '../types';

function formatPdfCurrency(amount: number, currency: 'INR' | 'USD' = 'INR'): string {
  const safeVal = Number(amount) || 0;
  if (currency === 'USD') {
    return `$${Math.round(safeVal / 85).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `Rs. ${safeVal.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadOrderInvoicePdf(
  order: Order,
  storeSettings?: Partial<StoreSettings>,
  currency: 'INR' | 'USD' = 'INR'
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const storeName =
    (storeSettings as { storeName?: string; store_name?: string })?.storeName ||
    (storeSettings as { store_name?: string })?.store_name ||
    'YJK E-Commerce Store';
  const gstRate = Number(storeSettings?.gstRate ?? 18);

  // Header Banner
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(storeName, margin, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('TAX INVOICE / ORDER RECEIPT', margin, 22);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, margin, 27);

  // Primary Order ID (Top Right)
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Order ID: ${order.id}`, pageWidth - margin, 15, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Order Date: ${order.date || '-'}`, pageWidth - margin, 21, { align: 'right' });
  doc.text(`Status: ${order.status}`, pageWidth - margin, 27, { align: 'right' });

  // Customer & Payment Metadata Cards
  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth / 2 - 3, 34, 2, 2, 'FD');
  doc.roundedRect(margin + contentWidth / 2 + 3, y, contentWidth / 2 - 3, 34, 2, 2, 'FD');

  // Left Box: Bill / Ship To
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(79, 70, 229);
  doc.text('BILL TO / SHIP TO', margin + 4, y + 6);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(order.deliveryAddress?.name || 'Customer', margin + 4, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const addrParts = [
    order.deliveryAddress?.addressLine,
    order.deliveryAddress?.locality,
    [order.deliveryAddress?.city, order.deliveryAddress?.state]
      .filter(Boolean)
      .join(', '),
    order.deliveryAddress?.pincode ? `PIN: ${order.deliveryAddress.pincode}` : '',
  ].filter(Boolean);

  const addrLines = doc.splitTextToSize(
    addrParts.join(', ') || 'Registered Delivery Address',
    contentWidth / 2 - 12
  );
  doc.text(addrLines.slice(0, 2), margin + 4, y + 18);

  if (order.deliveryAddress?.phone) {
    doc.text(`Phone: ${order.deliveryAddress.phone}`, margin + 4, y + 30);
  }

  // Right Box: Payment & Fulfillment
  const rightBoxX = margin + contentWidth / 2 + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(79, 70, 229);
  doc.text('PAYMENT & DELIVERY', rightBoxX, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Order ID: ${order.id}`, rightBoxX, y + 12);
  doc.text(
    `Payment: ${order.paymentMethod || '-'} (${order.paymentStatus || '-'})`,
    rightBoxX,
    y + 18
  );
  doc.text(`Delivery Speed: ${order.deliverySpeed || 'Standard'}`, rightBoxX, y + 24);
  doc.text(`Est. Handover: ${order.estimatedDelivery || '-'}`, rightBoxX, y + 30);

  // Items Table Header
  y += 44;
  const colItemX = margin + 3;
  const colQtyX = margin + 106;
  const colRateX = margin + 138;
  const colTotalX = pageWidth - margin - 3;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('#  ITEM DESCRIPTION', colItemX, y + 6);
  doc.text('QTY', colQtyX, y + 6, { align: 'right' });
  doc.text('UNIT PRICE', colRateX, y + 6, { align: 'right' });
  doc.text('LINE TOTAL', colTotalX, y + 6, { align: 'right' });

  y += 14;
  doc.setFont('helvetica', 'normal');

  order.items.forEach((item, idx) => {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }

    const variantText =
      [item.selectedColor, item.selectedSize, item.selectedStorage]
        .filter(Boolean)
        .join(' / ') || 'Standard';

    const titleLines = doc.splitTextToSize(
      `${idx + 1}. ${item.product.title}`,
      94
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(titleLines, colItemX, y);

    const subY = y + titleLines.length * 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${item.product.brand || 'Brand'} · ${variantText}`,
      colItemX + 4,
      subY
    );

    const unitPrice = Number(item.product.price) || 0;
    const lineTotal = unitPrice * (Number(item.quantity) || 1);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(String(item.quantity), colQtyX, y, { align: 'right' });
    doc.text(formatPdfCurrency(unitPrice, currency), colRateX, y, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPdfCurrency(lineTotal, currency), colTotalX, y, { align: 'right' });

    y = subY + 5;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 2, pageWidth - margin, y - 2);
    y += 3;
  });

  // Ensure Totals Section Fits on Page
  if (y > 225) {
    doc.addPage();
    y = 24;
  }

  y += 4;
  const summaryLabelX = margin + contentWidth - 78;
  const summaryValX = pageWidth - margin - 3;

  const drawSummaryRow = (
    label: string,
    val: string,
    opts?: { bold?: boolean; highlight?: boolean }
  ) => {
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.bold ? 10 : 9);
    if (opts?.highlight) {
      doc.setTextColor(22, 163, 74);
    } else {
      doc.setTextColor(opts?.bold ? 15 : 71, opts?.bold ? 23 : 85, opts?.bold ? 42 : 105);
    }
    doc.text(label, summaryLabelX, y);
    doc.text(val, summaryValX, y, { align: 'right' });
    y += 6.5;
  };

  drawSummaryRow('Subtotal (MRP)', formatPdfCurrency(order.subtotal, currency));
  if (order.discount > 0) {
    drawSummaryRow(
      'Product Discount',
      `- ${formatPdfCurrency(order.discount, currency)}`,
      { highlight: true }
    );
  }
  if (order.couponDiscount > 0) {
    drawSummaryRow(
      'Coupon Discount',
      `- ${formatPdfCurrency(order.couponDiscount, currency)}`,
      { highlight: true }
    );
  }
  drawSummaryRow(
    'Shipping Fee',
    order.shipping > 0 ? formatPdfCurrency(order.shipping, currency) : 'FREE'
  );
  drawSummaryRow(`GST (${gstRate}%)`, formatPdfCurrency(order.tax, currency));

  doc.setDrawColor(148, 163, 184);
  doc.line(summaryLabelX, y - 2, pageWidth - margin, y - 2);
  y += 3;

  doc.setFillColor(238, 242, 255);
  doc.roundedRect(summaryLabelX - 3, y - 5, 84, 10, 1.5, 1.5, 'F');
  drawSummaryRow('Grand Total', formatPdfCurrency(order.totalAmount, currency), {
    bold: true,
  });

  // Footer Note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'This is a computer-generated GST tax invoice and does not require a physical signature.',
    pageWidth / 2,
    285,
    { align: 'center' }
  );

  const safeOrderId = String(order.id || 'ORDER').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Invoice_${safeOrderId}.pdf`);
}