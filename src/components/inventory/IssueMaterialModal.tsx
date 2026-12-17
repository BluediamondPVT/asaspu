"use client";

import { useState, useEffect } from "react";
import { ArrowUpRight, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { InventoryItem } from "@/app/dashboard/inventory/page";

interface IssueMaterialModalProps {
  isOpen: boolean;
  item: InventoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function IssueMaterialModal({
  isOpen,
  item,
  onClose,
  onSaved,
}: IssueMaterialModalProps) {
  const [qty, setQty] = useState("");
  const [issuedTo, setIssuedTo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQty("");
      setIssuedTo("");
      setRemarks("");
    }
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/inventory/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: item._id,
          qty: Number(qty),
          issuedTo: issuedTo.trim(),
          remarks: remarks.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Material issued from site stock");
        onSaved();
        onClose();
      } else {
        toast.error(data.error || "Failed to issue material");
      }
    } catch {
      toast.error("Network error while issuing material");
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
              <ArrowUpRight className="h-5 w-5 text-amber-500" />
              Issue / Consume Material
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {item.materialName} ({item.siteId?.name}) • Available:{" "}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {item.currentQty} {item.unit}
              </span>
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
              Quantity to Issue ({item.unit}) *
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
              Issued To (Contractor / Engineer)
            </label>
            <input
              type="text"
              value={issuedTo}
              onChange={(e) => setIssuedTo(e.target.value)}
              placeholder="e.g. Ramesh Mason / Slab Team"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Purpose / Remarks
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. 2nd Floor Column Casting"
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
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Issue Material
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
