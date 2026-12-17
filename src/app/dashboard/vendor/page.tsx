"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Truck,
  Plus,
  Search,
  Building2,
  Phone,
  Edit2,
  Trash2,
  IndianRupee,
  Wallet,
  Receipt,
  Users,
  FileText,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import VendorModal, {
  VendorItem,
  VENDOR_CATEGORIES,
} from "@/components/vendors/VendorModal";
import AddBillModal from "@/components/vendors/AddBillModal";
import RecordPaymentModal from "@/components/vendors/RecordPaymentModal";
import VendorLedgerModal from "@/components/vendors/VendorLedgerModal";
import SiteManagerModal from "@/components/sites/SiteManagerModal";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";

interface VendorSummary {
  totalVendors: number;
  totalBilled: number;
  totalPaid: number;
  totalPending: number;
}

function VendorEntryContent() {
  const searchParams = useSearchParams();
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [summary, setSummary] = useState<VendorSummary>({
    totalVendors: 0,
    totalBilled: 0,
    totalPaid: 0,
    totalPending: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorItem | null>(null);
  const [isSiteModalOpen, setIsSiteModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [billVendorId, setBillVendorId] = useState<string | undefined>(undefined);
  const [prefillBill, setPrefillBill] = useState<{
    vendorId?: string;
    siteId?: string;
    items?: { materialName: string; unit: string; qty: string; rate: string }[];
  } | null>(null);
  const [handledOrderQuery, setHandledOrderQuery] = useState(false);
  const [recentBills, setRecentBills] = useState<any[]>([]);
  const [paymentVendor, setPaymentVendor] = useState<VendorItem | null>(null);
  const [ledgerVendor, setLedgerVendor] = useState<VendorItem | null>(null);
  const [deleteVendorTarget, setDeleteVendorTarget] = useState<VendorItem | null>(null);
  const [isDeletingVendor, setIsDeletingVendor] = useState(false);

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      const [res, billsRes] = await Promise.all([
        fetch(`/api/vendors?${params.toString()}`),
        fetch("/api/vendors/bills"),
      ]);
      const data = await res.json();
      const billsData = await billsRes.json();
      if (billsRes.ok) {
        setRecentBills(billsData.bills || []);
      }
      if (res.ok) {
        setVendors(data.vendors || []);
        setSummary(
          data.summary || {
            totalVendors: 0,
            totalBilled: 0,
            totalPaid: 0,
            totalPending: 0,
          }
        );
      } else {
        toast.error(data.error || "Failed to load vendors");
      }
    } catch {
      toast.error("Network error while loading vendors");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchVendors();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchVendors]);

  // Auto-open Add Material Bill when navigated from Low Stock "Order" shortcut
  useEffect(() => {
    if (handledOrderQuery || loading || vendors.length === 0) return;
    const qSiteId = searchParams.get("siteId");
    const qMaterial = searchParams.get("material");
    const qUnit = searchParams.get("unit");
    if (qSiteId && qMaterial) {
      setHandledOrderQuery(true);
      setPrefillBill({
        siteId: qSiteId,
        items: [
          {
            materialName: qMaterial,
            unit: qUnit || "Bags",
            qty: "",
            rate: "",
          },
        ],
      });
      setIsBillModalOpen(true);
    }
  }, [handledOrderQuery, loading, vendors, searchParams]);

  const handleConfirmDeleteVendor = async () => {
    if (!deleteVendorTarget) return;
    setIsDeletingVendor(true);
    try {
      const res = await fetch(`/api/vendors?id=${deleteVendorTarget._id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Vendor removed");
        setDeleteVendorTarget(null);
        fetchVendors();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to remove vendor");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setIsDeletingVendor(false);
    }
  };

  const kpis = [
    {
      label: "Active Vendors",
      value: String(summary.totalVendors),
      icon: Users,
      color: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Total Billed",
      value: `₹${Math.round(summary.totalBilled).toLocaleString("en-IN")}`,
      icon: Receipt,
      color: "text-purple-500",
      bg: "bg-purple-500/10 border-purple-500/20",
    },
    {
      label: "Total Paid",
      value: `₹${Math.round(summary.totalPaid).toLocaleString("en-IN")}`,
      icon: Wallet,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Pending Dues",
      value: `₹${Math.round(summary.totalPending).toLocaleString("en-IN")}`,
      icon: IndianRupee,
      color: "text-rose-500",
      bg: "bg-rose-500/10 border-rose-500/20",
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <Truck className="h-8 w-8 text-blue-500 drop-shadow-lg" />
            Vendor Entry &amp; Directory
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
            Manage suppliers, site material bills, and vendor payment balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSiteModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white/70 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Building2 className="h-4 w-4 text-blue-500" />
            Manage Sites
          </button>
          <button
            type="button"
            onClick={() => {
              setBillVendorId(undefined);
              setPrefillBill(null);
              setIsBillModalOpen(true);
            }}
            disabled={vendors.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <Receipt className="h-4 w-4" />
            Add Material Bill
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingVendor(null);
              setIsVendorModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Vendor
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-5 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {k.label}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                  {k.value}
                </p>
              </div>
              <div className={`p-3 rounded-xl border ${k.bg} ${k.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-4 shadow-sm">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor name, firm or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-blue-500"
        >
          <option value="ALL" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
            All Categories
          </option>
          {VENDOR_CATEGORIES.map((cat) => (
            <option
              key={cat}
              value={cat}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
            >
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Vendors Table */}
      <div className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading vendors...
          </div>
        ) : vendors.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Truck className="h-10 w-10 text-slate-400 mx-auto" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">
              No vendors found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click &quot;Add Vendor&quot; to register your first material supplier.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-white/5">
                  <th className="py-3.5 px-5">Vendor / Firm</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Phone</th>
                  <th className="py-3.5 px-4 text-right">Billed</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Pending</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/5 text-sm">
                {vendors.map((v) => (
                  <tr
                    key={v._id}
                    className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-bold text-slate-900 dark:text-white">{v.name}</p>
                      {v.firmName && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {v.firmName}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                        {v.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {v.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-800 dark:text-slate-200">
                      ₹{Math.round(v.totalBilled || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      ₹{Math.round(v.totalPaid || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-rose-600 dark:text-rose-400">
                      ₹{Math.round(v.pendingBalance || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setBillVendorId(v._id);
                            setPrefillBill(null);
                            setIsBillModalOpen(true);
                          }}
                          title="Add Material Bill"
                          className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                        >
                          <Receipt className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentVendor(v)}
                          title="Record Payment"
                          className="p-2 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-500/10 transition-colors cursor-pointer"
                        >
                          <Wallet className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setLedgerVendor(v)}
                          title="View Ledger"
                          className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-500/10 transition-colors cursor-pointer"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVendor(v);
                            setIsVendorModalOpen(true);
                          }}
                          title="Edit Vendor"
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10 transition-colors cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteVendorTarget(v)}
                          title="Remove Vendor"
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Material Bills */}
      {recentBills.length > 0 && (
        <div className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="h-5 w-5 text-emerald-500" />
            Recent Material Bills (Auto-Synced to Site Inventory)
          </h2>
          <div className="space-y-2.5">
            {recentBills.slice(0, 8).map((bill: any) => (
              <div
                key={bill._id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50/70 dark:bg-white/5 border border-slate-200/60 dark:border-white/5"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {bill.vendorId?.name || "Vendor"}{" "}
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      → {bill.siteId?.name || "Site"}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {bill.date} {bill.billNo ? `• Bill #${bill.billNo}` : ""} •{" "}
                    {(bill.items || [])
                      .map((it: any) => `${it.qty} ${it.unit} ${it.materialName}`)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                    ₹{Math.round(bill.totalAmount || 0).toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPrefillBill({
                        vendorId: bill.vendorId?._id || "",
                        siteId: bill.siteId?._id || "",
                        items: (bill.items || []).map((it: any) => ({
                          materialName: it.materialName || "",
                          unit: it.unit || "Bags",
                          qty: String(it.qty ?? ""),
                          rate: String(it.rate ?? ""),
                        })),
                      });
                      setIsBillModalOpen(true);
                    }}
                    title="Repeat this bill"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Repeat
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <VendorModal
        isOpen={isVendorModalOpen}
        editingVendor={editingVendor}
        onClose={() => setIsVendorModalOpen(false)}
        onSaved={fetchVendors}
      />

      <AddBillModal
        isOpen={isBillModalOpen}
        vendors={vendors}
        preselectedVendorId={billVendorId}
        prefillBill={prefillBill}
        onClose={() => {
          setIsBillModalOpen(false);
          setPrefillBill(null);
        }}
        onSaved={fetchVendors}
      />

      <RecordPaymentModal
        isOpen={!!paymentVendor}
        vendor={paymentVendor}
        onClose={() => setPaymentVendor(null)}
        onSaved={fetchVendors}
      />

      <VendorLedgerModal
        isOpen={!!ledgerVendor}
        vendor={ledgerVendor}
        onClose={() => setLedgerVendor(null)}
        onUpdated={fetchVendors}
      />

      <ConfirmDeleteModal
        isOpen={!!deleteVendorTarget}
        title="Remove Vendor?"
        message={
          deleteVendorTarget
            ? `Are you sure you want to remove "${deleteVendorTarget.name}" from the active vendor directory? Existing bills and ledger history will stay preserved.`
            : ""
        }
        confirmLabel="Yes, Remove"
        isDeleting={isDeletingVendor}
        onConfirm={handleConfirmDeleteVendor}
        onClose={() => setDeleteVendorTarget(null)}
      />

      <SiteManagerModal
        isOpen={isSiteModalOpen}
        onClose={() => setIsSiteModalOpen(false)}
        onSitesChanged={() => {}}
      />
    </div>
  );
}

export default function VendorEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-sm font-medium text-slate-500">
          Loading Vendor Entry...
        </div>
      }
    >
      <VendorEntryContent />
    </Suspense>
  );
}
