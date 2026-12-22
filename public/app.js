import { validateBook } from "/shared/book-validation.js";

const elements = {
  list: document.querySelector("#book-list"),
  listStatus: document.querySelector("#list-status"),
  count: document.querySelector("#book-count"),
  refresh: document.querySelector("#refresh-button"),
  previewError: document.querySelector("#preview-error"),
  form: document.querySelector("#book-form"),
  formMessage: document.querySelector("#form-message"),
  submit: document.querySelector("#submit-button"),
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

function bookMarkup(book, index) {
  const meta = [book.publishedYear, book.isbn ? `ISBN ${book.isbn}` : null]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" &middot; ");

  return `
    <article class="book-card" style="--delay: ${index * 55}ms">
      <div class="book-spine spine-${(index % 4) + 1}" aria-hidden="true">
        <span>${escapeHtml(book.title.slice(0, 1))}</span>
      </div>
      <div class="book-details">
        <h3>${escapeHtml(book.title)}</h3>
        <p class="book-author">by ${escapeHtml(book.author)}</p>
        ${meta ? `<p class="book-meta">${meta}</p>` : ""}
        <span class="available"><i></i> Available</span>
      </div>
    </article>`;
}

function setLoading() {
  elements.list.setAttribute("aria-busy", "true");
  elements.listStatus.className = "list-status";
  elements.listStatus.textContent = "Loading the collection...";
  elements.list.innerHTML = Array.from({ length: 3 }, () => '<div class="book-card skeleton" aria-hidden="true"></div>').join("");
}

function renderError(message) {
  elements.count.textContent = "";
  elements.list.setAttribute("aria-busy", "false");
  elements.listStatus.className = "list-status error-state";
  elements.listStatus.innerHTML = `<strong>We couldn't reach the shelves.</strong><span>${escapeHtml(message)}</span><button id="retry-button" type="button">Try again</button>`;
  elements.list.innerHTML = "";
  document.querySelector("#retry-button").addEventListener("click", () => loadBooks());
}

async function loadBooks(simulateFailure = false) {
  setLoading();
  try {
    const response = await fetch("/api/books", {
      headers: simulateFailure ? { "x-demo-failure": "true" } : {},
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || "Please try again.");

    elements.list.setAttribute("aria-busy", "false");
    elements.listStatus.textContent = body.books.length ? "" : "No books yet. Add the first one!";
    elements.count.textContent = body.books.length;
    elements.list.innerHTML = body.books.map(bookMarkup).join("");
  } catch (error) {
    renderError(error.message || "Check your connection and try again.");
  }
}

function clearErrors() {
  for (const field of elements.form.elements) {
    if (!field.name) continue;
    field.removeAttribute("aria-invalid");
    document.querySelector(`#${field.name}-error`).textContent = "";
  }
}

function showFieldErrors(errors) {
  clearErrors();
  for (const [name, message] of Object.entries(errors)) {
    const field = elements.form.elements.namedItem(name);
    if (!field) continue;
    field.setAttribute("aria-invalid", "true");
    document.querySelector(`#${name}-error`).textContent = message;
  }
  const firstInvalid = elements.form.querySelector("[aria-invalid='true']");
  firstInvalid?.focus();
}

function setFormMessage(type, message) {
  elements.formMessage.hidden = false;
  elements.formMessage.className = `form-message ${type}`;
  elements.formMessage.textContent = message;
}

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.formMessage.hidden = true;
  const input = Object.fromEntries(new FormData(elements.form));
  const validation = validateBook(input);

  if (Object.keys(validation.errors).length) {
    showFieldErrors(validation.errors);
    setFormMessage("error", "Check the highlighted fields.");
    return;
  }

  clearErrors();
  elements.submit.disabled = true;
  elements.submit.querySelector("span").textContent = "Adding book...";

  try {
    const response = await fetch("/api/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validation.value),
    });
    const body = await response.json();
    if (!response.ok) {
      if (body.errors) showFieldErrors(body.errors);
      throw new Error(body.message || "The book could not be added.");
    }

    elements.form.reset();
    setFormMessage("success", `“${body.book.title}” is now on the shelf.`);
    await loadBooks();
  } catch (error) {
    setFormMessage("error", error.message || "Check your connection and try again.");
  } finally {
    elements.submit.disabled = false;
    elements.submit.querySelector("span").textContent = "Add to the shelf";
  }
});

elements.form.addEventListener("input", (event) => {
  if (!event.target.name) return;
  event.target.removeAttribute("aria-invalid");
  document.querySelector(`#${event.target.name}-error`).textContent = "";
});

elements.refresh.addEventListener("click", () => loadBooks());
elements.previewError.addEventListener("click", () => loadBooks(true));

loadBooks();
