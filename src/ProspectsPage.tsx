import { useState } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import { loadProspects, saveProspects, STATUSES } from "./prospects";
import type { Prospect, ProspectStatus } from "./prospects";

const EMPTY = { company: "", contact: "", role: "", location: "", notes: "", followUp: "" };

const STATUS_STYLE: Record<ProspectStatus, string> = {
  New: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  Contacted: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  Replied: "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300",
  Quoted: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  Won: "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
  Lost: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
};

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

export default function ProspectsPage() {
  const [list, setList] = useState<Prospect[]>(loadProspects());
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ProspectStatus | "All">("All");
  const [showForm, setShowForm] = useState(false);

  const today = new Date().toLocaleDateString("en-CA");

  function update(next: Prospect[]) {
    setList(next);
    saveProspects(next);
  }

  function add() {
    if (!form.company.trim()) return;
    const p: Prospect = { id: String(Date.now()), status: "New", ...form };
    update([p, ...list]);
    setForm(EMPTY);
    setShowForm(false);
  }

  function setStatus(id: string, status: ProspectStatus) {
    update(list.map((p) => (p.id === id ? { ...p, status } : p)));
  }

  function setFollowUp(id: string, followUp: string) {
    update(list.map((p) => (p.id === id ? { ...p, followUp } : p)));
  }

  function remove(id: string) {
    const target = list.find((p) => p.id === id);
    const name = target?.company ? ` ${target.company}` : "";
    if (!window.confirm(`Are you sure you want to delete${name}? This cannot be undone.`)) return;
    update(list.filter((p) => p.id !== id));
  }

  const q = search.trim().toLowerCase();
  const shown = list
    .filter((p) => filter === "All" || p.status === filter)
    .filter(
      (p) =>
        !q ||
        p.company.toLowerCase().includes(q) ||
        p.contact.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
    )
    .sort((a, b) => {
      const closedA = a.status === "Won" || a.status === "Lost" ? 1 : 0;
      const closedB = b.status === "Won" || b.status === "Lost" ? 1 : 0;
      if (closedA !== closedB) return closedA - closedB;
      return (a.followUp || "9999-99-99").localeCompare(b.followUp || "9999-99-99");
    });

  const dueCount = list.filter(
    (p) => p.followUp && p.followUp <= today && p.status !== "Won" && p.status !== "Lost"
  ).length;

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Prospects</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {list.length} total
            {dueCount > 0 && <span className="text-red-600 font-medium"> · {dueCount} follow-up due</span>}
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.98]"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Close" : "Add prospect"}
        </button>
      </div>

      {/* Add form (collapsed by default) */}
      {showForm && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3">
          <input
            className={input}
            placeholder="Company *"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              className={input}
              placeholder="Contact name"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
            />
            <input
              className={input}
              placeholder="Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              className={input}
              placeholder="Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
            <input
              className={input}
              type="date"
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
            />
          </div>
          <textarea
            className={input}
            rows={2}
            placeholder="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button
            onClick={add}
            className="w-full rounded-xl bg-orange-500 py-3 text-base font-semibold text-white transition hover:bg-orange-600 active:scale-[0.99]"
          >
            Save prospect
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          className={input + " pl-10"}
          placeholder="Search company, contact or location"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Status filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        {(["All", ...STATUSES] as (ProspectStatus | "All")[]).map((s) => {
          const count = s === "All" ? list.length : list.filter((p) => p.status === s).length;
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
          {list.length === 0 ? "No prospects yet" : "No prospects match"}
        </p>
      )}

      <div className="space-y-3">
        {shown.map((p) => {
          const overdue =
            p.followUp && p.followUp <= today && p.status !== "Won" && p.status !== "Lost";
          return (
            <div
              key={p.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm p-4 ${
                overdue
                  ? "border-red-300 dark:border-red-500/40"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {p.company}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                    {[p.contact, p.role, p.location].filter(Boolean).join(" · ") || "No contact details"}
                  </p>
                </div>
                <button
                  onClick={() => remove(p.id)}
                  aria-label="Delete prospect"
                  className="text-slate-400 hover:text-red-600 transition"
                >
                  <Trash2 className="w-[18px] h-[18px]" />
                </button>
              </div>

              {p.notes && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{p.notes}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  value={p.status}
                  onChange={(e) => setStatus(p.id, e.target.value as ProspectStatus)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold outline-none cursor-pointer ${STATUS_STYLE[p.status]}`}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={p.followUp}
                  onChange={(e) => setFollowUp(p.id, e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-2 py-1 text-xs outline-none focus:border-orange-500"
                />
                {overdue && (
                  <span className="rounded-full bg-red-100 dark:bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
                    Follow up due
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
