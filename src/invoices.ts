import type { Booking } from "./bookings";

export type InvoiceStatus = "Draft" | "Sent" | "Partially paid" | "Paid" | "Overdue";

export type InvoiceItem = {
  label: string;
  amount: number;
};

export type Payment = {
  id: string;
  amount: number;
  date: string;
  method: string;
  note: string;
};

export type Invoice = {
  id: string;
  number: string;
  bookingId: string;
  bookingNumber: string;
  customerName: string;
  description: string;
  items: InvoiceItem[];
  discount: number;
  taxPercent: number;
  issueDate: string;
  dueDate: string;
  notes: string;
  payments: Payment[];
  createdAt: string;
};

const STORAGE_KEY = "fletz.invoices";

export const INVOICE_STATUSES: InvoiceStatus[] = [
  "Draft",
  "Sent",
  "Partially paid",
  "Paid",
  "Overdue",
];

export const INVOICE_STATUS_STYLE: Record<InvoiceStatus, string> = {
  Draft: "bg-slate-100 text-slate-700",
  Sent: "bg-blue-100 text-blue-700",
  "Partially paid": "bg-amber-100 text-amber-700",
  Paid: "bg-green-100 text-green-700",
  Overdue: "bg-red-100 text-red-700",
};

export const PAYMENT_METHODS = ["UPI", "Bank transfer", "Cash", "Card", "Other"];

export function loadInvoices(): Invoice[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Invoice[]) : [];
  } catch {
    return [];
  }
}

export function saveInvoices(invoices: Invoice[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(invoices));
}

function nextInvoiceNumber(invoices: Invoice[]) {
  const max = invoices.reduce((highest, invoice) => {
    const match = /(\d+)$/.exec(invoice.number || "");
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);

  return `INV-${String(max + 1).padStart(4, "0")}`;
}

export function addInvoice(
  invoice: Omit<Invoice, "id" | "number" | "createdAt">,
): Invoice {
  const invoices = loadInvoices();
  const created: Invoice = {
    ...invoice,
    id: String(Date.now()),
    number: nextInvoiceNumber(invoices),
    createdAt: new Date().toISOString(),
  };

  saveInvoices([created, ...invoices]);
  return created;
}

export function updateInvoice(id: string, patch: Partial<Invoice>) {
  saveInvoices(
    loadInvoices().map((invoice) =>
      invoice.id === id ? { ...invoice, ...patch } : invoice,
    ),
  );
}

export function deleteInvoice(id: string) {
  saveInvoices(loadInvoices().filter((invoice) => invoice.id !== id));
}

export function todayStr() {
  return new Date().toLocaleDateString("en-CA");
}

export function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

export function invoiceTotals(invoice: Invoice) {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const subtotal = r2(invoice.items.reduce((sum, item) => sum + item.amount, 0));
  const discount = r2(invoice.discount || 0);
  const taxable = Math.max(0, subtotal - discount);
  const tax = r2(taxable * ((invoice.taxPercent || 0) / 100));
  const total = r2(taxable + tax);
  const paid = r2(
    (invoice.payments || []).reduce((sum, payment) => sum + payment.amount, 0),
  );

  return {
    subtotal,
    discount,
    tax,
    total,
    paid,
    balance: r2(total - paid),
  };
}

export function invoiceStatus(invoice: Invoice): InvoiceStatus {
  const totals = invoiceTotals(invoice);

  if (totals.balance <= 0.005) return "Paid";
  if (totals.paid > 0) return "Partially paid";
  if (invoice.dueDate && invoice.dueDate < todayStr()) return "Overdue";
  return invoice.status || "Draft";
}

export function createInvoiceFromBooking(
  booking: Booking,
  taxPercent = 0,
): Invoice {
  const today = todayStr();

  return addInvoice({
    bookingId: booking.id,
    bookingNumber: booking.number,
    customerName: booking.customerName,
    description: `${booking.pickup} to ${booking.drop}`,
    items: [
      {
        label: `Freight: ${booking.pickup} to ${booking.drop}${
          booking.truckType ? ` (${booking.truckType})` : ""
        }`,
        amount: booking.amount,
      },
    ],
    discount: 0,
    taxPercent,
    issueDate: today,
    dueDate: addDays(today, 15),
    notes: "",
    payments: [],
  });
}