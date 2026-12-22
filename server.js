import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

import { validateBook } from "./shared/book-validation.js";

const DEFAULT_BOOKS = [
  {
    id: "book-kindred",
    title: "Kindred",
    author: "Octavia E. Butler",
    publishedYear: 1979,
    isbn: "978-0-8070-8369-7",
  },
  {
    id: "book-left-hand",
    title: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    publishedYear: 1969,
    isbn: "978-0-441-47812-5",
  },
  {
    id: "book-piranesi",
    title: "Piranesi",
    author: "Susanna Clarke",
    publishedYear: 2020,
    isbn: "978-1-63557-563-7",
  },
];

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return JSON.parse(body || "{}");
}

const ROOT_DIRECTORY = fileURLToPath(new URL(".", import.meta.url));
const STATIC_FILES = new Map([
  ["/", join(ROOT_DIRECTORY, "public", "index.html")],
  ["/app.js", join(ROOT_DIRECTORY, "public", "app.js")],
  ["/styles.css", join(ROOT_DIRECTORY, "public", "styles.css")],
  [
    "/shared/book-validation.js",
    join(ROOT_DIRECTORY, "shared", "book-validation.js"),
  ],
]);
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

async function sendStaticFile(response, pathname) {
  const filename = STATIC_FILES.get(pathname);
  if (!filename) return false;

  const contents = await readFile(filename);
  response.writeHead(200, {
    "content-type": CONTENT_TYPES[extname(filename)],
    "cache-control": "no-cache",
  });
  response.end(contents);
  return true;
}

async function handleRequest(request, response, library) {
  const url = new URL(request.url, "http://localhost");

  if (url.pathname === "/api/books" && request.headers["x-demo-failure"] === "true") {
    sendJson(response, 503, {
      message: "The library service is temporarily unavailable.",
    });
    return;
  }

  if (url.pathname === "/api/books" && request.method === "GET") {
    sendJson(response, 200, { books: library });
    return;
  }

  if (url.pathname === "/api/books" && request.method === "POST") {
    let input;
    try {
      input = await readJson(request);
    } catch {
      sendJson(response, 400, { message: "Send a valid JSON request body." });
      return;
    }

    const { value, errors } = validateBook(input);

    if (Object.keys(errors).length) {
      sendJson(response, 422, {
        message: "Check the highlighted fields and try again.",
        errors,
      });
      return;
    }

    if (value.isbn && library.some((book) => book.isbn === value.isbn)) {
      sendJson(response, 409, {
        message: "A book with this ISBN is already in the library.",
        errors: { isbn: "Use a different ISBN." },
      });
      return;
    }

    const book = { id: `book-${randomUUID()}`, ...value };
    library.unshift(book);
    sendJson(response, 201, { book });
    return;
  }

  if ((request.method === "GET" || request.method === "HEAD") && await sendStaticFile(response, url.pathname)) {
    return;
  }

  sendJson(response, 404, { message: "Not found." });
}

export function createLibraryServer({ books = DEFAULT_BOOKS } = {}) {
  const library = structuredClone(books);

  return createServer((request, response) => {
    handleRequest(request, response, library).catch(() => {
      if (!response.headersSent) {
        sendJson(response, 500, { message: "Something went wrong on the server." });
      } else {
        response.end();
      }
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  createLibraryServer().listen(port, () => {
    console.log(`Shelfside is running at http://localhost:${port}`);
  });
}
