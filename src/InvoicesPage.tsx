import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  MessageCircle,
  Printer,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import {
  loadInvoices,
  saveInvoices,
  addInvoice,
  createInvoiceFromBooking,
  invoiceTotals,
  invoiceStatus,
  addDays,
  todayStr,
  INVOICE_STATUSES,
  INVOICE_STATUS_STYLE,
  PAYMENT_METHODS,
} from "./invoices";
import type { Invoice, InvoiceStatus } from "./invoices";
import { loadBookings } from "./bookings";
import { loadCustomers, ensureCustomer } from "./customers";
import { loadAppSettings, formatCurrency, formatDate } from "./appSettings";

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const money = formatCurrency;

function cleanNumber(v: string) {
  const cleaned = v.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : cleaned;
}

function fmtDate(d: string) {
  if (!d) return "";
  return formatDate(d);
}

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInvoiceText(inv: Invoice, company: string) {
  const t = invoiceTotals(inv);
  const taxLabel = loadAppSettings().taxLabel;
  const lines = [
    `*Invoice ${inv.number}*`,
    company ? `From: ${company}` : "",
    `To: ${inv.customerName}`,
    inv.description ? `Shipment: ${inv.description}` : "",
    "",
    ...inv.items.map((i) => `${i.label}: ${money(i.amount)}`),
    t.discount > 0 ? `Discount: -${money(t.discount)}` : "",
    inv.taxPercent > 0
      ? `${taxLabel} (${inv.taxPercent}%): ${money(t.tax)}`
      : "",
    `*Total: ${money(t.total)}*`,
    t.paid > 0 ? `Paid: ${money(t.paid)}` : "",
    t.balance > 0.005 ? `*Balance due: ${money(t.balance)}*` : "Paid in full. Thank you!",
    inv.dueDate && t.balance > 0.005 ? `Due date: ${fmtDate(inv.dueDate)}` : "",
    inv.notes ? `\n${inv.notes}` : "",
  ];
  return lines.filter((l, i) => l !== "" || i === 5 || lines[i - 1] !== "").join("\n");
}
// Polite payment reminder (includes your payment details from Settings)
function buildReminderText(inv: Invoice, company: string) {
  const t = invoiceTotals(inv);
  const pay = (loadAppSettings().paymentDetails || "").trim();
  return [
    `Hi ${inv.customerName}, a gentle reminder: invoice ${inv.number} for ${money(t.balance)} was due on ${fmtDate(inv.dueDate)}.`,
    "Please let us know once it is paid.",
    pay ? `\nPay to:\n${pay}` : "",
    company ? `\nThank you,\n${company}` : "Thank you.",
  ]
    .filter(Boolean)
    .join("\n");
}
// Opens a clean printable page so the user can print it or save it as a PDF
function printInvoice(inv: Invoice, company: string, logo: string | null | undefined) {
  const t = invoiceTotals(inv);
  const status = invoiceStatus(inv);
  const taxLabel = loadAppSettings().taxLabel;
  const rows = inv.items
    .map(
      (i) =>
        `<tr><td>${esc(i.label)}</td><td class="r">${esc(money(i.amount))}</td></tr>`
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(inv.number)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:40px;max-width:720px}
  .top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px}
  h1{margin:0;font-size:28px;letter-spacing:1px}
  .muted{color:#64748b;font-size:13px}
  table{width:100%;border-collapse:collapse;margin-top:18px}
  th,td{padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:14px}
  .r{text-align:right}
  .tot td{border:none;padding:4px 8px}
  .grand td{font-weight:bold;font-size:16px;border-top:2px solid #0f172a}
  .badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#f1f5f9;font-size:12px;font-weight:bold}
  img{max-height:56px}
</style></head><body>
<div class="top">
  <div>${logo ? `<img src="${esc(logo)}" alt="">` : ""}<div style="font-size:18px;font-weight:bold">${esc(company)}</div></div>
  <div style="text-align:right"><h1>INVOICE</h1><div>${esc(inv.number)}</div><div class="badge">${esc(status)}</div></div>
</div>
<div style="display:flex;justify-content:space-between">
  <div><div class="muted">Billed to</div><div style="font-weight:bold">${esc(inv.customerName)}</div>${
    inv.description ? `<div class="muted">${esc(inv.description)}</div>` : ""
  }</div>
  <div style="text-align:right"><div class="muted">Issue date</div><div>${esc(fmtDate(inv.issueDate))}</div>
  <div class="muted" style="margin-top:6px">Due date</div><div>${esc(fmtDate(inv.dueDate) || "-")}</div></div>
</div>
<table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
<table class="tot"><tbody>
<tr><td class="r">Subtotal</td><td class="r" style="width:140px">${esc(money(t.subtotal))}</td></tr>
${t.discount > 0 ? `<tr><td class="r">Discount</td><td class="r">-${esc(money(t.discount))}</td></tr>` : ""}
${inv.taxPercent > 0 ? `<tr><td class="r">${esc(taxLabel)} (${inv.taxPercent}%)</td><td class="r">${esc(money(t.tax))}</td></tr>` : ""}
<tr class="grand"><td class="r">Total</td><td class="r">${esc(money(t.total))}</td></tr>
${t.paid > 0 ? `<tr><td class="r">Paid</td><td class="r">${esc(money(t.paid))}</td></tr>` : ""}
<tr class="grand"><td class="r">Balance due</td><td class="r">${esc(money(Math.max(t.balance, 0)))}</td></tr>
</tbody></table>
${inv.notes ? `<p class="muted" style="margin-top:24px">${esc(inv.notes)}</p>` : ""}
<script>window.onload=function(){window.print();}</script>
</body></html>`;
  const w = window.open("", "_blank");
  if (!w) {
    window.alert("Please allow pop-ups for this site to print the invoice.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

type FormItem = { label: string; amount: string };

function newForm(taxPercent = 0) {
  const today = todayStr();
  return {
    customerName: "",
    bookingId: "",
    description: "",
    items: [{ label: "Freight charges", amount: "" }] as FormItem[],
    discount: "",
    taxPercent: String(taxPercent),
    issueDate: today,
    dueDate: addDays(today, 15),
    notes: "",
  };
}

export default function InvoicesPage() {
  const [list, setList] = useState<Invoice[]>(loadInvoices);
  const [bookings] = useState(loadBookings);
  const [form, setForm] = useState(() => newForm(loadAppSettings().taxPercent));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<InvoiceStatus | "All">("All");
  const [payFor, setPayFor] = useState<string | null>(null);
  const [pay, setPay] = useState({ amount: "", date: todayStr(), method: "UPI", note: "" });
  const [payError, setPayError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const settings = loadAppSettings();
  const company = settings.companyName || "";
  const customerNames = useMemo(() => loadCustomers().map((c) => c.name), []);

  const invoicedBookingIds = new Set(list.map((i) => i.bookingId).filter(Boolean));
  const readyBookings = bookings.filter(
    (b) => b.status === "Delivered" && !invoicedBookingIds.has(b.id)
  );
  const pickableBookings = bookings.filter(
    (b) => b.status !== "Cancelled" && !invoicedBookingIds.has(b.id)
  );

  function persist(next: Invoice[]) {
    setList(next);
    saveInvoices(next);
  }

  function createFromBooking(bookingId: string) {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return;
    createInvoiceFromBooking(b, settings.taxPercent);
    ensureCustomer(b.customerName);
    setList(loadInvoices());
  }

  function openNew() {
    setEditingId(null);
    setForm(newForm(settings.taxPercent));
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(inv: Invoice) {
    setEditingId(inv.id);
    setForm({
      customerName: inv.customerName,
      bookingId: inv.bookingId || "",
      description: inv.description,
      items: inv.items.map((i) => ({ label: i.label, amount: String(i.amount) })),
      discount: inv.discount ? String(inv.discount) : "",
      taxPercent: String(inv.taxPercent || 0),
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      notes: inv.notes,
    });
    setFormError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(newForm(settings.taxPercent));
    setFormError(null);
  }

  function pickBooking(id: string) {
    const b = bookings.find((x) => x.id === id);
    if (!b) {
      setForm({ ...form, bookingId: "" });
      return;
    }
    setForm({
      ...form,
      bookingId: b.id,
      customerName: b.customerName,
      description: `${b.pickup} to ${b.drop}`,
      items: [
        {
          label: `Freight: ${b.pickup} to ${b.drop}${b.truckType ? ` (${b.truckType})` : ""}`,
          amount: String(b.amount || ""),
        },
      ],
    });
  }

  function setItem(i: number, patch: Partial<FormItem>) {
    setForm({ ...form, items: form.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) });
  }

  function save() {
    const customerName = form.customerName.trim();
    if (!customerName) {
      setFormError("Customer name is required");
      return;
    }
    const items = form.items
      .map((it) => ({ label: it.label.trim() || "Charges", amount: parseFloat(it.amount) || 0 }))
      .filter((it) => it.amount > 0);
    if (items.length === 0) {
      setFormError("Add at least one charge with an amount");
      return;
    }
       const data = {
      bookingId: form.bookingId,
      bookingNumber: bookings.find((b) => b.id === form.bookingId)?.number ?? "",
      customerName,
      description: form.description.trim(),
      items,
      discount: parseFloat(form.discount) || 0,
      taxPercent: parseFloat(form.taxPercent) || 0,
      issueDate: form.issueDate,
      dueDate: form.dueDate,
      notes: form.notes.trim(),
    };
    if (editingId) {
      persist(list.map((inv) => (inv.id === editingId ? { ...inv, ...data } : inv)));
    } else {
      addInvoice({ ...data, payments: [] });
      setList(loadInvoices());
    }
    ensureCustomer(customerName);
    closeForm();
  }

  function remove(inv: Invoice) {
    if (!window.confirm(`Are you sure you want to delete invoice ${inv.number}? This cannot be undone.`)) {
      return;
    }
    persist(list.filter((x) => x.id !== inv.id));
  }

  function openPay(inv: Invoice) {
    const { balance } = invoiceTotals(inv);
    setPayFor(inv.id);
    setPay({ amount: balance > 0 ? String(balance) : "", date: todayStr(), method: "UPI", note: "" });
    setPayError(null);
  }

  function savePayment(inv: Invoice) {
    const amount = parseFloat(pay.amount) || 0;
    const { balance } = invoiceTotals(inv);
    if (amount <= 0) {
      setPayError("Enter the amount received");
      return;
    }
    if (amount > balance + 0.005) {
      setPayError(`This is more than the balance due (${money(balance)})`);
      return;
    }
    persist(
      list.map((x) =>
        x.id === inv.id
          ? {
              ...x,
              payments: [
                ...x.payments,
                { id: String(Date.now()), date: pay.date, amount, method: pay.method, note: pay.note.trim() },
              ],
            }
          : x
      )
    );
    setPayFor(null);
    setOpenId(inv.id);
  }

  function removePayment(inv: Invoice, paymentId: string) {
    if (!window.confirm("Delete this payment record?")) return;
    persist(
      list.map((x) =>
        x.id === inv.id ? { ...x, payments: x.payments.filter((p) => p.id !== paymentId) } : x
      )
    );
  }

  const term = search.trim().toLowerCase();
  const shown = list
    .filter((inv) => filter === "All" || invoiceStatus(inv) === filter)
    .filter(
      (inv) =>
        !term ||
        inv.customerName.toLowerCase().includes(term) ||
        inv.number.toLowerCase().includes(term) ||
        inv.description.toLowerCase().includes(term)
    );

  const outstanding = list.reduce((s, inv) => s + Math.max(invoiceTotals(inv).balance, 0), 0);
  const overdueList = list.filter((inv) => invoiceStatus(inv) === "Overdue");
  const overdueAmount = overdueList.reduce((s, inv) => s + Math.max(invoiceTotals(inv).balance, 0), 0);

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 space-y-4">
            {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Invoices</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{list.length} total</p>
        </div>
        <button
          onClick={showForm ? closeForm : openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.98]"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Close" : "New invoice"}
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding</p>
          <p className="mt-1 text-xl font-bold">{money(outstanding)}</p>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            overdueAmount > 0
              ? "border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Overdue{overdueList.length > 0 && ` (${overdueList.length})`}
          </p>
          <p className={`mt-1 text-xl font-bold ${overdueAmount > 0 ? "text-red-600" : ""}`}>
            {money(overdueAmount)}
          </p>
        </div>
      </div>

      {/* Delivered bookings waiting for an invoice */}
      {readyBookings.length > 0 && (
        <div className="rounded-2xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 p-4 space-y-3">
          <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">
            {readyBookings.length} delivered {readyBookings.length === 1 ? "booking is" : "bookings are"} ready to invoice
          </p>
          {readyBookings.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {b.customerName}
                  <span className="ml-2 text-xs text-slate-400">{b.number}</span>
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {b.pickup} to {b.drop} · {b.amount ? money(b.amount) : "no amount"}
                </p>
              </div>
              <button
                onClick={() => createFromBooking(b.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-orange-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-600 active:scale-[0.98]"
              >
                Create invoice
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* New / edit form */}
      {showForm && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">{editingId ? "Edit invoice" : "New invoice"}</h3>

          {!editingId && pickableBookings.length > 0 && (
            <select
              className={input}
              value={form.bookingId}
              onChange={(e) => pickBooking(e.target.value)}
            >
              <option value="">Start from a booking (optional)</option>
              {pickableBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.number} · {b.customerName} · {b.pickup} to {b.drop}
                </option>
              ))}
            </select>
          )}

          <input
            className={input}
            placeholder="Customer name *"
            list="invoice-customers"
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
          />
          <datalist id="invoice-customers">
            {customerNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <input
            className={input}
            placeholder="Shipment (e.g. Mumbai to Pune)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Charges</p>
          {form.items.map((it, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={input}
                placeholder="Description"
                value={it.label}
                onChange={(e) => setItem(i, { label: e.target.value })}
              />
              <input
                className={input + " max-w-[130px]"}
                inputMode="decimal"
                placeholder="Amount"
                value={it.amount}
                onChange={(e) => setItem(i, { amount: cleanNumber(e.target.value) })}
              />
              {form.items.length > 1 && (
                <button
                  onClick={() => setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) })}
                  aria-label="Remove charge"
                  className="px-2 text-slate-400 hover:text-red-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          <button
            onClick={() => setForm({ ...form, items: [...form.items, { label: "", amount: "" }] })}
            className="text-sm font-semibold text-orange-600 hover:text-orange-700"
          >
            + Add another charge
          </button>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              Discount (amount)
              <input
                className={input + " mt-1"}
                inputMode="decimal"
                placeholder="0"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: cleanNumber(e.target.value) })}
              />
            </label>
            <label className="text-xs text-slate-500 dark:text-slate-400">
              {settings.taxLabel} % (leave 0 if the amount already includes tax)
              <input
                className={input + " mt-1"}
                inputMode="decimal"
                placeholder="0"
                value={form.taxPercent}
                onChange={(e) => setForm({ ...form, taxPercent: cleanNumber(e.target.value) })}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              Issue date
              <input
                className={input + " mt-1"}
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </label>
            <label className="text-xs text-slate-500 dark:text-slate-400">
              Due date
              <input
                className={input + " mt-1"}
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </label>
          </div>
          <textarea
            className={input}
            rows={2}
            placeholder="Notes (bank details, payment terms…)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <button
            onClick={save}
            className="w-full rounded-xl bg-orange-500 py-3 text-base font-semibold text-white transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {editingId ? "Save changes" : "Save invoice"}
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          className={input + " pl-10"}
          placeholder="Search invoice number, customer or shipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Status chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        {(["All", ...INVOICE_STATUSES] as (InvoiceStatus | "All")[]).map((s) => {
          const count = s === "All" ? list.length : list.filter((inv) => invoiceStatus(inv) === s).length;
          const active = filter === s;
          return (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${
                active
                  ? "bg-orange-500 border-orange-500 text-white"
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {s} <span className={active ? "text-orange-100" : "text-slate-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* List */}
      {shown.length === 0 && (
        <p className="text-center text-slate-500 dark:text-slate-400 py-10">
          {list.length === 0
            ? "No invoices yet. Mark a booking as Delivered to create one, or make one manually."
            : "No invoices match"}
        </p>
      )}

      <div className="space-y-3">
        {shown.map((inv) => {
          const t = invoiceTotals(inv);
          const status = invoiceStatus(inv);
          const open = openId === inv.id;
          return (
            <div
              key={inv.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm p-4 ${
                status === "Overdue"
                  ? "border-red-300 dark:border-red-500/40"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {inv.customerName}
                    <span className="ml-2 text-xs font-medium text-slate-400">{inv.number}</span>
                  </p>
                  {inv.description && (
                    <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{inv.description}</p>
                  )}
                  <p className="text-xs text-slate-400 mt-0.5">
                    Issued {fmtDate(inv.issueDate)}
                    {inv.dueDate && ` · Due ${fmtDate(inv.dueDate)}`}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="text-lg font-bold whitespace-nowrap">{money(t.total)}</p>
                  <div className="flex items-center gap-3 text-slate-400">
                    <button
                      onClick={() => openEdit(inv)}
                      aria-label="Edit invoice"
                      className="hover:text-orange-500 transition"
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      onClick={() => remove(inv)}
                      aria-label="Delete invoice"
                      className="hover:text-red-600 transition"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${INVOICE_STATUS_STYLE[status]}`}
                >
                  {status}
                </span>
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {t.balance > 0.005 ? (
                    <>
                      Balance <span className="font-semibold">{money(t.balance)}</span>
                      {t.paid > 0 && <span className="text-slate-400"> · Paid {money(t.paid)}</span>}
                    </>
                  ) : (
                    <span className="text-green-600 dark:text-green-400">Paid in full</span>
                  )}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {t.balance > 0.005 && (
                  <button
                    onClick={() => (payFor === inv.id ? setPayFor(null) : openPay(inv))}
                    className="rounded-xl bg-orange-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-600 active:scale-[0.98]"
                  >
                    Record payment
                  </button>
                )}
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(buildInvoiceText(inv, company))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-sm font-medium text-white hover:brightness-105"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                {t.balance > 0.005 && inv.dueDate && inv.dueDate < todayStr() && (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(buildReminderText(inv, company))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 px-3.5 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Remind
                  </a>
                )}
                <button
                  onClick={() => printInvoice(inv, company, settings.logoDataUrl)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-4 h-4" />
                  PDF
                </button>
                <button
                  onClick={() => setOpenId(open ? null : inv.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {inv.payments.length} {inv.payments.length === 1 ? "payment" : "payments"}
                  <ChevronDown className={`w-3.5 h-3.5 transition ${open ? "rotate-180" : ""}`} />
                </button>
              </div>

              {/* Record payment panel */}
              {payFor === inv.id && (
                <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs text-slate-500 dark:text-slate-400">
                      Amount received
                      <input
                        className={input + " mt-1"}
                        inputMode="decimal"
                        value={pay.amount}
                        onChange={(e) => setPay({ ...pay, amount: cleanNumber(e.target.value) })}
                      />
                    </label>
                    <label className="text-xs text-slate-500 dark:text-slate-400">
                      Date
                      <input
                        className={input + " mt-1"}
                        type="date"
                        value={pay.date}
                        onChange={(e) => setPay({ ...pay, date: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      className={input}
                      value={pay.method}
                      onChange={(e) => setPay({ ...pay, method: e.target.value })}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      className={input}
                      placeholder="Note (optional)"
                      value={pay.note}
                      onChange={(e) => setPay({ ...pay, note: e.target.value })}
                    />
                  </div>
                  {payError && <p className="text-sm text-red-600">{payError}</p>}
                  <div className="flex gap-2">
                    <button
                      onClick={() => savePayment(inv)}
                      className="flex-1 rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
                    >
                      Save payment
                    </button>
                    <button
                      onClick={() => setPayFor(null)}
                      className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2.5 text-sm font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Payment history */}
              {open && (
                <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  {inv.payments.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No payments recorded yet.</p>
                  ) : (
                    inv.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="text-slate-800 dark:text-slate-200">
                            {fmtDate(p.date)} · {p.method}
                          </p>
                          {p.note && <p className="text-xs text-slate-400 truncate">{p.note}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">{money(p.amount)}</span>
                          <button
                            onClick={() => removePayment(inv, p.id)}
                            aria-label="Delete payment"
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}