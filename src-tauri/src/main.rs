#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use jyotish_core::models::{
    BirthData, ChartCalculationResponse, DashaSublevelRequest, DashaSublevelResponse,
    MatchRequest, MatchResult, PredictionRequest, PredictionResponse, TransitAndMuhurtaResponse,
    TransitRequest, VarshaphalaRequest, VarshaphalaResponse,
};

#[tauri::command]
fn calculate_chart(birth: BirthData) -> Result<ChartCalculationResponse, String> {
    jyotish_core::calculate_chart(&birth)
}

#[tauri::command]
fn calculate_transits(req: TransitRequest) -> Result<TransitAndMuhurtaResponse, String> {
    jyotish_core::calculate_transits(&req)
}

#[tauri::command]
fn calculate_varshaphala(req: VarshaphalaRequest) -> Result<VarshaphalaResponse, String> {
    jyotish_core::calculate_varshaphala(&req)
}

#[tauri::command]
fn calculate_match(req: MatchRequest) -> Result<MatchResult, String> {
    jyotish_core::calculate_match(&req)
}

#[tauri::command]
fn calculate_predictions(req: PredictionRequest) -> Result<PredictionResponse, String> {
    jyotish_core::calculate_predictions(&req)
}

#[tauri::command]
fn calculate_dasha_sublevels(req: DashaSublevelRequest) -> Result<DashaSublevelResponse, String> {
    jyotish_core::calculate_dasha_sublevels(&req)
}

#[tauri::command]
fn import_jhd(content: String, name: String) -> Result<BirthData, String> {
    jyotish_core::import_jhd(&content, &name)
}

#[tauri::command]
fn export_jhd(birth: BirthData) -> String {
    jyotish_core::export_jhd(&birth)
}

#[tauri::command]
fn list_saved_charts() -> Result<Vec<BirthData>, String> {
    jyotish_core::storage::list_saved_charts()
}

#[tauri::command]
fn save_chart_to_disk(birth: BirthData) -> Result<String, String> {
    jyotish_core::storage::save_chart_to_disk(&birth)
}

#[tauri::command]
fn delete_chart_from_disk(name: String) -> Result<(), String> {
    jyotish_core::storage::delete_chart_from_disk(&name)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            calculate_chart,
            calculate_transits,
            calculate_varshaphala,
            calculate_match,
            calculate_predictions,
            calculate_dasha_sublevels,
            import_jhd,
            export_jhd,
            list_saved_charts,
            save_chart_to_disk,
            delete_chart_from_disk
        ])
        .run(tauri::generate_context!())
        .expect("error while running Upkar Jyotish");
}
