import { initial, type Model } from "../lib/cards/model";

// A single same-tab navigation. No names in the URL or browser storage.
export let pendingReply: Model | undefined;
export function prepareReply({ sender, recipient }: Model) {
  pendingReply = {
    ...initial, recipient: sender.trim(), sender: recipient.trim(), custom: true,
    draft: "Спасибо за открытку! Пусть в новом году будет больше поводов для улыбок и встреч с близкими.",
  };
}
export function clearReply() {
  pendingReply = undefined;
}
