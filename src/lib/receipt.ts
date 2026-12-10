import { RECEIPT_TITLE, TAPPE, formatDate, whatsappLink, type Receipt } from "@/lib/classes";

const rs = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;
const tappaLabel = (r: Receipt) => {
  const t = TAPPE.find((x) => x.no === r.tappa);
  return t ? `Tappa ${r.tappa} (${t.label})` : `Tappa ${r.tappa}`;
};

/** Rows printed on the receipt, shared by the PDF and the WhatsApp text. */
export function receiptLines(r: Receipt): [string, string][] {
  return [
    ["Receipt No", String(r.receiptNo)],
    ["Date", formatDate(r.paidOn)],
    ["Student Name", r.studentName],
    ["Class", r.studentClass],
    ["Fee", tappaLabel(r)],
    ["Amount", rs(r.amount)],
    ["Payment Mode", r.mode],
    ["Remaining Balance", rs(r.balanceAfter)],
  ];
}

export async function downloadReceiptPdf(r: Receipt) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, w, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(RECEIPT_TITLE, w / 2, 14, { align: "center" });
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Fees Receipt", w / 2, 22, { align: "center" });

  doc.setTextColor(20, 30, 60);
  let y = 44;
  for (const [label, value] of receiptLines(r)) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(90, 100, 125);
    doc.text(label, 14, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 30, 60);
    doc.text(doc.splitTextToSize(value, w - 75) as string[], 62, y);
    doc.setDrawColor(225, 230, 240);
    doc.line(14, y + 3.5, w - 14, y + 3.5);
    y += 11;
  }
  y += 6;
  doc.setFillColor(226, 245, 233);
  doc.roundedRect(14, y - 7, w - 28, 12, 2, 2, "F");
  doc.setTextColor(22, 120, 70);
  doc.setFontSize(12);
  doc.text(r.cancelled ? "CANCELLED" : "Fees Bharli - Paid", w / 2, y + 1, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120, 128, 150);
  doc.text("Computer generated receipt. Dhanyavad!", w / 2, y + 16, { align: "center" });
  doc.save(`Samruddhi-Receipt-${r.receiptNo}.pdf`);
}

/** The receipt as a WhatsApp message. */
export function receiptText(r: Receipt) {
  return [
    `*${RECEIPT_TITLE}*`,
    "Fees Receipt",
    ...receiptLines(r).map(([label, value]) => `${label}: ${value}`),
    "Fees Bharli. Dhanyavad!",
  ].join("\n");
}

/** Opens WhatsApp with the receipt text; with a phone number it opens that chat directly. */
export function shareReceiptOnWhatsApp(r: Receipt, phone?: string | null) {
  window.open(whatsappLink(phone, receiptText(r)), "_blank", "noopener,noreferrer");
}
