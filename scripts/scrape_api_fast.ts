import { chromium } from "playwright";
import fs from "fs";

interface IPCNode {
  id: string;
  code: string;
  name: string;
  // API 返回的额外字段
  ID?: number;
  IPC?: string;
  ContentCN?: string;
}

async function scrapeFast() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();
  console.log("Navigating to home page to get root nodes...");

  // 重试页面加载
  let rootNodes: IPCNode[] = [];
  for (let i = 0; i < 3; i++) {
    try {
      await page.goto("https://www.cnpatent.com/IPCCPC", {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      // 等待表格出现
      await page.waitForSelector('tr[class*="treegrid-"]', { timeout: 30000 });

      rootNodes = await page.evaluate(() => {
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

      if (rootNodes.length > 0) break;
    } catch (e: any) {
      console.warn(`Attempt ${i + 1} failed to load roots:`, e.message);
    }
  }

  if (rootNodes.length === 0) {
    console.error("Failed to load root nodes. Exiting.");
    await browser.close();
    return;
  }

  console.log(
    `Found ${rootNodes.length} root nodes:`,
    rootNodes.map((n) => n.code),
  );

  // 结果集合
  const allData: IPCNode[] = [...rootNodes];

  // 待处理队列 (只存 ID)
  const queue: string[] = rootNodes.map((n) => n.id);

  // 失败队列
  const failedPids: string[] = [];

  // 并发控制 (极度保守)
  const CONCURRENT_LIMIT = 2;
  let activeRequests = 0;
  let processedCount = 0;

  async function fetchChildren(pid: string, retries = 3): Promise<IPCNode[]> {
    try {
      const response = await context.request.post(
        "https://www.cnpatent.com/IPCCPC/UpdateIPCCPC",
        {
          form: {
            pid: pid,
            year: "2026",
            type: "IPC",
          },
        },
      );

      if (response.status() !== 200) {
        throw new Error(`Status ${response.status()}`);
      }

      const text = await response.text();
      if (!text) return []; // 空响应

      const json = JSON.parse(text);

      // 转换 API 数据格式
      const children: IPCNode[] = json.map((item: any) => ({
        id: item.ID.toString(),
        code: item.IPC,
        name: item.ContentCN,
        // 保留原始字段备用
        ...item,
      }));

      return children;
    } catch (e: any) {
      if (retries > 0) {
        console.warn(
          `Error fetching PID ${pid} (${e.message}). Retrying in 2s... (${retries} left)`,
        );
        await new Promise((r) => setTimeout(r, 2000 + Math.random() * 1000));
        return fetchChildren(pid, retries - 1);
      } else {
        console.error(`Failed to fetch PID ${pid} after retries:`, e);
        failedPids.push(pid);
        return [];
      }
    }
  }

  // 简单的 worker 循环
  async function worker() {
    while (queue.length > 0) {
      const pid = queue.shift();
      if (!pid) break;

      processedCount++;
      if (processedCount % 50 === 0) {
        console.log(
          `Processed ${processedCount} nodes. Queue size: ${queue.length}. Total data: ${allData.length}`,
        );
      }

      // 请求子节点
      const children = await fetchChildren(pid);

      if (children.length > 0) {
        // 将子节点加入结果
        allData.push(...children);
        // 将子节点加入队列，继续深入爬取
        children.forEach((child) => queue.push(child.id));
      }

      // 每次请求后随机等待 500-1000ms
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
    }
  }

  console.log("Starting API scraping...");

  // 启动 workers
  const workers = [];
  for (let i = 0; i < CONCURRENT_LIMIT; i++) {
    workers.push(worker());
  }

  await Promise.all(workers);

  console.log(`Scraping complete. Total entries: ${allData.length}`);

  // 格式化输出为之前的格式
  const finalData = allData
    .map((item) => ({
      code: item.code,
      name: item.name,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  fs.writeFileSync("ipc_2026.json", JSON.stringify(finalData, null, 2));
  console.log("Data saved to ipc_2026.json");

  await browser.close();
}

scrapeFast();
