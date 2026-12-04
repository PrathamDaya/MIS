export const normalizePlaceholder = (value) => String(value).replace(/\s+/g, " ").trim().toLowerCase();
export const isWordDocument = (file) => !!file && /\.docx$/i.test(file.name || "");
