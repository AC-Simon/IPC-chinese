(async () => {
  async function expandAll() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let pass = 0;
    while (true) {
      pass++;
      const buttons = Array.from(
        document.querySelectorAll("span.glyphicon-plus"),
      );
      if (buttons.length === 0) {
        console.log("No more buttons to expand.");
        break;
      }

      // 限制层级，避免爬取时间过长导致演示失败
      // 用户可以移除此限制以获取完整数据
      // if (pass > 3) {
      //     console.log('Reached max pass limit (3) for demo purposes.');
      //     break;
      // }

      console.log("Pass " + pass + ": Found " + buttons.length + " buttons.");

      // 极度保守模式：串行点击，每个点击之间有随机延迟
      // 这可以最大程度模拟人类操作，避免服务器过载或触发反爬
      const BATCH_SIZE = 1;
      for (let i = 0; i < buttons.length; i += BATCH_SIZE) {
        const batch = buttons.slice(i, i + BATCH_SIZE);
        for (const btn of batch) {
          btn.click();
        }
        // 随机等待 200ms 到 500ms
        // 如果依然报错，可以调大这个值，例如 500-1500
        const randomDelay = 200 + Math.random() * 300;
        await sleep(randomDelay);
      }

      // 增加每轮的等待时间
      await sleep(5000);
    }
  }
  return expandAll();
})();
