//! Middleware riêng của ứng dụng (phần tower-http không có sẵn): span log cho mỗi request và chuẩn hóa phản hồi lỗi.

use axum::{
    body::Body,
    http::{HeaderName, HeaderValue, Request, Response, header},
};
use serde_json::json;
use tracing::Span;

pub(crate) const REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");

/// Span bọc mọi dòng log của một request. Chỉ ghi đường dẫn, không ghi query string hay header: query có thể chứa
/// dữ liệu cá nhân, header có `Authorization` (docs/stack/security.md mục 5). Mức INFO để `RUST_LOG=…=info` vẫn thấy.
pub(crate) fn request_span(request: &Request<Body>) -> Span {
    let request_id = request
        .headers()
        .get(REQUEST_ID)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("-");
    tracing::info_span!(
        "request",
        method = %request.method(),
        path = request.uri().path(),
        request_id,
    )
}

/// Lỗi do tầng ngoài handler sinh ra (route không có, sai method, timeout 408, body quá lớn, JSON sai dạng) mặc
/// định là chữ thuần hoặc body rỗng. Đổi sang `{"error": "..."}` để client chỉ phải xử lý một dạng lỗi
/// (docs/stack/api-standards.md mục 3). Phản hồi đã là JSON (từ `AppError`) giữ nguyên.
pub(crate) async fn json_errors(response: Response<Body>) -> Response<Body> {
    let status = response.status();
    if !(status.is_client_error() || status.is_server_error()) || is_json(&response) {
        return response;
    }
    let message = status
        .canonical_reason()
        .map_or_else(|| "error".to_owned(), str::to_lowercase);
    // Giữ header gốc (ví dụ `Allow` của 405, `x-request-id`), chỉ thay body.
    let (mut parts, _) = response.into_parts();
    parts.headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    parts.headers.remove(header::CONTENT_LENGTH);
    Response::from_parts(parts, Body::from(json!({ "error": message }).to_string()))
}

fn is_json(response: &Response<Body>) -> bool {
    response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.starts_with("application/json"))
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)] // Test: hỏng thì panic chính là báo đỏ.

    use super::*;
    use axum::http::StatusCode;
    use http_body_util::BodyExt;

    async fn body_json(response: Response<Body>) -> serde_json::Value {
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        serde_json::from_slice(&bytes).unwrap()
    }

    fn plain(status: StatusCode, text: &'static str) -> Response<Body> {
        Response::builder()
            .status(status)
            .header(header::CONTENT_TYPE, "text/plain; charset=utf-8")
            .header(header::ALLOW, "GET")
            .body(Body::from(text))
            .unwrap()
    }

    #[tokio::test]
    async fn plain_text_error_becomes_json_and_keeps_headers() {
        let response = json_errors(plain(StatusCode::METHOD_NOT_ALLOWED, "nope")).await;
        assert_eq!(response.status(), StatusCode::METHOD_NOT_ALLOWED);
        assert_eq!(response.headers()[header::CONTENT_TYPE], "application/json");
        assert_eq!(response.headers()[header::ALLOW], "GET");
        assert_eq!(
            body_json(response).await,
            json!({ "error": "method not allowed" })
        );
    }

    #[tokio::test]
    async fn empty_error_body_becomes_json() {
        let response = Response::builder()
            .status(StatusCode::REQUEST_TIMEOUT)
            .body(Body::empty())
            .unwrap();
        let response = json_errors(response).await;
        assert_eq!(
            body_json(response).await,
            json!({ "error": "request timeout" })
        );
    }

    #[tokio::test]
    async fn json_error_is_left_alone() {
        let response = Response::builder()
            .status(StatusCode::BAD_REQUEST)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(r#"{"error":"thiếu tên"}"#))
            .unwrap();
        let response = json_errors(response).await;
        assert_eq!(body_json(response).await, json!({ "error": "thiếu tên" }));
    }

    #[tokio::test]
    async fn success_is_left_alone() {
        let response = json_errors(plain(StatusCode::OK, "ok")).await;
        assert_eq!(
            response.headers()[header::CONTENT_TYPE],
            "text/plain; charset=utf-8"
        );
    }
}
