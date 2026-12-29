/** What the image studio offers, and what of it image creation supports today. */

export type StudioSize = '1:1' | '4:5' | '16:9' | '9:16';
export type StudioStyle = 'photo' | 'cinematic' | '3d' | 'illustration' | 'minimal';

export interface StudioImageOptions {
  style?: 'photo' | 'illustration';
  aspectRatio?: '1:1' | '16:9' | '9:16' | '3:4';
}

export const SIZES: { value: StudioSize; aspectRatio: StudioImageOptions['aspectRatio']; icon: string }[] = [
  { value: '1:1', aspectRatio: '1:1', icon: 'h-4 w-4' },
  // Not one of the accepted shapes yet: 3:4 is the closest one
  { value: '4:5', aspectRatio: '3:4', icon: 'h-[18px] w-[15px]' },
  { value: '16:9', aspectRatio: '16:9', icon: 'h-[13px] w-5' },
  { value: '9:16', aspectRatio: '9:16', icon: 'h-5 w-[13px]' },
];

export const COUNTS = [1, 2, 3, 4, 5, 6];

/** Styles image creation has no setting for are asked for in words, added to the prompt. */
export const STYLES: { value: StudioStyle; label: string; style?: StudioImageOptions['style']; words?: string }[] = [
  { value: 'photo', label: 'Photo', style: 'photo' },
  { value: 'cinematic', label: 'Cinematic', style: 'photo', words: 'Style: cinematic, like a film still' },
  { value: '3d', label: '3D', style: 'illustration', words: 'Style: 3D render' },
  { value: 'illustration', label: 'Illustration', style: 'illustration' },
  { value: 'minimal', label: 'Minimal', words: 'Style: minimal, few elements, lots of empty space' },
];

export const SUGGESTIONS = [
  { prompt: 'A premium phone in hand on a bold red backdrop', image: '/home/phone-red.webp' },
  { prompt: 'Skincare bottle on wet stone, soft morning light', image: '/home/start-product.webp' },
  { prompt: 'Warm editorial portrait with natural window light', image: '/home/start-portrait.webp' },
];

export const IDEAS = [
  { title: 'Family by the lake', image: '/home/lake-family.webp', prompt: 'A young family in cosy knitwear by a mountain lake, parents lifting their children, natural light' },
  { title: 'Phone in orange', image: '/home/orange-phone.webp', prompt: 'Close-up product photo of a hand holding a bright orange phone against dark fabric, rich shadows' },
  { title: 'Meerkat sheriff', image: '/home/meerkat.webp', prompt: 'A meerkat dressed as a cowboy with a hat, sunglasses and belt, standing on a rock, warm light' },
  { title: 'Glazed wings', image: '/home/wings.webp', prompt: 'Tray of sticky glazed chicken wings from above, glossy sauce, sesame seeds, warm food photography' },
  { title: 'Lab portrait', image: '/home/engineer.webp', prompt: 'Portrait of a smiling engineer in a beige blazer, arms crossed, bright robotics lab behind them' },
  { title: 'Confetti night', image: '/home/confetti.webp', prompt: 'Friends raising glasses at a party as gold confetti falls, dark room, warm flash photo' },
];
