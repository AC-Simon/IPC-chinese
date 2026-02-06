# IPC-Chinese

这是一个用于爬取和展示国际专利分类（IPC 2026）数据的 Next.js 项目。

## 功能

- **多模式爬虫**：
  - `scrape_stream.ts`: **(推荐)** 支持断点续传的流式爬虫，实时保存 JSON，防止中断丢失数据。
  - `scrape_api_fast.ts`: 高并发 API 模式，速度快但容易被风控。
  - `scrape_ipc.ts`: 传统递归爬虫（旧版）。
- **数据处理**：
  - 自动去重和树形结构展开。
  - `json_to_excel.ts`: 将爬取的 JSON 数据按 A-H 部自动拆分并转换为 Excel 文件。
- **Web 展示**：
  - 简单的 Next.js 页面展示爬取结果。

## 快速开始

### 1. 安装依赖

```bash
npm install
npx playwright install
```

### 2. 运行爬虫 (推荐 Stream 模式)

该模式每 10 秒自动保存一次 `ipc_2026.json`，如果中断，重新运行即可自动续传。

```bash
npx tsx scripts/scrape_stream.ts
```

运行完成后，根目录会生成 `ipc_2026.json`。

### 3. 导出 Excel

数据爬取完成后，运行以下脚本生成 Excel 文件（按 A-H 部拆分）：

```bash
npx tsx scripts/json_to_excel.ts
```

输出文件将保存在 `output_excel/` 目录下。

### 4. 查看 Web 结果 (可选)

启动 Next.js 开发服务器以网页形式查看数据：

```bash
npm run dev
```

访问 `http://localhost:3000` 查看。

## 项目结构

```
IPC-chinese/
├── app/                  # Next.js 页面代码
├── scripts/              # 核心脚本目录
│   ├── scrape_stream.ts  # [核心] 流式断点续传爬虫
│   ├── scrape_api_fast.ts# 快速 API 爬虫
│   ├── json_to_excel.ts  # JSON 转 Excel 工具
│   ├── scrape_ipc.ts     # 旧版爬虫
│   └── ...
├── ipc_2026.json         # 爬取结果 (自动生成)
├── output_excel/         # Excel 输出目录 (自动生成)
└── package.json
```

## 开发规范

- **代码格式化**：
  ```bash
  npm run format
  ```
