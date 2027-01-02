/** What the video studio offers, and what of it video creation supports today. */

export type VideoSize = '16:9' | '9:16' | '1:1';
export type VideoLength = 5 | 10;
export type CameraMove = 'static' | 'push' | 'pan' | 'orbit' | 'handheld';

export interface StudioVideoOptions {
  aspectRatio: VideoSize;
  audio: boolean;
  camera?: 'static' | 'dolly' | 'pan' | 'orbit';
}

export const VIDEO_SIZES: VideoSize[] = ['16:9', '9:16', '1:1'];
export const VIDEO_LENGTHS: VideoLength[] = [5, 10];
// The longest video of the Free plan
export const FREE_SECONDS = 5;

export const CAMERA_MOVES: { value: CameraMove; label: string; camera?: StudioVideoOptions['camera'] }[] = [
  { value: 'static', label: 'Static', camera: 'static' },
  { value: 'push', label: 'Slow push in', camera: 'dolly' },
  { value: 'pan', label: 'Pan', camera: 'pan' },
  { value: 'orbit', label: 'Orbit', camera: 'orbit' },
  // Not a camera setting of video creation: asked for in words
  { value: 'handheld', label: 'Handheld' },
];

/**
 * The prompt as it is sent. Video creation has no setting for the length or a handheld camera, but
 * it reads both from the text. Five seconds is what it makes when nothing is said.
 */
export const videoRequestText = (prompt: string, camera: CameraMove, length: VideoLength) =>
  [prompt.trim(), camera === 'handheld' && !/hand-?held/i.test(prompt) && 'Camera: handheld', length !== 5 && `Length: ${length} seconds`]
    .filter(Boolean)
    .join('\n\n');

/** A request as it was written, without the lines added above. */
export const writtenVideoPrompt = (text: string) => text.replace(/\n\nLength: \d+ seconds$/, '').replace(/\n\nCamera: handheld$/, '');

// What the buttons under a finished video ask for. Leo reads them in the video's own chat: the first
// goes on from its last frame, the second makes a new take, the third cuts it to the shape
export const EXTEND = 'Extend this video: the same scene goes on for 5 seconds';
export const ANOTHER_TAKE = 'Make another version of this video: the same subject, place and style, with different movement and framing';
export const MAKE_VERTICAL = 'Make it vertical, 9:16';
// Only the end can be cut off, at a whole second
export const trimTo = (seconds: number) => `Trim this video: keep only its first ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;

export interface VideoSuggestion {
  prompt: string;
  camera: CameraMove;
  image: string;
  imageClass?: string;
}

export const VIDEO_SUGGESTIONS: VideoSuggestion[] = [
  // There is no aerial move in the studio: the slow one is the closest
  { prompt: 'Golden grass swaying at sunset, slow aerial shot', camera: 'push', image: '/home/feature-video.webp' },
  { prompt: 'A product spinning slowly on a bold colour backdrop', camera: 'static', image: '/home/phone-red.webp' },
  { prompt: 'Friends laughing on a mountain trail, handheld camera', camera: 'handheld', image: '/home/lake-family.webp' },
];

export const VIDEO_IDEA_FILTERS = ['All', 'Products & food', 'People', 'Places & nature', 'Fun'] as const;
export type VideoIdeaFilter = (typeof VIDEO_IDEA_FILTERS)[number];

export interface VideoIdea extends VideoSuggestion {
  title: string;
  // A label on the picture, as in the design; the length setting isn't changed by it
  duration: string;
  category: Exclude<VideoIdeaFilter, 'All'>;
}

/** Hand-picked ideas (there is no feed to load them from yet). */
export const VIDEO_IDEAS: VideoIdea[] = [
  { title: 'Friends on a hike', duration: '0:05', category: 'People', camera: 'handheld', image: '/home/lake-family.webp', prompt: 'Friends in cosy knitwear laughing with their children by a mountain lake, natural light, handheld camera' },
  { title: 'Village bike race', duration: '0:06', category: 'People', camera: 'pan', image: '/home/hoops.webp', prompt: 'Children racing old tyres down a village lane, their clothes in full colour, everything else black and white' },
  { title: 'Kick-off', duration: '0:08', category: 'Places & nature', camera: 'push', image: '/home/football.webp', prompt: 'A football resting by the white line on fresh grass, low camera moving slowly towards it' },
  { title: 'Party confetti', duration: '0:05', category: 'People', camera: 'static', image: '/home/confetti.webp', prompt: 'Friends raising glasses at a party as gold confetti falls in slow motion, dark room, warm light' },
  { title: 'Phone ad spin', duration: '0:05', category: 'Products & food', camera: 'orbit', image: '/home/phone-red.webp', prompt: 'A hand holding a cream phone against a glowing red background, the phone turning slowly, clean product ad' },
  { title: 'Boxing match', duration: '0:06', category: 'People', camera: 'handheld', image: '/home/boxing.webp', prompt: 'Two boxers sparring in a dark gym, a fast jab in slow motion, moody light' },
  { title: 'Golden field at sunset', duration: '0:10', category: 'Places & nature', camera: 'push', image: '/home/feature-video.webp', prompt: 'Tall golden grass swaying in a field at sunset, warm backlight, soft breeze' },
  { title: 'Spa day cats', duration: '0:05', category: 'Fun', camera: 'static', image: '/home/spa-cats.webp', prompt: 'Three cats with towels on their heads enjoying a spa evening, blinking slowly at the camera, funny flash look' },
  { title: 'Orange phone reveal', duration: '0:05', category: 'Products & food', camera: 'push', image: '/home/orange-phone.webp', prompt: 'A hand pulls a bright orange phone out of a dark jacket pocket, rich shadows, premium product ad' },
  { title: 'Podcast intro', duration: '0:08', category: 'People', camera: 'push', image: '/home/podcast.webp', prompt: 'A podcast host with headphones leans in to a studio microphone and starts talking, dark room, moody light' },
  { title: 'Glazed wings sizzle', duration: '0:06', category: 'Products & food', camera: 'push', image: '/home/wings.webp', prompt: 'Sticky glazed chicken wings sizzling on a tray, glossy sauce dripping, steam rising, warm food close-up' },
  { title: 'Cool llamas', duration: '0:05', category: 'Fun', camera: 'handheld', image: '/home/animal-party.webp', prompt: 'A llama, a horse and a chihuahua in sunglasses partying in a limousine, bobbing to the music, funny flash look' },
  { title: 'Warm portrait', duration: '0:05', category: 'People', camera: 'push', image: '/home/start-video.webp', prompt: 'A person in a brown knitted jacket resting under a tree at dusk, a light breeze, warm film look' },
  { title: 'Skincare pour', duration: '0:06', category: 'Products & food', camera: 'orbit', image: '/home/start-product.webp', prompt: 'A glass skincare bottle among green leaves, a drop of serum falling from the dropper, soft studio light' },
  { title: 'Cowboy meerkat', duration: '0:05', category: 'Fun', camera: 'static', image: '/home/meerkat.webp', prompt: 'A meerkat dressed as a cowboy with a hat and sunglasses looks around from a rock, warm light' },
  { title: 'Squirrel close-up', duration: '0:05', category: 'Places & nature', camera: 'static', image: '/home/squirrel.webp', prompt: 'Close-up of a squirrel on a mossy stump nibbling a mushroom, soft green forest light' },
];

// Phones show this many before "Show more ideas"
export const PHONE_IDEA_COUNT = 8;

/** Behind "Show more ideas". */
export const MORE_VIDEO_IDEAS: VideoIdea[] = [
  { title: 'Lab portrait', duration: '0:05', category: 'People', camera: 'push', image: '/home/engineer.webp', imageClass: 'object-[50%_12%]', prompt: 'A smiling engineer in a beige blazer crosses their arms in a bright robotics lab, robots moving behind them' },
  { title: 'Not impressed', duration: '0:05', category: 'Fun', camera: 'static', image: '/home/grumpy-baby.webp', prompt: 'A newborn in a striped hat slowly gives the camera a funny, unimpressed look, close-up' },
  { title: 'Road to peace', duration: '0:06', category: 'Places & nature', camera: 'pan', image: '/home/peace-sign.webp', prompt: 'A green road sign with the word PEACE against a clear blue sky, small clouds drifting past' },
  { title: 'Studio smile', duration: '0:05', category: 'People', camera: 'orbit', image: '/home/studio-man.webp', imageClass: 'object-[50%_25%]', prompt: 'A bearded man in a dark T-shirt turns to the camera and smiles, deep teal studio background, soft light' },
];
