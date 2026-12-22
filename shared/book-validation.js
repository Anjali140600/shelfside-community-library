const collapseWhitespace = (value) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

export function validateBook(input = {}) {
  const errors = {};
  const title = collapseWhitespace(input.title);
  const author = collapseWhitespace(input.author);
  const isbn = collapseWhitespace(input.isbn);
  const rawYear = collapseWhitespace(String(input.publishedYear ?? ""));

  if (!title) errors.title = "Enter a book title.";
  if (!author) errors.author = "Enter the author's name.";

  let publishedYear;
  if (rawYear) {
    publishedYear = Number(rawYear);
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(publishedYear) || publishedYear < 1450 || publishedYear > currentYear) {
      errors.publishedYear = `Enter a year from 1450 to ${currentYear}.`;
    }
  }

  const value = { title, author };
  if (isbn) value.isbn = isbn;
  if (rawYear && !errors.publishedYear) value.publishedYear = publishedYear;

  return { value, errors };
}
