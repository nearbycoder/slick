"use strict";

const $ = selector => document.querySelector(selector);
const root = new URL(document.documentElement.dataset.root, location.href);
const drawer = $("#drawer");
const lookup = $("#lookup");
const query = $("#query");
const results = $("#results");
const guides = $("#guides");
const outline = $("#outline");
const links = [...outline.querySelectorAll("a")];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));

for (const el of document.querySelectorAll("#menu,#in-page,#find,.copy")) el.hidden = false;

// Stack reference rows on small screens, retaining the device labels.
for (const table of document.querySelectorAll("article table")) {
  if (document.documentElement.dataset.page === "index") continue;
  const headers = [...table.querySelectorAll("th")].map(th => th.textContent.trim());
  if (headers.length > 2) {
    for (const cell of table.querySelectorAll("td:not(:first-child)")) cell.dataset.label = headers[cell.cellIndex];
  }
  table.classList.add("stack");
}
for (const link of document.querySelectorAll("[data-page=index] article li a")) {
  const description = link.nextSibling;
  if (description?.nodeType === Node.TEXT_NODE) description.textContent = description.textContent.replace(/^ — /, "");
}

// Keep one copy of each navigation tree when moving it into a mobile dialog.
function showMenu(nav) {
  const parent = nav.parentElement;
  $("#drawer-name").textContent = nav.getAttribute("aria-label");
  $("#slot").append(nav);
  drawer.onclose = () => parent.append(nav);
  drawer.showModal();
  nav.querySelector("[aria-current]")?.scrollIntoView({block:"nearest"});
}
$("#menu").onclick = () => showMenu(guides);
$("#in-page").onclick = () => showMenu(outline);
for (const dialog of [drawer, lookup]) {
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target.closest("a")) dialog.close();
  });
}
matchMedia("(max-width:830px)").onchange = () => drawer.close();
matchMedia("(max-width:1060px)").onchange = () => drawer.close();

let current = -1;
function updateSection() {
  let index = -1;
  for (const [i, section] of sections.entries()) {
    if (section.getBoundingClientRect().top <= 126) index = i;
  }
  if (Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2) index = links.length - 1;
  if (current === index) return;
  links[current]?.removeAttribute("aria-current");
  links[index]?.setAttribute("aria-current", "location");
  current = index;
}
addEventListener("scroll", updateSection, {passive:true});
addEventListener("resize", updateSection);
addEventListener("load", updateSection);
updateSection();

// Leave the text content intact so clicking Copy returns the compiled OIL.
for (const block of document.querySelectorAll(".language-oil")) {
  const tokens = block.textContent.split(/(\/\/[^\n]*|\b(?:fn|let|if|else|needs|native|unit|u64|i32|i16|true|false|for|in|[A-Z][A-Z0-9_]*|[a-z_]\w*(?=\()|\d+)\b)/g);
  block.replaceChildren(...tokens.map((word, i) => {
    if (!(i % 2)) return word;
    const span = document.createElement("span");
    span.textContent = word;
    span.className = /^\/\//.test(word) ? "comment" : /^[A-Z]/.test(word) ? "const" :
      /^\d/.test(word) ? "num" : tokens[i+1].startsWith("(") ? "fn" : "kw";
    return span;
  }));
}
for (const button of document.querySelectorAll(".copy")) {
  const code = button.closest(".sample").querySelector("code");
  const text = button.querySelector("span");
  let timeout;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      text.textContent = "Copied";
      button.classList.add("done");
      button.querySelector("use").setAttribute("href","#check");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      text.textContent = "Selected";
    }
    button.setAttribute("aria-label",text.textContent);
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      text.textContent = "Copy";
      button.setAttribute("aria-label","Copy code");
      button.classList.remove("done");
      button.querySelector("use").setAttribute("href","#copy");
    }, 1800);
  };
}

// The search index contains one record for each heading. Load it on demand.
let index;
let selected = 0;
const clean = value => value.toLowerCase().replace(/[_-]/g," ");
const plain = value => value.replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/[\x60*|]/g," ").replace(/\s+/g," ").trim();

async function loadIndex() {
  const response = await fetch(new URL("search.json",root));
  if (!response.ok) throw new Error("Search index unavailable");
  const pages = await response.json();
  return pages.flat().map(item => {
    const label = item.id ? item.section : item.title;
    const body = plain(item.body);
    const key = clean(label);
    return {...item,label,body,key,full:clean(item.title + " " + label + " " + body)};
  });
}

function select(i, scroll=true) {
  const items = results.children;
  if (!items.length) return;
  items[selected]?.setAttribute("aria-selected","false");
  selected = (i + items.length) % items.length;
  const option = items[selected];
  option.setAttribute("aria-selected","true");
  query.setAttribute("aria-activedescendant", option.id);
  if (scroll) option.scrollIntoView({block:"nearest"});
}

function renderSearch() {
  if (!index) return;
  const term = clean(query.value.trim());
  const words = term.split(/\s+/);
  let items;
  if (!term) {
    items = ["first-game","setup","studio","api","platformers","platforms"].map(slug => index.find(p=>p.page===slug && !p.id));
  } else {
    const score = item => (item.key === term ? 200 : item.key.includes(term) ? 80 : 0)
      + words.reduce((n,word)=>n+(item.key.includes(word) ? 20 : 0),0)
      + (clean(item.body).includes(term) ? 8 : 0) + (!item.id ? 2 : 0);
    const exact = index.filter(item => item.full.includes(term));
    const matches = exact.length ? exact : index.filter(item => words.every(word=>item.full.includes(word)));
    items = matches.sort((a,b)=>score(b)-score(a)).slice(0,12);
  }
  $("#found").textContent = !term ? "Suggested guides" : items.length ? "Search results" : "No matches. Try a function, action, or platform.";
  query.removeAttribute("aria-activedescendant");
  results.replaceChildren();
  for (const [i,item] of items.entries()) {
    const option = document.createElement("a");
    option.id = "match-" + i;
    option.setAttribute("role","option");
    option.setAttribute("aria-selected","false");
    option.tabIndex = -1;
    option.href = new URL((item.page === "index" ? "./" : item.page + "/") + (item.id ? "#" + item.id : ""),root);
    option.addEventListener("pointermove",() => select(i,false));
    if (item.id) {
      const page = document.createElement("small");
      page.textContent = item.title;
      option.append(page);
    }
    const label = document.createElement("strong");
    label.textContent = item.label;
    option.append(label);
    const excerpt = document.createElement("span");
    const hit = clean(item.body).indexOf(term);
    const start = Math.max(0,hit - (innerWidth < 640 ? 12 : 27));
    if (hit >= 0 && term) {
      const mark = document.createElement("mark");
      mark.textContent = item.body.slice(hit,hit+term.length);
      excerpt.append((start ? "…" : "") + item.body.slice(start,hit),mark,item.body.slice(hit+term.length,hit+140));
    } else excerpt.textContent = item.body.slice(0,160);
    option.append(excerpt);
    results.append(option);
  }
  results.scrollTop = 0;
  select(0,false);
}
async function search() {
  if (lookup.open) return;
  if (drawer.open) drawer.close();
  query.value = "";
  lookup.showModal();
  query.focus();
  $("#found").textContent = "Loading guides…";
  try {
    index ??= await loadIndex();
    renderSearch();
  } catch {
    $("#found").textContent = "Search could not load. Use the documentation menu or reopen search to try again.";
  }
}
$("#find").onclick = search;
query.oninput = renderSearch;
query.onkeydown = event => {
  if (event.isComposing) return;
  // A search field usually consumes the first Escape to clear its text.
  if (event.key === "Escape") {
    event.preventDefault();
    lookup.close();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    results.children[selected]?.click();
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    select(selected + (event.key === "ArrowDown" ? 1 : -1));
  }
};
document.addEventListener("keydown", event => {
  if (event.altKey || event.isComposing) return;
  const shortcut = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
  if (shortcut || (event.key === "/" && !event.ctrlKey && !event.metaKey && !lookup.open)) {
    event.preventDefault();
    search();
  }
});
