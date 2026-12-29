/** What the next message makes. PDF is a normal message that asks for (or is about) a document. */
export type ComposerMode = 'chat' | 'image' | 'video' | 'pdf';

/** What a card on the home screen puts in the message box. */
export interface Preset {
  mode: ComposerMode;
  prompt: string;
  imageShape?: '1:1' | '16:9' | '9:16' | '3:4';
  videoShape?: '16:9' | '9:16' | '1:1';
  // Opens the file picker too, for cards that work on the user's own file
  pick?: 'photo' | 'document';
}

/** Sent from the sidebar or the search box to the home screen. A new `id` is a new request. */
export interface HomeRequest {
  id: number;
  // null: the home screen's default
  mode: ComposerMode | null;
  explore?: boolean;
  preset?: Preset;
}

export interface StartCard {
  title: string;
  hint: string;
  image: string;
  preset: Preset;
}

export const START_CARDS: StartCard[] = [
  {
    title: 'Product ad',
    hint: 'Image · studio shot',
    image: '/home/start-product.webp',
    preset: {
      mode: 'image',
      prompt: 'Studio product ad for a glass skincare bottle on a soft green background, fresh leaves and citrus around it, clean headline space at the top',
    },
  },
  {
    title: 'Portrait glow-up',
    hint: 'Image · from your photo',
    image: '/home/start-portrait.webp',
    preset: {
      mode: 'image',
      prompt: 'Turn my photo into a polished studio portrait: soft light, natural skin, plain cream background. Keep my face the same.',
      pick: 'photo',
    },
  },
  {
    title: 'Short video',
    hint: 'Video · 5 seconds',
    image: '/home/start-video.webp',
    preset: {
      mode: 'video',
      prompt: 'A person in a brown knitted jacket resting under a tree at dusk, slow push-in, warm film look',
      videoShape: '16:9',
    },
  },
  {
    title: 'Social post',
    hint: 'Image · 4:5',
    image: '/home/start-social.webp',
    preset: {
      mode: 'image',
      prompt: 'Portrait social media post for a design studio: bold short headline, blue and orange palette, clean grid layout',
      // The closest portrait shape image creation supports today (4:5 is not one of them)
      imageShape: '3:4',
    },
  },
  {
    title: 'Summarise a PDF',
    hint: 'PDF · upload a file',
    image: '/home/start-pdf.webp',
    preset: { mode: 'pdf', prompt: 'Summarise this PDF in short, simple points', pick: 'document' },
  },
  {
    title: 'Ask anything',
    hint: 'Chat · plain answers',
    image: '/logo-chart-transparent.png',
    preset: { mode: 'chat', prompt: '' },
  },
];

export const VIDEO_STUDIO_PRESET: Preset = { mode: 'video', prompt: '' };
export const NOTES_PDF_PRESET: Preset = { mode: 'pdf', prompt: 'Make a clean, ready-to-share PDF from these notes:\n' };
export const EDIT_PHOTO_PRESET: Preset = { mode: 'image', prompt: 'Change the background of this photo to ', pick: 'photo' };

export type TrendingTag = 'Portraits' | 'Products & food' | 'Fun' | 'Moments';
export const TRENDING_FILTERS = ['All', 'Images', 'Videos', 'Portraits', 'Products & food', 'Fun', 'Moments'] as const;
export type TrendingFilter = (typeof TRENDING_FILTERS)[number];

export interface TrendingItem {
  id: string;
  title: string;
  image: string;
  // Width / height of the tile
  ratio: number;
  // Column in the full five-column layout
  column: number;
  tag: TrendingTag;
  // Clips only
  duration?: string;
  // Cropping: keep the top of the picture, or zoom in from it
  fromTop?: boolean;
  zoom?: number;
  preset: Preset;
}

const picture = (
  id: string,
  column: number,
  ratio: number,
  tag: TrendingTag,
  title: string,
  prompt: string,
): TrendingItem => ({ id, title, image: `/home/${id}.webp`, ratio, column, tag, preset: { mode: 'image', prompt } });

const clip = (
  id: string,
  column: number,
  ratio: number,
  tag: TrendingTag,
  duration: string,
  title: string,
  prompt: string,
): TrendingItem => ({ id, title, image: `/home/${id}.webp`, ratio, column, tag, duration, preset: { mode: 'video', prompt } });

/** Hand-picked ideas, column by column (there is no feed to load them from yet). */
export const TRENDING: TrendingItem[] = [
  clip('lake-family', 0, 3 / 4, 'Moments', '0:05', 'Family by the lake', 'A young family in cosy knitwear by a mountain lake, parents lifting their children, gentle handheld camera'),
  clip('boxing', 0, 1.6, 'Moments', '0:06', 'Boxing practice', 'Two boxers sparring in a dark gym, a fast jab in slow motion, moody light'),
  clip('hoops', 0, 3 / 4, 'Moments', '0:05', 'Village race', 'Children racing old tyres down a village lane, their clothes in full colour, everything else black and white'),
  picture('confetti', 0, 0.595, 'Moments', 'Confetti night', 'Friends raising glasses at a party as gold confetti falls, dark room, warm flash photo'),
  picture('squirrel', 1, 4 / 5, 'Fun', 'Woodland friends', 'A squirrel on a mossy stump sharing a mushroom with a small bird, soft green forest light'),
  { ...picture('engineer', 1, 1, 'Portraits', 'Lab portrait', 'Portrait of a smiling engineer in a beige blazer, arms crossed, bright robotics lab behind them'), fromTop: true },
  picture('studio-man', 1, 4 / 5, 'Portraits', 'Studio headshot', 'Studio headshot of a smiling bearded man in a dark T-shirt, deep teal background, soft light'),
  { ...picture('orange-phone', 1, 0.68, 'Products & food', 'Phone in orange', 'Close-up product photo of a hand holding a bright orange phone against dark fabric, rich shadows'), zoom: 1.257 },
  picture('maroon-portrait', 2, 1, 'Portraits', 'Maroon portrait', 'Portrait of a young man in a maroon sweater on a matching maroon background, soft studio light'),
  picture('wings', 2, 4 / 5, 'Products & food', 'Glazed wings', 'Tray of sticky glazed chicken wings from above, glossy sauce, sesame seeds, warm food photography'),
  picture('spa-cats', 2, 4 / 3, 'Fun', 'Spa day cats', 'Three cats with towels on their heads enjoying a spa evening, funny flash photo'),
  picture('basketball', 2, 0.508, 'Moments', 'Game night', 'Basketball player in a yellow kit dribbling up the court, crowd blurred behind, sports photography'),
  picture('animal-party', 3, 3 / 4, 'Fun', 'Party animals', 'A horse, an alpaca and a chihuahua in sunglasses partying in a limousine, funny flash photo'),
  picture('phone-red', 3, 3 / 4, 'Products & food', 'Phone on red', 'A hand holding a cream phone against a glowing red background, clean product ad'),
  clip('football', 3, 1, 'Moments', '0:07', 'Kick-off', 'A football resting by the white line on fresh grass, slow low camera move towards it'),
  picture('neon-portrait', 3, 0.757, 'Portraits', 'Teal and red light', 'Portrait of a smiling bearded man in a black jacket, teal background, red rim light'),
  { ...clip('podcast', 4, 4 / 3, 'Portraits', '0:08', 'Podcast host', 'A podcast host with headphones talking into a studio microphone, dark room, slow push-in'), fromTop: true },
  picture('grumpy-baby', 4, 4 / 3, 'Fun', 'Not impressed', 'A newborn in a striped hat giving a funny, unimpressed look, close-up photo'),
  picture('peace-sign', 4, 4 / 3, 'Moments', 'This way to peace', 'A green road sign with an up arrow and the word PEACE against a clear blue sky'),
  picture('meerkat', 4, 3 / 4, 'Fun', 'Meerkat sheriff', 'A meerkat dressed as a cowboy with a hat, sunglasses and belt, standing on a rock, warm light'),
  { ...picture('sunset-beach', 4, 3 / 4, 'Portraits', 'Sunset by the sea', 'Portrait of a man standing by the sea at sunset, pink and blue sky, natural light'), zoom: 1.158 },
];

export function matchesFilter(item: TrendingItem, filter: TrendingFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Images') return !item.duration;
  if (filter === 'Videos') return !!item.duration;
  return item.tag === filter;
}
