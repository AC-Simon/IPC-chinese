import { chromium } from "playwright";
import fs from "fs";
import path from "path";

async function inspect() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    console.log("Navigating to https://www.cnpatent.com/IPCCPC...");
    await page.goto("https://www.cnpatent.com/IPCCPC", {
      waitUntil: "networkidle",
    });

    // 等待可能的数据加载
    await page.waitForTimeout(5000);

    // 截图
    await page.screenshot({ path: "scripts/page_preview.png" });
    console.log("Screenshot saved to scripts/page_preview.png");

    // 获取页面内容
    const content = await page.content();
    fs.writeFileSync("scripts/page_content.html", content);
    console.log("HTML content saved to scripts/page_content.html");

    // 尝试查找特定的元素
    // 假设 A部 是 "A部——人类生活必需"
    const element = await page.locator("text=A部").first();
    if ((await element.count()) > 0) {
      console.log('Found "A部" element.');
      const html = await element.evaluate((el) => el.outerHTML);
      console.log("Element HTML:", html);

      // 获取父级结构
      const parentHtml = await element.evaluate(
        (el) => el.parentElement?.parentElement?.outerHTML,
      );
      console.log("Grandparent HTML:", parentHtml);
    } else {
      console.log('Could not find "A部" element by text.');

      // 尝试打印所有的 table 或 div grid
      const tables = await page.locator("table").count();
      console.log(`Found ${tables} tables.`);
    }
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await browser.close();
  }
}

inspect();
