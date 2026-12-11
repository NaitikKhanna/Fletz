import { store } from "./store";
export type Customer = {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
};

const KEY = "fletz.customers";

export function loadCustomers(): Customer[] {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomers(list: Customer[]) {
  store.setItem(KEY, JSON.stringify(list));
}

// Adds a customer (name only) if no customer with this name exists yet
export function ensureCustomer(name: string) {
  const clean = name.trim();
  if (!clean) return;
  const list = loadCustomers();
  if (list.some((c) => c.name.trim().toLowerCase() === clean.toLowerCase())) return;
  list.unshift({
    id: String(Date.now()),
    name: clean,
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
    createdAt: new Date().toISOString(),
  });
  saveCustomers(list);
}
