import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";

import { createLibraryServer } from "../server.js";
import { validateBook } from "../shared/book-validation.js";

const runningServers = [];

afterEach(async () => {
  await Promise.all(
    runningServers.splice(0).map(
      (server) => new Promise((resolve) => server.close(resolve)),
    ),
  );
});

async function startServer(books = []) {
  const server = createLibraryServer({ books });
  runningServers.push(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

describe("book validation", () => {
  test("rejects empty required fields and an impossible publication year", () => {
    const result = validateBook({
      title: "  ",
      author: "",
      publishedYear: "1400",
    });

    assert.deepEqual(result.errors, {
      title: "Enter a book title.",
      author: "Enter the author's name.",
      publishedYear: "Enter a year from 1450 to 2026.",
    });
  });

  test("normalizes whitespace, optional ISBN, and numeric year", () => {
    const result = validateBook({
      title: "  The   Left Hand of Darkness ",
      author: " Ursula   K. Le Guin ",
      isbn: " 978-0-441-47812-5 ",
      publishedYear: "1969",
    });

    assert.deepEqual(result, {
      value: {
        title: "The Left Hand of Darkness",
        author: "Ursula K. Le Guin",
        isbn: "978-0-441-47812-5",
        publishedYear: 1969,
      },
      errors: {},
    });
  });
});

describe("books API", () => {
  test("lists the current books", async () => {
    const baseUrl = await startServer([
      {
        id: "book-1",
        title: "Kindred",
        author: "Octavia E. Butler",
        publishedYear: 1979,
        isbn: "978-0-8070-8369-7",
      },
    ]);

    const response = await fetch(`${baseUrl}/api/books`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      books: [
        {
          id: "book-1",
          title: "Kindred",
          author: "Octavia E. Butler",
          publishedYear: 1979,
          isbn: "978-0-8070-8369-7",
        },
      ],
    });
  });

  test("adds a valid book and makes it visible in the list", async () => {
    const baseUrl = await startServer();

    const createdResponse = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "  Parable of the Sower ",
        author: " Octavia E. Butler ",
        publishedYear: "1993",
      }),
    });
    const createdBody = await createdResponse.json();
    const listResponse = await fetch(`${baseUrl}/api/books`);

    assert.equal(createdResponse.status, 201);
    assert.match(createdBody.book.id, /^book-/);
    assert.deepEqual(
      { ...createdBody.book, id: "generated" },
      {
        id: "generated",
        title: "Parable of the Sower",
        author: "Octavia E. Butler",
        publishedYear: 1993,
      },
    );
    assert.deepEqual(await listResponse.json(), { books: [createdBody.book] });
  });

  test("returns field errors instead of adding an invalid book", async () => {
    const baseUrl = await startServer();

    const response = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "", author: "" }),
    });

    assert.equal(response.status, 422);
    assert.deepEqual(await response.json(), {
      message: "Check the highlighted fields and try again.",
      errors: {
        title: "Enter a book title.",
        author: "Enter the author's name.",
      },
    });
  });

  test("rejects a duplicate ISBN without changing the list", async () => {
    const existingBook = {
      id: "book-1",
      title: "Kindred",
      author: "Octavia E. Butler",
      isbn: "978-0-8070-8369-7",
      publishedYear: 1979,
    };
    const baseUrl = await startServer([existingBook]);

    const response = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "A duplicate",
        author: "Someone",
        isbn: "978-0-8070-8369-7",
      }),
    });
    const listResponse = await fetch(`${baseUrl}/api/books`);

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
      message: "A book with this ISBN is already in the library.",
      errors: { isbn: "Use a different ISBN." },
    });
    assert.deepEqual(await listResponse.json(), { books: [existingBook] });
  });

  test("provides a deterministic failure response for the UI demo", async () => {
    const baseUrl = await startServer();

    const response = await fetch(`${baseUrl}/api/books`, {
      headers: { "x-demo-failure": "true" },
    });

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      message: "The library service is temporarily unavailable.",
    });
  });

  test("returns a clear client error for malformed JSON and stays available", async () => {
    const baseUrl = await startServer();

    const response = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not-json",
    });
    const followUpResponse = await fetch(`${baseUrl}/api/books`);

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      message: "Send a valid JSON request body.",
    });
    assert.equal(followUpResponse.status, 200);
  });

  test("serves the application shell and its browser assets", async () => {
    const baseUrl = await startServer();

    const [pageResponse, scriptResponse, sharedResponse] = await Promise.all([
      fetch(baseUrl),
      fetch(`${baseUrl}/app.js`),
      fetch(`${baseUrl}/shared/book-validation.js`),
    ]);

    assert.equal(pageResponse.status, 200);
    assert.match(pageResponse.headers.get("content-type"), /^text\/html/);
    assert.match(await pageResponse.text(), /<main/);
    assert.equal(scriptResponse.status, 200);
    assert.match(scriptResponse.headers.get("content-type"), /^text\/javascript/);
    assert.equal(sharedResponse.status, 200);
    assert.match(sharedResponse.headers.get("content-type"), /^text\/javascript/);
  });
});
