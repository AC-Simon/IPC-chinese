import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";

// 类型定义
interface IPCNode {
  id: string;
  code: string;
  name: string;
  // API 返回的额外字段
  ID?: number;
  IPC?: string;
  ContentCN?: string;
}

// 配置
const CONCURRENT_LIMIT = 4; // 并发数
const SAVE_INTERVAL_MS = 10000; // 每 10 秒保存一次
const MIN_DELAY = 200; // 最小请求间隔 (ms)
const MAX_DELAY = 500; // 最大请求间隔 (ms)
const OUTPUT_JSON = "ipc_2026.json";
const OUTPUT_EXCEL_DIR = "output_excel";

// 确保输出目录存在
if (!fs.existsSync(OUTPUT_EXCEL_DIR)) {
  fs.mkdirSync(OUTPUT_EXCEL_DIR);
}

async function scrapeStream() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();

  // 状态管理
  let allData: IPCNode[] = [];
  const processedPids = new Set<string>(); // 已处理的父节点ID
  const knownCodes = new Set<string>(); // 已知的 IPC Code (去重用)
  const queue: string[] = []; // 待处理队列
  const failedPids: string[] = []; // 失败队列

  let processedCount = 0;
  let lastSaveTime = Date.now();
  let isSaving = false;

  // 尝试加载已有数据进行续传
  if (fs.existsSync(OUTPUT_JSON)) {
    try {
      const existingData = JSON.parse(fs.readFileSync(OUTPUT_JSON, "utf-8"));
      if (Array.isArray(existingData) && existingData.length > 0) {
        console.log(
          `Loaded ${existingData.length} items from existing JSON. Resuming...`,
        );
        existingData.forEach((item: any) => {
          if (item.code && item.id) {
            knownCodes.add(item.code);
            allData.push(item);
            // 将已有节点加入队列，检查其是否有未爬取的子节点
            queue.push(item.id);
          }
        });
      }
    } catch (e) {
      console.warn("Failed to load existing JSON, starting fresh:", e);
    }
  }

  // 1. 获取根节点
  if (queue.length === 0) {
    console.log("Fetching root nodes...");
    try {
      await page.goto("https://www.cnpatent.com/IPCCPC", {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      await page.waitForSelector('tr[class*="treegrid-"]', { timeout: 30000 });

      const rootNodes: IPCNode[] = await page.evaluate(() => {
        const rows = Array.from(
          document.querySelectorAll('tr[class*="treegrid-"]'),
        );
        return rows
          .map((row) => {
            const match = row.className.match(/treegrid-(\d+)/);
            const id = match ? match[1] : "";
            const cells = row.querySelectorAll("td");
            const code = cells[1]?.innerText.trim();
            let name = cells[3]?.innerText || "";
            name = name
              .replace(/\.\.\.展开/g, "")
              .replace(/展开$/g, "")
              .trim();
            return { id, code, name };
          })
          .filter((n) => n.id && n.code);
      });

      if (rootNodes.length === 0) throw new Error("No root nodes found");

      // 初始化数据
      rootNodes.forEach((node) => {
        if (!knownCodes.has(node.code)) {
          knownCodes.add(node.code);
          allData.push(node);
          queue.push(node.id);
        }
      });

      console.log(
        `Found ${rootNodes.length} root nodes. Starting stream scraping...`,
      );
    } catch (e) {
      console.error("Failed to init root nodes:", e);
      await browser.close();
      return;
    }
  } // End if (queue.length === 0)

  // 保存数据的函数
  async function saveData() {
    if (isSaving) return;
    isSaving = true;
    const startTime = Date.now();

    try {
      // 1. 保存 JSON
      // 按 code 排序
      const sortedData = [...allData].sort((a, b) =>
        a.code.localeCompare(b.code),
      );
      // 保留 id 以便断点续传
      const cleanData = sortedData.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
      }));
      fs.writeFileSync(OUTPUT_JSON, JSON.stringify(cleanData, null, 2));

      // 2. 保存 Excel (分部)
      const groups: Record<string, any[]> = {};
      const validSections = ["A", "B", "C", "D", "E", "F", "G", "H"];

      sortedData.forEach((item) => {
        const section = item.code.charAt(0).toUpperCase();
        if (validSections.includes(section)) {
          if (!groups[section]) groups[section] = [];
          groups[section].push([item.code, item.name]);
        }
      });

      for (const section of Object.keys(groups)) {
        const wsData = [["IPC号", "描述"], ...groups[section]];
        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws["!cols"] = [{ wch: 15 }, { wch: 100 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, `IPC-${section}部`);
        XLSX.writeFile(
          wb,
          path.join(OUTPUT_EXCEL_DIR, `中文-${section}部.xlsx`),
        );
      }

      const duration = Date.now() - startTime;
      console.log(
        `[AutoSave] Saved ${allData.length} items to JSON and Excel (${duration}ms).`,
      );
      lastSaveTime = Date.now();
    } catch (e) {
      console.error("[AutoSave] Error:", e);
    } finally {
      isSaving = false;
    }
  }

  // 获取子节点的函数
  async function fetchChildren(pid: string, retries = 3): Promise<IPCNode[]> {
    try {
      const response = await context.request.post(
        "https://www.cnpatent.com/IPCCPC/UpdateIPCCPC",
        {
          form: { pid, year: "2026", type: "IPC" },
        },
      );

      if (response.status() !== 200)
        throw new Error(`Status ${response.status()}`);

      const text = await response.text();
      if (!text) return [];

      const json = JSON.parse(text);
      return json.map((item: any) => ({
        id: item.ID.toString(),
        code: item.IPC,
        name: item.ContentCN,
        ...item,
      }));
    } catch (e: any) {
      if (retries > 0) {
        await new Promise((r) => setTimeout(r, 2000 + Math.random() * 1000));
        return fetchChildren(pid, retries - 1);
      }
      console.error(`Failed PID ${pid}: ${e.message}`);
      failedPids.push(pid);
      return [];
    }
  }

  // Worker 循环
  async function worker() {
    while (queue.length > 0) {
      const pid = queue.shift();
      if (!pid) break;

      // 如果已经处理过（防止循环，虽然树结构一般无循环）
      if (processedPids.has(pid)) continue;
      processedPids.add(pid);

      processedCount++;

      const children = await fetchChildren(pid);

      if (children.length > 0) {
        let newCount = 0;
        children.forEach((child) => {
          if (!knownCodes.has(child.code)) {
            knownCodes.add(child.code);
            allData.push(child);
            queue.push(child.id);
            newCount++;
          }
        });
      }

      // 检查是否需要保存
      if (Date.now() - lastSaveTime > SAVE_INTERVAL_MS) {
        saveData(); // 不等待保存完成，以免阻塞爬取（虽然 Node 是单线程，但文件IO可以是异步的，这里为了简单用 sync write，会短暂阻塞）
        // 实际上上面的 saveData 是同步写入文件，会阻塞 event loop。
        // 为了不影响爬虫请求，可以考虑让它异步。但 xlsx writeFile 是同步的。
        // 鉴于保存频率不高，短暂阻塞是可以接受的。
      }

      // 随机延迟
      const delay = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY);
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  // 启动 Workers
  console.log(`Starting ${CONCURRENT_LIMIT} workers...`);
  const workers = [];
  for (let i = 0; i < CONCURRENT_LIMIT; i++) {
    workers.push(worker());
  }

  // 定期打印进度
  const progressInterval = setInterval(() => {
    console.log(
      `Progress: Processed ${processedCount} nodes. Queue: ${queue.length}. Collected Data: ${allData.length}`,
    );
  }, 5000);

  await Promise.all(workers);
  clearInterval(progressInterval);

  console.log("Scraping finished. Performing final save...");
  await saveData();
  console.log("Done.");

  await browser.close();
}

scrapeStream();
