/** What can be done with a finished picture, shared by the desktop results and the phone's screen. */

import type { Attachment, ChatMessage } from '@/types';
import { attachmentUrl } from '@/utils/attachments';

export const VARIATION = 'Make a variation of this picture: same subject and style, with a different composition and details';
export const REMOVE_BACKGROUND = 'Remove the background from this picture';
export const DEFAULT_MOVEMENT = 'Bring this picture to life with gentle, natural movement';
export const NO_UPSCALE = "Upscaling isn't available yet.";

/** Every picture of a chat: the first one, its variations and its edits. */
export const finishedImages = (messages: ChatMessage[]) =>
  messages.flatMap((m) => (m.role === 'assistant' ? (m.attachments ?? []) : [])).filter((a) => a.mimeType.startsWith('image/'));

/** The request a picture was made for. */
export const requestOf = (messages: ChatMessage[], image: Attachment) =>
  messages.slice(0, messages.findIndex((m) => m.role === 'assistant' && m.attachments?.some((a) => a.id === image.id))).findLast((m) => m.role === 'user');

/** A request as it was written: the words a style adds to the prompt are left out. */
export const writtenPrompt = (request?: ChatMessage) => request?.content.replace(/(^|\n\n)Style: .*$/, '') || 'From your photo';

/** Opens the device's share sheet. Returns what to tell the user when that isn't possible. */
export async function shareImage(image: Attachment, what = 'image'): Promise<string | null> {
  try {
    if (!navigator.share) throw new Error('not supported');
    // ?raw=1: a file served from the storage's own domain can't be read by the page
    const res = await fetch(`${attachmentUrl(image.id)}?raw=1`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const file = new File([blob], image.name, { type: blob.type || image.mimeType });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error('files not shareable');
    await navigator.share({ files: [file], title: image.name });
    return null;
  } catch (err) {
    return (err as Error)?.name === 'AbortError' ? null : `This browser couldn't share the ${what}. Download it instead.`;
  }
}
