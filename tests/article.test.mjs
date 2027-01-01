import { test } from "node:test";
import assert from "node:assert/strict";
import { withFixture } from "kw-userscript-harness/testing";

const fixture = "tests/article.html";

async function select(page, id) {
  await page.evaluate(id => {
    for (const row of document.querySelectorAll(".ar")) row.classList.toggle("article_current", row.id === id);
  }, id);
}

function answer(route, id) {
  return route.fulfill({
    contentType: "text/html",
    body: `<div class="tgme_widget_message" data-post="fixture/${id}">
      <video src="https://cdn1.telesco.pe/${id}.mp4"></video></div>`,
  });
}

test("previews only the latest selection, follows the cover and stops on article open", { timeout: 16000 }, async () => {
  await withFixture(fixture, async page => {
    // The extension requests the embed; the page requests the actual media.
    const first = Promise.withResolvers();
    const requests = [];
    await page.context().route("https://t.me/**", route => {
      if (route.request().url().includes("/1?")) return first.resolve(route);
      return answer(route, 2);
    });
    const video = Promise.withResolvers();
    await page.route("https://cdn1.telesco.pe/**", route => {
      requests.push(route.request().url());
      video.resolve(route);
    });
    await select(page, "one");
    const slow = await first.promise;
    assert.equal(slow.request().url(), "https://t.me/fixture/1?embed=1");
    await select(page, "two");
    // Some browser/manager combinations serialize requests to the same host.
    // Release the first response after the selection has already moved.
    await answer(slow, 1);
    const player = page.locator("#two video");
    await player.waitFor();
    await video.promise;
    assert.deepEqual(requests, ["https://cdn1.telesco.pe/2.mp4"]);
    assert.deepEqual(await player.evaluate(el => [el.muted, el.loop, el.controls, el.src]),
      [true, true, true, "https://cdn1.telesco.pe/2.mp4"]);
    await page.locator("#two .article_tile_picture").evaluate(box => { box.style.height = "170px"; });
    await page.waitForFunction(() => document.querySelector("#two video")?.offsetHeight === 170);
    assert.equal(await page.locator("video").count(), 1);
    await page.evaluate(() => {
      const dialog = document.createElement("section");
      dialog.id = "article_dialog";
      dialog.textContent = "Article";
      document.body.append(dialog);
    });
    await page.locator("video").waitFor({ state: "detached" });
    await (await video.promise).abort().catch(() => {});
    assert.equal(await page.locator(".article_tile_picture:visible").count(), 2);
  });
});

test("rejects non-post URLs and leaves the original card on media failure", { timeout: 16000 }, async () => {
  await withFixture(fixture, async page => {
    const urls = [];
    await page.context().route("https://t.me/**", route => {
      urls.push(route.request().url());
      return answer(route, 2);
    });
    await page.route("https://cdn1.telesco.pe/**", route => route.abort());
    await page.locator("#one a").evaluate(a => { a.href = "https://t.me/c/123/4"; });
    await select(page, "one");
    const failure = page.waitForEvent("requestfailed", { predicate: r => r.url().endsWith("2.mp4"), timeout: 5000 });
    await select(page, "two");
    await failure;
    await page.locator("video").waitFor({ state: "detached" });
    assert.deepEqual(urls, ["https://t.me/fixture/2?embed=1"]);
    assert.equal(await page.locator("#two .article_tile_picture").isVisible(), true);
  });
});
