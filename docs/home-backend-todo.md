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
| Styles Cinematic, Portrait, Studio product, Black & white, Vintage, Film grain, Neon, Food shot, Moody (closest accepted style: `photo`), Clay, Watercolor, Comic, Pastel (closest: `illustration`), Minimal (none) | Added to the prompt in words, together with the closest accepted style. Only Photo and Illustration are styles image creation knows itself. Its `text` and `logo` styles are not offered in the studio, as they aren't in the design | A value for each in `ImageOptionsDto.style`, with models and prompts |
| See all styles | Opens "Choose a style" with a fixed list in `studioContent.ts`: the 16 styles of the design. Search and filters run in the browser. The sample pictures are those of the design, not made in each style | Optional: a style list with sample pictures and categories, managed by the team |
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

### Image studio on phones

The phone layout uses the same state, uploads and request as the desktop one. It adds no backend needs beyond the table above.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| Generate button ("Generate 4 images") | Shows the number picked, as in the design. One image is made, and the note under How many says so | As in How many |
| Need an idea | Shows the 8 ideas of the phone design first (`PHONE_IDEAS` in `studioContent.ts`), the others behind Show more ideas | As in Need an idea |
| Images left today, Your earlier images | Left out of the first phone screen (they aren't in the design). Earlier images show once a picture is asked for, and in the library | None |
| Finished picture: "Option 1 of 4" and the small pictures | Count and show every picture of the chat, as on larger screens. One request makes one picture, so it starts at "Option 1 of 1" and grows with Variations, Remove background and Refine | As in How many |
| Upscale | Says it isn't available yet | As in Upscale above |
| Regenerate, Download all, Open chat, Leo's comment | Not on the finished picture's phone screen (they aren't in the design). The chat is still in Recent | None |

## Video studio

The studio (`/?view=video`) sends its videos through the existing `POST /ai/chat/stream` in video mode, uploads the start frame through the existing uploads, and reads earlier videos from the library. Each video is its own chat. Prompt, start frame, size, sound and the camera moves Static, Slow push in (`dolly`), Pan and Orbit use settings that exist today.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| End frame | A picture can be added, previewed, swapped and removed. It stays in the browser: it is not uploaded or sent, and a note says it isn't used yet | As in End frame in the first table |
| Length 10 sec | Adds "Length: 10 seconds" to the prompt, which video creation reads. A length written in the prompt itself is read first. Pro only: on Free a note says the video will be 5 seconds | `videoOptions.duration` in `VideoOptionsDto`, checked against the plan and the model |
| Camera: Handheld | Adds "Camera: handheld" to the prompt | `handheld` in `VideoOptionsDto.camera` |
| Suggestion "slow aerial shot" | Picks Slow push in, as the design has no aerial move. "Aerial" stays in the prompt | None (`drone` exists, but isn't in the design) |
| Need an idea: gallery, categories, Show more ideas | A fixed list in `src/components/studio/videoContent.ts` (16 ideas of the design, 4 more behind the button). Still pictures; the durations are labels and don't change the length | A curated feed with clip, title, category, duration, camera move and prompt, and an admin page where the team adds ideas |
| Progress bar | Moves without a percentage | A progress value in the stream |
| Notify me, "we'll let you know when it's ready" | The button says notifications aren't available yet, and where the video will be. Nothing is sent when it is ready | As in Notifications bell in the first table, plus a message (in the app, by email or by push) when a video is finished |
| "You can leave this page" | Works: the video is finished on the server and saved in its chat. In the first seconds, while Leo still plans it, a reopened chat doesn't show yet that a video is being made | Optional: save the "being made" reply before the plan starts |
| Keep browsing | Hides the message over the preview. The video goes on being made, and a small "Creating…" button brings the message back | None |
| Extend 5 sec, Variations, Make vertical, Change it in words | Sent as messages in the video's chat, where Leo already continues, remakes, crops or edits his last video. Each uses the daily video allowance. Extend makes a new 5-second part that starts from the last frame; it isn't joined to the first one | Optional: a request of their own, and joining the parts into one file |
| Trim | The end can be cut at a whole second: sent as a message in the video's chat, where Leo cuts his last video ("keep only its first 3 seconds") and gives a new one. The start handle can be moved and the kept part played, but a cut start can't be applied, and a note says so. The pictures in the timeline are read from the video in the browser | A trim request with a start and an end, in parts of a second |
| Regenerate on a finished video | Sent as a new message in the same chat, so the current video stays until the new one is there (`regenerate: true` deletes the old reply and its video at once). A video that is itself a change gets another take of the video, because the same change would be made twice. "Try again" after a failure still uses `regenerate: true` | Delete the old reply only once the new one is made |
| Your recent videos: duration | Read by the browser from each video file | Optional: the duration in `GET /uploads/library`, and a thumbnail picture |

### Video studio on phones

The phone layout uses the same state, uploads and request as the desktop one. It adds no backend needs beyond the table above.

| UI element | What it does today | Backend needed |
| --- | --- | --- |
| Generate button ("Generate 10-second video") | Shows the length picked. On the Free plan the video is 5 seconds, and the note under Length says so | As in Length 10 sec |
| Or try one of these | The three suggestions of the empty results panel, below the form. Hidden once a video is asked for | None |
| Need an idea | Shows the 8 ideas of the phone design first (`PHONE_IDEA_COUNT` in `videoContent.ts`), the others behind Show more ideas | As in Need an idea |
| "Counts toward your free plan limit" | Left out (it isn't in the phone design) | None |
| Creating: progress bar | Moves without a percentage. It never shows how far the video is | As in Progress bar |
| Creating: Notify me, "We'll let you know when it's ready" | The button says notifications aren't available yet, and where the video will be. Nothing is sent when it is ready | As in Notify me |
| Creating: Keep browsing | Goes back to the studio page with a "Creating…" button that reopens the screen. The video goes on being made, also when the studio is left | None |
| Finished video: Extend 5 sec, Variations, Make vertical, Change it in words | Work as on larger screens: sent as messages in the video's chat. The current video stays until the new one is there | As in the table above |
| Finished video: Trim | Works for the end, at a whole second. The start handle moves, but a cut start can't be applied, and a note says so | As in Trim |
| Finished video: Your recent videos | The 4 newest videos of the library, the current one included. The length is read from each file, and the title is its chat's | As in Your recent videos: duration |
| Finished video: Regenerate, sound button, Open chat | Not on this screen (they aren't in the design). Variations makes another take, the phone's own buttons set the volume, and the chat is in Recent | None |
| Finished video: Share | Kept at the end of the row of actions, after the three of the design | None |
| Finished video: Edit prompt | Opens the form again. It shows what the form still holds, not the prompt of this video, so it can be empty (for example for a video made from a photo only). Generate from there starts a new video in a new chat; "Change it in words" is the way to change this one | None, a frontend fix that waits for a decision: read the prompt from the video's own request, and send the change in the same chat |
