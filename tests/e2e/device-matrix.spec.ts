import { expect, test } from "@playwright/test";

// The runner emulates viewport and touch input, not physical hardware or Safari.
for (const [label,width,height] of [
  ["narrow phone",320,568],["phone landscape",844,390],["tablet",768,1024],
  ["desktop",1440,900],
] as const) {
  test.describe(label, () => {
    test.use({viewport:{width,height},hasTouch:label!=="desktop",reducedMotion:"reduce"});
    test("gallery and free studio fit the viewport",async ({page})=>{
      for(const path of ["/","/studio"]){
        await page.goto(path);
        await expect(page.locator("canvas").first()).toBeAttached();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
        if(path==="/"){
          const next=page.getByRole("button",{name:"Следующий стиль",exact:true});
          await next.focus();
          await page.keyboard.press("ArrowRight");
          await expect(page.locator(".caption small")).toHaveText("2 / 16");
        } else {
          const format=page.getByRole("combobox",{name:"Формат холста"});
          const initial=await format.inputValue();
          const choices=await format.locator("option").evaluateAll(nodes=>nodes.map(node=>(node as HTMLOptionElement).value));
          const alternative=choices.find(value=>value!==initial)!;
          await format.selectOption(alternative);
          await expect(format).toHaveValue(alternative);
          await page.getByRole("button",{name:"Отменить",exact:true}).click();
          await expect(format).toHaveValue(initial);
        }
      }
    });
  });
}
test.describe("browser-dispatched touch input",()=>{
  test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  test("one horizontal swipe advances exactly once; vertical and reversed drags do not",async({page,browserName})=>{
    test.skip(browserName!=="chromium","Touch injection in this test uses Chromium CDP.");
    await page.goto("/");
    const caption=page.locator(".caption small");
    await expect(caption).toHaveText("1 / 16");
    const deck=page.locator(".deck");
    const cdp=await page.context().newCDPSession(page);
    async function gesture(moves:number[][]){
      await deck.scrollIntoViewIfNeeded();
      const b=(await deck.boundingBox())!;
      const x=b.x+b.width/2,y=b.y+b.height/2;
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      for(const [dx,dy] of moves){
        await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx,y:y+dy}]});
      }
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    }
    await gesture([[-16,0],[-48,1],[-85,2]]);
    await expect(caption).toHaveText("2 / 16");
    await gesture([[14,1],[26,1],[4,0]]);
    await expect(caption).toHaveText("2 / 16");
    await gesture([[1,-16],[2,-44],[3,-70]]);
    await expect(page.locator("#panel")).toBeVisible();
    await page.locator(".workspace").evaluate(el => el.scrollTo(0, el.scrollHeight));
    await expect(page.locator(".formats")).toBeInViewport();
    await expect(caption).toHaveText("2 / 16");
  });
});
