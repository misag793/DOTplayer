// Подключаем встроенные модули Node.js (дополнительные пакеты не нужны)
const http = require("http");
const fs = require("fs");
const path = require("path");

// Render автоматически передаёт порт через переменную окружения PORT
const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;

// Словарь MIME-типов для корректной отдачи статики и аудиофайлов
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac"
};

/**
 * Определяет главный HTML-файл проекта.
 * Сначала ищет index.html, если его нет — использует dot_player.html.
 */
function getEntryFile() {
  const indexHtml = path.join(ROOT_DIR, "index.html");
  if (fs.existsSync(indexHtml)) return indexHtml;
  const dotPlayerHtml = path.join(ROOT_DIR, "dot_player.html");
  if (fs.existsSync(dotPlayerHtml)) return dotPlayerHtml;
  return indexHtml;
}

// Создаём HTTP-сервер с заголовком Referrer-Policy для корректной работы YouTube-плеера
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

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Ошибка сервера: " + err.message);
        return;
      }
      res.writeHead(200, {
        "Content-Type": contentType,
        // Передаём Referer для YouTube Embed, чтобы избежать ошибки 153
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Cache-Control": "no-cache"
      });
      res.end(content);
    });
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Внутренняя ошибка сервера");
  }
});

// Слушаем 0.0.0.0, чтобы Render мог маршрутизировать внешний трафик
server.listen(PORT, "0.0.0.0", () => {
  console.log(`DOT Player сервер запущен на порту ${PORT}`);
});
