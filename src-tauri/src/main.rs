#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::Path;
use std::time::{Duration, Instant};

use reqwest::Url;
use rfd::FileDialog;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::State;

#[derive(Clone)]
struct HttpClient(reqwest::Client);

#[derive(Debug, Serialize)]
struct CommandResponse {
    data: Option<serde_json::Value>,
    error: Option<String>,
    details: Option<serde_json::Value>,
}

impl CommandResponse {
    fn data(value: serde_json::Value) -> Self {
        Self {
            data: Some(value),
            error: None,
            details: None,
        }
    }

    fn error(message: impl Into<String>) -> Self {
        Self {
            data: None,
            error: Some(message.into()),
            details: None,
        }
    }

    fn error_with_details(message: impl Into<String>, details: Option<serde_json::Value>) -> Self {
        Self {
            data: None,
            error: Some(message.into()),
            details,
        }
    }
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SendMessagePayload {
    provider: String,
    config: serde_json::Value,
    messages: Vec<ChatMessage>,
    #[serde(default)]
    attachments: Vec<AttachmentPayload>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AttachmentPayload {
    name: String,
    #[serde(default)]
    mime_type: Option<String>,
    #[serde(default)]
    size: Option<u64>,
    data: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TestConnectionPayload {
    provider: String,
    config: serde_json::Value,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AzureConfig {
    endpoint: String,
    api_key: String,
    deployment_name: String,
    #[serde(default)]
    api_version: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpenDialogOptions {
    title: Option<String>,
    default_path: Option<String>,
    properties: Option<Vec<String>>,
    filters: Option<Vec<FileFilter>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct FileFilter {
    name: Option<String>,
    extensions: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DeepSeekConfig {
    api_key: String,
    #[serde(default)]
    base_url: Option<String>,
    #[serde(default)]
    model: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenDialogResult {
    canceled: bool,
    file_paths: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ReadFileResponse {
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    mime_type: Option<String>,
    size: usize,
    data: String,
}

const MAX_ATTACHMENT_SIZE: usize = 5 * 1024 * 1024;

#[tauri::command]
async fn ai_send_message(
    state: State<'_, HttpClient>,
    payload: SendMessagePayload,
) -> Result<CommandResponse, String> {
    let SendMessagePayload {
        provider,
        config,
        messages,
        attachments,
    } = payload;

    if provider.trim().is_empty() {
        return Ok(CommandResponse::error("Provider not specified"));
    }

    if messages.is_empty() {
        return Ok(CommandResponse::error("Messages array is required"));
    }

    if provider.eq_ignore_ascii_case("azure") {
        let config: AzureConfig = match serde_json::from_value(config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid Azure configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let mut chat_messages = messages;
        append_attachments_to_messages(&mut chat_messages, &attachments);
        let response = azure_send_chat(&state.0, config, chat_messages).await;
        return Ok(response);
    }

    if provider.eq_ignore_ascii_case("deepseek") {
        let config: DeepSeekConfig = match serde_json::from_value(config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid DeepSeek configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let mut chat_messages = messages;
        append_attachments_to_messages(&mut chat_messages, &attachments);
        let response = deepseek_send_chat(&state.0, config, chat_messages).await;
        return Ok(response);
    }

    Ok(CommandResponse::error(format!(
        "Unsupported provider: {}",
        provider
    )))
}

#[tauri::command]
async fn ai_test_connection(
    state: State<'_, HttpClient>,
    payload: TestConnectionPayload,
) -> Result<CommandResponse, String> {
    if payload.provider.trim().is_empty() {
        return Ok(CommandResponse::error("Provider not specified"));
    }

    if payload.provider.eq_ignore_ascii_case("azure") {
        let config: AzureConfig = match serde_json::from_value(payload.config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid Azure configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let response = azure_test_connection(&state.0, config).await;
        return Ok(response);
    }

    if payload.provider.eq_ignore_ascii_case("deepseek") {
        let config: DeepSeekConfig = match serde_json::from_value(payload.config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid DeepSeek configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let response = deepseek_test_connection(&state.0, config).await;
        return Ok(response);
    }

    Ok(CommandResponse::error(format!(
        "Unsupported provider: {}",
        payload.provider
    )))
}

#[tauri::command]
async fn ai_list_models(
    state: State<'_, HttpClient>,
    payload: TestConnectionPayload,
) -> Result<CommandResponse, String> {
    if payload.provider.trim().is_empty() {
        return Ok(CommandResponse::error("Provider not specified"));
    }

    if payload.provider.eq_ignore_ascii_case("azure") {
        let config: AzureConfig = match serde_json::from_value(payload.config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid Azure configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let response = azure_list_models(&state.0, config).await;
        return Ok(response);
    }

    if payload.provider.eq_ignore_ascii_case("deepseek") {
        let config: DeepSeekConfig = match serde_json::from_value(payload.config) {
            Ok(config) => config,
            Err(error) => {
                return Ok(CommandResponse::error_with_details(
                    "Invalid DeepSeek configuration",
                    Some(json!({ "message": error.to_string() })),
                ));
            }
        };

        let response = deepseek_list_models(&state.0, config).await;
        return Ok(response);
    }

    Ok(CommandResponse::error(format!(
        "Unsupported provider: {}",
        payload.provider
    )))
}

#[tauri::command]
fn app_show_open_dialog(options: Option<OpenDialogOptions>) -> Result<OpenDialogResult, String> {
    let mut allow_directory = false;
    let mut allow_file = true;
    let mut allow_multiple = false;

    if let Some(ref opts) = options {
        if let Some(properties) = &opts.properties {
            allow_directory = properties.iter().any(|prop| prop == "openDirectory");
            allow_file = properties.iter().any(|prop| prop == "openFile");
            allow_multiple = properties.iter().any(|prop| prop == "multiSelections");

            if !allow_directory && !allow_file {
                allow_file = true;
            }
        }
    }

    let build_dialog = || {
        let mut dialog = FileDialog::new();
        if let Some(opts) = options.as_ref() {
            if let Some(title) = &opts.title {
                dialog = dialog.set_title(title);
            }
            if let Some(path) = &opts.default_path {
                if !path.is_empty() {
                    dialog = dialog.set_directory(path);
                }
            }
            if let Some(filters) = &opts.filters {
                for filter in filters {
                    let name = filter.name.clone().unwrap_or_else(|| "Files".to_string());
                    let extensions: Vec<String> = filter
                        .extensions
                        .iter()
                        .map(|ext| ext.trim().trim_start_matches('.').to_string())
                        .filter(|ext| !ext.is_empty())
                        .collect();
                    if !extensions.is_empty() {
                        let ext_refs: Vec<&str> = extensions.iter().map(String::as_str).collect();
                        dialog = dialog.add_filter(&name, &ext_refs);
                    }
                }
            }
        }
        dialog
    };

    let paths = if allow_directory && !allow_file {
        if allow_multiple {
            build_dialog()
                .pick_folders()
                .unwrap_or_default()
                .into_iter()
                .map(|path| path.to_string_lossy().into_owned())
                .collect::<Vec<_>>()
        } else {
            build_dialog()
                .pick_folder()
                .map(|path| vec![path.to_string_lossy().into_owned()])
                .unwrap_or_default()
        }
    } else if allow_multiple {
        build_dialog()
            .pick_files()
            .unwrap_or_default()
            .into_iter()
            .map(|path| path.to_string_lossy().into_owned())
            .collect::<Vec<_>>()
    } else {
        build_dialog()
            .pick_file()
            .map(|path| vec![path.to_string_lossy().into_owned()])
            .unwrap_or_default()
    };

    Ok(OpenDialogResult {
        canceled: paths.is_empty(),
        file_paths: paths,
    })
}

#[tauri::command]
fn app_read_file(path: String) -> Result<ReadFileResponse, String> {
    let bytes = std::fs::read(&path).map_err(|error| error.to_string())?;

    if bytes.len() > MAX_ATTACHMENT_SIZE {
        return Err(format!(
            "File exceeds maximum size of {} bytes",
            MAX_ATTACHMENT_SIZE
        ));
    }

    let path_ref = Path::new(&path);
    let mime_type = guess_mime_type(path_ref, &bytes);
    let name = path_ref
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("attachment")
        .to_string();

    let size = bytes.len();
    let data = encode_base64(&bytes);

    Ok(ReadFileResponse {
        name,
        mime_type,
        size,
        data,
    })
}

fn append_attachments_to_messages(
    messages: &mut Vec<ChatMessage>,
    attachments: &[AttachmentPayload],
) {
    if attachments.is_empty() {
        return;
    }

    let mut attachment_notes: Vec<String> = Vec::new();

    for attachment in attachments {
        let mut header = format!("Attachment: {}", attachment.name);
        if let Some(mime) = &attachment.mime_type {
            header.push_str(&format!(" ({})", mime));
        }
        if let Some(size) = attachment.size {
            header.push_str(&format!(" - {} bytes", size));
        }
        attachment_notes.push(format!("{}\n{}", header, attachment.data));
    }

    let note = attachment_notes.join("\n\n");

    if let Some(last_user_message) = messages
        .iter_mut()
        .rev()
        .find(|message| message.role.eq_ignore_ascii_case("user"))
    {
        if !last_user_message.content.trim_end().is_empty() {
            last_user_message.content.push_str("\n\n");
        }
        last_user_message.content.push_str(&note);
    } else {
        messages.push(ChatMessage {
            role: "user".to_string(),
            content: note,
        });
    }
}

fn encode_base64(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut encoded = String::with_capacity(((data.len() + 2) / 3) * 4);
    let mut index = 0;

    while index < data.len() {
        let byte0 = data[index] as u32;
        let byte1 = if index + 1 < data.len() {
            data[index + 1] as u32
        } else {
            0
        };
        let byte2 = if index + 2 < data.len() {
            data[index + 2] as u32
        } else {
            0
        };

        encoded.push(TABLE[(byte0 >> 2) as usize] as char);
        encoded.push(TABLE[((byte0 & 0b11) << 4 | (byte1 >> 4)) as usize] as char);

        if index + 1 < data.len() {
            encoded.push(TABLE[((byte1 & 0b1111) << 2 | (byte2 >> 6)) as usize] as char);
        } else {
            encoded.push('=');
        }

        if index + 2 < data.len() {
            encoded.push(TABLE[(byte2 & 0b111111) as usize] as char);
        } else {
            encoded.push('=');
        }

        index += 3;
    }

    encoded
}

fn guess_mime_type(path: &Path, data: &[u8]) -> Option<String> {
    let ext = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase());

    if let Some(extension) = ext {
        let mime = match extension.as_str() {
            "txt" | "log" => "text/plain; charset=utf-8",
            "md" => "text/markdown",
            "json" => "application/json",
            "csv" => "text/csv",
            "html" | "htm" => "text/html",
            "js" => "application/javascript",
            "ts" => "application/typescript",
            "css" => "text/css",
            "png" => "image/png",
            "jpg" | "jpeg" => "image/jpeg",
            "gif" => "image/gif",
            "webp" => "image/webp",
            "svg" => "image/svg+xml",
            "pdf" => "application/pdf",
            "zip" => "application/zip",
            "tar" => "application/x-tar",
            "gz" | "tgz" => "application/gzip",
            "xml" => "application/xml",
            _ => "",
        };

        if !mime.is_empty() {
            return Some(mime.to_string());
        }
    }

    if data.starts_with(b"\x89PNG\r\n\x1A\n") {
        return Some("image/png".to_string());
    }
    if data.starts_with(b"\xFF\xD8\xFF") {
        return Some("image/jpeg".to_string());
    }
    if data.starts_with(b"GIF87a") || data.starts_with(b"GIF89a") {
        return Some("image/gif".to_string());
    }
    if data.starts_with(b"%PDF-") {
        return Some("application/pdf".to_string());
    }

    None
}

async fn azure_test_connection(client: &reqwest::Client, config: AzureConfig) -> CommandResponse {
    let endpoint = config.endpoint.trim();
    if endpoint.is_empty() {
        return CommandResponse::error("Azure endpoint is required");
    }

    if config.api_key.trim().is_empty() {
        return CommandResponse::error("Azure API key is required");
    }

    let api_version = config
        .api_version
        .as_deref()
        .filter(|version| !version.trim().is_empty())
        .unwrap_or("2023-07-01-preview");

    let url_str = format!(
        "{}/openai/deployments?api-version={}",
        endpoint.trim_end_matches('/'),
        api_version
    );

    let url = match Url::parse(&url_str) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid Azure endpoint URL",
                Some(json!({ "message": error.to_string() })),
            )
        }
    };

    let timer = Instant::now();
    let response = client
        .get(url)
        .header("api-key", config.api_key.trim())
        .send()
        .await;

    match response {
        Ok(res) => {
            let duration = timer.elapsed().as_millis();
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        let response_value =
                            match serde_json::from_slice::<serde_json::Value>(&bytes) {
                                Ok(value) => value,
                                Err(_) => json!({ "raw": String::from_utf8_lossy(&bytes) }),
                            };

                        CommandResponse::data(json!({
                            "status": "ok",
                            "provider": "azure",
                            "statusCode": status.as_u16(),
                            "durationMs": duration,
                            "response": response_value
                        }))
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("Azure test failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body,
                                "durationMs": duration
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read Azure response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "Azure test request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

async fn azure_list_models(client: &reqwest::Client, config: AzureConfig) -> CommandResponse {
    let endpoint = config.endpoint.trim();
    if endpoint.is_empty() {
        return CommandResponse::error("Azure endpoint is required");
    }

    if config.api_key.trim().is_empty() {
        return CommandResponse::error("Azure API key is required");
    }

    let api_version = config
        .api_version
        .as_deref()
        .filter(|version| !version.trim().is_empty())
        .unwrap_or("2023-07-01-preview");

    let url_str = format!(
        "{}/openai/deployments?api-version={}",
        endpoint.trim_end_matches('/'),
        api_version
    );

    let url = match Url::parse(&url_str) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid Azure endpoint URL",
                Some(json!({ "message": error.to_string() })),
            )
        }
    };

    let response = client
        .get(url)
        .header("api-key", config.api_key.trim())
        .send()
        .await;

    match response {
        Ok(res) => {
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        let models = match serde_json::from_slice::<serde_json::Value>(&bytes) {
                            Ok(json_value) => json_value
                                .get("value")
                                .and_then(|value| value.as_array())
                                .map(|array| {
                                    array
                                        .iter()
                                        .filter_map(|item| {
                                            item.get("name").and_then(|name| name.as_str())
                                        })
                                        .map(|name| name.to_string())
                                        .collect::<Vec<String>>()
                                })
                                .unwrap_or_default(),
                            Err(error) => {
                                return CommandResponse::error_with_details(
                                    "Failed to parse Azure response",
                                    Some(json!({ "message": error.to_string() })),
                                )
                            }
                        };

                        CommandResponse::data(json!({ "models": models }))
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("Azure request failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read Azure response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "Azure request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

async fn azure_send_chat(
    client: &reqwest::Client,
    config: AzureConfig,
    messages: Vec<ChatMessage>,
) -> CommandResponse {
    let endpoint = config.endpoint.trim();
    if endpoint.is_empty() {
        return CommandResponse::error("Azure endpoint is required");
    }

    if config.api_key.trim().is_empty() {
        return CommandResponse::error("Azure API key is required");
    }

    if config.deployment_name.trim().is_empty() {
        return CommandResponse::error("Azure deployment name is required");
    }

    let api_version = config
        .api_version
        .as_deref()
        .filter(|version| !version.trim().is_empty())
        .unwrap_or("2023-07-01-preview");

    let base_url = format!(
        "{}/openai/deployments/{}/chat/completions?api-version={}",
        endpoint.trim_end_matches('/'),
        config.deployment_name.trim(),
        api_version
    );

    let url = match Url::parse(&base_url) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid Azure endpoint URL",
                Some(json!({ "message": error.to_string() })),
            )
        }
    };

    let request_body = json!({
        "messages": messages,
        "max_tokens": 800,
        "temperature": 0.7,
        "top_p": 0.95
    });

    let response = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("api-key", config.api_key.trim())
        .json(&request_body)
        .send()
        .await;

    match response {
        Ok(res) => {
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        match serde_json::from_slice::<serde_json::Value>(&bytes) {
                            Ok(json) => CommandResponse::data(json),
                            Err(error) => CommandResponse::error_with_details(
                                "Failed to parse Azure response",
                                Some(json!({ "message": error.to_string() })),
                            ),
                        }
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("Azure request failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read Azure response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "Azure request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

async fn deepseek_test_connection(
    client: &reqwest::Client,
    config: DeepSeekConfig,
) -> CommandResponse {
    let api_key = config.api_key.trim();
    if api_key.is_empty() {
        return CommandResponse::error("DeepSeek API key is required");
    }

    let base_url = config
        .base_url
        .as_deref()
        .unwrap_or("https://api.deepseek.com")
        .trim();

    let base_url = if base_url.is_empty() {
        "https://api.deepseek.com"
    } else {
        base_url
    };

    let normalized = base_url.trim_end_matches('/');
    let endpoint = if normalized.ends_with("/models") {
        normalized.to_string()
    } else if normalized.ends_with("/v1") {
        format!("{}/models", normalized)
    } else {
        format!("{}/v1/models", normalized)
    };

    let url = match Url::parse(&endpoint) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid DeepSeek endpoint URL",
                Some(json!({ "message": error.to_string() })),
            );
        }
    };

    let timer = Instant::now();
    let response = client.get(url).bearer_auth(api_key).send().await;

    match response {
        Ok(res) => {
            let duration = timer.elapsed().as_millis();
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        let response_value =
                            match serde_json::from_slice::<serde_json::Value>(&bytes) {
                                Ok(value) => value,
                                Err(_) => json!({ "raw": String::from_utf8_lossy(&bytes) }),
                            };

                        CommandResponse::data(json!({
                            "status": "ok",
                            "provider": "deepseek",
                            "statusCode": status.as_u16(),
                            "durationMs": duration,
                            "response": response_value
                        }))
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("DeepSeek test failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body,
                                "durationMs": duration
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read DeepSeek response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "DeepSeek test request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

async fn deepseek_list_models(client: &reqwest::Client, config: DeepSeekConfig) -> CommandResponse {
    let api_key = config.api_key.trim();
    if api_key.is_empty() {
        return CommandResponse::error("DeepSeek API key is required");
    }

    let base_url = config
        .base_url
        .as_deref()
        .unwrap_or("https://api.deepseek.com")
        .trim();

    let base_url = if base_url.is_empty() {
        "https://api.deepseek.com"
    } else {
        base_url
    };

    let normalized = base_url.trim_end_matches('/');
    let endpoint = if normalized.ends_with("/models") {
        normalized.to_string()
    } else if normalized.ends_with("/v1") {
        format!("{}/models", normalized)
    } else {
        format!("{}/v1/models", normalized)
    };

    let url = match Url::parse(&endpoint) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid DeepSeek endpoint URL",
                Some(json!({ "message": error.to_string() })),
            );
        }
    };

    let response = client.get(url).bearer_auth(api_key).send().await;

    match response {
        Ok(res) => {
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        let models = match serde_json::from_slice::<serde_json::Value>(&bytes) {
                            Ok(json_value) => json_value
                                .get("data")
                                .and_then(|value| value.as_array())
                                .map(|array| {
                                    array
                                        .iter()
                                        .filter_map(|item| {
                                            item.get("id").and_then(|id| id.as_str())
                                        })
                                        .map(|id| id.to_string())
                                        .collect::<Vec<String>>()
                                })
                                .unwrap_or_default(),
                            Err(error) => {
                                return CommandResponse::error_with_details(
                                    "Failed to parse DeepSeek response",
                                    Some(json!({ "message": error.to_string() })),
                                )
                            }
                        };

                        CommandResponse::data(json!({ "models": models }))
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("DeepSeek request failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read DeepSeek response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "DeepSeek request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

async fn deepseek_send_chat(
    client: &reqwest::Client,
    config: DeepSeekConfig,
    messages: Vec<ChatMessage>,
) -> CommandResponse {
    let api_key = config.api_key.trim();
    if api_key.is_empty() {
        return CommandResponse::error("DeepSeek API key is required");
    }

    let base_url = config
        .base_url
        .as_deref()
        .unwrap_or("https://api.deepseek.com")
        .trim();

    let base_url = if base_url.is_empty() {
        "https://api.deepseek.com"
    } else {
        base_url
    };

    let normalized = base_url.trim_end_matches('/');
    let endpoint = if normalized.ends_with("/chat/completions") {
        normalized.to_string()
    } else if normalized.ends_with("/v1") {
        format!("{}/chat/completions", normalized)
    } else {
        format!("{}/v1/chat/completions", normalized)
    };

    let url = match Url::parse(&endpoint) {
        Ok(url) => url,
        Err(error) => {
            return CommandResponse::error_with_details(
                "Invalid DeepSeek endpoint URL",
                Some(json!({ "message": error.to_string() })),
            );
        }
    };

    let model = config.model.as_deref().unwrap_or("deepseek-chat").trim();

    let model = if model.is_empty() {
        "deepseek-chat"
    } else {
        model
    };

    let request_body = json!({
        "model": model,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 800
    });

    let response = client
        .post(url)
        .bearer_auth(api_key)
        .header("Content-Type", "application/json")
        .json(&request_body)
        .send()
        .await;

    match response {
        Ok(res) => {
            let status = res.status();
            let bytes_result = res.bytes().await;

            match bytes_result {
                Ok(bytes) => {
                    if status.is_success() {
                        match serde_json::from_slice::<serde_json::Value>(&bytes) {
                            Ok(json) => CommandResponse::data(json),
                            Err(error) => CommandResponse::error_with_details(
                                "Failed to parse DeepSeek response",
                                Some(json!({ "message": error.to_string() })),
                            ),
                        }
                    } else {
                        let body = String::from_utf8_lossy(&bytes).into_owned();
                        CommandResponse::error_with_details(
                            format!("DeepSeek request failed: {}", status),
                            Some(json!({
                                "status": status.as_u16(),
                                "body": body
                            })),
                        )
                    }
                }
                Err(error) => CommandResponse::error_with_details(
                    "Failed to read DeepSeek response",
                    Some(json!({ "message": error.to_string() })),
                ),
            }
        }
        Err(error) => CommandResponse::error_with_details(
            "DeepSeek request failed",
            Some(json!({ "message": error.to_string() })),
        ),
    }
}

fn main() {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .expect("Failed to build HTTP client");

    tauri::Builder::default()
        .manage(HttpClient(client))
        .invoke_handler(tauri::generate_handler![
            ai_send_message,
            ai_test_connection,
            ai_list_models,
            app_show_open_dialog,
            app_read_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
