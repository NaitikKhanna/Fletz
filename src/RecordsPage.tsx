import BookingsPage from "./BookingsPage";
import InvoicesPage from "./InvoicesPage";
import CustomersPage from "./CustomersPage";
import ProspectsPage from "./ProspectsPage";

export type RecordsTab = "bookings" | "invoices" | "customers" | "prospects";

const CHIPS: { id: RecordsTab; label: string }[] = [
  { id: "bookings", label: "Bookings" },
  { id: "invoices", label: "Invoices" },
  { id: "customers", label: "Customers" },
  { id: "prospects", label: "Prospects" },
];

// One tab for everything that comes after a quote: bookings, invoices and the contact lists
export default function RecordsPage({
  tab,
  onTab,
}: {
  tab: RecordsTab;
  onTab: (t: RecordsTab) => void;
}) {
  return (
    <div>
      <div className="max-w-2xl mx-auto px-4 pt-4">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
          {CHIPS.map((c) => {
            const active = tab === c.id;
            return (
              <button
                key={c.id}
                onClick={() => onTab(c.id)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium border transition active:scale-95 ${
                  active
                    ? "bg-orange-500 border-orange-500 text-white"
                    : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>
      {tab === "bookings" && <BookingsPage />}
      {tab === "invoices" && <InvoicesPage />}
      {tab === "customers" && <CustomersPage />}
      {tab === "prospects" && <ProspectsPage />}
    </div>
  );
}
