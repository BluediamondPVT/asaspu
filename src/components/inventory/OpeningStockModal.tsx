"use client";

import { useState, useEffect } from "react";
import { PackagePlus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SiteItem } from "@/components/sites/SiteManagerModal";

const UNITS = ["Bags", "Kg", "Ton", "Nos", "CFT", "Sq.ft", "Litre", "Meters", "Trips"];

const DEFAULT_MATERIALS: Record<string, string> = {
  Cement: "Bags",
  "TMT Steel": "Kg",
  "River Sand": "CFT",
  "Crushed Aggregate": "CFT",
  "Red Bricks": "Nos",
  "AAC Blocks": "Nos",
  "Binding Wire": "Kg",
  "PVC Pipe": "Meters",
};

interface OpeningStockModalProps {
  isOpen: boolean;
  sites: SiteItem[];
  defaultSiteId?: string;
  prefillItem?: {
    inventoryId?: string;
    siteId: string;
    materialName: string;
    unit: string;
    minThreshold: number;
  } | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function OpeningStockModal({
  isOpen,
  sites,
  defaultSiteId,
  prefillItem,
  onClose,
  onSaved,
}: OpeningStockModalProps) {
  const [siteId, setSiteId] = useState("");
  const [materialName, setMaterialName] = useState("");
  const [unit, setUnit] = useState("Bags");
  const [qty, setQty] = useState("");
  const [minThreshold, setMinThreshold] = useState("10");
  const [remarks, setRemarks] = useState("");
  const [materialUnitMap, setMaterialUnitMap] = useState<Record<string, string>>(DEFAULT_MATERIALS);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetch("/api/inventory")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.items) {
            const merged = { ...DEFAULT_MATERIALS };
            for (const it of data.items) {
              if (it.materialName && it.unit) {
                merged[it.materialName] = it.unit;
              }
            }
            setMaterialUnitMap(merged);
          }
        })
        .catch(() => {});

      if (prefillItem) {
        setSiteId(prefillItem.siteId);
        setMaterialName(prefillItem.materialName);
        setUnit(prefillItem.unit || "Bags");
        setQty("");
        setMinThreshold(String(prefillItem.minThreshold ?? 10));
        setRemarks("Stock refill");
      } else {
        const initialSite =
          defaultSiteId && defaultSiteId !== "ALL"
            ? defaultSiteId
            : sites[0]?._id || "";
        setSiteId(initialSite);
        setMaterialName("");
        setUnit("Bags");
        setQty("");
        setMinThreshold("10");
        setRemarks("");
      }
    }
  }, [isOpen, defaultSiteId, prefillItem, sites]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteId) {
      toast.error("Please select a project site");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: prefillItem?.inventoryId,
          siteId,
          materialName: materialName.trim(),
          unit,
          qty: Number(qty),
          minThreshold: Number(minThreshold),
          remarks: remarks.trim() || "Opening stock entry",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Stock added to site inventory");
        onSaved();
        onClose();
      } else {
        toast.error(data.error || "Failed to add stock");
      }
    } catch {
      toast.error("Network error while adding stock");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0B1121] rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700/50 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-blue-500" />
            {prefillItem ? `Refill Stock — ${prefillItem.materialName}` : "Add Opening / Manual Stock"}
          </h3>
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
              Project Site *
            </label>
            <select
              required
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
            >
              <option value="" disabled className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                {sites.length === 0 ? "No sites found (add in Manage Sites)" : "Select Site..."}
              </option>
              {sites.map((s) => (
                <option key={s._id} value={s._id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Material Name *
              </label>
              <input
                type="text"
                required
                list="opening-material-suggestions"
                value={materialName}
                onChange={(e) => {
                  const val = e.target.value;
                  setMaterialName(val);
                  const matchedUnit = materialUnitMap[val.trim()];
                  if (matchedUnit) setUnit(matchedUnit);
                }}
                placeholder="e.g. Cement"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
              />
              <datalist id="opening-material-suggestions">
                {Object.keys(materialUnitMap).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Quantity *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="e.g. 50"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Low-Stock Alert At
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Initial site stock count"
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
              disabled={submitting || sites.length === 0}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {prefillItem ? "Refill Stock" : "Add Stock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
