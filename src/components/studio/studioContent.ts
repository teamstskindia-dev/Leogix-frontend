/** What the image studio offers, and what of it image creation supports today. */

import { START_CARDS, TRENDING } from '../home/homeContent';

export type StudioSize = '1:1' | '4:5' | '16:9' | '9:16';
export type StudioStyle =
  | 'photo' | 'cinematic' | 'portrait' | 'product' | 'mono' | 'vintage'
  | 'illustration' | '3d' | 'minimal' | 'poster' | 'logo' | 'auto';

export interface StudioImageOptions {
  style?: 'photo' | 'illustration' | 'text' | 'logo';
  aspectRatio?: '1:1' | '16:9' | '9:16' | '3:4';
}

export const SIZES: { value: StudioSize; aspectRatio: StudioImageOptions['aspectRatio']; icon: string }[] = [
  { value: '1:1', aspectRatio: '1:1', icon: 'h-4 w-4' },
  // Not one of the accepted shapes yet: 3:4 is the closest one
  { value: '4:5', aspectRatio: '3:4', icon: 'h-[18px] w-[15px]' },
  { value: '16:9', aspectRatio: '16:9', icon: 'h-[13px] w-5' },
  { value: '9:16', aspectRatio: '9:16', icon: 'h-5 w-[13px]' },
];

export const COUNTS = [1, 2, 3, 4];

export interface StyleChoice {
  value: StudioStyle;
  label: string;
  style?: StudioImageOptions['style'];
  // Styles image creation has no setting for are asked for in words, added to the prompt
  words?: string;
  image?: string;
  // How the picture sits in its card
  imageClass?: string;
}

export const STYLES: StyleChoice[] = [
  { value: 'photo', label: 'Photo', style: 'photo', image: '/home/start-product.webp' },
  { value: 'cinematic', label: 'Cinematic', style: 'photo', words: 'Style: cinematic, like a film still', image: '/home/start-video.webp', imageClass: 'object-[50%_44%]' },
  { value: 'portrait', label: 'Portrait', style: 'photo', words: 'Style: portrait photo, face in sharp focus, soft light', image: '/home/start-portrait.webp', imageClass: 'object-[50%_44%]' },
  { value: 'product', label: 'Studio product', style: 'photo', words: 'Style: studio product photo, plain backdrop, studio lighting', image: '/home/phone-red.webp', imageClass: 'object-[50%_47%]' },
  { value: 'mono', label: 'Black & white', style: 'photo', words: 'Style: black and white photo', image: '/home/maroon-portrait.webp', imageClass: 'object-[50%_46%] grayscale' },
  { value: 'vintage', label: 'Vintage', style: 'photo', words: 'Style: vintage film photo, faded warm colours, film grain', image: '/home/orange-phone.webp', imageClass: 'object-[50%_42%]' },
];

/** Behind "See all styles": they have no sample picture. */
export const MORE_STYLES: StyleChoice[] = [
  { value: 'illustration', label: 'Illustration', style: 'illustration' },
  { value: '3d', label: '3D', style: 'illustration', words: 'Style: 3D render' },
  { value: 'minimal', label: 'Minimal', words: 'Style: minimal, few elements, lots of empty space' },
  { value: 'poster', label: 'Text / Poster', style: 'text' },
  { value: 'logo', label: 'Logo', style: 'logo' },
  { value: 'auto', label: 'Leo decides' },
];

export const SUGGESTIONS = [
  { prompt: 'A premium phone in hand on a bold red backdrop', image: '/home/phone-red.webp' },
  { prompt: 'Skincare bottle on wet stone, soft morning light', image: '/home/start-product.webp' },
  { prompt: 'Warm editorial portrait with natural window light', image: '/home/start-portrait.webp' },
];

export const IDEA_FILTERS = ['All', 'Products', 'Portraits', 'Food', 'Fun', 'Places & moments'] as const;
export type IdeaFilter = (typeof IDEA_FILTERS)[number];

export interface Idea {
  title: string;
  image: string;
  imageClass?: string;
  category: Exclude<IdeaFilter, 'All'>;
  style: StudioStyle;
  prompt: string;
}

/** An idea from the home screen's list, with its picture and (unless given) its prompt. */
const idea = (id: string, title: string, category: Idea['category'], style: StudioStyle, prompt?: string): Idea => {
  const { image, preset } = TRENDING.find((item) => item.id === id)!;
  return { title, image, category, style, prompt: prompt ?? preset.prompt };
};

/** Hand-picked ideas (there is no feed to load them from yet). */
export const IDEAS: Idea[] = [
  idea('lake-family', 'Friends on a hike', 'Places & moments', 'photo', 'Friends in cosy knitwear by a mountain lake, lifting their little children, natural light'),
  idea('boxing', 'Boxing match', 'Places & moments', 'cinematic', 'Two boxers sparring in a dark gym, a fast jab frozen in the air, moody light, sports photo'),
  idea('spa-cats', 'Spa day cats', 'Fun', 'photo'),
  idea('hoops', 'Village bike race', 'Places & moments', 'photo', 'Children racing old tyres down a village lane, their clothes in full colour, everything else black and white'),
  idea('confetti', 'Party confetti', 'Places & moments', 'photo'),
  { ...idea('squirrel', 'Squirrel portrait', 'Fun', 'photo'), imageClass: 'object-[50%_20%]' },
  { ...idea('engineer', 'Lab portrait', 'Portraits', 'portrait'), imageClass: 'object-top' },
  idea('orange-phone', 'Orange phone ad', 'Products', 'product'),
  idea('wings', 'Glazed wings', 'Food', 'photo'),
  idea('animal-party', 'Cool llamas', 'Fun', 'photo'),
  idea('phone-red', 'Red phone ad', 'Products', 'product'),
  idea('podcast', 'Podcast host', 'Portraits', 'portrait', 'A podcast host with headphones talking into a studio microphone, dark room, moody portrait photo'),
  idea('meerkat', 'Cowboy meerkat', 'Fun', 'photo'),
  idea('football', 'Kick-off', 'Places & moments', 'photo', 'A football resting by the white line on fresh grass, low angle, bright daylight'),
  idea('maroon-portrait', 'Red studio portrait', 'Portraits', 'portrait'),
  { title: 'Golden field', image: '/home/feature-video.webp', category: 'Places & moments', style: 'photo', prompt: 'Tall feathery grass in a green field at sunset, glowing orange sky, sun low behind it' },
  { title: 'Skincare ad', image: '/home/start-product.webp', category: 'Products', style: 'product', prompt: START_CARDS.find((c) => c.title === 'Product ad')!.preset.prompt },
  { title: 'Launch poster', image: '/home/start-social.webp', category: 'Products', style: 'poster', prompt: START_CARDS.find((c) => c.title === 'Social post')!.preset.prompt },
];

/** Behind "Show more ideas": the rest of the home screen's pictures. */
export const MORE_IDEAS: Idea[] = [
  idea('neon-portrait', 'Teal and red light', 'Portraits', 'portrait'),
  idea('studio-man', 'Studio headshot', 'Portraits', 'portrait'),
  idea('sunset-beach', 'Sunset by the sea', 'Portraits', 'portrait'),
  idea('grumpy-baby', 'Not impressed', 'Fun', 'photo'),
  idea('peace-sign', 'This way to peace', 'Places & moments', 'photo'),
  idea('basketball', 'Game night', 'Places & moments', 'photo'),
];
