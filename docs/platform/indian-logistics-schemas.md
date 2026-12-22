# Indian logistics data schemas: catalogue

Research notes gathered from public sources on 2026-12-21. Each section says how well it's verified:

- **Official**: from a government or carrier developer document (still check the live version).
- **Secondary**: vendor blog, third-party guide or summary. Use for ideas, not for exact field names.
- **Not found**: no reliable public source located.

Field names below are only as exact as the source they come from. Before building against any of them, check the official portal or the developer's own docs. Several of those portals require a login.

---

## A. Government compliance

### A1. E-way bill (EWB)
Required for goods movement above the threshold (₹50,000 in most cases; see the GST rules). Split into two parts.

**Part A (supply details)** (secondary/official mix)
- Supply type (outward, inward…), sub-type
- Document type code: `INV` (invoice), `CHL` (delivery challan), `BIL` (bill), `BOE` (bill of entry), `OTH` (other). Document number, max 16 characters.
- Document date
- Consignor and consignee GSTIN, name, address, state, PIN
- Product name, HSN code, quantity, unit, taxable value, tax rates and amounts
- Transaction type

**Part B (transport details)** (official sandbox)
- Transporter ID (GSTIN of transporter) and transporter name
- Transport mode: `1` = Road, `2` = Rail, `3` = Air, `4` = Ship
- Approximate distance (km)
- Transport document number and date (LR/bilty/RR number)
- Vehicle number and vehicle type (`O` = over-dimensional, `R` = regular)

**Important rules**
- Part A can be generated alone with only the transporter ID. Part B is needed before the goods move by road.
- A vehicle number is required for road movement. Vehicle numbers often aren't known when the EWB is first raised, so the schema must allow updating Part B later (**Vehicle update**).
- Extensions are needed if a trip runs longer than the validity period.

Sources: [NIC e-way bill API v1.03](https://docs.ewaybillgst.gov.in/apidocs/version1.03/generate-eway-bill.html) (official), [NIC sandbox: EWB by IRN](https://einv-apisandbox.nic.in/version1.02/ewaybill-generation-irn.html) (official; its `Distance` field has contradictory length limits, so check it), [Vayana EWB v1.02](https://docs.gsp.vayana.com/files/ewayBillV1.02.01-14May2018.pdf) (2018, dated).

### A2. E-invoice (IRP)
Required for businesses above the turnover limit. The invoice is registered with the Invoice Registration Portal (IRP), which returns an IRN and signed QR code.

Top-level sections (secondary; matches common references):
- `Version` (for example `1.1`)
- `TranDtls`: transaction type, supply type, reverse charge flag
- `DocDtls`: document type, number, date
- `SellerDtls`: GSTIN, legal name, address, state code, PIN
- `BuyerDtls`: GSTIN, legal name, address, state code, PIN, place of supply
- `ItemList`: per line: description, HSN/SAC, quantity, unit, unit price, discount, taxable value, GST rate, CGST/SGST/IGST amounts
- `ValDtls`: assessable value, CGST/SGST/IGST totals, invoice total, rounding
- `EwbDtls`: optional e-way bill details

Sources: [ERP Group field guide](https://www.erpgroup.in/blog/e-invoice-format-india-what-must-it-include) (secondary), [DEV Community: validating NIC e-invoice schemas](https://dev.to/anerasai/validating-indian-nic-gst-e-invoice-json-schemas-signed-irn-payloads-in-pure-typescript-38op) (secondary). **Sources disagree on the total number of fields** (one says ~50 mandatory, another ~140). The official NIC JSON schema is distributed to registered taxpayers only.

### A3. GST returns (invoice-level data they need)
- **GSTR-1 (outward supplies)**: B2B invoices, B2C large invoices, exports, credit and debit notes, amendments, advances, HSN summary (quantities per HSN).
- **GSTR-3B (summary return and tax payment)**: summary totals that must match GSTR-1.
- **GSTR-9 (annual)**: consolidates the year's returns.

Sources: [GST portal tutorial: GSTR-1](https://tutorial.gst.gov.in/userguide/returns/Creation_of_Outward_Supplies_Return_in_GSTR-1.htm) (official), [Tally: GSTR-1 vs GSTR-3B](https://tallysolutions.com/gst/what-is-the-difference-between-gstr-1-and-gstr-3b-and-when-should-i-use-each/) (secondary). **Not found**: transporter-specific reporting fields. Check the GST portal's user guides for the HSN-reporting thresholds, which sources disagree on.

---

## B. Transport and delivery documents

### B1. Lorry receipt / consignment note / bilty
The same document is called LR (common), consignment note (legal term under the Carriage by Road Act) and bilty (north India). There's no single official government template.

Fields found across sources (secondary):
- LR/bilty number, issue date, branch or issuing office
- Consignor name, address, phone, GSTIN; consignee name, address, phone, GSTIN
- Pickup and delivery addresses
- Vehicle number, driver details
- Goods: description, quantity, packages (count and type), weight, declared value, invoice number and value
- Freight terms: `paid` (collected at booking), `to pay` (collected at delivery), or `account`
- Freight amount and GST breakdown
- Transporter name, signature or stamp

Sources: [Tata Nexarc: lorry receipt guide](https://blog.tatanexarc.com/logistics/lorry-receipt-a-guide-to-types-features-rules-format-and-usage) (secondary), [FleetX: what is bilty](https://blog.fleetx.io/what-is-bilty-a-simple-explanation-for-transporters-shippers/) (secondary). **Not found**: an official LR format.

### B2. Trip sheet and trip expenses (vendor ERPs)
Fields described by vendors (secondary):
- Trip ID, vehicle, driver, route (origin, destination, intermediate stops)
- Load details, linked LR numbers
- Start and end meter readings, status from dispatch to delivery
- Advances given to driver, on-road expenses (each with approval status), fuel purchases
- Detention and halting charges
- One trip expense ID grouping all costs
- Freight bill generated from trip and LR data

Sources: [FleetX: transporter ERP](https://blog.fleetx.io/transporter-erp-a-unified-platform-for-fleet-operations) (secondary), [Tally: transport ERP](https://tallysolutions.com/business-management-software/best-transport-erp-software/) (secondary). **Not found**: a published field-by-field trip schema. The India Post CSI SOP shows driver number, vehicle registration, meter reading and log sheet as entry fields in a government system: [CEPT TMS SOP](https://utilities.cept.gov.in/csi/CSI-SOP/TMS_SOP.pdf).

### B3. Manifest (load sheet)
Fields in your current app: manifest number, sequence within fiscal year, vehicle, delivery type, status, and per-consignment items with delivery timestamps. Source: your own models (`Manifest`, `ManifestItem`).

### B4. Proof of delivery (POD)
Common fields across commercial apps (secondary):
- Signature image, photo, timestamp, GPS location, receiver name
- Notes, and failure or non-delivery reason
- Offline capture with later sync
- Gate: POD required before the order can be marked complete

Sources: [Routific: proof of delivery](https://routific.com/blog/proof-of-delivery/) (secondary), [illustrative POD blueprint](https://theunsbarnardt.github.io/ai-fdl-kit/api/blueprints/data/proof-of-delivery.json) (illustrative only). **Not found**: a standard list of failed-delivery reason codes, OTP verification fields, or an NDR (non-delivery report) schema. Carrier APIs (section C) are the best source for these.

---

## C. Carrier and marketplace APIs

### C1. Shiprocket (secondary; official docs at apidocs.shiprocket.in)
Flow: create order → assign AWB (courier) → schedule pickup → generate label, manifest and invoice → track.
- **Order**: order ID, shipment ID, pickup location, billing and shipping address, items, payment method, dimensions and weight
- **AWB**: AWB code, courier name, courier ID
- **Pickup**: status, estimated pickup time
- **Tracking**: by AWB code or shipment ID

Source: [Shiprocket API helpsheet](https://www.shiprocket.in/knowledgebase/shiprocket-api-document-helpsheet) (secondary), [Shiprocket API docs](https://apidocs.shiprocket.in/view/metadata/SzYW1zB2) (official). The field-level request and response details weren't in the search results; check the official docs.

### C2. Delhivery (secondary; official docs require a Delhivery login)
- **Waybill**: unique tracking number, either fetched in advance or auto-generated at order creation
- **Shipment**: order details, client warehouse (pickup location)
- **Pickup lifecycle**: `Scheduled` → `Out for Pickup` → `Picked`, or `Cancelled`
- **Tracking**: by waybill, plus webhook/push updates containing waybill, status and timestamps
- **Other endpoints**: shipping cost calculation, label generation, NDR updates

Sources: [Delhivery developer portal](https://help.delhivery.com/docs/client-developer-portal-1) (official, login required), [Delhivery API reference](https://delhivery-express-api-doc.readme.io) (official reference site). Field-level schemas were **not found**.

### C3. ONDC / Beckn (secondary)
- **Fulfillment object**: `id`, `agent` (who executes), `vehicle`, `start` and `end` locations
- Pickup status and codes go in `fulfillment.start.instructions`; delivery status, codes (AWB or OTP) and drop instructions go in `fulfillment.end.instructions`
- Networks can restrict allowed values, such as `HOME-DELIVERY` or `STORE-PICKUP`

Sources: [Beckn developer docs](https://developers.becknprotocol.io/?p=6591) (official), [ONDC protocol specs](https://github.com/Open-network-for-digital-commerce/ONDC-Protocol-Specs/blob/master/protocol-specifications/docs/draft/Harmonizing%20statuses%20in%20cascaded%20retail%20%26%20logistics%20transaction.md) (official draft). **Not found**: the full agent and vehicle sub-fields.

---

## D. Vehicle and driver identity

### D1. Vehicle registration (VAHAN, via vendors)
- Registration number, owner name, chassis and engine number, vehicle class, fuel type, registration and fitness dates, insurance, permit and blacklist status

Sources: [MoRTH data-sharing policy](https://morth.nic.in/sites/default/files/circulars_document/Data-Sharing-policy-20082025-merged.pdf) (official, sets who may access the data), [Surepass: FASTag to RC](https://surepass.io/fastag-id-to-rc-details-api/) (vendor), [Masters India: RC verification](https://docs.mastersindia.co/masters-india-apis/proof-of-delivery-pod-api/vehicle-detail-api-rc) (vendor). **Access is restricted**: use authorised providers only. A report found VAHAN and SARATHI records being sold online: [Internet Freedom Foundation](https://internetfreedom.in/less-than-2-for-your-name-and-home-address-how-vahan-and-sarathi-data-is-being-sold-online/). **Don't store personal details of drivers or owners beyond what the business needs.**

### D2. FASTag
- FASTag ID mapped to vehicle registration number, tag status, linked bank account

Source: [Meon: FASTag to VRN](https://meon.co.in/fastag-to-vrn-api) (vendor).

### D3. Driver licence (SARATHI)
- Licence number, validity and class. Covered by the same MoRTH data-sharing policy as D1.

---

## E. Money

### E1. Invoice and payment (common across sources)
- Invoice number and date, party, line items, taxable value, GST, total
- Payment: amount, method (cash, bank transfer, cheque, UPI, card), reference number, date, allocation to invoices, status
- Credit notes and adjustments

Your current app already models this (`Payment`, `PaymentTransaction`, `PaymentAllocation`).

---

## F. What the sources don't answer

1. Exact field names and required flags for the carrier APIs (Shiprocket, Delhivery). Get these from the developer portals.
2. The official ONDC logistics agent and vehicle sub-fields.
3. A standard list of failed-delivery and non-delivery reason codes.
4. OTP-at-delivery fields.
5. The transporter-specific GST reporting rules.
6. A published trip schema for Indian transport ERPs.

## G. Implication for the platform design

- **Compliance data** (e-way bill, e-invoice, GST returns) should be a **fixed core**: a government-defined shape that every Indian client must produce. Keep it out of the per-client configuration.
- **Carrier and marketplace links** are **integrations**, which change per client. Store them as configurable adapters, not as schema fields.
- **Reason codes, statuses and document layouts** are the parts that differ between clients. Those belong in configuration.
- Vehicle and driver data should be **minimised and access-controlled**, given the restrictions in section D.
