import { icon } from "./icons.js";

const keyboard = [["A D","Move"],["Space","Jump"],["Shift","Run"]];
const gamepad = [["LS","Move"],["A","Jump"],["X","Run"]];
function bindings(type, spatial, full) {
  let items;
  if (type === "gamepad") {
    items = [...gamepad];
    if (spatial) items.push(["RS","Camera"]);
    if (!full) return [...items,["Y","Switch"]];
    items[0] = ["LS D-pad","Move"];
    items[2] = ["X RT","Run"];
    if (spatial) items.push(["LB RB","Turn camera"]);
    items.push(["B",spatial ? "Recenter / back" : "Back in menus"]);
    return [...items, ["Y","Switch 2D / 3D"],["Start","Pause"],["Back","Controls"]];
  }
  if (type === "touch") {
    items = [["Stick","Move"],["Jump","Jump"],["Run","Run"]];
    if (spatial) items.push(["Drag","Camera"],["Center","Recenter"]);
    return [...items, ["Pause","Pause"]];
  }
  items = [...keyboard];
  items[0] = [spatial ? "W A S D" : "← →", "Move"];
  if (!full) return spatial ? [...items,["Q E","Camera"]] : items;
  items[0] = [spatial ? "WASD Arrows" : "A D ← →", "Move"];
  items[1] = ["Space LMB","Jump"];
  items[2] = ["Shift MMB","Run"];
  if (spatial) items.push(["Q E RMB","Turn camera"],["Wheel","Pitch"],["C","Recenter"]);
  return [...items,["1 2","Switch 2D / 3D"],["P Esc","Pause"],["R","Restart"],["M","Sound"],["H","Controls"]];
}
const caps = { LMB:"Left click",RMB:"Right drag",MMB:"Middle click", Arrows:"Arrows" };
export function padGlyph(key) {
  const kind = ["A","B","X","Y"].includes(key) ? "face" : ["LS","RS"].includes(key) ? "analog" : "shoulder";
  return `<b class="padGlyph ${kind} padGlyph-${key}" aria-label="${key}">${key}</b>`;
}
function glyph(key,type) {
  if (type === "gamepad") return padGlyph(key);
  if (type === "touch" && !["Stick","Drag"].includes(key)) return `<kbd>${icon(key.toLowerCase())}</kbd>`;
  return `<kbd>${caps[key] || key}</kbd>`;
}
export function prompts(type,spatial,full=false) {
  return bindings(type,spatial,full).map(([label,action]) =>
    `<span><i>${label.split(" ").map(k => glyph(k,type)).join("")}</i>${action}</span>`).join("");
}
export function explain(type, connected, spatial) {
  if (type === "gamepad") return connected ?
    "Controller connected. Press A to confirm or B to go back." :
    "Press a button on a connected controller. These prompts work with standard gamepads.";
  if (type === "touch") return "Use the stick and buttons together. Hold jump to go higher.";
  return "Hold jump for height. Land on a bug to bounce." + (spatial ? " Drag with the right mouse button to look around." : " Collect the notes and ring the bell.");
}
