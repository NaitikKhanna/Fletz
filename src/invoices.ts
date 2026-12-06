import type { Booking } from "./bookings";

export type InvoiceStatus = "Paid" | "Partially Paid" | "Unpaid" | "Overdue";

export const INVOICE_STATUSES: InvoiceStatus[] = ["Unpaid", "Partially Paid", "Overdue", "Paid"];

export const INVOICE_STATUS_STYLE: Record<InvoiceStatus, string> = {
  Unpaid: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  "Partially Paid": "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  Overdue: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
  Paid: "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
};

export const PAYMENT_METHODS = ["Cash", "UPI", "Bank transfer", "Cheque", "Card", "Other"];

export type Payment = {
  id: string;
  date: string;
  amount: number;
  method: string;
  note: string;
};

export type LineItem = { label: string; amount: number };

export type Invoice = {
  id: string;
  number: string;
  bookingId?: string;
  bookingNumber?: string;
  customerName: string;
  description: string;
  items: LineItem[];
  discount: number;
  taxPercent: number;
  issueDate: string;
  dueDate: string;
  notes: string;
  payments: Payment[];
  createdAt: string;
};

export type NewInvoice = Omit<Invoice, "id" | "number" | "createdAt">;

const KEY = "fletz.invoices";
const COUNTER_KEY = "fletz.invoiceCounter";

export function todayStr(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

function r2(n: number) {
  return Math.round(n * 100) / 100;
}

export function invoiceTotals(inv: Invoice) {
  const subtotal = r2(inv.items.reduce((s, i) => s + (i.amount || 0), 0));
  const discount = r2(inv.discount || 0);
  const taxable = Math.max(subtotal - discount, 0);
  const tax = r2(taxable * ((inv.taxPercent || 0) / 100));
  const total = r2(taxable + tax);
  const paid = r2(inv.payments.reduce((s, p) => s + p.amount, 0));
  return { subtotal, discount, tax, total, paid, balance: r2(total - paid) };
}

export function invoiceStatus(inv: Invoice): InvoiceStatus {
  const { total, paid, balance } = invoiceTotals(inv);
  if (balance <= 0.005 && (total > 0 || paid > 0)) return "Paid";
  if (inv.dueDate && inv.dueDate < todayStr()) return "Overdue";
  if (paid > 0) return "Partially Paid";
  return "Unpaid";
}

function nextInvoiceNumber(): string {
  let n = 0;
  try {
    n = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10) || 0;
  } catch {
    n = 0;
  }
  n += 1;
  try {
    localStorage.setItem(COUNTER_KEY, String(n));
  } catch {
    // storage unavailable
  }
  return "INV-" + String(n).padStart(4, "0");
}

export function loadInvoices(): Invoice[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveInvoices(list: Invoice[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function addInvoice(data: NewInvoice): Invoice {
  const inv: Invoice = {
    ...data,
    id: String(Date.now()),
    number: nextInvoiceNumber(),
    createdAt: new Date().toISOString(),
  };
  saveInvoices([inv, ...loadInvoices()]);
  return inv;
}

// Creates an invoice from a booking with the customer and shipment details filled in
export function createInvoiceFromBooking(b: Booking): Invoice {
  const today = todayStr();
  return addInvoice({
    bookingId: b.id,
    bookingNumber: b.number,
    customerName: b.customerName,
    description: `${b.pickup} to ${b.drop}`,
    items: [
      {
        label: `Freight: ${b.pickup} to ${b.drop}${b.truckType ? ` (${b.truckType})` : ""}`,
        amount: b.amount,
      },
    ],
    discount: 0,
    taxPercent: 0,
    issueDate: today,
    dueDate: addDays(today, 15),
    notes: "",
    payments: [],
  });
}
