import { updateSavedQuote } from "./savedQuotes";
import type { SavedQuote } from "./savedQuotes";
import { store } from "./store";
export type BookingStatus = "Pending" | "Confirmed" | "In Progress" | "Delivered" | "Cancelled";

export const BOOKING_STATUSES: BookingStatus[] = [
  "Pending",
  "Confirmed",
  "In Progress",
  "Delivered",
  "Cancelled",
];

export const BOOKING_STATUS_STYLE: Record<BookingStatus, string> = {
  Pending: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  Confirmed: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  "In Progress": "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  Delivered: "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
  Cancelled: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
};

export type Booking = {
  id: string;
  number: string;
  quoteId?: string;
  quoteNumber?: string;
  customerName: string;
  pickup: string;
  drop: string;
  truckType: string;
  distance: string;
  cargo: string;
  amount: number;
  status: BookingStatus;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  pickupDate: string;
  deliveryDate: string;
  notes: string;
  createdAt: string;
    buy?: number; // your cost when a carrier rate was used
  margin?: number; // your profit before tax, copied from the quote
};

export type NewBooking = Omit<Booking, "id" | "number" | "createdAt">;

const KEY = "fletz.bookings";
const COUNTER_KEY = "fletz.bookingCounter";

function nextBookingNumber(): string {
  let n = 0;
  try {
    n = parseInt(store.getItem(COUNTER_KEY) || "0", 10) || 0;
  } catch {
    n = 0;
  }
  n += 1;
  try {
    store.setItem(COUNTER_KEY, String(n));
  } catch {
    // storage unavailable
  }
  return "FLZ-" + String(n).padStart(4, "0");
}

export function loadBookings(): Booking[] {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBookings(list: Booking[]) {
  store.setItem(KEY, JSON.stringify(list));
}

export function addBooking(data: NewBooking): Booking {
  const booking: Booking = {
    ...data,
    id: String(Date.now()),
    number: nextBookingNumber(),
    createdAt: new Date().toISOString(),
  };
  saveBookings([booking, ...loadBookings()]);
  return booking;
}

// Turns an accepted quote into a booking without retyping anything
export function createBookingFromQuote(q: SavedQuote): Booking {
  const hasCargo = q.length && q.breadth && q.height;
  const booking = addBooking({
    quoteId: q.id,
    quoteNumber: q.number || "",
    customerName: q.customerName,
    pickup: q.pickup,
    drop: q.drop,
    truckType: q.truckType,
    distance: q.distance || "",
    cargo: hasCargo ? `${q.length} × ${q.breadth} × ${q.height} m` : "",
    amount: q.total,
     buy: typeof q.buy === "number" ? q.buy : undefined,
    margin: typeof q.margin === "number" ? q.margin : undefined,
    status: "Pending",
    vehicleNumber: "",
    driverName: "",
    driverPhone: "",
    pickupDate: "",
    deliveryDate: "",
    notes: "",
  });
  updateSavedQuote(q.id, { bookingId: booking.id });
  return booking;
}
