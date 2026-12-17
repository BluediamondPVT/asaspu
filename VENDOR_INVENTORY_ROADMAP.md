# Vendor Entry & Site-Wise Inventory — 10-Phase Implementation Roadmap

> **Workflow Rule:** Ek baar mein sirf **1 Phase** implement hoga. Har phase ke baad verification & aapke **"Go"** bolne ke baad hi next phase start hoga.

---

## Roles & Access Rules (Locked)
* **Super Admin:** Vendor Entry (Full) + Site Inventory (Full) + HR Operations + System Admin
* **Employee:** Vendor Entry (Full) + Site Inventory (Full) + My Workspace (Daily Punch, Calendar, Leaves)
* **HR:** Site Inventory (View/Manage Stock & Movements) + HR Operations (**Vendor Entry strictly hidden & blocked**)

---

## Phase 1: Database Models & Indexes
* **Goal:** Pure data layer design karna taaki Vendor, Bills, Payments, Sites, aur Site-wise Stock cleanly store aur fast query ho sake.
* **Files to Create:**
  * `src/models/Site.ts` — Site Master (`name`, `location`, `status: "Active" | "Completed"`)
  * `src/models/Vendor.ts` — Vendor Master (`name`, `firmName`, `phone`, `category`, `gstNumber`, `totalBilled`, `totalPaid`, `pendingBalance`, `isActive`)
  * `src/models/VendorTransaction.ts` — Ledger (`type: "BILL" | "PAYMENT"`, `vendorId`, `siteId`, `billNo`, `date`, `items[]`, `totalAmount`, `paymentMode`, `referenceNo`, `remarks`, `createdBy`)
  * `src/models/SiteInventory.ts` — Site-wise live stock (`siteId`, `materialName`, `unit`, `currentQty`, `minThreshold`, unique index `{ siteId: 1, materialName: 1 }`)
  * `src/models/InventoryLog.ts` — Audit trail (`type: "INWARD" | "ISSUE" | "TRANSFER_OUT" | "TRANSFER_IN"`, `siteId`, `relatedSiteId`, `vendorId`, `materialName`, `unit`, `qty`, `issuedTo`, `remarks`, `createdBy`)
* **Done Criteria:** Sabhi 5 models type-check (`npx tsc --noEmit`) pass karein.

---

## Phase 2: Access Control, Middleware & Sidebar Navigation
* **Goal:** Role-based route protection aur sidebar tabs setup karna (HR ko Vendor block aur Inventory visible).
* **Files to Update:**
  * `src/middleware.ts` — `/dashboard/vendor` ko sirf `Super Admin` & `Employee` ke liye allow karna (`HR` blocked); `/dashboard/inventory` ko `Super Admin`, `Employee`, & `HR` ke liye allow karna.
  * `src/app/dashboard/layout.tsx` — Sidebar mein `Site & Stock` section ke andar `Vendor Entry` (Super Admin & Employee) aur `Site Inventory` (Super Admin, Employee, HR) add karna.
  * `src/lib/payrollAuth.ts` — `verifyRoleAccess` ko Vendor (`["Super", "Admin", "Employee"]`) aur Inventory (`["Super", "Admin", "Employee", "HR"]`) ke liye reuse karna.
* **Done Criteria:** Login ke baad teeno roles ko exact wahi sidebar tabs dikhein aur HR `/dashboard/vendor` open na kar sake.

---

## Phase 3: Sites Management API & UI
* **Goal:** Real-estate sites (`Site A`, `Site B`, `Tower 1`, etc.) create aur manage karne ka system banana.
* **Files to Create:**
  * `src/app/api/sites/route.ts` (`GET`, `POST`, `PUT`)
  * Reusable `SiteManagerModal` / Site selector component
* **Done Criteria:** Admin/Employee nayi sites add/edit kar sakein aur dropdown mein active sites aayein.

---

## Phase 4: Vendor Master API & UI (`/dashboard/vendor`)
* **Goal:** Vendors ki directory, search/category filter, aur summary KPIs (`Total Vendors`, `Total Billed`, `Total Paid`, `Pending Dues`) banana.
* **Files to Create:**
  * `src/app/api/vendors/route.ts` (`GET`, `POST`, `PUT`, `DELETE` — HR blocked)
  * `src/app/dashboard/vendor/page.tsx` + `AddVendorModal`
* **Done Criteria:** Vendors create/edit/search ho sakein aur unke live balances card par dikhein.

---

## Phase 5: Vendor Material Bill / Challan Entry + Auto-Inventory Sync
* **Goal:** Vendor se aaye material ka bill/challan enter karna aur automatically us Site ki Inventory badhana.
* **Files to Create:**
  * `src/app/api/vendors/bills/route.ts` (`GET`, `POST` — atomic/sequential update of `VendorTransaction`, `Vendor.totalBilled`, `SiteInventory.currentQty`, aur `InventoryLog` as `INWARD`)
  * `AddBillModal` in Vendor UI (Vendor + Site + Bill No. + Date + multi-item rows: Material, Unit, Qty, Rate)
* **Done Criteria:** Bill submit karte hi Vendor ka `pendingBalance` badhe aur selected Site ke Stock mein exact quantity add ho jaye.

---

## Phase 6: Vendor Payment Ledger & Statement
* **Goal:** Vendor ko diye gaye payments record karna aur har vendor ka poora Bill vs Payment ledger dikhana.
* **Files to Create:**
  * `src/app/api/vendors/payments/route.ts` (`POST` — updates `Vendor.totalPaid` & `pendingBalance`)
  * `src/app/api/vendors/[id]/ledger/route.ts` (`GET` — chronological bills & payments)
  * `RecordPaymentModal` + `VendorLedgerModal`
* **Done Criteria:** Payment log karne par Vendor ka `pendingBalance` turant kam ho aur ledger modal mein poora hisaab dikhe.

---

## Phase 7: Site-Wise Inventory Dashboard & Opening Stock (`/dashboard/inventory`)
* **Goal:** Har site ka live stock, low-stock alerts, aur initial/opening stock entry UI banana.
* **Files to Create:**
  * `src/app/api/inventory/route.ts` (`GET` site-wise stock + low-stock filter, `POST` opening/manual stock adjustment)
  * `src/app/dashboard/inventory/page.tsx` (Site selector tabs, KPI cards, Low Stock alerts, Opening Stock modal)
* **Done Criteria:** Super Admin, Employee, aur HR site-wise stock aur low-stock items cleanly dekh sakein.

---

## Phase 8: Stock Issue (Consumption) & Site-to-Site Transfer
* **Goal:** Site par material use/issue karna aur ek site se doosri site par material transfer karna.
* **Files to Create:**
  * `src/app/api/inventory/issue/route.ts` (`POST` — validates `currentQty >= qty`, deducts stock, logs `ISSUE`)
  * `src/app/api/inventory/transfer/route.ts` (`POST` — validates source stock, deducts source `TRANSFER_OUT`, adds destination `TRANSFER_IN`)
  * `IssueMaterialModal` + `TransferStockModal`
* **Done Criteria:** Negative stock prevent ho, issue aur transfer dono ke baad dono sites ka stock accurately update ho.

---

## Phase 9: Inventory Movement Audit Logs & HR Safe View
* **Goal:** Poora inward/outward movement history filter & CSV export ke saath banana, aur HR ke liye vendor financial details hide rakhna.
* **Files to Create / Update:**
  * `src/app/api/inventory/logs/route.ts` (`GET` with site/type/date filters; HR ke liye vendor/rate fields strip karna)
  * Movement Logs tab + CSV Export in `/dashboard/inventory`
* **Done Criteria:** Har `INWARD`, `ISSUE`, `TRANSFER_IN`, `TRANSFER_OUT` log filterable ho aur HR ko vendor billing details na dikhein.

---

## Phase 10: Super Admin Dashboard Integration, Automated Tests & Final Build
* **Goal:** Super Admin Overview par Vendor Dues & Low-Stock summary add karna, core Vendor/Inventory math ke automated tests likhna, aur final production build verify karna.
* **Files to Update / Create:**
  * `src/app/dashboard/super-admin/page.tsx` (Vendor Pending Dues & Low-Stock count cards)
  * `tests/vendorInventory.test.ts` (Unit tests for bill totals, pending balance, stock issue/transfer guards)
* **Done Criteria:** `npm test`, `npx tsc --noEmit`, aur `npm run build` sab 0 errors ke saath pass hon.
