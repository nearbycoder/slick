import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const url = (file="dist/index.html") => pathToFileURL(resolve(file)).href;
export const openBrowser = (extraFlags=[]) => chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:"chrome"}),
  args:["--enable-unsafe-swiftshader","--ignore-gpu-blocklist",...extraFlags],
  headless:true
});
export function trackErrors(page) {
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,250));});
  page.setDefaultTimeout(12000);
  return errors;
}
