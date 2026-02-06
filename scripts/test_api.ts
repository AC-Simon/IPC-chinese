import { chromium } from "playwright";

async function testApi() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });

  // 先访问主页以获取 Cookie 和 Session
  const page = await context.newPage();
  console.log("Navigating to home page...");
  await page.goto("https://www.cnpatent.com/IPCCPC");

  // 模拟 API 请求
  // 假设 pid=1 是根节点下的某个节点，或者我们从 pid=0 开始？
  // 之前的日志显示 pid=1。
  // 让我们尝试几个 PID。

  console.log("Sending API request for PID=0...");
  const response = await context.request.post(
    "https://www.cnpatent.com/IPCCPC/UpdateIPCCPC",
    {
      form: {
        pid: "0",
        year: "2026",
        type: "IPC",
      },
    },
  );

  console.log(`Status: ${response.status()}`);
  const text = await response.text();
  console.log("Response body:", text);

  await browser.close();
}

testApi();
