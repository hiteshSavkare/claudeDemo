

const validate = (data: any): string[] => {
    const errors: string[] = [];
    if(!data || typeof data.vendor !== 'string' || !data.vendor) {
        errors.push("Invalid or missing 'vendor' field.");
    }
    if(data.due_date != null) {
        const isDateFormat = typeof data.due_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.due_date) && !isNaN(Date.parse(data.due_date));
        if(!isDateFormat) {
            errors.push("Invalid 'due_date' format. Expected 'YYYY-MM-DD'.");
        }
    }
    let totalCalculated = 0;
    if(!Array.isArray(data.line_items) || data.line_items.length === 0) {
        errors.push("Invalid or missing 'line_items' field.");
    } else {
        for(const item of data.line_items) {
            if(item.qty <= 0 || item.unit_price < 0) {
                errors.push("invalid qty or price");
            }
            totalCalculated += item.qty * item.unit_price;
        }
    }
    if(typeof data.total !== 'number' || Math.abs(data.total - totalCalculated) > 0.01) {
        errors.push("Total missmatch");
    }
    return errors
}

const reconcile = (requested_ids: string[], results: any[]): {ok: string[], retry: string[], human_review: string[], missing: string[]} => {
    const ok: string[] = [];
    const retry: string[] = [];
    const human_review: string[] = [];
    const missing: string[] = [];

    const resultMap = new Map(results.map(result => [result.custom_id, result]));

    for(const id of requested_ids) {
        const result = resultMap.get(id);
        if(!result) {
            missing.push(id);
            continue;
        }
        if(result.result.type === 'succeeded') {
            const errors = validate(result.result.data);
            if(errors.length === 0) {
                ok.push(id);
            } else {
                human_review.push(id);
            }
        } else if(result.result.type === 'expired' || (result.result.type === 'errored' && ['overloaded_error', 'api_error'].includes(result.result.error_type))) {
            retry.push(id);
        } else {
            human_review.push(id);
        }
    }

    return {ok, retry, human_review, missing};
}

const RequestedIds = ["inv-859", "inv-100", "inv-384", "inv-723", "inv-710", "inv-656", "inv-381"]

const result =[
{"custom_id": "inv-723", "result": {"type": "errored", "error_type": "invalid_request_error"}},
{"custom_id": "inv-384", "result": {"type": "succeeded", "data": {"vendor": "Patel Packaging", "due_date": "2027-01-15", "line_items": [{"qty": 1, "unit_price": 1450}, {"qty": 7, "unit_price": 499}], "total": 4943}}},
{"custom_id": "inv-710", "result": {"type": "succeeded", "data": {"vendor": "Kaveri Foods", "due_date": null, "line_items": [{"qty": 9, "unit_price": 499}, {"qty": 6, "unit_price": 120}], "total": 5221}}},
{"custom_id": "inv-100", "result": {"type": "succeeded", "data": {"vendor": "Sunrise Textiles", "due_date": null, "line_items": [{"qty": 3, "unit_price": 1450}, {"qty": 8, "unit_price": 250}], "total": 6350}}},
{"custom_id": "inv-859", "result": {"type": "expired"}},
{"custom_id": "inv-656", "result": {"type": "errored", "error_type": "overloaded_error"}}]

const output = reconcile(RequestedIds, result);
console.log(output);