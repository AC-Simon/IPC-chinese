(() => {
  function extract() {
    const rows = Array.from(
      document.querySelectorAll('tr[class*="treegrid-"]'),
    );
    return rows
      .map((row) => {
        const cells = row.querySelectorAll("td");
        if (cells.length < 4) return null;

        const code = cells[1].innerText.trim();
        let desc = cells[3].textContent || "";

        desc = desc.replace(/展开$/, "").trim();
        desc = desc.replace(/\s+/g, " ");

        return {
          code,
          name: desc,
        };
      })
      .filter((item) => item !== null && item.code !== "");
  }
  return extract();
})();
