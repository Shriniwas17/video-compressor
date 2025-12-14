import express from "express";
import multer from "multer";
import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import cors from "cors";
import { fileURLToPath } from "url";
import { dirname } from "path";


const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 5000;

app.use(cors());


["uploads", "processed"].forEach(folder => {
  if (!fs.existsSync(folder)) fs.mkdirSync(folder);
});

app.use("/uploads", express.static("uploads"));
app.use("/processed", express.static("processed"));


const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 1024 * 1024 * 1024 } });


app.post("/upload", upload.single("video"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  const input = req.file.path;
  const outputFilename = `${Date.now()}-compressed.mp4`;
  const outputPath = path.join("processed", outputFilename);
  const host = `http://localhost:${PORT}`;

  console.log("=== New upload ===", req.file.filename, `(${(req.file.size/1024/1024).toFixed(2)} MB)`);

  ffmpeg(input)
    .videoCodec("libx264")
    .audioCodec("aac")
    .size("?x480")
    .outputOptions(["-crf 28", "-preset fast"])
    .on("start", cmd => console.log("FFmpeg command:", cmd))
    .on("progress", progress => {
      if (progress.percent) process.stdout.write(`Compressing: ${progress.percent.toFixed(1)}% \r`);
    })
    .on("end", () => {
      console.log(`\nCompression finished: ${outputFilename}\n`);
      res.json({
        message: "Upload & compression successful",
        original: `${host}/uploads/${req.file.filename}`,
        compressed: `${host}/processed/${outputFilename}`
      });
    })
    .on("error", err => {
      console.error("\nCompression error:", err);
      res.status(500).json({ error: err.message });
    })
    .save(outputPath);
});


const frontendPath = path.join(__dirname, "../frontend");
app.use(express.static(frontendPath));
app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});


app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
