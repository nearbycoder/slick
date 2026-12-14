import assert from "node:assert/strict";
import {existsSync, readFileSync, readdirSync} from "node:fs";
import {resolve} from "node:path";
import {Oil, button} from "../host/runtime.js";
import {makeProject,stageDocument} from "../host/projects.js";
import {compile} from "../tools/oil/host.mjs";

// Run the scripts that readers actually copy, with Studio's blank catalog.
function tryScripts(samples) {
  const kit = readFileSync("dist/site/lab/kit.oil","utf8");
  const compiler = new WebAssembly.Module(readFileSync("dist/site/lab/compiler.wasm"));
  const engine = new WebAssembly.Module(readFileSync("dist/slick.wasm"));
  for (const [slug,code] of samples) {
    const module = new WebAssembly.Module(compile(compiler, Buffer.from(kit + code)));
    for (const dim of [2,3]) {
      const editor = new Oil(engine);
      stageDocument(editor,makeProject("Example",dim,code));
      const game = new Oil(module);
      game.words.set(editor.words.subarray(4096,8064),4096);
      game.words[134] = editor.words[134];
      game.call(1);
      const step = mask => game.call(2,16666667,mask,0,0,0,1001,1001);
      if (slug === "first-game" || slug === "platformers") {
        const controls = slug === "first-game" ? button.right :
          button.jump | button.right | (dim === 3 ? button.up : 0);
        for (let i=0; i<60; i++) step(controls);
        assert.equal(game.read(80),1,slug + " point in " + dim + "D");
        assert.equal(game.read(81),1,slug + " win in " + dim + "D");
      } else if (["input","scripting","audio"].includes(slug)) {
        step(button.jump);
        assert.equal(game.read(40),1,slug + " queues the first tap");
        assert.equal(game.read(256),slug === "input" ? 9 : 10);
        step(button.jump);
        assert.equal(game.read(40),0,slug + " ignores a held button");
      }
    }
  }
}

export async function checkDocs(page, site, live) {
  const base = site + "docs/";
  await page.goto(site);
  await page.click('header a[href="docs/"]');
  assert.equal(page.url(),base);
  const links = await page.locator("#guides a:not(.version)").evaluateAll(nodes=>nodes.map(node=>node.href));
  const published = readdirSync("docs").filter(s=>s.endsWith(".md") && s!=="README.md")
    .map(s=>base + (s==="index.md" ? "" : s.slice(0,-3) + "/"));
  assert.deepEqual([...links].sort(),published.sort());
  const anchors = new Map();
  const headings = [];
  const targets = new Set();
  const samples = new Map();
  for (const [i,path] of links.entries()) {
    await page.goto(path);
    const data = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode();}));
      const href = selector => document.querySelector(selector)?.href;
      return {
        page:document.documentElement.dataset.page,
        canonical:href("link[rel=canonical]"),
        active:href("#guides [aria-current]"),
        prev:href(".pager [rel=prev]"),
        next:href(".pager [rel=next]"),
        links:[...document.links].map(link=>link.href),
        ids:[...document.querySelectorAll("[id]")].map(el=>el.id),
        headings:[...document.querySelectorAll("article h2,article h3")].map(el=>el.id),
        outline:[...document.querySelectorAll("#outline a")].map(el=>el.hash.slice(1)),
        scripts:[...document.querySelectorAll(".language-oil")].map(el=>el.textContent),
        title:document.querySelector("h1").textContent,
        unfilled:/\{\{\w+\}\}/.test(document.body.innerHTML)
      };
    });
    assert.equal(data.active,path);
    assert.equal(data.canonical,path);
    assert.equal(data.prev,links[i-1]);
    assert.equal(data.next,links[i+1]);
    assert.equal(data.unfilled,false);
    assert.equal(data.ids.length,new Set(data.ids).size,"Duplicate ID on " + path);
    assert.deepEqual(data.outline,data.headings);
    assert.ok(data.headings.length >= 2);
    headings.push(path,...data.headings.map(id => path + "#" + id));
    anchors.set(path,new Set(data.ids));
    data.links.forEach(link=>targets.add(link));
    const markdown = readFileSync("docs/" + data.page + ".md","utf8");
    assert.ok(markdown.startsWith("# " + data.title + "\n"));
    assert.deepEqual(data.scripts,[...markdown.matchAll(/^\x60{3}oil\n([\s\S]*?)^\x60{3}/gm)].map(m=>m[1]));
    if(data.scripts.length) samples.set(data.page,data.scripts.join("\n"));
    for (const width of [320,390,768,1024,1440]) {
      await page.setViewportSize({width,height:860});
      const size = await page.evaluate(()=>document.documentElement.scrollWidth);
      assert.equal(size,width,data.page + " overflow at width " + width);
    }
  }
  for (const link of targets) {
    const url = new URL(link);
    if (url.href.startsWith(site)) {
      const file = url.pathname.slice(new URL(site).pathname.length);
      assert.ok(existsSync(resolve("dist/site",file + (file.endsWith("/") || !file ? "index.html" : ""))),link);
      if (url.hash && url.href.startsWith(base)) {
        assert.ok(anchors.get(url.origin + url.pathname)?.has(url.hash.slice(1)),"Missing anchor " + link);
      }
    } else if (url.hostname === "github.com") {
      const file = url.pathname.match(/^\/nearbycoder\/slick\/(?:blob|tree)\/main\/(.*)$/);
      if (file) assert.ok(existsSync(decodeURIComponent(file[1])),"Missing source " + link);
    }
  }
  const index = await page.evaluate(async base => (await fetch(base+"search.json")).json(),base);
  const searchable = index.flat().map(({page,id}) => base + (page==="index" ? "" : page+"/") + (id ? "#"+id : ""));
  assert.deepEqual(searchable.sort(),headings.sort(),"Every section is searchable");
  tryScripts(samples);
  console.log(links.length,"guides, internal links, anchors, layouts and",samples.size,"OIL scripts passed");

  await page.goto(base);
  await page.keyboard.press("/");
  await page.fill("#query","platform_step");
  await page.waitForSelector("#results [aria-selected=true]");
  assert.equal(await page.getAttribute("#results a","href"),base + "api/#platform-controller");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.getAttribute("#query","aria-activedescendant"),"match-1");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await page.waitForURL(base+"api/#platform-controller");
  await page.keyboard.press("Control+k");
  await page.fill("#query","no-such-function-xyz");
  await page.waitForSelector("#found:text('No matches')");
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#lookup"));
  await page.setViewportSize({width:390,height:740});
  await page.click("#menu");
  await page.click("#drawer #guides a[href='../first-game/']");
  await page.waitForURL(base+"first-game/");
  await page.click("#in-page");
  await page.click('#drawer a[href="#add-the-game-rules"]');
  await page.waitForURL(base+"first-game/#add-the-game-rules");
  await page.waitForSelector("#drawer",{state:"hidden"});
  await page.click(".copy");
  await page.waitForSelector(".copy.done");
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),samples.get("first-game"));
  console.log("Docs search, keyboard navigation, mobile menus and code copying passed");

  await page.setViewportSize({width:1240,height:800});
  for (const [guide,path,title,dim,keys] of [
    ["first-game","first-game","First Pickup",2,["ArrowRight"]],
    ["platformers","platformers/2d","Ledge Hop 2D",2,["ArrowRight","Space"]],
    ["platformers","platformers/3d","Ledge Hop 3D",3,["ArrowRight","ArrowUp","Space"]]
  ]) {
    const name = title.replaceAll(" ","-") + ".slick.json";
    await page.goto(base + guide + "/");
    const copy = page.locator('article a[download][href$="' + name + '"]');
    assert.equal(await copy.count(),1);
    let file = resolve("dist/site/docs",path,name);
    if (live) {
      const [download] = await Promise.all([page.waitForEvent("download"),copy.click()]);
      assert.equal(download.suggestedFilename(),name);
      assert.ok(readFileSync(await download.path()).equals(readFileSync(file)));
      file = await download.path();
    }
    const project = JSON.parse(readFileSync(file));
    assert.equal(project.script,samples.get(guide));
    assert.equal(project.dimension,dim);
    await page.click('article a[href$="' + path + '/play/"]');
    await page.waitForSelector("body.standalone.testing");
    assert.equal(await page.title(),title);
    await win(page,keys);
    await page.goto(site + "play/#studio");
    await page.waitForSelector("#library button");
    await page.setInputFiles("#open-file",{name,mimeType:"application/json",buffer:readFileSync(file)});
    await page.waitForFunction(name=>document.querySelector("#project").textContent.includes(name),title);
    await page.click("#edit-code");
    assert.equal(await page.inputValue("#oil-source"),project.script);
    await page.click("#script-close");
    await page.click("#test-game");
    await page.waitForSelector("body.testing");
    await win(page,keys);
    console.log(title,"won in its standalone player and imported Studio project");
  }
}

async function win(page,keys) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.waitForSelector("#end-game:not([hidden])");
    assert.equal(await page.textContent("#end-game h2"),"You win!");
    assert.match(await page.textContent("#game-points"),/1/);
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
}
