import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";

interface IPCItem {
  code: string;
  name: string;
}

// 确保输出目录存在
const outputDir = path.resolve("output_excel");
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

// 读取 JSON 数据
const jsonPath = path.resolve("ipc_2026.json");
if (!fs.existsSync(jsonPath)) {
  console.error(
    "Error: ipc_2026.json file not found. Please run the scraper first.",
  );
  process.exit(1);
}

const rawData = fs.readFileSync(jsonPath, "utf-8");
const data: IPCItem[] = JSON.parse(rawData);

console.log(`Loaded ${data.length} entries.`);

// 分组数据
const groups: Record<string, IPCItem[]> = {};
const validSections = ["A", "B", "C", "D", "E", "F", "G", "H"];

data.forEach((item) => {
  const section = item.code.charAt(0).toUpperCase();
  if (validSections.includes(section)) {
    if (!groups[section]) {
      groups[section] = [];
    }
    groups[section].push(item);
  } else {
    console.warn(`Warning: Found item with invalid section code: ${item.code}`);
  }
});

// 生成 Excel 文件
Object.keys(groups).forEach((section) => {
  const sectionData = groups[section];

  // 转换数据格式为 SheetJS 友好的格式
  // 标题行：['IPC号', '描述']
  const wsData = [
    ["IPC号", "描述"],
    ...sectionData.map((item) => [item.code, item.name]),
  ];

  // 创建工作表
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // 设置列宽
  ws["!cols"] = [
    { wch: 15 }, // IPC号 列宽
    { wch: 100 }, // 描述 列宽
  ];

  // 创建工作簿
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `IPC-${section}部`);

  // 写入文件
  const fileName = `中文-${section}部.xlsx`;
  const filePath = path.join(outputDir, fileName);
  XLSX.writeFile(wb, filePath);

  console.log(`Generated: ${fileName} (${sectionData.length} entries)`);
});

console.log('All Excel files generated in "output_excel" directory.');
