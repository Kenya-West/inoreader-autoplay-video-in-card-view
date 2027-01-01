import { embed, mediaUrl, postId } from "./telegram";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const selector = "#reader_pane.reader_pane_view_style_3 .ar.article_tile.article_current:not(.hidden)";

function selected() {
  if (document.hidden) return;
  if (document.querySelector("#article_dialog")?.getClientRects().length) return;
  const card = document.querySelector(selector);
  if (!card?.querySelector(".article_video_div")) return;
  const box = card.querySelector<HTMLElement>(".article_tile_content_wraper .article_tile_picture");
  const post = postId(box?.closest("a[href]") ?? null);
  if (box && post) return { box, post };
}

type Preview = { box: HTMLElement; post: string; player?: HTMLVideoElement; resize?: ResizeObserver };
let current: Preview | undefined;

function stop(preview?: Preview) {
  if (!preview) return;
  preview.resize?.disconnect();
  const player = preview.player;
  if (!player) return;
  player.pause();
  player.remove();
  player.removeAttribute("src");
  player.load();
}

async function start(preview: Preview) {
  const { box, post } = preview;
  const message = await embed(post);
  const src = mediaUrl(message.querySelector("video[src], video source[src]")?.getAttribute("src"));
  const active = selected();
  if (!src || current !== preview || active?.box !== box || active.post !== post) return;

  // Keep the thumbnail in the layout so the copy button and dynamic height
  // still work and the cover reappears instantly if the video fails.
  const player = document.createElement("video");
  preview.player = player;
  player.className = "kw-telegram-preview";
  player.setAttribute("aria-label", "Telegram video preview");
  player.muted = true;
  player.loop = true;
  player.controls = true;
  player.playsInline = true;
  player.preload = "metadata";
  player.volume = 0.6;
  player.style.cssText = "position:absolute; object-fit:contain; background:black";
  for (const type of ["mousedown", "click", "dblclick", "keydown"]) {
    player.addEventListener(type, event => event.stopPropagation());
  }
  player.addEventListener("error", () => stop(preview), { once: true });
  const wrapper = box.closest<HTMLElement>(".article_tile_content_wraper")!;
  const fit = () => {
    player.style.left = box.offsetLeft + "px";
    player.style.top = box.offsetTop + "px";
    player.style.width = box.offsetWidth + "px";
    player.style.height = box.offsetHeight + "px";
    player.style.borderRadius = getComputedStyle(box).borderRadius;
  };
  fit();
  preview.resize = new ResizeObserver(fit);
  preview.resize.observe(box);
  wrapper.append(player);
  player.src = src;
  // If autoplay is blocked the native controls are still available.
  if (!reducedMotion.matches) player.play().catch(() => {});
}

function refresh() {
  const next = selected();
  if (current && next?.box === current.box && next.post === current.post) return;
  stop(current);
  current = next;
  // A slow response from one card must never block a newer selection.
  if (current) start(current).catch(() => { /* Leave the original cover intact. */ });
}

new MutationObserver(records => {
  if (records.some(r => r.type === "childList" || (r.target instanceof Element &&
      r.target.matches("#reader_pane, .ar, #article_dialog, .article_video_div, .article_tile_content_wraper > a")))) {
    refresh();
  }
}).observe(document.body, { subtree: true, childList: true, attributeFilter: ["class", "href", "hidden", "style"] });
document.addEventListener("visibilitychange", refresh);
window.addEventListener("pagehide", () => {
  stop(current);
  current = undefined;
});
window.addEventListener("pageshow", refresh);
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) current?.player?.pause();
});
refresh();
