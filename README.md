# Shelfside Community Library

A small, mobile-friendly full-stack app for browsing a fictional community library collection and adding a book. It implements the assignment's required list, add form, loading state, validation, and failure state.

## Run locally

Requirements: Node.js 20 or newer. There are no third-party runtime dependencies.

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## Run tests

```bash
npm test
```

The automated suite covers:

- Book normalization and validation
- Listing and adding books through the real HTTP server
- Invalid input and malformed JSON
- Duplicate ISBN conflict handling
- Simulated service failure
- Delivery of the browser app and shared validation module

For a quick manual failure-state check, expand **Reviewer tools** below the collection and choose **Preview loading failure**. The resulting error includes a working retry action.

## API

### `GET /api/books`

Returns the current collection.

### `POST /api/books`

Example request payload:

```json
{
  "title": "Parable of the Sower",
  "author": "Octavia E. Butler",
  "publishedYear": 1993,
  "isbn": "978-1-5387-0494-9"
}
```

Example success response (`201 Created`):

```json
{
  "book": {
    "id": "book-generated-id",
    "title": "Parable of the Sower",
    "author": "Octavia E. Butler",
    "publishedYear": 1993,
    "isbn": "978-1-5387-0494-9"
  }
}
```

Invalid fields return `422`, a duplicate ISBN returns `409`, and malformed JSON returns `400`. Error responses contain a human-readable `message`; validation responses also include field-level `errors`.

## Key decisions

- **One deployable service:** Node's built-in HTTP server serves both the JSON API and static frontend, keeping setup quick and avoiding a build step.
- **Shared validation:** The browser and server import the same validation module. The server remains authoritative while the browser gives immediate feedback.
- **Mobile-first behavior:** The two-column desktop workspace becomes a single column on smaller screens, with the add form placed first so the primary action stays easy to reach. Controls use comfortable touch sizes and visible focus/error states.
- **Accessible state feedback:** Loading and submission messages use live regions, invalid inputs use `aria-invalid`, errors are linked to their fields, and keyboard users get a skip link.
- **Safe rendering:** User-provided values are escaped before being inserted into book-card markup.
- **Failure demonstration:** Sending `x-demo-failure: true` to the books endpoint produces a deterministic `503`. The small reviewer tool uses this path so the required failure UI can be assessed without breaking the server.
- **In-memory data:** The assignment calls for a focused demo, so data resets when the process restarts. A production version would move the same API contract to persistent storage and add authentication/authorization for write access.

## Project structure

```text
public/                    Browser UI
shared/book-validation.js Shared client/server validation
server.js                  HTTP server, API, and static delivery
test/library.test.js       Unit and integration feature tests
```

All included names and book records are fictional/demo data for assessment purposes.
