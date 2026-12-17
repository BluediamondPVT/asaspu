"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  Building2,
  AlertTriangle,
  Search,
  Plus,
  CheckCircle2,
  Layers,
  ArrowUpRight,
  ArrowLeftRight,
  History,
  Download,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import SiteManagerModal, { SiteItem } from "@/components/sites/SiteManagerModal";
import OpeningStockModal from "@/components/inventory/OpeningStockModal";
import IssueMaterialModal from "@/components/inventory/IssueMaterialModal";
import TransferStockModal from "@/components/inventory/TransferStockModal";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";

export interface InventoryItem {
  _id: string;
  siteId: {
    _id: string;
    name: string;
    location?: string;
    status?: string;
  };
  materialName: string;
  unit: string;
  currentQty: number;
  minThreshold: number;
  updatedAt: string;
}

export default function SiteInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [summary, setSummary] = useState({
    totalItems: 0,
    activeSitesCount: 0,
    lowStockCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedSiteId, setSelectedSiteId] = useState("ALL");
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [isSiteModalOpen, setIsSiteModalOpen] = useState(false);
  const [isOpeningModalOpen, setIsOpeningModalOpen] = useState(false);
  const [refillPrefill, setRefillPrefill] = useState<{
    inventoryId?: string;
    siteId: string;
    materialName: string;
    unit: string;
    minThreshold: number;
  } | null>(null);
  const [issueItem, setIssueItem] = useState<InventoryItem | null>(null);
  const [transferItem, setTransferItem] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isHRUser, setIsHRUser] = useState(false);

  // Tabs & Movement Logs state
  const [activeTab, setActiveTab] = useState<"stock" | "logs">("stock");
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logTypeFilter, setLogTypeFilter] = useState("ALL");
  const [logDateFilter, setLogDateFilter] = useState("");

  const fetchSites = useCallback(async () => {
    try {
      const res = await fetch("/api/sites?activeOnly=true");
      const data = await res.json();
      if (res.ok) setSites(data.sites || []);
    } catch {}
  }, []);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSiteId !== "ALL") params.set("siteId", selectedSiteId);
      if (search.trim()) params.set("search", search.trim());
      if (lowStockOnly) params.set("lowStockOnly", "true");

      const res = await fetch(`/api/inventory?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
        setSummary(
          data.summary || {
            totalItems: 0,
            activeSitesCount: 0,
            lowStockCount: 0,
          }
        );
      } else {
        toast.error(data.error || "Failed to load inventory");
      }
    } catch {
      toast.error("Network error while loading inventory");
    } finally {
      setLoading(false);
    }
  }, [selectedSiteId, search, lowStockOnly]);

  useEffect(() => {
    fetchSites();
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.role && String(data.role).includes("HR")) {
          setIsHRUser(true);
        }
      })
      .catch(() => {});
  }, [fetchSites]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInventory();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchInventory]);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSiteId !== "ALL") params.set("siteId", selectedSiteId);
      if (logTypeFilter !== "ALL") params.set("type", logTypeFilter);
      if (logDateFilter) params.set("date", logDateFilter);

      const res = await fetch(`/api/inventory/logs?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs || []);
      } else {
        toast.error(data.error || "Failed to load movement logs");
      }
    } catch {
      toast.error("Network error while loading logs");
    } finally {
      setLogsLoading(false);
    }
  }, [selectedSiteId, logTypeFilter, logDateFilter]);

  useEffect(() => {
    if (activeTab === "logs") {
      fetchLogs();
    }
  }, [activeTab, fetchLogs]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inventory?id=${deleteTarget._id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Inventory item deleted");
        setDeleteTarget(null);
        fetchInventory();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete item");
      }
    } catch {
      toast.error("Network error while deleting item");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportLogsCSV = () => {
    if (logs.length === 0) {
      toast.error("No movement logs to export");
      return;
    }
    const headers = ["Date", "Type", "Site", "Material", "Qty", "Unit", "Details", "Logged By"];
    const rows = logs.map((l) => [
      l.date,
      l.type,
      l.siteId?.name || "",
      l.materialName,
      String(l.qty),
      l.unit,
      [l.issuedTo ? `To: ${l.issuedTo}` : "", l.relatedSiteId?.name ? `Site: ${l.relatedSiteId.name}` : "", l.remarks || ""]
        .filter(Boolean)
        .join(" | "),
      l.createdBy || "",
    ]);
    const csvContent =
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventory-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpis = [
    {
      label: "Total Stock Entries",
      value: String(summary.totalItems),
      icon: Layers,
      color: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Sites With Stock",
      value: String(summary.activeSitesCount),
      icon: Building2,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Low Stock Alerts",
      value: String(summary.lowStockCount),
      icon: AlertTriangle,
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
            <Package className="h-8 w-8 text-blue-500 drop-shadow-lg" />
            Site-Wise Inventory
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
            Track live material stock across every project site and monitor low-stock alerts.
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
              setRefillPrefill(null);
              setIsOpeningModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Opening Stock
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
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

      {/* Tab Switcher */}
      <div className="inline-flex items-center rounded-2xl bg-white/70 dark:bg-slate-900/50 p-1.5 border border-slate-200/70 dark:border-white/10 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("stock")}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "stock"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Package className="h-4 w-4" />
          Live Site Stock
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "logs"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <History className="h-4 w-4" />
          Movement Audit Logs
        </button>
      </div>

      {activeTab === "stock" ? (
        <>
          {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-4 shadow-sm">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search material (e.g. Cement, Steel)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={selectedSiteId}
          onChange={(e) => setSelectedSiteId(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-blue-500"
        >
          <option value="ALL" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
            All Project Sites
          </option>
          {sites.map((s) => (
            <option key={s._id} value={s._id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
              {s.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setLowStockOnly((prev) => !prev)}
          className={`px-4 py-2.5 rounded-xl border text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer ${
            lowStockOnly
              ? "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400"
              : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Low Stock Only
        </button>
      </div>

      {/* Inventory Table */}
      <div className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading site inventory...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Package className="h-10 w-10 text-slate-400 mx-auto" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">
              No inventory items found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add opening stock here or log a Vendor Material Bill to auto-populate site stock.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-white/5">
                  <th className="py-3.5 px-5">Site</th>
                  <th className="py-3.5 px-4">Material</th>
                  <th className="py-3.5 px-4 text-right">Available Stock</th>
                  <th className="py-3.5 px-4 text-right">Min Alert</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Last Updated</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/5 text-sm">
                {items.map((item) => {
                  const isLow = item.currentQty <= item.minThreshold;
                  return (
                    <tr
                      key={item._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-bold text-blue-600 dark:text-blue-400">
                        {item.siteId?.name || "Unknown Site"}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        {item.materialName}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 dark:text-white">
                        {item.currentQty}{" "}
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {item.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-600 dark:text-slate-400">
                        {item.minThreshold} {item.unit}
                      </td>
                      <td className="py-3.5 px-4">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <AlertTriangle className="h-3 w-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="h-3 w-3" /> Healthy
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500 dark:text-slate-400">
                        {new Date(item.updatedAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isLow && !isHRUser && item.siteId?._id && (
                            <Link
                              href={`/dashboard/vendor?siteId=${item.siteId._id}&material=${encodeURIComponent(
                                item.materialName
                              )}&unit=${encodeURIComponent(item.unit)}`}
                              title="Order via Vendor Bill"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 transition-colors"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              Order
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRefillPrefill({
                                inventoryId: item._id,
                                siteId: item.siteId?._id || "",
                                materialName: item.materialName,
                                unit: item.unit,
                                minThreshold: item.minThreshold,
                              });
                              setIsOpeningModalOpen(true);
                            }}
                            title="Refill / Add Stock"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Refill
                          </button>
                          <button
                            type="button"
                            disabled={item.currentQty <= 0}
                            onClick={() => setIssueItem(item)}
                            title="Issue / Consume Material"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Issue
                          </button>
                          <button
                            type="button"
                            disabled={item.currentQty <= 0}
                            onClick={() => setTransferItem(item)}
                            title="Transfer to Another Site"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            Transfer
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete Item"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Logs Filters */}
          <div className="flex flex-col sm:flex-row gap-3 rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-4 shadow-sm">
            <select
              value={selectedSiteId}
              onChange={(e) => setSelectedSiteId(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-blue-500"
            >
              <option value="ALL" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                All Project Sites
              </option>
              {sites.map((s) => (
                <option key={s._id} value={s._id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={logTypeFilter}
              onChange={(e) => setLogTypeFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-blue-500"
            >
              <option value="ALL" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">All Movements</option>
              <option value="INWARD" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Inward (Vendor)</option>
              <option value="ISSUE" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Issued / Consumed</option>
              <option value="TRANSFER_IN" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Transfer In</option>
              <option value="TRANSFER_OUT" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Transfer Out</option>
              <option value="OPENING" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">Opening Stock</option>
            </select>

            <input
              type="date"
              value={logDateFilter}
              onChange={(e) => setLogDateFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-blue-500"
            />

            <button
              type="button"
              onClick={handleExportLogsCSV}
              className="sm:ml-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4 text-emerald-500" />
              Export CSV
            </button>
          </div>

          {/* Logs Table */}
          <div className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 shadow-sm overflow-hidden">
            {logsLoading ? (
              <div className="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                Loading movement logs...
              </div>
            ) : logs.length === 0 ? (
              <div className="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                No inventory movements logged for the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-white/5">
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-4">Type</th>
                      <th className="py-3.5 px-4">Site</th>
                      <th className="py-3.5 px-4">Material</th>
                      <th className="py-3.5 px-4 text-right">Qty</th>
                      <th className="py-3.5 px-5">Details / Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/5 text-sm">
                    {logs.map((log) => {
                      const badgeStyle =
                        log.type === "INWARD" || log.type === "TRANSFER_IN" || log.type === "OPENING"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400";
                      return (
                        <tr key={log._id} className="hover:bg-slate-50/80 dark:hover:bg-white/5">
                          <td className="py-3 px-5 text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {log.date}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeStyle}`}>
                              {log.type}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-bold text-blue-600 dark:text-blue-400">
                            {log.siteId?.name || "Site"}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            {log.materialName}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                            {log.type === "ISSUE" || log.type === "TRANSFER_OUT" ? "-" : "+"}
                            {log.qty} {log.unit}
                          </td>
                          <td className="py-3 px-5 text-xs text-slate-600 dark:text-slate-300">
                            {[
                              log.issuedTo ? `To: ${log.issuedTo}` : "",
                              log.relatedSiteId?.name ? `Site: ${log.relatedSiteId.name}` : "",
                              log.remarks || "",
                            ]
                              .filter(Boolean)
                              .join(" • ") || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <SiteManagerModal
        isOpen={isSiteModalOpen}
        onClose={() => setIsSiteModalOpen(false)}
        onSitesChanged={() => {
          fetchSites();
          fetchInventory();
        }}
      />

      <OpeningStockModal
        isOpen={isOpeningModalOpen}
        sites={sites}
        defaultSiteId={selectedSiteId}
        prefillItem={refillPrefill}
        onClose={() => {
          setIsOpeningModalOpen(false);
          setRefillPrefill(null);
        }}
        onSaved={fetchInventory}
      />

      <IssueMaterialModal
        isOpen={!!issueItem}
        item={issueItem}
        onClose={() => setIssueItem(null)}
        onSaved={fetchInventory}
      />

      <TransferStockModal
        isOpen={!!transferItem}
        item={transferItem}
        sites={sites}
        onClose={() => setTransferItem(null)}
        onSaved={fetchInventory}
      />

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        title="Delete Stock Item?"
        message={
          deleteTarget
            ? `Are you sure you want to remove "${deleteTarget.materialName}" (${deleteTarget.currentQty} ${deleteTarget.unit}) from site "${deleteTarget.siteId?.name || "this site"}"?`
            : ""
        }
        confirmLabel="Yes, Delete"
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
