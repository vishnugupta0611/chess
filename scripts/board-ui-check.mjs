import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});

try {
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__playedFrequencies = [];
    window.AudioContext = class {
      state = "suspended";
      currentTime = 0;
      destination = {};
      async resume(){this.state="running"}
      async close(){this.state="closed"}
      createOscillator(){return {type:"",frequency:{setValueAtTime(value){window.__playedFrequencies.push(value)}},connect(){},start(){},stop(){}}}
      createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
    };
  });
  const errors=[];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:3100/play/bot");
  await page.getByLabel("Time control").selectOption("untimed");
  await page.getByLabel("Your pieces").selectOption("w");
  await page.getByRole("button",{name:"Start game"}).click();
  await page.waitForURL("**/game/*");
  await page.getByRole("heading",{name:"Your move"}).waitFor();
  const board = page.getByRole("group",{name:"Chessboard"});
  for(const [width,height] of [[1440,900],[1024,600],[768,1024],[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height});
    const metrics = await page.evaluate(()=>{
      const board=document.querySelector(".board").getBoundingClientRect();
      const footer=document.querySelector("body > footer");
      return {boardWidth:board.width,boardHeight:board.height,top:board.top,bottom:board.bottom,
        overflow:document.documentElement.scrollWidth>innerWidth,footerVisible:footer && getComputedStyle(footer).display!=="none"};
    });
    assert(!metrics.overflow,`horizontal overflow at ${width}x${height}`);
    assert(!metrics.footerVisible,"footer visible in game");
    assert(Math.abs(metrics.boardWidth-metrics.boardHeight)<2,"board not square");
    assert(metrics.top>=0 && metrics.bottom<=height,`board clipped at ${width}x${height}: ${JSON.stringify(metrics)}`);
    console.log(`${width}x${height}: board ${Math.round(metrics.boardWidth)}px`);
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByText("🎨 Board").click();
  for(const boardName of ["Jungle","Walnut","Ocean","Slate","Sand"]) {
    await page.getByRole("button",{name:boardName+" board"}).click();
    assert.equal(await page.getByRole("button",{name:boardName+" board"}).getAttribute("aria-pressed"),"true");
    for(const pieceName of ["Reference","Classic","Flat","Traditional"]) {
      await page.getByRole("button",{name:pieceName+" pieces"}).click();
      assert.equal(await page.getByRole("button",{name:pieceName+" pieces"}).getAttribute("aria-pressed"),"true");
      assert.equal(await page.getByRole("button",{name:boardName+" board"}).getAttribute("aria-pressed"),"true");
    }
  }
  await page.getByRole("button",{name:"Close board settings"}).click();
  assert.equal(await page.getByRole("button",{name:"Sand board"}).isVisible(),false);
  await page.getByText("🎨 Board").click();
  await page.reload();
  await board.waitFor();
  assert((await board.getAttribute("class")).includes("board-theme-sand"));
  assert((await board.getAttribute("class")).includes("piece-set-glyph"));
  await page.getByRole("button",{name:"e2 white pawn"}).click();
  await page.getByRole("button",{name:"e4 empty, legal destination"}).click();
  await page.getByRole("heading",{name:"Bot soch raha hai…"}).waitFor();
  await page.getByRole("heading",{name:"Your move"}).waitFor({timeout:20000});
  assert((await page.evaluate(()=>window.__playedFrequencies.length))>0,"move sound should play after board interaction");
  await page.getByRole("button",{name:"🔉 Move sounds on"}).click();
  const soundsBeforeMute=await page.evaluate(()=>window.__playedFrequencies.length);
  await page.getByRole("button",{name:"g1 white knight"}).click();
  await page.getByRole("button",{name:/^f3 empty, legal destination/}).click();
  await page.getByRole("heading",{name:"Your move"}).waitFor({timeout:20000});
  assert.equal(await page.evaluate(()=>window.__playedFrequencies.length),soundsBeforeMute,"muted move sounds must stay silent");
  await page.getByText("Moves · 4").click();
  assert((await page.locator(".moves").innerText()).includes("e4"));
  await page.getByText("More options").click();
  await page.getByRole("button",{name:"Flip board"}).click();
  assert((await board.locator(".square").first().getAttribute("aria-label")).startsWith("h1"));
  assert.deepEqual(errors,[]);
  console.log("PASS board themes, independent pieces, persistence, legal move, bot reply, move history");
} finally {
  await browser.close();
}
