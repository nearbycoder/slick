"use strict";

const $ = selector => document.querySelector(selector);
const asset = $("#asset");
const menu = $("#links");
const toggle = $("#toggle");
function nav(open) {
  menu.classList.toggle("shown", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  toggle.querySelector("use").setAttribute("href", open ? "#close" : "#bars");
}
toggle.onclick = () => nav(!menu.classList.contains("shown"));
menu.addEventListener("click", () => nav(false));
document.addEventListener("pointerdown", event => {
  if (!toggle.contains(event.target) && !menu.contains(event.target)) nav(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.classList.contains("shown")) {
    nav(false);
    toggle.focus();
  }
});
matchMedia("(max-width:760px)").addEventListener("change", () => nav(false));

for (const group of document.querySelectorAll(".switch")) {
  const buttons = [...group.querySelectorAll("button")];
  buttons.forEach((button, i) => {
    button.onclick = () => {
      for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
      if (button.dataset.view) {
        const flat = button.dataset.view === "2d";
        $("#world-2d").hidden = !flat;
        $("#world-3d").hidden = flat;
        asset.querySelector("span").textContent = flat ? "PNG" : "GLB";
        asset.title = "Download the island as a " + (flat ? "transparent PNG" : "GLB model");
        asset.setAttribute("aria-label", asset.title);
      } else {
        const win = button.dataset.os === "windows";
        $("#commands").textContent = $("#commands").textContent.replace(/[^\n]+$/, win ? ".\\slick.cmd run" : "./slick run");
        $("#requirements").textContent = win ? "Windows x64 · PowerShell" : "Apple silicon, Linux x64, or Linux ARM64";
      }
    };
    button.onkeydown = event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const next = buttons[(i + 1) % buttons.length];
      next.focus();
      next.click();
    };
  });
}
if (/Windows/i.test(navigator.userAgent)) $('[data-os="windows"]').click();

let notification;
function toast(text) {
  clearTimeout(notification);
  $("#toast").textContent = text;
  notification = setTimeout(() => { $("#toast").textContent = ""; }, 2200);
}
asset.onclick = async () => {
  const flat = !$("#world-2d").hidden;
  asset.disabled = true;
  try {
    const {island} = await import("./scenes.js");
    const file = await island(flat);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = flat ? "Slick-Island.png" : "Slick-Island.glb";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch (error) {
    console.error(error);
    toast("Couldn’t export the island. Try again in a browser with WebAssembly.");
  } finally {
    asset.disabled = false;
  }
};
for (const button of document.querySelectorAll("[data-copy]")) {
  button.onclick = async () => {
    const node = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(node.textContent);
      toast(button.dataset.copy === "source" ? "OIL code copied" : "Commands copied");
      const icon = button.querySelector("use");
      icon.setAttribute("href", "#check");
      setTimeout(() => icon.setAttribute("href", "#copy"), 1600);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast("Text selected. Use Copy to save it.");
    }
  };
}

// A normal link still opens a complete game with no surrounding website.
const player = $("#player");
// The Fullscreen API accepts the contents of a dialog, but excludes the dialog itself.
const viewport = $("#viewport");
const fullscreen = $("#full");
const closePlayer = () => player.close();
for (const link of document.querySelectorAll(".game")) {
  link.onclick = event => {
    if (!player.showModal || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const frame = document.createElement("iframe");
    frame.title = link.dataset.game;
    frame.allow = "fullscreen; gamepad; autoplay";
    frame.src = link.href;
    frame.addEventListener("load", () => frame.focus({ preventScroll: true }));
    $("#playing").textContent = link.dataset.game;
    $("#external").href = link.href;
    player.showModal();
    $("#screen").replaceChildren(frame);
  };
}
player.addEventListener("close", () => {
  $("#screen").replaceChildren();
  if (document.fullscreenElement === viewport) document.exitFullscreen().catch(() => {});
});
player.addEventListener("click", event => {
  if (event.target === player) closePlayer();
});
$("#exit").onclick = closePlayer;
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await viewport.requestFullscreen();
    $("#screen iframe")?.focus();
  } catch { toast("Open the game in a new tab for a larger view."); }
};
document.addEventListener("fullscreenchange", () => {
  fullscreen.title = document.fullscreenElement ? "Exit full screen" : "Full screen";
  fullscreen.setAttribute("aria-label", fullscreen.title);
});

// Load the compiler, scene and sprite textures only near the example.
const source = $("#source");
const original = source.textContent;
const strength = $("#strength");
function highlight() {
  const code = original.replace("launch(250,", "launch(" + strength.value + ",");
  const pieces = code.split(/(\b(?:fn|unit|needs|native|false|on_start|on_step|player|platform_start|platform_step|launch|sound|[0-9]+)\b)/);
  source.replaceChildren(...pieces.map((text, index) => {
    if (index % 2 === 0) return text;
    const part = document.createElement("span");
    part.className = text === strength.value ? "speed" : /^\d+$/.test(text) ? "val" :
      ["fn","unit","needs","native","false"].includes(text) ? "keyword" : "fn";
    part.textContent = text;
    return part;
  }));
  $("#value").value = strength.value;
}
highlight();
strength.oninput = highlight;
let preview;
function getPreview() {
  return preview ??= import("./scenes.js").then(module => module.prepare($("#jump"))).catch(error => {
    preview = null;
    throw error;
  });
}
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    getPreview().catch(() => {});
  }, { rootMargin: "500px" });
  observer.observe($("#engine"));
}
$("#run").onclick = async () => {
  const button = $("#run");
  const code = source.textContent;
  button.disabled = true;
  $("#lab-error").hidden = true;
  $("#peak").textContent = "Compiling…";
  try {
    const run = await getPreview();
    await run(code, $("#peak"), $("#effect"));
  } catch (error) {
    console.error(error);
    $("#peak").textContent = "";
    $("#lab-error").textContent = "The example needs WebAssembly and the OIL compiler. Reload the page to try again.";
    $("#lab-error").hidden = false;
  } finally {
    button.disabled = false;
  }
};
