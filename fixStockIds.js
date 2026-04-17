const XlsxPopulate = require("xlsx-populate");
const path = require("path");

const filePath = path.join(__dirname, "data", "database.xlsx");

async function fixStockIds() {
  const workbook = await XlsxPopulate.fromFileAsync(filePath);
  const sheet = workbook.sheet("Stock Data");

  let counter = 1;

  for (let row = 2; row <= 1000; row++) {
    const stockId = sheet.cell(`A${row}`).value();
    const plate = sheet.cell(`D${row}`).value();
    const model = sheet.cell(`E${row}`).value();

    // ✅ skip completely empty rows
    if (!plate && !model) continue;

    // ✅ if missing Stock ID → generate one
    if (!stockId || stockId.toString().trim() === "") {
      const newId = `CAR-OLD-${String(counter).padStart(3, "0")}`;

      sheet.cell(`A${row}`).value(newId);

      console.log(`✅ Row ${row} → ${newId}`);

      counter++;
    }
  }

  await workbook.toFileAsync(filePath);

  console.log("🎉 DONE — All rows processed");
}

fixStockIds();
