"use client";

import { useState, useEffect } from "react";
import { Building2, MapPin, Plus, X, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

export interface SiteItem {
  _id: string;
  name: string;
  location: string;
  status: "Active" | "Completed";
}

interface SiteManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSitesChanged: () => void;
}

export default function SiteManagerModal({
  isOpen,
  onClose,
  onSitesChanged,
}: SiteManagerModalProps) {
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchSites = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sites");
      const data = await res.json();
      if (res.ok) {
        setSites(data.sites || []);
      }
    } catch (err) {
      console.error("Failed to fetch sites:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSites();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), location: location.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Site added successfully");
        setName("");
        setLocation("");
        await fetchSites();
        onSitesChanged();
      } else {
        toast.error(data.error || "Failed to add site");
      }
    } catch {
      toast.error("Network error while adding site");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (site: SiteItem) => {
    const nextStatus = site.status === "Active" ? "Completed" : "Active";
    try {
      const res = await fetch("/api/sites", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: site._id, status: nextStatus }),
      });
      if (res.ok) {
        toast.success(`Site marked as ${nextStatus}`);
        await fetchSites();
        onSitesChanged();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to update site");
      }
    } catch {
      toast.error("Network error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0B1121] rounded-3xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-700/50 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-500" />
            Manage Project Sites
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Add Site Form */}
        <form onSubmit={handleAddSite} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Site name (e.g. Tower A)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (Optional)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="sm:col-span-2 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add New Site
          </button>
        </form>

        {/* Sites List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {loading ? (
            <p className="text-center text-sm text-slate-500 py-6">Loading sites...</p>
          ) : sites.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-6">
              No sites added yet. Add your first project site above.
            </p>
          ) : (
            sites.map((site) => (
              <div
                key={site._id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {site.name}
                  </p>
                  {site.location && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {site.location}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(site)}
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                    site.status === "Active"
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/25"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-300"
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {site.status}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
