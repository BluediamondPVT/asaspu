"use client";

import { useState, useEffect } from "react";
import { ArrowLeftRight, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { InventoryItem } from "@/app/dashboard/inventory/page";
import { SiteItem } from "@/components/sites/SiteManagerModal";

interface TransferStockModalProps {
  isOpen: boolean;
  item: InventoryItem | null;
  sites: SiteItem[];
  onClose: () => void;
  onSaved: () => void;
}

export default function TransferStockModal({
  isOpen,
  item,
  sites,
  onClose,
  onSaved,
}: TransferStockModalProps) {
  const [toSiteId, setToSiteId] = useState("");
  const [qty, setQty] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const destinationSites = item
    ? sites.filter((s) => s._id !== item.siteId?._id)
    : [];

  useEffect(() => {
    if (isOpen && item) {
      const dests = sites.filter((s) => s._id !== item.siteId?._id);
      setToSiteId(dests[0]?._id || "");
      setQty("");
      setRemarks("");
    }
  }, [isOpen, item, sites]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toSiteId) {
      toast.error("Please select a destination site");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/inventory/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: item._id,
          toSiteId,
          qty: Number(qty),
          remarks: remarks.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Stock transferred");
        onSaved();
        onClose();
      } else {
        toast.error(data.error || "Failed to transfer stock");
      }
    } catch {
      toast.error("Network error while transferring stock");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0B1121] rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700/50 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-blue-500" />
              Transfer Stock to Another Site
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              From <strong>{item.siteId?.name}</strong> • {item.materialName} ({item.currentQty}{" "}
              {item.unit} available)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Destination Site *
            </label>
            <select
              required
              value={toSiteId}
              onChange={(e) => setToSiteId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
            >
              <option value="" disabled className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                {destinationSites.length === 0 ? "No other active sites" : "Select Destination Site..."}
              </option>
              {destinationSites.map((s) => (
                <option key={s._id} value={s._id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Quantity to Transfer ({item.unit}) *
            </label>
            <input
              type="number"
              required
              min="0.01"
              max={item.currentQty}
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder={`Max ${item.currentQty}`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-semibold outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Urgent requirement at Tower B"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || destinationSites.length === 0}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Transfer Stock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
