import { useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  Phone,
  MessageCircle,
  ChevronDown,
} from "lucide-react";
import { loadCustomers, saveCustomers } from "./customers";
import type { Customer } from "./customers";
import { loadSavedQuotes, QUOTE_STATUS_STYLE } from "./savedQuotes";
import type { SavedQuote } from "./savedQuotes";
import { loadBookings, BOOKING_STATUS_STYLE } from "./bookings";
import type { Booking } from "./bookings";
import {
  loadInvoices,
  invoiceTotals,
  invoiceStatus,
  INVOICE_STATUS_STYLE,
} from "./invoices";
import type { Invoice } from "./invoices";
import {
  formatCurrency,
  loadAppSettings,
  withCountryCode,
} from "./appSettings";

const EMPTY = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const money = formatCurrency;

export default function CustomersPage() {
  const [list, setList] = useState<Customer[]>(loadCustomers);
  const [quotes] = useState<SavedQuote[]>(loadSavedQuotes);
  const [bookings] = useState<Booking[]>(loadBookings);
  const [invoices] = useState<Invoice[]>(loadInvoices);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  function persist(next: Customer[]) {
    setList(next);
    saveCustomers(next);
  }

  function openNew() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(c: Customer) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      contactPerson: c.contactPerson,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
    });
    setFormError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY);
    setFormError(null);
  }

  function save() {
    const name = form.name.trim();
    const phone = withCountryCode(form.phone);

    if (!name) {
      setFormError("Customer name is required");
      return;
    }

    const duplicate = list.some(
      (c) =>
        c.id !== editingId &&
        c.name.trim().toLowerCase() === name.toLowerCase(),
    );

    if (duplicate) {
      setFormError("A customer with this name already exists");
      return;
    }

    if (editingId) {
      persist(
        list.map((c) =>
          c.id === editingId ? { ...c, ...form, name, phone } : c,
        ),
      );
    } else {
      const c: Customer = {
        id: String(Date.now()),
        createdAt: new Date().toISOString(),
        ...form,
        name,
        phone,
      };
      persist([c, ...list]);
    }

    closeForm();
  }

  function remove(c: Customer) {
    if (
      !window.confirm(
        `Are you sure you want to delete ${c.name}? Their saved quotes will stay in the Quotes tab.`,
      )
    ) {
      return;
    }
    persist(list.filter((x) => x.id !== c.id));
  }

  function quotesFor(c: Customer) {
    const key = c.name.trim().toLowerCase();
    return quotes.filter((q) => q.customerName.trim().toLowerCase() === key);
  }

  function bookingsFor(c: Customer) {
    const key = c.name.trim().toLowerCase();
    return bookings.filter((b) => b.customerName.trim().toLowerCase() === key);
  }

  function invoicesFor(c: Customer) {
    const key = c.name.trim().toLowerCase();
    return invoices.filter((i) => i.customerName.trim().toLowerCase() === key);
  }

  const term = search.trim().toLowerCase();
  const shown = list.filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.contactPerson.toLowerCase().includes(term) ||
      c.phone.toLowerCase().includes(term) ||
      c.address.toLowerCase().includes(term),
  );

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Customers</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {list.length} total
          </p>
        </div>
        <button
          onClick={showForm ? closeForm : openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.98]"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Close" : "Add customer"}
        </button>
      </div>

      {showForm && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">
            {editingId ? "Edit customer" : "New customer"}
          </h3>
          <input
            className={input}
            placeholder="Company / customer name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              className={input}
              placeholder="Contact person"
              value={form.contactPerson}
              onChange={(e) =>
                setForm({ ...form, contactPerson: e.target.value })
              }
            />
            <input
              className={input}
              type="tel"
              placeholder={`Phone (country code ${loadAppSettings().phoneCountryCode})`}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <input
            className={input}
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <textarea
            className={input}
            rows={2}
            placeholder="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <textarea
            className={input}
            rows={2}
            placeholder="Notes (payment terms, preferences…)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <button
            onClick={save}
            className="w-full rounded-xl bg-orange-500 py-3 text-base font-semibold text-white transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {editingId ? "Save changes" : "Save customer"}
          </button>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          className={input + " pl-10"}
          placeholder="Search name, contact, phone or address"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {shown.length === 0 && (
        <p className="text-center text-slate-500 dark:text-slate-400 py-10">
          {list.length === 0 ? "No customers yet" : "No customers match"}
        </p>
      )}

      <div className="space-y-3">
        {shown.map((c) => {
          const cq = quotesFor(c);
          const cb = bookingsFor(c);
          const ci = invoicesFor(c);
          const outstanding = ci.reduce(
            (s, i) => s + Math.max(invoiceTotals(i).balance, 0),
            0,
          );
          const totalQuoted = cq.reduce((sum, q) => sum + q.total, 0);
          const open = openId === c.id;
          const digits = c.phone.replace(/[^0-9]/g, "");

          return (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {c.name}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                    {[c.contactPerson, c.phone, c.email]
                      .filter(Boolean)
                      .join(" · ") || "No contact details"}
                  </p>
                  {c.address && (
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                      {c.address}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 text-slate-400">
                  <button
                    onClick={() => openEdit(c)}
                    aria-label="Edit customer"
                    className="hover:text-orange-500 transition"
                  >
                    <Pencil className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    onClick={() => remove(c)}
                    aria-label="Delete customer"
                    className="hover:text-red-600 transition"
                  >
                    <Trash2 className="w-[18px] h-[18px]" />
                  </button>
                </div>
              </div>

              {c.notes && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                  {c.notes}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {digits && (
                  <>
                    <a
                      href={`tel:+${digits}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                    <a
                      href={`https://wa.me/${digits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-medium text-white hover:brightness-105"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </>
                )}

                {outstanding > 0.005 && (
                  <span className="rounded-full bg-red-100 dark:bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300">
                    Outstanding {money(outstanding)}
                  </span>
                )}

                <button
                  onClick={() => setOpenId(open ? null : c.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {cq.length} {cq.length === 1 ? "quote" : "quotes"} · {cb.length}{" "}
                  {cb.length === 1 ? "booking" : "bookings"} · {ci.length}{" "}
                  {ci.length === 1 ? "invoice" : "invoices"}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              {open && (
                <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  {cq.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No quotes yet. Quotes you make with this exact customer name appear here.
                    </p>
                  ) : (
                    <>
                      {cq.map((q) => (
                        <div
                          key={q.id}
                          className="flex items-start justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-slate-800 dark:text-slate-200">
                              {q.number && (
                                <span className="mr-2 text-xs text-slate-400">
                                  {q.number}
                                </span>
                              )}
                              {q.pickup} to {q.drop}
                            </p>
                            <p className="text-xs text-slate-400">
                              {q.truckType} ·{" "}
                              {new Date(q.date).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold whitespace-nowrap">
                              {money(q.total)}
                            </p>
                            <span
                              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                QUOTE_STATUS_STYLE[q.status ?? "Draft"]
                              }`}
                            >
                              {q.status ?? "Draft"}
                            </span>
                          </div>
                        </div>
                      ))}
                      <div className="flex justify-between border-t border-slate-100 dark:border-slate-800 pt-2 text-sm font-semibold">
                        <span>Total quoted</span>
                        <span>{money(totalQuoted)}</span>
                      </div>
                    </>
                  )}

                  <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Booking history
                  </p>
                  {cb.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No bookings yet.
                    </p>
                  ) : (
                    cb.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-slate-800 dark:text-slate-200">
                            <span className="mr-2 text-xs text-slate-400">
                              {b.number}
                            </span>
                            {b.pickup} to {b.drop}
                          </p>
                          <p className="text-xs text-slate-400">
                            {new Date(b.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold whitespace-nowrap">
                            {b.amount ? money(b.amount) : "—"}
                          </p>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${BOOKING_STATUS_STYLE[b.status]}`}
                          >
                            {b.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}

                  <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Invoices and payments
                  </p>
                  {ci.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No invoices yet.
                    </p>
                  ) : (
                    ci.map((i) => {
                      const t = invoiceTotals(i);
                      const st = invoiceStatus(i);

                      return (
                        <div key={i.id} className="text-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-slate-800 dark:text-slate-200">
                                <span className="mr-2 text-xs text-slate-400">
                                  {i.number}
                                </span>
                                {i.description || "Invoice"}
                              </p>
                              <p className="text-xs text-slate-400">
                                Paid {money(t.paid)} of {money(t.total)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold whitespace-nowrap">
                                {t.balance > 0.005
                                  ? money(t.balance) + " due"
                                  : "Paid"}
                              </p>
                              <span
                                className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${INVOICE_STATUS_STYLE[st]}`}
                              >
                                {st}
                              </span>
                            </div>
                          </div>

                          {i.payments.length > 0 && (
                            <ul className="mt-1 ml-3 space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {i.payments.map((p) => (
                                <li key={p.id}>
                                  {new Date(
                                    p.date + "T00:00:00",
                                  ).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                  })}{" "}
                                  · {p.method} · {money(p.amount)}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })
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