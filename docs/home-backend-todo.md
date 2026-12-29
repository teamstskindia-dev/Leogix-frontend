# Home screen: backend work still needed

The home screen follows the Ask Leo design. These parts of it have no backend yet. No API was added or faked for them.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| End frame | Says it isn't available yet. No file is uploaded | A chat request field that marks which attachment is the start frame and which is the end frame, passed to a video model that supports both |
| Video length ("5 sec") | Shows the usual length only | `videoOptions.duration` in `VideoOptionsDto`, checked against the plan and the model |
| Social post "4:5" | Uses 3:4, the closest accepted shape | `4:5` in `ImageOptionsDto.aspectRatio` and in the image models' settings |
| Notifications bell | Says notifications aren't available yet | Endpoints to list notifications and mark them read, plus an unread count |
| Explore / Trending | Shows a fixed list in `src/components/home/homeContent.ts`, filtered in the browser | A curated feed: media URL, type, category, duration and prompt, with paging |
| Trending videos | Still pictures with a duration label | Real clips, delivered by the feed above |
| Library in the search box | Searches chats and the Trending ideas, not library files | A text query on `GET /uploads/library` |
| Icons in Recent | Image and video icons come from the newest page of the library, the PDF icon from the start of Leo's last reply. Older chats, and PDFs with a longer introduction, show the chat icon | The conversation list needs a type per chat: chat, image, video or PDF |
| PDF mode | Sends a normal message, with "Create a PDF: " added when the text doesn't mention a PDF and no file is attached | Optional: a `pdf` value for `mode`, so the wording isn't needed |
| Upgrade button | Opens the plans. Disabled while payments are off | None: set up the existing payment settings |

## Phones

The phone layout uses the same data and actions as the desktop one. It adds no backend needs beyond the table above.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| Trending on phones | Its own fixed list of 14 ideas (`TRENDING_PHONE` in `homeContent.ts`), as in the phone design | The same feed as Explore / Trending, with a tile shape per item |
| Duration badges ("0:05") | A label on a still picture | The clip's real length, from that feed |
| Notifications bell | Left out of the phone home screen (it isn't in the design); still in the header of chats and the library | As in the table above |

## Image studio

The studio (`/?view=image`) sends its pictures through the existing `POST /ai/chat/stream` in image mode, uploads photos through the existing uploads, and reads earlier pictures from the library. Each picture is its own chat.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| How many (1 to 4) | Can be picked. Above 1, a note says one image is made; no count is sent | A `count` in `ImageOptionsDto`, several images per request, and the daily allowance reduced by that number |
| Size 4:5 | Sends 3:4, the closest accepted shape, and says so | `4:5` in `ImageOptionsDto.aspectRatio` and in the image models' settings |
| Styles Cinematic, Portrait, Studio product, Black & white, Vintage, 3D, Minimal | Added to the prompt in words, together with the closest accepted style (`photo`, or `illustration` for 3D) | A value for each in `ImageOptionsDto.style`, with models and prompts |
| See all styles | Opens a fixed list in `studioContent.ts`: Illustration, 3D, Minimal, Text / Poster, Logo and Leo decides | Optional: a style list with sample pictures, managed by the team |
| Leaving while a picture is made | The request is stopped, so the page asks to stay open | Finish the picture in the background and save it, as videos do |
| Creating: number of placeholders | Follows the number picked, with a note that one image is made | As in How many |
| "You can leave this page; we'll keep it in your Library" (in the design) | Replaced with "Keep this page open until it's ready", because leaving stops the picture and nothing is saved | As in Leaving while a picture is made |
| Results: "Option 1 of 4" and the small pictures | Count and show every picture of the chat: the first one, its variations and its edits. A new request makes one picture, so it starts at "Option 1 of 1" | As in How many. The page already shows several pictures when one reply holds them |
| Upscale | Says it isn't available yet | An upscaling model and a request for it (image creation has no setting that makes a finished picture larger) |
| Variations, Remove background, Refine | Sent to the existing image mode in words, with the picture attached. Each uses one image of the daily allowance | Optional: a request of their own, and several variations at once |
| Animate into video | Sends the picture to the existing video mode as its first frame, and opens the chat | None |
| Download all | Downloads the pictures of the chat one after the other | Optional: one ZIP file |
| Progress bar | Moves without a percentage | A progress value in the stream |
| Need an idea: gallery, categories, Show more ideas | A fixed list in `src/components/studio/studioContent.ts` (18 ideas, 6 more behind the button), filtered in the browser. New ideas need a code change | A curated feed with picture, title, category, style and prompt, with paging, and an admin page where the team adds ideas |
| Notifications bell | Says notifications aren't available yet | As in the first table |
