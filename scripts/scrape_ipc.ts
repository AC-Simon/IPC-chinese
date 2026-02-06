import { chromium } from "playwright";
import fs from "fs";
import path from "path";

async function scrapeIPC() {
  const browser = await chromium.launch({ headless: true });
  // 设置 User-Agent 伪装成真实浏览器
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();

  // 设置超时时间长一点，因为爬取过程可能很长
  page.setDefaultTimeout(600000); // 10 minutes

  try {
    console.log("Navigating to https://www.cnpatent.com/IPCCPC...");

    // 监听浏览器控制台输出
    page.on("console", (msg) => {
      // 过滤掉不重要的 CSS 警告
      if (msg.type() === "warning" && msg.text().includes("property")) return;
      console.log("PAGE LOG:", msg.text());
    });

    // 监听网络请求错误，帮助定位 404 原因
    page.on("response", (response) => {
      if (response.status() === 404) {
        console.log(`[404 Not Found] URL: ${response.url()}`);
      }
      // 监听可能的 API 响应
      if (
        response.url().includes("Tree") ||
        response.url().includes("Data") ||
        response.status() === 500
      ) {
        console.log(`[Response ${response.status()}] ${response.url()}`);
      }
    });

    // 监听发出的请求，看看点击到底触发了什么
    page.on("request", (request) => {
      if (
        !request.url().includes(".js") &&
        !request.url().includes(".css") &&
        !request.url().includes(".png")
      ) {
        console.log(`[Request] ${request.method()} ${request.url()}`);
        if (request.method() === "POST") {
          console.log(`   Data: ${request.postData()}`);
        }
      }
    });

    await page.goto("https://www.cnpatent.com/IPCCPC", {
      waitUntil: "networkidle",
    });

    console.log("Page loaded. Starting to expand all nodes...");

    // 读取并执行展开脚本
    const expandScript = fs.readFileSync(
      path.resolve("scripts/browser_script.js"),
      "utf-8",
    );
    await page.evaluate(expandScript);

    console.log("Expansion complete. Extracting data...");

    // 等待最后的渲染稳定
    await page.waitForTimeout(2000);

    // 读取并执行提取脚本
    const extractScript = fs.readFileSync(
      path.resolve("scripts/extract_script.js"),
      "utf-8",
    );
    const data: any = await page.evaluate(extractScript);

    console.log(`Extracted ${data.length} entries.`);

    // 保存数据
    fs.writeFileSync("ipc_2026.json", JSON.stringify(data, null, 2));
    console.log("Data saved to ipc_2026.json");
  } catch (error) {
    console.error("Error during scraping:", error);
  } finally {
    await browser.close();
  }
}

scrapeIPC();
