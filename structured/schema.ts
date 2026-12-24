export const schema = {
  type: "object",
  properties: {
    invoiceNo: { type: "string" },
    invoiceDate: { type: "string" },
    vendorName: { type: "string" },
    vendorAddress: { type: ["string", "null"] },
    contactNumber: {type: 'string', pattern: '^[0-9]{10}$'}, // number should be 10 digits
    items_arr: {
      type: "array",
      items: {
        type: "object",
        properties: {
          itemName: { type: "string" },
          itemQty: { type: "number" },
          itemPrice: { type: "number" },
          unit: { type: "string", enum: ["kg", "g", "l", "ml", "pcs"] },
          totalAmt: { type: "number" },
        },
        required: ["itemName", "itemQty", "itemPrice", "totalAmt", "unit"],
        additionalProperties: false
      },
    },
    subtotal: { type: "number" },
    tax: { type: "number" },
    total: { type: "number" }
  },
  required: ["invoiceNo", "invoiceDate", "vendorName", "vendorAddress", "items_arr", "subtotal", "tax", "total"],  
   additionalProperties: false
};
export const schema2 = {
  type: "object",
  properties: {
    invoice_number: { type: "string" },
    invoice_date: { type: "string" },
    vendor: { type: "string" },
    currency: { type: "string" },
    po_number: { type: ["string", "null"] },
    contactNumber: {type: 'string', pattern: '^[0-9]{10}$'}, // number should be 10 digits
    line_items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          qty: { type: "number" },
          unit_price: { type: "number" },
        },
        required: ["description", "qty", "unit_price"],
        additionalProperties: false
      },
    },
    total: { type: "number" }
  },
  required: ["invoice_number", "invoice_date", "vendor", "currency", "po_number", "line_items", "total"],
   additionalProperties: false
};