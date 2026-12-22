# Data schema: current app (draft v0)

Source: `shipment-backend/models/**` and `shipment-backend/routes/**`, as found in the current app. This is a description of what exists today, not a target design. Items marked **[config]** are good candidates to move into per-company configuration; items marked **[core]** are shared by all clients.

All company-owned records carry `GSTIN_ID` (the company's User `_id`), which is the tenant key.

## 1. Tenancy and accounts

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `User` | A company (tenant) | `GSTIN`, `companyName`, `companyType`, `invoiceSerialScope`, `defaultTaxPercent`, `defaultCreditDays`, `gstVerification` | Also holds platform super-admins (`role: super-admin`). **[config]** `invoiceSerialScope`, default tax and credit days. |
| `Profile` | A login user inside a company | `GSTIN_ID`, `role` (`admin`/`user`), `originLocIds[]` (branches they may use) | **[core]** Roles are currently just `admin` and `user`; the app has no finer permissions. |
| `AuditLog` | Who changed what | `action`, `entity`, `before`, `after` | Expires after `AUDIT_LOG_TTL_DAYS` (default 90). **Retention issue**: see notes. |

## 2. Master data (the company's network)

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `Branch` | Own offices or yards | `branchName`, `prefix` (1–3 chars, used in consignment numbers), `address`, `vehicles[]`, `addresses[]` | **[core]** Every shipment is tied to an origin branch. |
| `Hub` | Transit points for onward delivery | `hubName`, `originLocId` (branch), `perRev`, `deliveryAddresses[]`, `vehicles[]` | **[config]** Whether a client uses hubs at all. |
| `Client` | A customer (consignor or consignee) | `clientName`, `GSTIN`, `perDis` (discount %), `creditType` (`credit`/`no-credit`), `products[]` with per-route rates, `deliveryLocations[]` | **[core]** Party. Rates per route are **[config]**. |
| `Guest` | Walk-in or one-off party | `guestName`, `perDis` | Overlaps with `Client`. Candidate for merging with a `party` type flag. |
| `Product` | Goods catalogue with HSN | `hsnNum`, `productName`, `rates[]` (per num/volume/kg) | **[config]** Units and rate types. |
| `Pkg` | Packaging types (box, bag, drum…) | `pkgName`, `rate` | **[config]** Pure list data. |
| `TransportPartner` | Third-party transporters | `partnerName`, `GSTIN`, `vehicleNumbers[]` with `rateType` (`km`/`day`) | **[core]** |

## 3. Shipment (consignment) flow

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `NewShipmentShipment` | The consignment | `consignmentNumber`, `originType` (`branch`/`hub`), `originLocId`, `consignorId`, `consigneeId`, `paymentMode` (`To Pay`/`Pending`/…), `pickupType`, `deliveryType`, `billingType`, `rateUnit` (`num`/`box`, `kg`, `cm3`/`volume`), `charges{odc, unloading, docket, other, ccc, consignorDiscount}`, `taxableValue`, `igstPercent`, `finalAmount`, `shipmentStatus`, `invoiceStatus` | **[config]** statuses, payment modes, rate units, extra charge types, billing rules. **[core]** consignment number uniqueness per branch. |
| `NewShipmentEwaybill` | E-way bill for a consignment | `shipmentId`, `number`, `date`, `routes` | **[core]** Legal requirement in India for goods over ₹50,000. |
| `NewShipmentInvoice` | Goods value per consignment (e-way invoice) | `ewaybillId`, `number`, `value` | **[core]** |
| `NewShipmentInvoicePackage` | Packaging lines on an invoice | `invoiceId`, `type`, `amount` | **[config]** Package types. |
| `NewShipmentInvoiceProduct` | Product lines and stock state | `type`, `amount`, `ratePer`, `instock`, `intransitstock`, `deliveredstock` | **[config]** Stock states are a fixed workflow; should be configurable. |

### 3a. Proof of delivery (new, not in the current app)

One POD record per delivery event. A consignment can have several (partial deliveries, reattempts). Captured data is linked to the consignment and the manifest it was delivered on.

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `ProofOfDelivery` | Evidence that goods reached the consignee | `GSTIN_ID`, `shipmentId`, `manifestId`, `outcome` (`delivered`/`partial`/`failed`), `failureReason` (code, see below), `capturedAt`, `capturedBy` (user), `receiverName`, `receiverPhone` (personal data), `items[]` (`shipmentId`, `productType`, `quantityDelivered`), `location` (`lat`, `lng`, `accuracyMeters`), `signatureRef`, `photoRefs[]`, `otp` (`sentAt`, `verifiedAt`, `status`), `methodsUsed[]`, `offlineCapture` (`deviceId`, `capturedOfflineAt`, `syncedAt`), `retentionUntil`, `status` (`captured`/`void`), `voidReason` | **[core]** Its shape is fixed. **[config]** which `methodsUsed` are required, the GPS accuracy limit and the retention period. |
| Signature and photo files | Images captured with the POD | `signatureRef` and `photoRefs[]` point to file storage | **[core]** Store the image files in object storage, not in the database. Keep only references here. |
| OTP log | Verification of the consignee | Part of `otp` above | **[config]** Only used if the client enables OTP. Keep the code itself out of the record; store only the result. |

Points to note:
- `items[].quantityDelivered` feeds the existing `deliveredstock` on `NewShipmentInvoiceProduct`, so partial deliveries reconcile with the invoice.
- `failureReason` links to a failed-delivery reason list. The code list is not in the research so far and must be defined by the client or by you (see the gaps in the catalogue).
- `receiverPhone` and the signature are personal data. Apply the retention limit and access rules from the platform's privacy settings.
- A POD can be voided and recaptured, so keep `status` and `voidReason`, not edits, to preserve the audit trail.
- `retentionUntil` should be set from the client's retention setting, not hard-coded.

## 4. Billing

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `NewShipmentPreInvoice` | Draft bill for a billing entity | `billingEntityId`, `billingCategory` (`B`/`C`), `preInvoiceNumber`, `status` (`pre-invoiced`) | **[core]** |
| `NewShipmentPreInvoiceItem` | Consignment line on a pre-invoice | `preInvoiceId`, `shipmentId`, `taxableValue`, `igstPercent`, `igstAmount`, `finalAmount`, `charges{…}` | **[core]** |
| `NewShipmentGeneratedInvoice` | Final tax invoice | `fiscalYear`, `invoiceNumber`, `invoiceCode`, `invoiceDisplayNumber`, `billingCategory`, `invoiceSerialScope` (`company`/`branch`), `consignments[]`, `status` | **[config]** numbering format, serial scope, billing categories. **[core]** Fiscal year numbering and uniqueness. |
| `NewShipmentFinvoice` | Final invoice record per billing entity | `finvoiceNumber`, `billingCategory`, `status` (`invoiced`) | Overlaps with `GeneratedInvoice`. Needs review: two invoice-type records exist. |

## 5. Payments

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `Payment` | A receivable or payable for one party | `entityType` (`client`/`branch`/`hub`/`transport_partner`), `entityId` (**a string, not an ObjectId**), `direction` (`receivable`/`payable`), `amountDue`, `amountPaid`, `balance`, `status`, `referenceNo` | **[config]** entity types, payment statuses. |
| `PaymentTransaction` | One money movement | `paymentId`, `invoiceId`, `amount`, `method`, `status` (`posted`/`voided`) | **[config]** payment methods. |
| `PaymentAllocation` | Which invoice a payment settles | `transactionId`, `invoiceId`, `amount`, `status` | **[core]** |
| `PaymentEntitySummary` | Running totals per party | `totalDue`, `totalPaid`, `totalBalance`, `status` | Derived data; should be recomputed, not edited. |

## 6. Fleet and manifests

| Model | Purpose | Key fields | Notes |
|---|---|---|---|
| `Manifest` | A load sheet sent out on a vehicle | `entityType`, `entityId`, `deliveryType`, `fiscalYear`, `manifestNumber`, `manifestSequence`, `vehicleNo`, `status` (`Manifested`) | **[config]** manifest types and statuses. |
| `ManifestItem` | Consignment on a manifest | `manifestId`, `shipmentId`, `status` (`Manifested`/`Delivered`), `deliveredAt` | **[core]** Delivery confirmation. |
| `RunningCostDay` | Daily fuel, wage and maintenance costs per branch | `dateKey`, `fuelEntries[]`, `workerEntries[]`, `maintenanceEntries[]` | **[config]** cost categories. Useful for trip profitability later. |

## 7. Statuses found in the code

| Entity | Values found | Problem |
|---|---|---|
| Shipment `shipmentStatus` | `Pending`, `DPending`, `Invoiced`, `Scheduled`, `Delivered`, `Cancelled`, `Manifested/Pending`, `In Transit/Pending`, `Partially Paid` | Mixes shipment, manifest and payment states in one field. No explicit transition rules on the server. |
| Shipment `invoiceStatus` | `onProcess`, `pre-invoiced`, `invoiced` | Overlaps with `shipmentStatus`. |
| Invoice `status` | `active`, `voided`, `deleted`, `posted` | Different names for similar meanings across models. |
| Manifest `status` | `Manifested`, `Delivered` | |

## 8. Gaps and risks to resolve before generalising

1. **Two invoice types** (`GeneratedInvoice` and `Finvoice`) do overlapping jobs.
2. **Status fields are mixed** (shipment, invoice and payment states share fields and values). A configurable workflow needs one clear state machine per entity.
3. **No server-side transition rules.** Several routes set statuses directly (for example `invoiced`, `voided`).
4. **`PaymentEntitySummary` and `Payment` can drift** if one is edited without the other.
5. **`Payment.entityId` is a string** while other references are ObjectIds. This makes joins fragile.
6. **Party data is split** across `Client`, `Guest`, `Hub`, `TransportPartner` and `Branch`, with similar fields in each. One party model with a type would be simpler.
7. **Audit log expires after 90 days.** Financial records usually need much longer retention under GST rules. Confirm with the company's accountant.
8. **Company deletion hard-deletes everything**, including invoices and payments (see review notes).

## 9. Proposed core entities for the platform (for discussion)

- `Tenant` (was `User` company)
- `Party` (merges `Client`, `Guest`, `Hub`, `TransportPartner`, with a `partyType`)
- `Location` (merges `Branch` and `Hub`, with a `locationType`)
- `Consignment` (was `NewShipmentShipment`)
- `ProofOfDelivery` (new, see section 3a)
- `Document` (e-way bill, invoices, pre-invoices, manifests, labels, with a `documentType`)
- `Charge` line items (currently a fixed set of charge fields; make them a list of typed lines)
- `Payment`, `PaymentTransaction`, `PaymentAllocation`
- `Vehicle`, `Trip` or `Manifest`, `CostEntry`
- `AuditEvent` with a longer retention period
