"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

interface EditWorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onWorkerUpdated: () => void;
  worker: any;
}

export default function EditWorkerModal({ isOpen, onClose, onWorkerUpdated, worker }: EditWorkerModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    skill: "",
    perHourRate: "",
    phoneNumber: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (worker && isOpen) {
      setFormData({
        name: worker.name || "",
        skill: worker.skill || "",
        perHourRate: worker.perHourRate ? worker.perHourRate.toString() : "",
        phoneNumber: worker.phoneNumber || "",
      });
      setError("");
    }
  }, [worker, isOpen]);

  if (!isOpen || !worker) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/workers/${worker._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          perHourRate: Number(formData.perHourRate),
          phoneNumber: formData.phoneNumber.trim(),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Failed to update worker");
      }

      onWorkerUpdated();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Worker Details</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Worker Name
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder:text-gray-400"
              placeholder="e.g. Ramesh Kumar"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Skill / Role
            </label>
            <select
              name="skill"
              required
              value={formData.skill}
              onChange={handleChange}
              className={`w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 ${formData.skill === "" ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-white"}`}
            >
              <option value="" disabled className="bg-white text-gray-500 dark:bg-gray-800 dark:text-gray-400">Select Skill</option>
              <option value="Helper" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Helper</option>
              <option value="Welder" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Welder</option>
              <option value="Fitter" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Fitter</option>
              <option value="Painter" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Painter</option>
              <option value="Carpenter" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Carpenter</option>
              <option value="Mason" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Mason</option>
              <option value="Electrician" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Electrician</option>
              <option value="Plumber" className="bg-white text-gray-900 dark:bg-gray-800 dark:text-white">Plumber</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Per Hour Rate (₹)
            </label>
            <input
              type="number"
              name="perHourRate"
              required
              min="0"
              step="1"
              value={formData.perHourRate}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder:text-gray-400"
              placeholder="e.g. 50"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Phone Number <span className="text-xs text-gray-400 font-normal">(Optional)</span>
            </label>
            <input
              type="tel"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder:text-gray-400"
              placeholder="e.g. 9876543210"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 transition-colors dark:focus:ring-offset-gray-800"
            >
              {loading ? "Updating..." : "Update Details"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
