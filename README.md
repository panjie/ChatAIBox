# ChatAIBox Desktop Client

This project provides a desktop chat application that can connect to multiple AI providers, with initial support for Azure OpenAI services.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the application in development mode:
   ```bash
   npm run dev
   ```

## Building Windows Binaries

The project uses [`electron-builder`](https://www.electron.build/) to package binaries.

1. Ensure you have installed the optional dependencies, including Electron and electron-builder. If your environment blocks direct downloads, configure the [`ELECTRON_MIRROR`](https://www.electron.build/configuration/configuration#downloadoptions) or [`ELECTRON_BUILDER_BINARIES_MIRROR`](https://www.electron.build/configuration/configuration#build) environment variables, or download the packages manually before running the build.

2. Generate a distributable Windows installer:
   ```bash
   npm run build:win
   ```
   The output will be written to the `dist/` directory (for example, `ChatAIBox Setup x.y.z.exe`).

3. (Optional) Produce an unpacked directory for inspection:
   ```bash
   npm run package
   ```
   This writes the unpacked app contents into `dist/` without creating an installer.

## Project Structure

- `src/main/`: Electron main process, preload script, and service connectors.
- `src/renderer/`: Renderer process UI, localization, and styling assets.

## License

MIT
