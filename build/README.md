ChatAIBox 构建环境脚本

文件：`build/setup.ps1`

用途：在 Windows 上快速检查/准备构建依赖（Node.js、npm、Rust、Tauri CLI 等），并安装 npm 依赖。

使用方法：

- 右键脚本选择“使用 PowerShell 运行”，或在仓库根目录执行：
  `pwsh -File build/setup.ps1`

可选参数：

- `-SkipNpmInstall` 跳过 `npm install`

完成后：

- 开发运行：`npm run dev`
- 生产构建：`npm run build`
- 构建产物：`src-tauri/target/release/bundle/`

