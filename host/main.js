import { Editor } from "./editor.js";
import { SpatialRenderer } from "./webgl.js";
import { Oil, oilModule, decode, fit, field, $ } from "./runtime.js";
import { CanvasRenderer } from "./canvas.js";
import { icon, fillIcons, heart } from "./icons.js";
import { Mixer } from "./audio.js";
import { prompts, padGlyph, explain } from "./prompts.js";
import { Controls, padAction } from "./input.js";

let messageTimer;
function message(text) {
  $("#message").hidden = false;
  $("#message").textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => $("#message").hidden = true, 3200);
}
const names = {2:"Clover Run",3:"Windmill Heights"};
const formatTime = ticks => Math.floor(ticks/3600) + ":" + String(Math.floor(ticks/60)%60).padStart(2,"0");

async function start() {
  fillIcons();
  const [module, art] = await Promise.all([oilModule(SLICK.wasm), decode(SLICK.images)]);
  const flat = new CanvasRenderer($("#scene"), art);
  const games = new Map();
  const mixer = new Mixer(new Oil(module));
  const enableAudio = e => {
    if (e.target.closest?.("#sound") || e.code === "KeyM") return;
    mixer.unlock();
  };
  document.addEventListener("pointerdown",enableAudio,{capture:true});
  document.addEventListener("keydown",enableAudio,{capture:true});
  $("#sound").onclick = () => {
    mixer.toggle();
    $("#sound").innerHTML = icon(mixer.muted ? "mute" : "volume");
    const label = mixer.muted ? "Enable sound" : "Mute sound";
    $("#sound").title = label + " (M)";
    $("#sound").setAttribute("aria-label", label);
    if (!mixer.muted) mixer.play(9);
  };
  $("#music").onclick = () => {
    mixer.music = !mixer.music;
    $("#music").textContent = mixer.music ? "Music on" : "Music off";
  };
  let studio, spatial, mode, oil, last, popup = "", heartCount = -1;
  const standalone = $("#game-data").textContent!=="null";
  const inGame = () => mode !== "studio";
  const guide = $("#pad-guide");
  const running = () => inGame() && !popup && !guide.open;
  const controls = new Controls({
    running:()=>running() || !!(studio?.session && !studio.session.paused && !studio.session.result),
    spatial: () => mode === 3 || !!studio?.session, onAction, onPad, onChange: updatePrompts, oil: mixer.oil.exports
  });
  let hintUntil = 0;
  function updatePrompts() {
    const type = controls.prompts;
    hintUntil = performance.now() + 3800;
    $("#hint").innerHTML = prompts(type, mode === 3);
    $("#controls").classList.toggle("active-pad", type === "gamepad");
    $("#bindings").innerHTML = prompts(type, mode === 3, true);
    $("#connect").textContent = explain(type, controls.connected, mode === 3);
    for (const option of guide.querySelectorAll("[data-layout]")) {
      option.setAttribute("aria-pressed", String(controls.layout === option.dataset.layout));
    }
    $("#done").innerHTML = (type === "gamepad" ? padGlyph("A") : "") + "Back to game";
    if (popup) popupButtons();
  }
  function showGuide() {
    controls.clear();
    updatePrompts();
    guide.showModal();
  }
  function closeGuide() {
    guide.close();
    controls.clear();
    last = performance.now();
    hintUntil = last + 3800;
    $("#controls").blur();
  }
  for (const el of guide.querySelectorAll("[data-layout]")) el.onclick = () => controls.setLayout(el.dataset.layout);
  $("#controls").onclick = showGuide;
  $("#close-guide").onclick = $("#done").onclick = closeGuide;
  guide.addEventListener("cancel", e => { e.preventDefault(); closeGuide(); });
  guide.addEventListener("click", e => {
    if (e.target !== guide) return;
    const r = guide.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeGuide();
  });
  function onPad(edges) {
    if (studio?.session) {
      mixer.unlock();
      if (edges & padAction.pause) { studio.pauseTest();return true; }
      if ((edges & padAction.confirm) && (studio.session.paused || studio.session.result)) { studio.resumeTest();return true; }
      if ((edges & padAction.restart) && (studio.session.paused || studio.session.result)) { studio.test();return true; }
      return false;
    }
    if (!inGame()) return false;
    mixer.unlock();
    if (guide.open) {
      if (edges & (padAction.confirm | padAction.back | padAction.pause | padAction.help)) closeGuide();
      else if (edges & 3) {
        const choices = ["auto","keyboard","gamepad","touch"];
        controls.setLayout(choices[(choices.indexOf(controls.layout) + (edges & 1 ? 3 : 1)) % 4]);
      }
      return true;
    }
    if (edges & padAction.help) { showGuide(); return true; }
    if (edges & padAction.swap) { select(mode === 2 ? 3 : 2); return true; }
    if (popup) {
      if (edges & padAction.confirm) $("#continue").click();
      else if (edges & padAction.restart) reset();
      else if (edges & (padAction.pause | padAction.back) && popup === "Paused") togglePause();
      return true;
    }
    if (edges & padAction.pause) { togglePause(); return true; }
    return false;
  }
  $("#hearts").innerHTML = heart.repeat(3);
  $("#score-note").src = art.get(122).src;
  function select(next) {
    controls.clear();
    if (next === "studio") {
      studio ??= new Editor(module,art,mixer,message,controls);
      studio.start();
    } else {
      studio?.stop();
    }
    if (next !== "studio" && !games.has(next)) {
      const newGame = new Oil(module);
      newGame.call(1, next);
      games.set(next, newGame);
    }
    if (next === 3 && !spatial) {
      try {
        spatial = new SpatialRenderer($("#world"));
        spatial.load(games.get(3));
      } catch (err) {
        spatial = undefined;
        console.error(err);
        message("The 3D demo needs WebGL 2. " + err.message);
        return;
      }
    }
    mode = next;
    oil = games.get(mode);
    $("#scene").hidden = mode !== 2;
    $("#world").hidden = mode !== 3;
    $("#game").hidden = !inGame();
    $("#workshop").hidden = inGame();
    document.body.dataset.mode = mode;
    document.querySelectorAll("[data-mode]").forEach(el => {
      if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(el.dataset.mode === String(mode)));
    });
    last = performance.now();
    if (!inGame()) { popup=""; return; }
    updatePrompts();
    $("#level").textContent = names[mode];
    $("#total").textContent = oil.read(field.total);
    $("#center").hidden = mode !== 3;
    setPopup(oil.read(field.pause) ? "Paused" : "");
    last = performance.now();
    score();
  }
  function score() {
    const hearts = oil.read(field.hearts);
    if (heartCount !== hearts) {
      heartCount = hearts;
      $("#hearts").setAttribute("aria-label", hearts + " hearts");
      [...$("#hearts").children].forEach((el,i) => el.classList.toggle("empty",i>=hearts));
    }
    const notes = String(oil.read(field.notes));
    if ($("#collected").textContent !== notes) $("#collected").textContent = notes;
    const banner = oil.read(field.flash) > 0 ? "Checkpoint! Hearts restored" : "";
    if ($("#notice").textContent !== banner) $("#notice").textContent = banner;
    $("#hint").classList.toggle("fade", (oil.read(field.time) > 190 && performance.now() > hintUntil) || controls.touch || !!popup);
    $("#touch").hidden = !controls.touch || !!popup;
  }
  function setPopup(state) {
    popup = state;
    controls.clear();
    $("#shade").hidden = !state;
    $("#pause").innerHTML = icon(state === "Paused" ? "play" : "pause");
    $("#pause").setAttribute("aria-label", state === "Paused" ? "Resume" : "Pause");
    $("#pause").disabled = !!state && state !== "Paused";
    if (!state) return;

    $("#result").textContent = state;
    $("#summary").textContent = `${oil.read(field.notes)} / ${oil.read(field.total)} notes  ·  ${formatTime(oil.read(field.time))}`;
    popupButtons();
  }
  function popupButtons() {
    const type = controls.prompts;
    const gamepad = type === "gamepad";
    const label = popup === "Paused" ? "Resume" : popup === "Course clear!" ? "Play " + (mode === 2 ? "3D" : "2D") : "Try again";
    $("#guide").innerHTML = prompts(type, mode === 3);
    $("#continue").innerHTML = (gamepad ? padGlyph("A") : "") + label;
    $("#retry").innerHTML = (gamepad ? padGlyph("X") : "") + "Restart";
    $("#retry").hidden = popup === "Out of hearts";
  }
  function togglePause() {
    if (!inGame() || (popup && popup !== "Paused")) return;
    oil.call(3, popup ? 0 : 1);
    setPopup(popup ? "" : "Paused");
    last = performance.now();
  }
  function reset() {
    oil.call(1, mode);
    setPopup("");
    last = performance.now();
  }
  function onAction(code) {
    if (studio?.session) {
      if(code==="Escape" && !standalone)studio.endTest();
      else if(code==="KeyM")$("#project-volume").click();
      else if(code==="KeyR")studio.test();
      else if(code==="KeyP" || code==="Escape")studio.pauseTest();
      else if(code==="ControllerDisconnected" && !studio.session.paused)studio.pauseTest();
      else if((code==="Enter" || code==="Space") && (studio.session.paused||studio.session.result))studio.resumeTest();
      else return false;
      return true;
    }
    if (mode==="studio" && (standalone || document.querySelector("dialog[open]") || document.querySelector(".drop-menu:not([hidden])")))return false;
    if (guide.open) {
      if (code === "KeyH" || code === "Escape") { closeGuide(); return true; }
      return false;
    }
    if (code === "ControllerDisconnected" && inGame()) {
      if (running()) togglePause();
      message("Controller disconnected");
      return true;
    }
    if (code === "Digit1" || code === "Digit2" || code === "Digit3") {
      document.querySelectorAll("nav button")[Number(code.slice(-1))-1].click();
      return true;
    }
    if (!inGame()) return false;
    switch (code) {
      case "KeyP": case "Escape": togglePause(); break;
      case "KeyH": showGuide(); break;
      case "KeyR": reset(); break;
      case "KeyM": $("#sound").click(); break;
      case "KeyF": $("#expand").click(); break;
      case "Space": case "Enter":
        if (popup) $("#continue").click(); else return false;
        break;
      default: return false;
    }
    return true;
  }
  $("#pause").onclick = togglePause;
  $("#reset").onclick = $("#retry").onclick = reset;
  $("#continue").onclick = () => {
    if (popup === "Paused") togglePause();
    else if (popup === "Course clear!") select(mode === 2 ? 3 : 2);
    else reset();
  };
  $("#expand").hidden = !document.fullscreenEnabled;
  $("#expand").onclick = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { message("Full screen is unavailable in this window."); }
  };
  document.addEventListener("fullscreenchange", () => {
    $("#expand").innerHTML = icon(document.fullscreenElement ? "exit" : "full");
  });
  for (const el of document.querySelectorAll("nav button")) {
    el.onclick = () => {
      if (el.dataset.mode !== String(mode)) select(el.dataset.mode === "studio" ? "studio" : Number(el.dataset.mode));
    };
  }
  window.addEventListener("blur", () => {
    controls.clear();
    if (running() && oil.read(field.started)) togglePause();
    if(studio?.session && !studio.session.paused)studio.pauseTest();
  });
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    if (document.hidden) { mixer.soundtrack(null); mixer.stopPreview(); }
    if (document.hidden && running()) togglePause();
  });
  document.addEventListener("pointerup", e => e.target.closest("button")?.blur());
  function frame(now) {
    const dt = Math.max(0, Math.min(150, now - last));
    last = now;
    if (!inGame()) {
      mixer.soundtrack(null);
      studio.frame(dt);
      requestAnimationFrame(frame);
      return;
    }
    controls.poll();
    if (running()) {
      oil.call(2, Math.round(dt * 1e6), ...controls.sample());
      for (let i=0;i<oil.read(field.sounds);i++) mixer.play(oil.read(256+i));
      const status = oil.read(field.status);
      if (status === 1 || status === 2) setPopup(status === 1 ? "Course clear!" : "Out of hearts");
    }
    if (inGame()) score();
    mixer.soundtrack(running() && !document.hidden ? (mode === 2 ? 18 : 19) : null);
    if (mode === 2) {
      fit(flat.canvas);
      oil.call(4, Math.round(1000 * flat.canvas.width / flat.canvas.height));
      flat.render(oil);
    } else if (mode === 3) spatial.render(oil);
    requestAnimationFrame(frame);
  }
  select(standalone || location.hash === "#studio" ? "studio" : location.hash === "#3d" ? 3 : 2);
  requestAnimationFrame(frame);
}

start().catch(e => { console.error(e); message("Could not start Slick. " + e.message); });
