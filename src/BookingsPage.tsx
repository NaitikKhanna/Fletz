import { useMemo, useState } from "react";
import { Plus, Search, Trash2, Pencil, X, Phone, ArrowRight } from "lucide-react";
import {
  loadBookings,
  saveBookings,
  addBooking,
  createBookingFromQuote,
  BOOKING_STATUSES,
  BOOKING_STATUS_STYLE,
} from "./bookings";
import type { Booking, BookingStatus } from "./bookings";
import { loadSavedQuotes } from "./savedQuotes";
import type { SavedQuote } from "./savedQuotes";
import { loadCustomers, ensureCustomer } from "./customers";

const EMPTY = {
  customerName: "",
  pickup: "",
  drop: "",
  truckType: "",
  amount: "",
  vehicleNumber: "",
  driverName: "",
  driverPhone: "",
  pickupDate: "",
  deliveryDate: "",
  notes: "",
};

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

function money(n: number) {
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function cleanNumber(v: string) {
  const cleaned = v.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : cleaned;
}

function shortDate(d: string) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function BookingsPage() {
  const [list, setList] = useState<Booking[]>(loadBookings);
  const [quotes, setQuotes] = useState<SavedQuote[]>(loadSavedQuotes);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<BookingStatus | "All">("All");

  const customerNames = useMemo(() => loadCustomers().map((c) => c.name), []);

  // Accepted quotes that have not been turned into bookings yet
  const ready = quotes.filter((q) => q.status === "Accepted" && !q.bookingId);

  function persist(next: Booking[]) {
    setList(next);
    saveBookings(next);
  }

  function convert(q: SavedQuote) {
    createBookingFromQuote(q);
    setList(loadBookings());
    setQuotes(loadSavedQuotes());
  }

  function openNew() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(b: Booking) {
    setEditingId(b.id);
    setForm({
      customerName: b.customerName,
      pickup: b.pickup,
      drop: b.drop,
      truckType: b.truckType,
      amount: b.amount ? String(b.amount) : "",
      vehicleNumber: b.vehicleNumber,
      driverName: b.driverName,
      driverPhone: b.driverPhone,
      pickupDate: b.pickupDate,
      deliveryDate: b.deliveryDate,
      notes: b.notes,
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
    if (!form.customerName.trim()) {
      setFormError("Customer name is required");
      return;
    }
    if (!form.pickup.trim() || !form.drop.trim()) {
      setFormError("Pickup and drop locations are required");
      return;
    }
    const amount = parseFloat(form.amount) || 0;
    const customerName = form.customerName.trim();
    if (editingId) {
      persist(
        list.map((b) => (b.id === editingId ? { ...b, ...form, customerName, amount } : b))
      );
    } else {
      addBooking({
        ...form,
        customerName,
        amount,
        distance: "",
        cargo: "",
        status: "Pending",
      });
      setList(loadBookings());
      ensureCustomer(customerName);
    }
    closeForm();
  }

  function setStatus(id: string, status: BookingStatus) {
    persist(list.map((b) => (b.id === id ? { ...b, status } : b)));
  }

  function remove(b: Booking) {
    if (!window.confirm(`Are you sure you want to delete booking ${b.number}? This cannot be undone.`)) {
      return;
    }
    persist(list.filter((x) => x.id !== b.id));
  }

  const term = search.trim().toLowerCase();
  const shown = list
    .filter((b) => filter === "All" || b.status === filter)
    .filter(
      (b) =>
        !term ||
        b.customerName.toLowerCase().includes(term) ||
        b.number.toLowerCase().includes(term) ||
        b.pickup.toLowerCase().includes(term) ||
        b.drop.toLowerCase().includes(term) ||
        b.vehicleNumber.toLowerCase().includes(term)
    );

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Bookings</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{list.length} total</p>
        </div>
        <button
          onClick={showForm ? closeForm : openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.98]"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Close" : "New booking"}
        </button>
      </div>

      {/* Accepted quotes waiting to be booked */}
      {ready.length > 0 && (
        <div className="rounded-2xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 p-4 space-y-3">
          <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">
            {ready.length} accepted {ready.length === 1 ? "quote is" : "quotes are"} ready to book
          </p>
          {ready.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {q.customerName}
                  {q.number && <span className="ml-2 text-xs text-slate-400">{q.number}</span>}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {q.pickup} to {q.drop} · {money(q.total)}
                </p>
              </div>
              <button
                onClick={() => convert(q)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-orange-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-600 active:scale-[0.98]"
              >
                Convert
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add / edit form */}
      {showForm && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">{editingId ? "Edit booking" : "New booking"}</h3>
          <input
            className={input}
            placeholder="Customer name *"
            list="booking-customers"
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
          />
          <datalist id="booking-customers">
            {customerNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              className={input}
              placeholder="Pickup location *"
              value={form.pickup}
              onChange={(e) => setForm({ ...form, pickup: e.target.value })}
            />
            <input
              className={input}
              placeholder="Drop location *"
              value={form.drop}
              onChange={(e) => setForm({ ...form, drop: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              className={input}
              placeholder="Truck type (e.g. 17 ft)"
              value={form.truckType}
              onChange={(e) => setForm({ ...form, truckType: e.target.value })}
            />
            <input
              className={input}
              inputMode="decimal"
              placeholder="Amount"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: cleanNumber(e.target.value) })}
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              className={input}
              placeholder="Vehicle number"
              value={form.vehicleNumber}
              onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
            />
            <input
              className={input}
              placeholder="Driver name"
              value={form.driverName}
              onChange={(e) => setForm({ ...form, driverName: e.target.value })}
            />
            <input
              className={input}
              type="tel"
              placeholder="Driver phone"
              value={form.driverPhone}
              onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              Pickup date
              <input
                className={input + " mt-1"}
                type="date"
                value={form.pickupDate}
                onChange={(e) => setForm({ ...form, pickupDate: e.target.value })}
              />
            </label>
            <label className="text-xs text-slate-500 dark:text-slate-400">
              Delivery date
              <input
                className={input + " mt-1"}
                type="date"
                value={form.deliveryDate}
                onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
              />
            </label>
          </div>
          <textarea
            className={input}
            rows={2}
            placeholder="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <button
            onClick={save}
            className="w-full rounded-xl bg-orange-500 py-3 text-base font-semibold text-white transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {editingId ? "Save changes" : "Save booking"}
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          className={input + " pl-10"}
          placeholder="Search booking ID, customer, route or vehicle"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Status filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        {(["All", ...BOOKING_STATUSES] as (BookingStatus | "All")[]).map((s) => {
          const count = s === "All" ? list.length : list.filter((b) => b.status === s).length;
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
            ? "No bookings yet. Accept a quote and convert it, or create one manually."
            : "No bookings match"}
        </p>
      )}

      <div className="space-y-3">
        {shown.map((b) => {
          const digits = b.driverPhone.replace(/[^0-9]/g, "");
          const dates = [b.pickupDate && `Pickup ${shortDate(b.pickupDate)}`, b.deliveryDate && `Delivery ${shortDate(b.deliveryDate)}`]
            .filter(Boolean)
            .join(" → ");
          return (
            <div
              key={b.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {b.customerName}
                    <span className="ml-2 text-xs font-medium text-slate-400">{b.number}</span>
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {b.pickup} to {b.drop}
                    {b.truckType && ` · ${b.truckType}`}
                  </p>
                  {(b.cargo || b.distance) && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      {[b.distance && `${b.distance} km`, b.cargo].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="text-lg font-bold whitespace-nowrap">{b.amount ? money(b.amount) : "—"}</p>
                  <div className="flex items-center gap-3 text-slate-400">
                    <button
                      onClick={() => openEdit(b)}
                      aria-label="Edit booking"
                      className="hover:text-orange-500 transition"
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      onClick={() => remove(b)}
                      aria-label="Delete booking"
                      className="hover:text-red-600 transition"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
              </div>

              {(b.vehicleNumber || b.driverName || b.driverPhone) && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {[b.vehicleNumber, b.driverName, b.driverPhone].filter(Boolean).join(" · ")}
                </p>
              )}
              {dates && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{dates}</p>}
              {b.notes && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{b.notes}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  value={b.status}
                  onChange={(e) => setStatus(b.id, e.target.value as BookingStatus)}
                  aria-label="Booking status"
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold outline-none cursor-pointer ${BOOKING_STATUS_STYLE[b.status]}`}
                >
                  {BOOKING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {digits && (
                  <a
                    href={`tel:+${digits}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call driver
                  </a>
                )}
                {b.quoteNumber && (
                  <span className="ml-auto text-xs text-slate-400">From {b.quoteNumber}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
