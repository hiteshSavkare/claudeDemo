const reply = `{"invoice_number": "INV-4377", "invoice_date": "2026-12-11", "vendor": "Orion Electricals", "currency": "EUR", "po_number": "PO-67", "line_items": [{"description": "Mouse", "qty": 4, "unit_price": 800}, {"description": "Keyboard", "qty": 1, "unit_price": 650}, {"description": "Licence", "qty": 4, "unit_price": 1200}], "total": 8650}`;
const reply2 = `{"invoice_number": "INV-9018", "invoice_date": "2026-12-01", "vendor": "Acme Traders", "currency": "USD", "po_number": null, "line_items": [{"description": "Toner", "qty": "3", "unit_price": 1450}, {"description": "Router", "qty": 5, "unit_price": 3500}, {"description": "Keyboard", "qty": 1, "unit_price": 650}], "total": 22500}`
const reply3= `{"invoice_number": "INV-6049", "invoice_date": "2026-12-15", "vendor": "Sunrise Textiles", "currency": "Rupees", "po_number": null, "line_items": [{"description": "Keyboard", "qty": 4, "unit_price": 650}, {"description": "Mouse", "qty": 4, "unit_price": 800}], "total": 5800}`

const currency = ["INR", "USD", "EUR"];
const REQUIRED = ["invoice_number", "invoice_date", "vendor", "currency", "po_number", "line_items", "total"];
const ITEM_KEYS = ["description", "qty", "unit_price"];
const ROOT_KEYS = [...REQUIRED];

const isStr = (v: unknown) => typeof v === "string";
const isNum = (v: unknown) => typeof v === "number";


export function isValidInvoiceDate(dateStr: string): boolean {
 // 1. Check YYYY-MM-DD format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;

  // 2. Parse as UTC and check if the ISO string matches the input
  const date = new Date(dateStr);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(dateStr);
}

function check(raw: string): string[] {
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    return ["X: reply is not valid JSON"];
  }

  const errors: string[] = [];
  if (typeof data !== "object" || data === null || Array.isArray(data))
    return ["S: root must be an object"];

  // additionalProperties: false at root
  for (const key of Object.keys(data))
    if (!ROOT_KEYS.includes(key)) errors.push(`extra property "${key}" not allowed`);

  // required
  for (const key of REQUIRED)
    if (!(key in data)) errors.push(`missing required "${key}"`);

  // root types
  if (data.invoice_number !== undefined && !isStr(data.invoice_number)) errors.push("invoice_number must be string");
  if (data.invoice_date !== undefined && !isValidInvoiceDate(data.invoice_date)) errors.push("invoice_date must be a valid date string (YYYY-MM-DD)");
  if (data.vendor !== undefined && !isStr(data.vendor)) errors.push("vendor must be string");
  if (data.currency !== undefined && !currency.includes(data.currency))
    errors.push(`${data.currency} is invalid: ${JSON.stringify(data.currency)} (allowed: ${currency.join(", ")})`);

  // line_items
  if (data.line_items !== undefined) {
    if (!Array.isArray(data.line_items)) {
      errors.push("line_items must be an array");
    } else {
      data.line_items.forEach((item: any, i: number) => {
        const p = `line_items[${i}]`;
        if (typeof item !== "object" || item === null) { errors.push(`${p} must be an object`); return; }
        for (const key of ITEM_KEYS)
          if (!(key in item)) errors.push(`${p} missing "${key}"`);
        for (const key of Object.keys(item))
          if (!ITEM_KEYS.includes(key)) errors.push(`${p} extra property "${key}" not allowed`);
        if (item.description !== undefined && !isStr(item.description)) errors.push(`${p}.description must be string`);
        for (const key of ["qty", "unit_price"]){
          if (item[key] !== undefined && !isNum(item[key])) errors.push(`${p}.${key} must be number`);
          if (item[key] <= 0) errors.push(`${p}.${key} must be greater than 0`);
        }
        
      });
    }
  }

  return errors;
}

const errors = check(reply);

if (errors.length === 0) {
  console.log("PASS");
} else {
console.log('error for reply1', errors)
}


const errors2 = check(reply2);

if (errors2.length === 0) {
  console.log("PASS");
} else {
console.log('error for reply2', errors2)
}


const errors3 = check(reply3);

if (errors3.length === 0) {
  console.log("PASS");
} else {
    console.log('error for reply3', errors3)
}

export {};
