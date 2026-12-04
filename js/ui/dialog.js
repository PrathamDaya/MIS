export function askConfirm(message, options = {}) {
  const $ = (selector) => document.querySelector(selector);
  const dlg = $("#confirm-dialog"),
    title = $("#confirm-title"),
    copy = $("#confirm-message"),
    groupsHost = $("#conflict-groups"),
    cancel = $("#confirm-cancel"),
    accept = $("#confirm-accept");
  if (!dlg || dlg.open) return Promise.resolve(false);
  title.textContent = options.title || "Confirm action";
  copy.textContent = message || "";
  groupsHost.replaceChildren();
  cancel.textContent = options.cancelLabel || "Cancel";
  accept.textContent = options.acceptLabel || "Continue";
  if (options.conflicts) {
    copy.hidden = true;
    const grouped = new Map();
    options.conflicts.forEach((item) => {
      const id = item.id == null ? "__settings" : String(item.id),
        entry = grouped.get(id) || { id, name: id === "__settings" ? "MIS settings" : item.name, fields: [] };
      entry.fields.push(item.field);
      grouped.set(id, entry);
    });
    grouped.forEach((entry, index) => {
      const section = document.createElement("section"),
        heading = document.createElement("h3"),
        fields = document.createElement("p"),
        choices = document.createElement("fieldset"),
        legend = document.createElement("legend"),
        groupName = `conflict-${index}`;
      section.className = "conflict-group";
      choices.dataset.groupId = entry.id;
      heading.textContent = entry.name;
      fields.textContent = `Changed fields: ${[...new Set(entry.fields)].join(", ")}`;
      legend.textContent = "Choose which version to keep";
      choices.append(legend);
      [["local", "Keep mine"], ["remote", "Use database version"]].forEach(([value, label], i) => {
        const control = document.createElement("input"),
          text = document.createElement("span"),
          line = document.createElement("label");
        control.type = "radio";
        control.name = groupName;
        control.value = value;
        control.checked = i === 0;
        text.textContent = label;
        line.append(control, text);
        choices.append(line);
      });
      section.append(heading, fields, choices);
      groupsHost.append(section);
    });
    accept.textContent = options.acceptLabel || "Merge changes";
  } else copy.hidden = false;
  return new Promise((resolve) => {
    const finish = (value) => {
      dlg.removeEventListener("close", onClose);
      cancel.removeEventListener("click", onCancel);
      accept.removeEventListener("click", onAccept);
      copy.hidden = false;
      resolve(value);
    };
    const onClose = () =>
      finish(options.conflicts ? dlg._confirmResult || false : dlg.returnValue === "accept");
    const onCancel = () => dlg.close("cancel");
    const onAccept = () => {
      dlg._confirmResult = options.conflicts
        ? Object.fromEntries(
            [...groupsHost.querySelectorAll("fieldset")].map((fieldset) => [
              fieldset.dataset.groupId,
              fieldset.querySelector('input[type="radio"]:checked')?.value || "local",
            ]),
          )
        : true;
      dlg.close("accept");
    };
    dlg.addEventListener("close", onClose, { once: true });
    cancel.addEventListener("click", onCancel, { once: true });
    accept.addEventListener("click", onAccept, { once: true });
    dlg._confirmResult = null;
    dlg.returnValue = "";
    dlg.showModal();
    (options.conflicts ? cancel : accept).focus();
  });
}
