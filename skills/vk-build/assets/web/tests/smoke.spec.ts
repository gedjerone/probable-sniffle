import { test, expect } from "@playwright/test"

for (const width of [375, 1440]) {
  test(`home ${width}`, async ({page})=>{
    await page.setViewportSize({width,height:820})
    await page.goto(process.env.TEST_URL ?? "http://127.0.0.1:8787")
    await expect(page.getByRole("heading",{level:1})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    const add=page.getByRole("button",{name:"Добавить: Книга"})
    if (await add.count()) {
      await add.click()
      await expect(page.locator("output")).toContainText("1490")
    }
    await page.screenshot({path:`test-results/home-${width}.png`,fullPage:true})
  })
}
