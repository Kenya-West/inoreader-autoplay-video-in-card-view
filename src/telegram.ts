declare const GM: {
  xmlHttpRequest(options: {
    method: "GET"; url: string; anonymous: true; timeout: number;
  }): Promise<{ status: number; responseText: string }>;
};

/** Accept only public message links, never invite links, private posts or query strings. */
export function postId(anchor: HTMLAnchorElement | null) {
  if (!anchor || anchor.origin !== "https://t.me") return;
  return anchor.pathname.match(/^\/(?:s\/)?([a-z0-9_]{2,}\/\d+)\/?$/i)?.[1];
}

export function mediaUrl(value?: string | null) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return;
  if (/^(?:[\w-]+\.)*cdn-telegram\.org$|^cdn-?\d*\.(?:telegram\.org|telesco\.pe)$/i.test(url.hostname)) {
    return url.href;
  }
}

export async function embed(post: string) {
  const response = await GM.xmlHttpRequest({
    method: "GET",
    url: `https://t.me/${post}?embed=1`,
    anonymous: true,
    timeout: 12000,
  });
  if (response.status !== 200) throw new Error("Telegram post unavailable");
  // Keep remote markup inert. Only the validated media URLs leave this template.
  const template = document.createElement("template");
  template.innerHTML = response.responseText;
  const message = template.content.querySelector(".tgme_widget_message");
  if (!message || (message.getAttribute("data-post") ?? post).toLowerCase() !== post.toLowerCase()) {
    throw new Error("No matching Telegram post");
  }
  return message;
}
