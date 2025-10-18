# ChatAIBox Desktop Client

This project provides a desktop chat application capable of connecting to multiple AI providers, with built-in support for Azure OpenAI and DeepSeek. The desktop wrapper now uses [Tauri](https://tauri.app/) for its native shell instead of Electron.

## Prerequisites

- Install [Rust](https://www.rust-lang.org/tools/install) with `rustup` (ensure the `wasm32-unknown-unknown` target is available).
- Install Node.js and npm for managing the renderer assets.
- Install the Tauri CLI (`cargo install tauri-cli` or `npm install -D @tauri-apps/cli`).

## Getting Started

1. Install JavaScript dependencies (this also wires in the Tauri CLI if it is managed through npm):

   ```bash
   npm install
   ```

2. Start the application in development mode:

   ```bash
   npm run dev
   ```

   Tauri will boot a native window that serves the static assets from `src/renderer/`.

## Building Native Binaries

Tauri packages the application for each target platform:

```bash
npm run build
```

Artifacts (for example `.msi`, `.dmg`, `.AppImage`) are written to `src-tauri/target/release/bundle/`.

## Project Structure

- `src/renderer/`: Static UI, localization, and styling assets.
- `src/renderer/bridge.js`: Thin bridge exposing the Tauri commands to the renderer (`window.chatAIBox`).
- `src-tauri/`: Rust backend, Tauri configuration, and build metadata.

## Desktop Bridge

The Tauri backend exposes commands for chat completions (`ai_send_message`) and OS dialogs (`app_show_open_dialog`). DeepSeek requests use the public REST endpoint at `https://api.deepseek.com/v1/chat/completions`, while Azure requests continue to target the configured deployment URL. The renderer calls these through `window.chatAIBox`, so the UI code remains compatible with the previous Electron preload contract.

## License

MIT
