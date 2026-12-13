use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::slice;

use jyotish_core::models::{
    BirthData, DashaSublevelRequest, MatchRequest, PredictionRequest, TransitRequest,
    VarshaphalaRequest,
};
use serde::Deserialize;

#[derive(Deserialize)]
struct JhdImportReq {
    content: String,
    name: String,
}

#[no_mangle]
pub extern "C" fn set_now_unix_secs(secs: f64) {
    jyotish_core::dashas::set_current_unix_secs(secs as i64);
}

#[no_mangle]
pub extern "C" fn wasm_alloc(len: usize) -> *mut u8 {
    let layout = Layout::from_size_align(len.max(1), 1).unwrap();
    unsafe { std_alloc(layout) }
}

#[no_mangle]
pub extern "C" fn wasm_dealloc(ptr: *mut u8, len: usize) {
    let layout = Layout::from_size_align(len.max(1), 1).unwrap();
    unsafe { std_dealloc(ptr, layout) }
}

/// Dispatch op_id:
/// 1 = calculate_chart
/// 2 = calculate_transits
/// 3 = calculate_varshaphala
/// 4 = calculate_match
/// 5 = calculate_predictions
/// 6 = calculate_dasha_sublevels
/// 7 = import_jhd
/// 8 = export_jhd
///
/// Returns packed u64: (ptr << 32) | len, where output is UTF-8 JSON `{"ok":...}` or `{"error":...}`
#[no_mangle]
pub extern "C" fn jyotish_call(op_id: u32, req_ptr: *const u8, req_len: usize) -> u64 {
    let input = unsafe {
        let bytes = slice::from_raw_parts(req_ptr, req_len);
        std::str::from_utf8(bytes).unwrap_or("")
    };

    let res: Result<serde_json::Value, String> = match op_id {
        1 => serde_json::from_str::<BirthData>(input)
            .map_err(|e| format!("Invalid birth data: {e}"))
            .and_then(|b| jyotish_core::calculate_chart(&b))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        2 => serde_json::from_str::<TransitRequest>(input)
            .map_err(|e| format!("Invalid transit request: {e}"))
            .and_then(|t| jyotish_core::calculate_transits(&t))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        3 => serde_json::from_str::<VarshaphalaRequest>(input)
            .map_err(|e| format!("Invalid varshaphala request: {e}"))
            .and_then(|v| jyotish_core::calculate_varshaphala(&v))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        4 => serde_json::from_str::<MatchRequest>(input)
            .map_err(|e| format!("Invalid match request: {e}"))
            .and_then(|m| jyotish_core::calculate_match(&m))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        5 => serde_json::from_str::<PredictionRequest>(input)
            .map_err(|e| format!("Invalid prediction request: {e}"))
            .and_then(|p| jyotish_core::calculate_predictions(&p))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        6 => serde_json::from_str::<DashaSublevelRequest>(input)
            .map_err(|e| format!("Invalid sublevel request: {e}"))
            .and_then(|d| jyotish_core::calculate_dasha_sublevels(&d))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        7 => serde_json::from_str::<JhdImportReq>(input)
            .map_err(|e| format!("Invalid jhd request: {e}"))
            .and_then(|j| jyotish_core::import_jhd(&j.content, &j.name))
            .and_then(|r| serde_json::to_value(r).map_err(|e| e.to_string())),
        8 => serde_json::from_str::<BirthData>(input)
            .map_err(|e| format!("Invalid birth data: {e}"))
            .map(|b| serde_json::json!({ "content": jyotish_core::export_jhd(&b) })),
        _ => Err(format!("Unknown op_id: {op_id}")),
    };

    let out_str = match res {
        Ok(val) => serde_json::json!({ "ok": val }).to_string(),
        Err(err) => serde_json::json!({ "error": err }).to_string(),
    };

    let bytes = out_str.as_bytes();
    let len = bytes.len();
    let ptr = wasm_alloc(len);
    unsafe {
        std::ptr::copy_nonoverlapping(bytes.as_ptr(), ptr, len);
    }
    ((ptr as u64) << 32) | (len as u64)
}
