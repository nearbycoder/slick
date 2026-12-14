import assert from "node:assert/strict";
import {existsSync, mkdirSync, readFileSync} from "node:fs";
import {extname, resolve, sep} from "node:path";
import {openBrowser, trackErrors} from "./browser.mjs";
import {checkDocs} from "./docs.mjs";

const url = "https://nearbycoder.github.io/slick/";
const live = process.argv.includes("--live");
const root = resolve("dist/site");
const out = ".cache/site";
mkdirSync(out, {recursive:true});
const browser = await openBrowser();
const mime = {
  ".html":"text/html", ".css":"text/css", ".js":"application/javascript",
  ".mjs":"application/javascript", ".wasm":"application/wasm", ".webp":"image/webp",
  ".woff2":"font/woff2", ".svg":"image/svg+xml", ".wav":"audio/wav",
  ".oil":"text/plain", ".png":"image/png", ".json":"application/json"
};

// Resolve files under the same project path that Pages uses, without a server.
async function local(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname.slice("/slick/".length));
  const file = resolve(root, path + (path.endsWith("/") || !path ? "index.html" : ""));
  if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({status:404});
  return route.fulfill({path:file, contentType:mime[extname(file)]});
}

async function checkLayout(page) {
  for (const [width,height] of [[320,640],[390,844],[568,320],[768,1024],[844,390],[1024,768],[1440,920]]) {
    await page.setViewportSize({width,height});
    const overflow = await page.evaluate(() => {
      const boxes = document.querySelectorAll("h1,h2,.button,.game,nav,.lab,.terminal,.player-bar,.square,.switch");
      return [...boxes].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width && (rect.x < -1 || rect.right > innerWidth + 1);
      }).map(el => el.outerHTML.slice(0,80));
    });
    assert.deepEqual(overflow, [], "Layout at " + width + "px " + JSON.stringify(overflow));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth), width);
    if (width === 390 || width === 568) {
      await page.click("#toggle");
      assert.equal(await page.getAttribute("#toggle","aria-expanded"), "true");
      const nav = page.locator("#links");
      assert.ok(await nav.isVisible());
      const box = await nav.boundingBox();
      assert.ok(box.y + box.height <= height + 1,"Mobile navigation fits the viewport");
      await page.keyboard.press("Escape");
      assert.ok(await nav.isHidden());
      await page.click("#toggle");
      await page.click('#links a[href="#engine"]');
      assert.ok(await nav.isHidden());
      assert.equal(page.url(), url + "#engine");
    }
  }
  await page.click("[data-view='2d']");
  assert.ok(await page.isVisible("#world-2d") && await page.isHidden("#world-3d"));
  await page.keyboard.press("ArrowRight");
  assert.ok(await page.isVisible("#world-3d") && await page.isHidden("#world-2d"));
  console.log("Layout, mobile navigation, keyboard and 2D/3D artwork passed");
}

async function example(page) {
  const original = readFileSync("site/jump.oil", "utf8");
  assert.equal(await page.textContent("#source"), original);
  await page.locator("#jump").scrollIntoViewIfNeeded();
  const peaks = [];
  for (const speed of [250,120,310]) {
    if (speed !== 250) await page.locator("#strength").press(speed === 120 ? "Home" : "End");
    const code = original.replace("launch(250,", "launch(" + speed + ",");
    assert.equal(await page.textContent("#source"), code);
    await page.click('#run');
    await page.waitForFunction(() => !document.querySelector("#run").disabled);
    assert.ok(await page.isHidden("#lab-error"), await page.textContent("#lab-error"));
    const peak = await page.textContent("#peak");
    assert.match(peak, /^Peak \d+\.\d{2} m$/);
    peaks.push(Number(peak.split(" ")[1]));
  }
  assert.deepEqual(peaks, [3,0.66,4.65]);
  assert.ok(await page.locator("#effect").evaluate(el=>el.currentTime > 0));
  assert.ok(await page.locator("#jump").evaluate(c=>c.getContext("2d").getImageData(200,200,1,1).data[3] === 255));
  await page.click("[data-copy='source']");
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()), await page.textContent("#source"));
  await page.locator(".lab").screenshot({path:out + "/lab.png"});
  console.log("Displayed OIL, clipboard, compiler, jump heights and audio passed", peaks);
}

async function exportIsland(page) {
  for (const [view,ext] of [["2d","png"],["3d","glb"]]) {
    await page.click('[data-view="' + view + '"]');
    const [asset] = await Promise.all([page.waitForEvent("download"), page.click("#asset")]);
    const name = "Slick-Island." + ext;
    assert.equal(asset.suggestedFilename(),name);
    await asset.saveAs(out + "/" + name);
    const bytes = readFileSync(out + "/" + name);
    if (ext === "glb") {
      assert.equal(bytes.toString("ascii",0,4),"glTF");
      assert.equal(bytes.readUInt32LE(8),bytes.length);
      const gltf = JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
      assert.ok(gltf.meshes.length > 10 && gltf.nodes.length > 100);
    } else {
      assert.equal(bytes.toString("ascii",1,4),"PNG");
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1640,1340]);
    }
  }
  console.log("OIL island exported as a PNG and a GLB");
}

async function games(page) {
  const games = [
    ["Clover Run", 'body[data-mode="2"]'],
    ["Windmill Heights", 'body[data-mode="3"]'],
    ["Comet Courier", "body.standalone.testing"]
  ];
  for (const [name,selector] of games) {
    const card = page.locator('[data-game="' + name + '"]');
    await card.click();
    const frame = page.frameLocator("#screen iframe");
    await frame.locator(selector).waitFor();
    assert.equal(await page.textContent("#playing"), name);
    assert.equal(await page.getAttribute("#external","href"), new URL(await card.getAttribute("href"), url).href);
    await page.waitForFunction(()=>document.activeElement === document.querySelector("#screen iframe"));
    if (name === "Comet Courier") {
      await page.keyboard.down("w");
      await frame.locator("#game-points").filter({hasText:"1"}).waitFor();
      await page.keyboard.up("w");
    } else {
      await page.keyboard.press("p");
      await frame.locator("#shade").waitFor();
      assert.equal(await frame.locator("#result").textContent(), "Paused");
    }
    if (name === "Clover Run" && await page.isVisible("#full")) {
      await page.click("#full");
      await page.waitForFunction(()=>document.fullscreenElement === document.querySelector("#viewport"));
      await page.click("#full");
      await page.waitForFunction(()=>!document.fullscreenElement);
    }
    await page.click("#exit");
    await page.locator("#screen iframe").waitFor({state:"detached"});
    assert.ok(await page.isHidden("#player"));
    console.log(name, "opened, accepted keyboard input and closed");
  }
}

async function setup(page) {
  for (const os of ["windows", "unix"]) {
    await page.click('[data-os="' + os + '"]');
    const cmd = "git clone https://github.com/nearbycoder/slick.git\ncd slick\n" + (os === "windows" ? ".\\slick.cmd run" : "./slick run");
    assert.equal(await page.textContent("#commands"),cmd);
    await page.click("[data-copy='commands']");
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),cmd);
  }
  const link = page.locator('[download="Slick.html"]');
  // Chromium downloads bypass request interception. Exercise the actual
  // download on Pages and compare the linked file in the local fixture.
  let file;
  if (live) {
    const [download] = await Promise.all([page.waitForEvent("download"),link.click()]);
    assert.equal(download.suggestedFilename(),"Slick.html");
    file = await download.path();
  } else {
    file = resolve(root, await link.getAttribute("href"));
  }
  assert.ok(readFileSync(file).equals(readFileSync("dist/index.html")), "Offline player differs from this build");
  await page.click(".pitch [href='play/#studio']");
  await page.waitForSelector("#library button");
  assert.equal(page.url(), url + "play/#studio");
  await page.click("#new-game");
  await page.fill("#game-name","Island import test");
  await page.click('[data-newdim="3"]');
  await page.click('#new-form [type="submit"]');
  await page.waitForFunction(()=>document.querySelector("#library").children.length===3);
  await page.setInputFiles("#asset-files",["glb","png"].map(ext=>resolve(out,"Slick-Island." + ext)));
  await page.waitForFunction(()=>document.querySelector("#library").children.length===5);
  await page.click("#library button:nth-child(4)");
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===1);
  await page.screenshot({path:out + "/studio-island.png"});
  console.log("Setup commands, offline file and Studio asset import passed");
}

try {
  const page = await browser.newPage({permissions:["clipboard-read","clipboard-write"],reducedMotion:"reduce"});
  const errors = trackErrors(page);
  if (!live) await page.route(url + "**", local);
  page.on("response", r => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  page.on("pageerror", e => console.error(e));
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>{ img.loading="eager"; return img.decode(); }));
  });
  assert.deepEqual(await page.evaluate(async () => {
    const preview = new Image();
    preview.src = document.querySelector('meta[property="og:image"]').content;
    await preview.decode();
    return [preview.naturalWidth,preview.naturalHeight];
  }),[1200,630]);
  await checkLayout(page);
  await exportIsland(page);
  await example(page);
  await games(page);
  await setup(page);
  await checkDocs(page, url, live);
  const plain = await browser.newPage({javaScriptEnabled:false,viewport:{width:360,height:640}});
  if (!live) await plain.route(url + "**",local);
  await plain.goto(url+"docs/first-game/");
  await plain.click('a[href="#guides"]');
  await plain.click('#guides a[href="../api/"]');
  await plain.waitForURL(url+"docs/api/");
  assert.ok(await plain.isVisible("#platform-controller"));
  await plain.close();
  console.log("Mobile documentation works without JavaScript");
  assert.deepEqual(errors, []);
  console.log(live ? "Live GitHub Pages verified" : "Local production build verified");
} finally {
  await browser.close();
}
