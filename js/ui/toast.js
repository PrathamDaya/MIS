export function toast(message, undo) {
  const t = document.querySelector("#toast"),
    isError = /(?:could(?:n't| not)|couldn’t|unable|failed|error|unavailable|blocked|invalid|not found|can't|cannot|missing|denied)/i.test(String(message));
  t.replaceChildren(document.createTextNode(String(message)));
  if (undo) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toast-undo";
    button.textContent = "Undo";
    button.addEventListener("click", () => {
      clearTimeout(toast.timer);
      undo();
    }, { once: true });
    t.appendChild(button);
  }
  t.dataset.state = isError ? "error" : "success";
  t.setAttribute("role", isError ? "alert" : "status");
  t.setAttribute("aria-live", isError ? "assertive" : "polite");
  t.setAttribute("aria-atomic", "true");
  t.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("on"), 5000);
}
