const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const app = express();

// Multer setup for file uploads
const multer = require("multer");

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const stockId = req.query.stockId;
    const type = req.query.type || "Photos";

    console.log("UPLOAD DEST:", stockId, type);

    if (!stockId) {
      return cb(new Error("Missing stockId"), null);
    }

    const dir = path.join(__dirname, "Cars", stockId, type);

    fs.mkdirSync(dir, { recursive: true });

    cb(null, dir);
  },

  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);

    cb(null, Date.now() + "-" + name + ext);
  },
});

const upload = multer({ storage });

app.post("/api/upload", upload.array("files"), (req, res) => {
  res.json({ success: true });
});

///////////////

app.post("/api/upload", upload.single("file"), (req, res) => {
  console.log("📁 File uploaded:", req.file.path);
  res.json({ success: true });
});

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

///////////
// app.use("/Cars", express.static(path.join(__dirname, "Cars")));
app.use(
  "/Cars",
  express.static(path.join(__dirname, "Cars"), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".pdf")) {
        res.setHeader("Content-Type", "application/pdf");
      }
    },
  }),
);

///////////////
app.use(express.static(__dirname));

const PORT = 3000;

// 📄 Path to Excel file
const filePath = path.join(__dirname, "data", "database.xlsx");
console.log("Using Excel file at:", filePath);
const sheetName = "Stock Data";

// ════════════════════════════════════════════
// GET STOCK (READ FROM EXCEL)
// ════════════════════════════════════════════
app.get("/api/stock", (req, res) => {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[sheetName];

    // force clean headers
    const raw = XLSX.utils.sheet_to_json(sheet, { defval: "" });

    const data = raw.map((row) => ({
      "Stock ID": row["Stock ID"] || row["StockID"] || "",
      "Plate Number": row["Plate Number"],
      "Make & Model": row["Make & Model"],
      "Investor/SA": row["Investor/SA"],
      Source: row["Source"],
      Price: row["Price"],
      "Reconditioning costs": row["Reconditioning costs"],
      "Total Cost": row["Total Cost"],
      Status: row["Status"] || row[" Status"] || "",
      // Status: row["Status"],
    }));

    res.json(data);
  } catch (err) {
    console.error("GET /api/stock error:", err);
    res.status(500).json({ error: err.message });
  }
});
// ════════════════════════════════════════════
// edit stock (READ FROM EXCEL)

app.post("/api/updateVehicle", async (req, res) => {
  try {
    const updated = req.body;
    // 🔥 NORMALIZE NUMBERS
    const price = Number(updated["Price"] || 0);
    const recon = Number(updated["Reconditioning costs"] || 0);
    const sale = Number(updated["Sale Price"] || 0);

    // 🔥 CALCULATE
    const totalCost = price + recon;
    const profit = sale - totalCost;

    // temporary fixed split (we’ll improve later)
    // const sharePct = 0.5;
    // const investorShare = profit * sharePct;

    // 🔥 WRITE BACK
    updated["Total Cost"] = totalCost;
    updated["Profit"] = profit;

    const workbook = await XlsxPopulate.fromFileAsync(filePath);
    const sheet = workbook.sheet("Stock Data");

    let row = 2;
    let found = false;

    // scan up to 2000 rows (safe upper bound)
    while (row < 2000) {
      const cellValue = sheet.cell(`A${row}`).value();

      if (cellValue) {
        const cleanCell = cellValue.toString().trim();
        const cleanTarget = updated["Stock ID"].toString().trim();

        console.log("Checking row:", row, "|", cleanCell);

        if (cleanCell === cleanTarget) {
          console.log("✅ MATCH FOUND at row:", row);

          sheet.cell(`D${row}`).value(updated["Plate Number"]);
          sheet.cell(`E${row}`).value(updated["Make & Model"]);
          sheet.cell(`F${row}`).value(updated["Investor/SA"] || "");
          sheet.cell(`G${row}`).value(updated["Source"] || "");

          sheet.cell(`I${row}`).value(updated["Price"]);
          sheet.cell(`J${row}`).value(updated["Reconditioning costs"]);

          // 🔥 CALCULATED
          sheet.cell(`K${row}`).value(updated["Total Cost"]);
          sheet.cell(`M${row}`).value(updated["Profit"]);

          sheet.cell(`N${row}`).value(updated["Status"] || "");
          found = true;
          break;
        }
      }

      row++;
    }

    if (!found) {
      console.log("❌ NO MATCH FOUND for:", updated["Stock ID"]);
    }

    await workbook.toFileAsync(filePath);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// DELETE MEDIA (PHOTOS, DOCS...) FOR A STOCK ID
// ════════════════════════════════════════════

app.delete("/api/media", (req, res) => {
  try {
    const { stockId, type, filename } = req.query;

    if (!stockId || !type || !filename) {
      return res.status(400).json({ error: "Missing params" });
    }

    const filePath = path.join(__dirname, "Cars", stockId, type, filename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log("🗑 Deleted:", filePath);
    }

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE ERROR:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// GET MEDIA FILES (PHOTOS, DOCS...) FOR A STOCK ID
// ════════════════════════════════════════════

app.get("/api/media/:stockId/:type", (req, res) => {
  const { stockId, type } = req.params;

  const folderPath = path.join(__dirname, "Cars", stockId, type);

  if (!fs.existsSync(folderPath)) {
    return res.json([]);
  }

  const files = fs.readdirSync(folderPath);

  res.json(files);
});

// ════════════════════════════════════════════
// POST STOCK (SAVE + CREATE FOLDERS)
// ════════════════════════════════════════════
// ════════════════════════════════════════════
// POST STOCK (SAVE + CREATE FOLDERS)
// ════════════════════════════════════════════
const XlsxPopulate = require("xlsx-populate");

app.post("/api/stock", async (req, res) => {
  try {
    const newCar = req.body;

    console.log("📥 Received:", newCar);

    // 🔥 SAFE STOCK ID
    const stockId = newCar["Stock ID"] || newCar.stock_id;

    // ════════════════════════════════════════
    // 📁 CREATE CAR FOLDER STRUCTURE
    // ════════════════════════════════════════
    const carBasePath = path.join(__dirname, "Cars", stockId);

    const carFolders = [
      "Photos",
      "Documents",
      "ServiceHistory",
      "MOT",
      "Purchase",
      "Sale",
      "Delivery",
      "Collection",
    ];

    fs.mkdirSync(carBasePath, { recursive: true });

    carFolders.forEach((folder) => {
      fs.mkdirSync(path.join(carBasePath, folder), { recursive: true });
    });

    console.log("📁 Car folder structure created:", stockId);

    // ════════════════════════════════════════
    // 📁 CREATE INVESTOR STRUCTURE
    // ════════════════════════════════════════
    const investor = newCar["Investor/SA"] || "Unknown";
    const safeInvestor = investor.replace(/[^\w\s]/gi, "").trim();

    const investorBase = path.join(__dirname, "Investors", safeInvestor);

    ["Cars", "Documents"].forEach((folder) => {
      fs.mkdirSync(path.join(investorBase, folder), { recursive: true });
    });

    const investorCarPath = path.join(investorBase, "Cars", stockId);
    fs.mkdirSync(investorCarPath, { recursive: true });

    console.log("📁 Investor structure created:", safeInvestor);

    // ════════════════════════════════════════
    // 🚫 Prevent writing while Excel is open
    // ════════════════════════════════════════
    const lockFile = path.join(
      path.dirname(filePath),
      "~$" + path.basename(filePath),
    );

    if (fs.existsSync(lockFile)) {
      throw new Error("Close Excel before adding car.");
    }

    // ════════════════════════════════════════
    // 📄 LOAD WORKBOOK
    // ════════════════════════════════════════
    const workbook = await XlsxPopulate.fromFileAsync(filePath);
    const sheet = workbook.sheet("Stock Data");

    // ════════════════════════════════════════
    // 🔍 FIND NEXT ROW
    // ════════════════════════════════════════
    let row = 2;
    let emptyCount = 0;

    while (emptyCount < 5) {
      const valA = sheet.cell(`A${row}`).value();
      const valD = sheet.cell(`D${row}`).value();
      const valE = sheet.cell(`E${row}`).value();

      if (!valA && !valD && !valE) {
        emptyCount++;
      } else {
        emptyCount = 0;
      }

      row++;
    }

    const nextRow = row - emptyCount;

    console.log("🧾 Writing to row:", nextRow);

    // ════════════════════════════════════════
    // ✍️ WRITE TO EXCEL
    // ════════════════════════════════════════
    sheet.cell(`A${nextRow}`).value(stockId);
    sheet.cell(`B${nextRow}`).value("");
    sheet.cell(`C${nextRow}`).value(new Date().toISOString().split("T")[0]);

    sheet.cell(`D${nextRow}`).value(newCar["Plate Number"]);
    sheet.cell(`E${nextRow}`).value(newCar["Make & Model"]);
    sheet.cell(`F${nextRow}`).value(newCar["Investor/SA"] || "");
    sheet.cell(`G${nextRow}`).value(newCar["Source"] || "");
    sheet.cell(`H${nextRow}`).value("");

    sheet.cell(`I${nextRow}`).value(newCar["Price"]);
    sheet.cell(`J${nextRow}`).value(newCar["Reconditioning costs"]);
    sheet.cell(`K${nextRow}`).value(newCar["Total Cost"]);

    sheet.cell(`L${nextRow}`).value(newCar["Sale Price"] || "");
    sheet.cell(`M${nextRow}`).value(newCar["Profit"] || "");

    sheet.cell(`N${nextRow}`).value(newCar["Status"] || "");

    // ════════════════════════════════════════
    // 💾 SAVE
    // ════════════════════════════════════════
    await workbook.toFileAsync(filePath);

    console.log("✅ Car added successfully");

    res.json({ success: true });
  } catch (err) {
    console.error("❌ ERROR:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// DELETE VEHICLE (DELETE ROW + FOLDER)
// ════════════════════════════════════════════

app.post("/api/deleteVehicle", async (req, res) => {
  try {
    const { "Stock ID": stockId } = req.body;

    console.log("🗑 Deleting:", stockId);

    const workbook = await XlsxPopulate.fromFileAsync(filePath);
    const sheet = workbook.sheet("Stock Data");

    let row = 2;
    let foundRow = null;

    // 🔍 Find row
    while (row < 2000) {
      const cellValue = sheet.cell(`A${row}`).value();

      if (cellValue) {
        const cleanCell = cellValue.toString().trim();
        const cleanTarget = stockId.toString().trim();

        if (cleanCell === cleanTarget) {
          foundRow = row;
          console.log("✅ FOUND ROW:", row);
          break;
        }
      }

      row++;
    }

    if (!foundRow) {
      console.log("❌ NOT FOUND:", stockId);
      return res.json({ success: false });
    }

    // 🔄 SHIFT ROWS UP (manual delete)
    let currentRow = foundRow;

    while (true) {
      const nextRow = currentRow + 1;

      const nextVal = sheet.cell(`A${nextRow}`).value();

      // stop if next row is empty
      if (!nextVal) break;

      for (let col = 1; col <= 14; col++) {
        const colLetter = String.fromCharCode(64 + col);

        sheet
          .cell(`${colLetter}${currentRow}`)
          .value(sheet.cell(`${colLetter}${nextRow}`).value());
      }

      currentRow++;
    }

    // 🧹 CLEAR LAST ROW
    for (let col = 1; col <= 14; col++) {
      const colLetter = String.fromCharCode(64 + col);
      sheet.cell(`${colLetter}${currentRow}`).value("");
    }

    // 💾 Save
    await workbook.toFileAsync(filePath);

    // 📁 OPTIONAL: delete folder
    const carPath = path.join(__dirname, "Cars", stockId);
    if (fs.existsSync(carPath)) {
      fs.rmSync(carPath, { recursive: true, force: true });
      console.log("📁 Folder deleted:", carPath);
    }

    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE ERROR:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// GET DOCUMENT (PDF OR IMAGE) FOR A STOCK ID
// ════════════════════════════════════════════
app.get("/api/open-document", (req, res) => {
  try {
    const { stockId, filename } = req.query;

    const filePath = path.join(
      __dirname,
      "Cars",
      stockId,
      "Documents",
      filename,
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).send("File not found");
    }

    const stat = fs.statSync(filePath);

    res.setHeader("Content-Length", stat.size);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (err) {
    console.error("OPEN DOC ERROR:", err);
    res.status(500).send("Error opening file");
  }
});

// ════════════════════════════════════════════
// Get Investors List
// ════════════════════════════════════════════
app.get("/api/investors", (req, res) => {
  try {
    const base = path.join(__dirname, "Investors");

    if (!fs.existsSync(base)) return res.json([]);

    const investors = fs.readdirSync(base);

    res.json(investors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// Get Investors Cars
// ════════════════════════════════════════════
app.get("/api/investor-cars/:name", (req, res) => {
  try {
    const investor = req.params.name;

    const carsPath = path.join(__dirname, "Investors", investor, "Cars");

    if (!fs.existsSync(carsPath)) return res.json([]);

    const cars = fs.readdirSync(carsPath);

    res.json(cars);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════
// START SERVER
// ════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`🚀 Running on http://localhost:${PORT}`);
});
