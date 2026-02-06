import fs from "fs";
import path from "path";

interface IPCItem {
  code: string;
  name: string;
}

export default function Home() {
  const filePath = path.join(process.cwd(), "ipc_2026.json");
  let data: IPCItem[] = [];
  try {
    if (fs.existsSync(filePath)) {
      const fileContent = fs.readFileSync(filePath, "utf-8");
      data = JSON.parse(fileContent);
    }
  } catch (e) {
    console.error("Error reading data:", e);
  }

  return (
    <div className="p-8 font-sans">
      <h1 className="text-2xl font-bold mb-6">IPC 2026 国际专利分类</h1>
      <div className="mb-4 text-gray-600">
        共获取到 {data.length} 条分类数据。
      </div>
      {data.length === 0 ? (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded text-yellow-800">
          暂无数据。请运行爬虫脚本获取数据：
          <code className="block mt-2 bg-yellow-100 p-2 rounded">
            npx tsx scripts/scrape_ipc.ts
          </code>
        </div>
      ) : (
        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full bg-white text-sm text-left">
            <thead className="bg-gray-100 text-gray-700 uppercase font-medium">
              <tr>
                <th className="py-3 px-6 border-b w-32">分类号</th>
                <th className="py-3 px-6 border-b">类名</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {data.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3 px-6 font-mono font-medium text-blue-600 whitespace-nowrap align-top">
                    {item.code}
                  </td>
                  <td className="py-3 px-6 text-gray-800 whitespace-pre-wrap">
                    {item.name}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
