const reply = `{"invoiceNo":111,"invoiceDate":"","vendorName":"BrightPath Digital Solutions","vendorAddress":"Plot 42, GIDC Phase I, Vapi, Gujarat - 396195, India","contactNumber":"9876543210","items_arr":[{"itemName":"Website UI/UX Design & Setup","itemQty":1,"itemPrice":25000,"unit":"pcs","totalAmt":25000},{"itemName":"API Integration & Testing","itemQty":10,"itemPrice":1500,"unit":"pcs","totalAmt":15000}],"subtotal":40000,"tax":7200,"total":47200}`;

const UNITS = ["kg", "g", "l", "ml", "pcs"];
const REQUIRED = ["invoiceNo", "invoiceDate", "vendorName", "vendorAddress",
  "items_arr", "subtotal", "tax", "total"];
const ITEM_KEYS = ["itemName", "itemQty", "itemPrice", "totalAmt", "unit"];
const ROOT_KEYS = [...REQUIRED, "contactNumber"];

const isStr = (v: unknown) => typeof v === "string";
const isNum = (v: unknown) => typeof v === "number";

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
  if (data.invoiceNo !== undefined && !isStr(data.invoiceNo)) errors.push("invoiceNo must be string");
  if (data.invoiceDate !== undefined && !isStr(data.invoiceDate)) errors.push("invoiceDate must be string");
  if (data.vendorName !== undefined && !isStr(data.vendorName)) errors.push("vendorName must be string");
  if (data.vendorAddress !== undefined && data.vendorAddress !== null && !isStr(data.vendorAddress))
    errors.push("vendorAddress must be string or null");
  if (data.contactNumber !== undefined && (!isStr(data.contactNumber) || !/^[0-9]{10}$/.test(data.contactNumber)))
    errors.push(`contactNumber must be 10 digits as a string, got ${JSON.stringify(data.contactNumber)}`);
  for (const key of ["subtotal", "tax", "total"])
    if (data[key] !== undefined && !isNum(data[key])) errors.push(`${key} must be number`);

  // items_arr
  if (data.items_arr !== undefined) {
    if (!Array.isArray(data.items_arr)) {
      errors.push("items_arr must be an array");
    } else {
      data.items_arr.forEach((item: any, i: number) => {
        const p = `items_arr[${i}]`;
        if (typeof item !== "object" || item === null) { errors.push(`${p} must be an object`); return; }
        for (const key of ITEM_KEYS)
          if (!(key in item)) errors.push(`${p} missing "${key}"`);
        for (const key of Object.keys(item))
          if (!ITEM_KEYS.includes(key)) errors.push(`${p} extra property "${key}" not allowed`);
        if (item.itemName !== undefined && !isStr(item.itemName)) errors.push(`${p}.itemName must be string`);
        for (const key of ["itemQty", "itemPrice", "totalAmt"])
          if (item[key] !== undefined && !isNum(item[key])) errors.push(`${p}.${key} must be number`);
        if (item.unit !== undefined && !UNITS.includes(item.unit))
          errors.push(`${p}.unit invalid: ${JSON.stringify(item.unit)} (allowed: ${UNITS.join(", ")})`);
      });
    }
  }

  return errors;
}

const errors = check(reply);
if (errors.length === 0) {
  console.log("PASS");
} else {
  console.log("FAIL");
  for (const e of errors) console.log("  " + e);
}