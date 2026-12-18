const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".webp": "image/webp"
};

function getEntryFile() {
  const indexFile = path.join(ROOT_DIR, "index.html");
  if (fs.existsSync(indexFile)) return indexFile;
  return path.join(ROOT_DIR, "dot_player.html");
}

const server = http.createServer((req, res) => {
  try {
    const cleanUrl = (req.url || "/").split("?")[0];
    let filePath;

    if (cleanUrl === "/" || cleanUrl === "/index.html") {
      filePath = getEntryFile();
    } else {
      // Защита от выхода за пределы корневой директории (path traversal)
      const safePath = path.normalize(cleanUrl).replace(/^(\.\.[/\\])+/, "");
      filePath = path.join(ROOT_DIR, safePath);
    }

    // Если файл не найден или запрошена папка — отдаём главный HTML
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = getEntryFile();
    }

    // Проверяем, существует ли главный HTML-файл
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Не найден index.html или dot_player.html");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      // Передаём Referer, чтобы YouTube Music не блокировал плеер ошибкой 153
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });

    const stream = fs.createReadStream(filePath);
    stream.on("error", (err) => {
      console.error("Ошибка чтения файла:", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end("Внутренняя ошибка сервера");
    });
    stream.pipe(res);
  } catch (err) {
    console.error("Ошибка обработки запроса:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end("Внутренняя ошибка сервера");
  }
});

// Обработка ошибок запуска сервера (например, занятый порт)
server.on("error", (err) => {
  console.error("Ошибка сервера:", err);
  process.exit(1);
});

// Слушаем 0.0.0.0, чтобы Render мог маршрутизировать внешний трафик
server.listen(PORT, "0.0.0.0", () => {
  console.log(`DOT Player сервер запущен на порту ${PORT}`);
});
