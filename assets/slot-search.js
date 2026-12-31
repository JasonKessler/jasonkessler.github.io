/* Local full-text search shared by the progymnasmata slot machines. */
(() => {
  "use strict";

  function normalize(text) {
    return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
      .replace(/ς/g, "σ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function textParts(value) {
    if (typeof value === "string") return /^(?:https?:\/\/|assets\/)/i.test(value) ? [] : [value];
    if (typeof value === "number") return [String(value)];
    if (Array.isArray(value)) return value.flatMap(textParts);
    if (value && typeof value === "object") return Object.values(value).flatMap(textParts);
    return [];
  }

  function field(label, value, weight = 1, meta = {}) {
    return {label, text: textParts(value).join(" · "), weight, ...meta};
  }

  function index(entries) {
    return entries.map(entry => ({
      ...entry,
      fields: [
        field("Title", entry.title, 10),
        field("Type", entry.kind, 2),
        ...entry.fields
      ].filter(item => item.text).map(item => ({...item, normalized: normalize(item.text)}))
    }));
  }

  function startsWord(text, term) {
    return text.startsWith(term) || text.includes(" " + term);
  }

  function find(entries, query) {
    const phrase = normalize(query);
    if (!phrase) return [];
    const terms = [...new Set(phrase.split(" "))];
    const results = [];
    for (const entry of entries) {
      let score = 0;
      let matched = true;
      for (const term of terms) {
        const weight = Math.max(0, ...entry.fields.map(item => startsWord(item.normalized, term) ? item.weight : 0));
        if (!weight) { matched = false; break; }
        score += weight;
      }
      if (!matched) continue;
      for (const item of entry.fields) {
        if (startsWord(item.normalized, phrase)) score += item.weight * 2;
      }

      const title = normalize(entry.title);
      if (title === phrase) score += 20;
      // Show the field that explains a match beyond the visible result title.
      const remaining = terms.filter(term => !startsWord(title, term));
      const relevant = entry.fields.filter(item => item.label !== "Title" && item.label !== "Type")
        .map(item => ({
          item,
          count: remaining.filter(term => startsWord(item.normalized, term)).length
        }))
        .sort((a, b) => b.count - a.count || b.item.weight - a.item.weight);
      const best = relevant[0]?.count > 0 ? relevant[0].item : null;
      results.push({entry, score, field: best, snippetQuery: remaining.join(" ")});
    }
    return results.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  }

  function excerpt(text, query) {
    const words = text.trim().split(/\s+/);
    const terms = normalize(query).split(" ");
    const match = words.findIndex(word => terms.some(term => term && startsWord(normalize(word), term)));
    const start = Math.max(0, match - 7);
    const end = Math.min(words.length, start + 30);
    return (start ? "…" : "") + words.slice(start, end).join(" ") + (end < words.length ? "…" : "");
  }

  function mount(root, entries, select) {
    const indexed = index(entries);
    const input = root.querySelector("input");
    const status = root.querySelector(".slot-search-status");
    const resultsPanel = root.querySelector(".slot-search-results");
    const list = root.querySelector("ul");
    const more = root.querySelector(".slot-search-more");
    const pageSize = 12;
    let limit = pageSize;
    let matches = [];
    let disabled = false;

    function choose(result) {
      if (disabled || !result || select(result.entry, result.field) === false) return;
      input.value = "";
      refresh();
      status.textContent = "Selected " + result.entry.title + ".";
      input.focus();
    }

    function setOpen(open) {
      root.classList.toggle("has-query", open);
      resultsPanel.hidden = !open || !matches.length;
    }

    function render() {
      list.replaceChildren();
      const hasQuery = Boolean(normalize(input.value));
      setOpen(hasQuery);
      more.hidden = matches.length <= limit;
      more.disabled = disabled;
      if (!hasQuery) { status.textContent = ""; return; }
      status.textContent = matches.length
        ? `${matches.length} ${matches.length === 1 ? "result" : "results"} · showing ${Math.min(limit, matches.length)}`
        : "No results. Try another name, word or phrase.";
      for (const result of matches.slice(0, limit)) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "slot-search-result";
        button.disabled = disabled;
        const title = document.createElement("strong");
        title.textContent = result.entry.title;
        const meta = document.createElement("span");
        meta.className = "slot-search-meta";
        meta.textContent = result.entry.kind + (result.field ? " · " + result.field.label : "");
        const snippet = document.createElement("span");
        snippet.className = "slot-search-snippet";
        snippet.textContent = excerpt(result.field?.text || result.entry.summary || "", result.snippetQuery);
        button.append(title, meta, snippet);
        button.addEventListener("click", () => choose(result));
        item.append(button);
        list.append(item);
      }
    }

    function refresh() {
      limit = pageSize;
      matches = find(indexed, input.value);
      render();
    }

    input.addEventListener("input", refresh);
    input.addEventListener("focus", () => {
      setOpen(Boolean(normalize(input.value)));
    });
    document.addEventListener("pointerdown", event => {
      if (!root.contains(event.target)) setOpen(false);
    });
    root.addEventListener("focusout", event => {
      if (!root.contains(event.relatedTarget)) setOpen(false);
    });
    input.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Enter" && matches.length) {
        event.preventDefault();
        choose(matches[0]);
      }
      if (event.key === "Escape") {
        input.value = "";
        refresh();
      }
    });
    more.addEventListener("click", () => {
      const previous = limit;
      limit += pageSize;
      render();
      list.children[previous]?.querySelector("button").focus();
    });

    return {
      setDisabled(value) {
        disabled = value;
        input.disabled = value;
        more.disabled = value;
        list.querySelectorAll("button").forEach(button => { button.disabled = value; });
      }
    };
  }

  window.SlotSearch = {field, mount};
})();
