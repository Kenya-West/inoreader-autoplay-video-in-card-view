import { setupAudio } from "./audio";
import { embed, mediaUrl, postId } from "./telegram";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const selector = "#reader_pane.reader_pane_view_style_3 .ar.article_tile.article_current:not(.hidden)";

function selected() {
  if (document.hidden) return;
  const card = document.querySelector(selector);
  if (!card?.querySelector(".article_video_div")) return;
  const box = card.querySelector<HTMLElement>(".article_tile_content_wraper .article_tile_picture");
  const post = postId(box?.closest("a[href]") ?? null);
  if (!box || !post) return;

  const dialog = document.querySelector("#article_dialog");
  if (dialog?.getClientRects().length) {
    const article = postId(dialog.querySelector("a.article_title_link[href]"));
    const slot = dialog.querySelector<HTMLVideoElement>(".article_content video");
    if (slot && article === post) return { box, post, slot };
    return;
  }
  // The overlay can be opening before the article contents are rendered.
  if (!document.body.classList.contains("article-open")) return { box, post };
}

type Preview = {
  box: HTMLElement;
  post: string;
  player?: HTMLVideoElement;
  original?: HTMLVideoElement;
  resize?: ResizeObserver;
};
let current: Preview | undefined;
const applyAudio = setupAudio(() => current?.player);

function stop(preview?: Preview) {
  if (!preview) return;
  preview.resize?.disconnect();
  const player = preview.player;
  if (!player) return;
  preview.player = undefined;
  player.pause();
  if (preview.original) player.replaceWith(preview.original);
  else player.remove();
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
  applyAudio(player);
  player.loop = true;
  player.controls = true;
  player.playsInline = true;
  player.preload = "metadata";
  for (const type of ["mousedown", "click", "dblclick"]) {
    player.addEventListener(type, event => event.stopPropagation());
  }
  player.addEventListener("keydown", event => {
    if (event.key !== "Escape") event.stopPropagation();
  });
  player.addEventListener("error", () => stop(preview), { once: true });
  place(preview, active.slot);
  player.src = src;
  if (reducedMotion.matches) return;
  try {
    await player.play();
  } catch (error) {
    // Browsers may require a user gesture before allowing sound. Retry only
    // this player, without changing the saved preference for the next card.
    if ((error as DOMException).name !== "NotAllowedError" || player.muted ||
        preview.player !== player || reducedMotion.matches) return;
    player.muted = true;
    await player.play();
  }
}

function place(preview: Preview, slot?: HTMLVideoElement) {
  const { player, box } = preview;
  if (!player || slot === player) return;
  const wrapper = box.closest<HTMLElement>(".article_tile_content_wraper")!;
  if (!slot && player.parentElement === wrapper) return;

  // Move the same player so time, sound and a manual pause survive Enter/Escape.
  preview.resize?.disconnect();
  if (preview.original) player.replaceWith(preview.original);
  preview.original = slot;
  if (slot) {
    slot.autoplay = false;
    slot.pause();
    slot.replaceWith(player);
    player.style.cssText = "display:block; max-width:100%; max-height:80vh; margin:auto; background:black";
    return;
  }

  player.style.cssText = "position:absolute; object-fit:contain; background:black";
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
}

function refresh() {
  const next = selected();
  if (current && next?.box === current.box && next.post === current.post) {
    place(current, next.slot);
    return;
  }
  stop(current);
  current = next && { box: next.box, post: next.post };
  // A slow response from one card must never block a newer selection.
  if (current) start(current).catch(() => { /* Leave the original cover intact. */ });
}

new MutationObserver(records => {
  if (records.some(r => r.type === "childList" || (r.target instanceof Element &&
      r.target.matches("body, #reader_pane, .ar, #article_dialog, #article_dialog_wrapper, " +
        "#article_dialog_scroll_overlay, .article_title_link, .article_video_div, .article_tile_content_wraper > a")))) {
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
