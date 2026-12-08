import {
  Calculator,
  ArrowLeftRight,
  FileText,
  ClipboardList,
  Receipt,
  Building2,
  Users,
  Tag,
} from "lucide-react";
import { loadSavedQuotes } from "./savedQuotes";
import { loadBookings } from "./bookings";
import { loadInvoices, invoiceTotals, invoiceStatus } from "./invoices";
import { loadCustomers } from "./customers";
import { loadProspects } from "./prospects";
import { loadLaneRates } from "./lanes";

export type HomeTarget =
  | "calc"
  | "lanes"
  | "quotes"
  | "bookings"
  | "invoices"
  | "customers"
  | "prospects"
  | "rates";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default function HomePage({ onGo }: { onGo: (t: HomeTarget) => void }) {
  const quotes = loadSavedQuotes().length;
  const activeBookings = loadBookings().filter(
    (b) => b.status !== "Delivered" && b.status !== "Cancelled"
  ).length;
  const due = loadInvoices()
    .filter((i) => invoiceStatus(i) !== "Paid")
    .reduce((sum, i) => sum + invoiceTotals(i).balance, 0);
  const customers = loadCustomers().length;
  const prospects = loadProspects().length;
  const laneRates = loadLaneRates().length;

  const tiles: {
    id: HomeTarget;
    label: string;
    hint: string;
    icon: typeof Calculator;
    carrier?: boolean;
  }[] = [
    { id: "calc", label: "Calculator", hint: "Price a load", icon: Calculator },
    {
      id: "lanes",
      label: "Lane Rates",
      hint: laneRates ? plural(laneRates, "saved rate") : "Carrier rates",
      icon: ArrowLeftRight,
      carrier: true,
    },
    { id: "quotes", label: "Saved Quotes", hint: quotes ? plural(quotes, "quote") : "None yet", icon: FileText },
    {
      id: "bookings",
      label: "Bookings",
      hint: activeBookings ? `${activeBookings} active` : "None active",
      icon: ClipboardList,
    },
    {
      id: "invoices",
      label: "Invoices",
      hint: due > 0 ? `₹${due.toLocaleString("en-IN", { maximumFractionDigits: 0 })} due` : "Nothing due",
      icon: Receipt,
    },
    {
      id: "customers",
      label: "Customers",
      hint: customers ? plural(customers, "customer") : "None yet",
      icon: Building2,
    },
    {
      id: "prospects",
      label: "Prospects",
      hint: prospects ? plural(prospects, "prospect") : "Find new work",
      icon: Users,
    },
    { id: "rates", label: "My Rates", hint: "Your price settings", icon: Tag },
  ];

  return (
    <main className="max-w-2xl sm:max-w-3xl mx-auto px-4 py-6 pb-40 sm:pb-12">
      <h2 className="text-xl font-bold">What do you want to do?</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
        Quote, book and invoice a load from one place.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => onGo(t.id)}
              className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97]"
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${
                  t.carrier
                    ? "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
                    : "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300"
                }`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <div className="font-semibold">{t.label}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{t.hint}</div>
            </button>
          );
        })}
      </div>
    </main>
  );
}
