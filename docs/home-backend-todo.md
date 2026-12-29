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
