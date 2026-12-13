use jyotish_core::models::{
    BirthData, DashaSublevelRequest, MatchRequest, PredictionRequest, TransitRequest,
    VarshaphalaRequest,
};
use serde::Deserialize;
use tiny_http::{Header, Method, Response, Server, StatusCode};

#[derive(Deserialize)]
struct JhdImportReq {
    content: String,
    name: String,
}

#[derive(Deserialize)]
struct DeleteChartReq {
    name: String,
}

fn cors_headers() -> Vec<Header> {
    vec![
        Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap(),
        Header::from_bytes(&b"Access-Control-Allow-Origin"[..], &b"*"[..]).unwrap(),
        Header::from_bytes(&b"Access-Control-Allow-Methods"[..], &b"GET, POST, OPTIONS"[..]).unwrap(),
        Header::from_bytes(&b"Access-Control-Allow-Headers"[..], &b"Content-Type"[..]).unwrap(),
    ]
}

fn respond_json(status: u16, body: String) -> Response<std::io::Cursor<Vec<u8>>> {
    let mut resp = Response::from_string(body).with_status_code(StatusCode(status));
    for h in cors_headers() {
        resp.add_header(h);
    }
    resp
}

fn main() {
    let addr = "127.0.0.1:17420";
    let server = Server::http(addr).expect("Failed to bind jyotish-server on 127.0.0.1:17420");
    println!("Upkar Jyotish engine listening on http://{addr}");

    for mut req in server.incoming_requests() {
        if req.method() == &Method::Options {
            let _ = req.respond(respond_json(204, String::new()));
            continue;
        }

        let url = req.url().to_string();
        if url == "/api/health" {
            let _ = req.respond(respond_json(200, r#"{"status":"ok","engine":"jyotish-core"}"#.to_string()));
            continue;
        }

        if url == "/api/charts/list" {
            let res = jyotish_core::storage::list_saved_charts()
                .and_then(|c| serde_json::to_string(&c).map_err(|e| e.to_string()));
            match res {
                Ok(json) => { let _ = req.respond(respond_json(200, json)); }
                Err(e) => { let _ = req.respond(respond_json(500, serde_json::json!({"error": e}).to_string())); }
            }
            continue;
        }

        let mut body = String::new();
        if req.as_reader().read_to_string(&mut body).is_err() {
            let _ = req.respond(respond_json(400, r#"{"error":"Failed to read body"}"#.to_string()));
            continue;
        }

        let result: Result<String, String> = match url.as_str() {
            "/api/chart" => serde_json::from_str::<BirthData>(&body)
                .map_err(|e| format!("Invalid birth data: {e}"))
                .and_then(|b| jyotish_core::calculate_chart(&b))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/transits" => serde_json::from_str::<TransitRequest>(&body)
                .map_err(|e| format!("Invalid transit request: {e}"))
                .and_then(|t| jyotish_core::calculate_transits(&t))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/varshaphala" => serde_json::from_str::<VarshaphalaRequest>(&body)
                .map_err(|e| format!("Invalid varshaphala request: {e}"))
                .and_then(|v| jyotish_core::calculate_varshaphala(&v))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/match" => serde_json::from_str::<MatchRequest>(&body)
                .map_err(|e| format!("Invalid match request: {e}"))
                .and_then(|m| jyotish_core::calculate_match(&m))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/predictions" => serde_json::from_str::<PredictionRequest>(&body)
                .map_err(|e| format!("Invalid prediction request: {e}"))
                .and_then(|p| jyotish_core::calculate_predictions(&p))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/dasha/sublevels" => serde_json::from_str::<DashaSublevelRequest>(&body)
                .map_err(|e| format!("Invalid dasha sublevel request: {e}"))
                .and_then(|d| jyotish_core::calculate_dasha_sublevels(&d))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/jhd/import" => serde_json::from_str::<JhdImportReq>(&body)
                .map_err(|e| format!("Invalid jhd request: {e}"))
                .and_then(|j| jyotish_core::import_jhd(&j.content, &j.name))
                .and_then(|r| serde_json::to_string(&r).map_err(|e| e.to_string())),
            "/api/jhd/export" => serde_json::from_str::<BirthData>(&body)
                .map_err(|e| format!("Invalid birth data: {e}"))
                .map(|b| serde_json::json!({ "content": jyotish_core::export_jhd(&b) }).to_string()),
            "/api/charts/save" => serde_json::from_str::<BirthData>(&body)
                .map_err(|e| format!("Invalid birth data: {e}"))
                .and_then(|b| jyotish_core::storage::save_chart_to_disk(&b))
                .map(|path| serde_json::json!({ "saved": path }).to_string()),
            "/api/charts/delete" => serde_json::from_str::<DeleteChartReq>(&body)
                .map_err(|e| format!("Invalid delete request: {e}"))
                .and_then(|d| jyotish_core::storage::delete_chart_from_disk(&d.name))
                .map(|_| r#"{"ok":true}"#.to_string()),
            _ => Err(format!("Unknown endpoint: {url}")),
        };

        match result {
            Ok(json) => {
                let _ = req.respond(respond_json(200, json));
            }
            Err(err) => {
                let err_json = serde_json::json!({ "error": err }).to_string();
                let _ = req.respond(respond_json(400, err_json));
            }
        }
    }
}
