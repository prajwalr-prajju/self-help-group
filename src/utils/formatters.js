import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatNumber(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function generateId(prefix = 'rec') {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}_${ts}${rand}`;
}

export function generateSequentialCode(prefix, existingItems = [], field = 'code') {
  let maxNum = 0;
  existingItems.forEach((item) => {
    const val = String(item[field] || '');
    const match = val.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function isValidIndianMobile(phone) {
  return /^[6-9]\d{9}$/.test(String(phone || '').trim());
}

export function exportToPDF({ title, subtitle, groupName, columns, rows, filename = 'report.pdf', summaryRows = [] }) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  // Header Banner
  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(groupName || 'SHG Digital Record Keeping System', 14, 11);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title || 'Financial Report', 14, 19);

  doc.setTextColor(60, 60, 60);
  doc.setFontSize(9);
  const generatedText = `Generated: ${new Date().toLocaleDateString('en-IN')} | ${subtitle || ''}`;
  doc.text(generatedText, 14, 33);

  autoTable(doc, {
    startY: 38,
    head: [columns],
    body: rows,
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59]
    },
    headStyles: {
      fillColor: [25, 135, 84],
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    }
  });

  if (summaryRows.length > 0) {
    const finalY = (doc.lastAutoTable?.finalY || 45) + 8;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 83, 45);
    summaryRows.forEach((line, idx) => {
      doc.text(String(line), 14, finalY + idx * 6);
    });
  }

  doc.save(filename);
}

export function exportToExcel({ sheetName = 'Report', columns, rows, filename = 'report.xlsx' }) {
  const worksheetData = [columns, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename);
}
