# How it works

Each part is explained twice: **in simple words** for anyone, and **in the code** for whoever has to change it.

1. [The services it uses](#1-the-services-it-uses)
2. [What happens when someone opens a page](#2-what-happens-when-someone-opens-a-page)
3. [Signing in](#3-signing-in)
4. [Prices](#4-prices)
5. [Buying](#5-buying)
6. [Lessons and videos](#6-lessons-and-videos)
7. [Certificates](#7-certificates)
8. [The minute clock](#8-the-minute-clock)
9. [Instagram auto DMs and follow-ups](#9-instagram-auto-dms-and-follow-ups)
10. [Social posts and YouTube](#10-social-posts-and-youtube)
11. [The log and the Google Sheet](#11-the-log-and-the-google-sheet)
12. [Email](#12-email)
13. [Changing the look](#13-changing-the-look)
14. [The database](#14-the-database)
15. [How it stays safe](#15-how-it-stays-safe)
16. [What it cannot do](#16-what-it-cannot-do)

## 1. The services it uses

| Service | What it does here | If it stops |
| --- | --- | --- |
| **Vercel** | Runs the website | The site is down |
| **Supabase** | Keeps all data and uploaded files, and runs the minute clock | Nobody can sign up, buy or save. The public pages mostly still open |
| **Razorpay** | Takes payments | Nobody can pay. Everything else works |
| **Google** | Sign in with Google, the Sheet copy, sending mail from Gmail, YouTube | Only that part stops. Sheet rows wait and go later |
| **Meta** | Instagram and Facebook posts, auto DMs | Messages wait, or show why they failed |
| **LinkedIn, Telegram, Microsoft** | Posts, group chat, Outlook mail | Only that part stops |
| **YouTube, Vimeo, Drive** | Hold the lesson videos | That video doesn't play |
| **GitHub** | Keeps this code and its history | The live site is not affected |

## 2. What happens when someone opens a page

**In simple words.** The server checks where the visitor is from, gets the courses and the words of the site, and sends a finished page. Public information is remembered for a while, so pages are fast and the free database can rest.

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant A as Page in app/
  participant C as Saved copy
  participant D as Database
  B->>P: Open /courses
  P->>P: Set security rules, guard /admin
  P->>A: Go on
  A->>C: Courses, words, prices?
  alt Already saved
    C-->>A: Here they are
  else Not saved, or changed by an admin
    C->>D: Read again
    D-->>C: Fresh data
    C-->>A: Here they are
  end
  A-->>B: Finished page
```

**In the code.** `proxy.ts` runs first. `app/(site)/layout.tsx` draws the frame around public pages. `lib/region.ts` gives the catalogue, country and exchange rates from a cache, and `lib/content.ts` gives the site's words. When an admin saves, `lib/refresh.ts` clears those copies so the change shows at once. If the database is down, `lib/sheet-fallback.ts` can read the catalogue from the older Sheet script, and without that the built-in sample shows.

## 3. Signing in

**In simple words.** There are two separate doors. Students use `/login`. Admins use `/admin/login`. Signing in on one never opens the other.

```mermaid
flowchart TD
  L["/login"] --> G["Google or GitHub"]
  L --> C["A code sent by email"]
  L --> W["Email or phone number,<br/>and a password"]
  G --> Full["Opens everything<br/>bought with that email"]
  C --> Full
  W --> Q{"Was the email<br/>ever confirmed?"}
  Q -- Yes --> Full
  Q -- No --> Own["Opens only what this account<br/>got by itself"]
  Own -- "Payment ID, code by email,<br/>or admin confirms" --> Full
```

Why the difference? Without it, anyone could type a buyer's email, make up a password, and open what that buyer paid for.

Two more rules keep accounts safe. The first time someone proves an email is theirs, a password made before that is deleted, because a stranger could have set it. And a new password ends every older sign-in.

**In the code.** `lib/session.ts` makes and checks the cookies, which are signed with `JWT_SECRET`. `stillSignedIn` in `lib/users.ts` looks up whether a sign-in is older than the last password. `lib/users.ts` holds accounts. Student routes are in `app/api/auth/*`. The owner's email and password come from `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH`. Team members are in the `admins` table, and `lib/sections.ts` lists the parts they can be given. Every admin page starts with `lib/page-guard.ts`, and every admin API with `requireAdmin` from `lib/http.ts`.

## 4. Prices

**In simple words.** You set one price in rupees. Visitors see it in their own money. **Prices and coupons** says how many times the Indian price each part of the world pays. A product can also have its own fixed prices.

The order of the rules:

1. Start from the product's price, or its sale price
2. Change it for the visitor's part of the world, and into their currency
3. If this person has a price of their own, use that. Otherwise take off the coupon
4. Add the add-on, if they ticked it

**In the code.** All of it is in `lib/pricing.ts`, which both the browser and the server use, so they always agree. The server works the price out again before making an order and refuses one that doesn't match. Amounts go to Razorpay in the smallest unit (paise, cents).

## 5. Buying

**In simple words.** The buyer presses **Enrol**, pays in Razorpay's window, and the course opens in the same moment. The site never sees the card. Three things can tell us about a payment: the buyer's browser, a message from Razorpay, and the minute clock, which asks Razorpay about orders that look unpaid. So it works even if the buyer closes the tab right after paying, and even if Razorpay's message never arrives.

```mermaid
sequenceDiagram
  actor U as Buyer
  participant B as Browser
  participant S as Site
  participant R as Razorpay
  U->>B: Press Enrol
  B->>S: create-order (product, price seen)
  S->>S: Work out the real price
  S->>R: Make an order
  R-->>S: Order ID
  S-->>B: Open the payment window
  U->>R: Pay by UPI, card or bank
  R-->>B: Paid, with a signature
  B->>S: verify
  S->>R: Is this payment real, right and collected?
  R-->>S: Yes
  S->>S: Open the course, write the log
  S-->>B: Go to the class room
  S-->>U: Receipt by email
  R->>S: webhook: the same news again
  S->>S: Already done, so nothing twice
  Note over S,R: No news after 2 minutes? The clock asks Razorpay itself
```

Someone without an account makes one in the same window first:

![Making an account while buying](images/enrol.webp)

A refund made in Razorpay comes back the same way and closes the course.

**Razorpay's own answer decides, not the signature.** A Razorpay account can have several secrets for one key. Each of them can make orders, but a payment is signed with only one. If the site holds another one, every real payment looks forged. That happened on 2 January 2027: the money arrived and the course stayed shut. So now:

- The site reads each payment from Razorpay and opens the course if it is **captured**, for the right order, the right amount and the right currency. Money that is only **authorized** is collected first
- A signature that doesn't match is written in Vercel's logs and never keeps a buyer out. It only means that someone who isn't signed in has to sign in first
- The browser asks five times over about twenty seconds. A payment that still isn't confirmed is kept in that browser and finishes by itself on the next visit
- With UPI the money can arrive after the window is closed. The page then keeps asking for a while, and pressing **Enrol** again finds the first payment before it asks for another
- The clock asks about an unpaid order after 2 minutes, then 3, 10 and 30 minutes, 2 hours, 12 hours and a day later, and then stops

**In the code.**

| Step | File |
| --- | --- |
| The button, questions, coupon and window | `components/checkout.tsx`, `lib/razorpay-window.ts` |
| Keep asking, and remember an unconfirmed payment | `lib/confirm-payment.ts` |
| Make the order | `app/api/payments/razorpay/create-order/route.ts` |
| Check the payment | `app/api/payments/razorpay/verify/route.ts`, `lib/settle.ts` |
| Was this order paid after all? | `app/api/payments/razorpay/check/route.ts`, and `paidEarlier` in `lib/settle.ts` |
| The backup message | `app/api/payments/razorpay/webhook/route.ts` |
| The clock's look at unpaid orders | `findPaid` in `lib/settle.ts`, started by `lib/worker.ts` |
| Refunds nobody told us about, once a day | `findRefunds` in `lib/settle.ts` |
| Open the course | `fulfil` in `lib/store.ts`. It only works once for each order |
| Receipt and log | `lib/receipt.ts` |

Payment links (`/pay/...`) use the same steps, starting at `app/api/payments/link/route.ts`, and open nothing on the site. Free products skip all of it: `app/api/enrol/route.ts`.

## 6. Lessons and videos

**In simple words.** A lesson is a video, an article, a lab or a resource. When a student opens one, the site checks they have the course, and only then gives the player that one video.

```mermaid
flowchart LR
  P["Player asks for a lesson"] --> Q{"Has the course, or<br/>is it a free preview?"}
  Q -- No --> X["Refused"]
  Q -- Yes --> T{"Where is the video?"}
  T -- "YouTube or Vimeo" --> Y["Plays in their own frame,<br/>with our controls"]
  T -- "Drive or MP4" --> Z["Plays through our server,<br/>with a ticket for 4 hours"]
```

![The class room](images/class-room.webp)

Notes save by themselves, files open only for people who have the course, and each module has a PDF study guide made from its lessons.

**In the code.** `components/learn-room.tsx` is the class room and `components/player.tsx` the player. `app/api/stream/authorize/route.ts` is the only place a video leaves the server. Progress is saved by `app/api/progress/route.ts`, notes by `app/api/notes/route.ts`, and guides are made by `lib/guide-pdf.ts`.

## 7. Certificates

**In simple words.** When a student finishes enough lessons (75% unless you change it for that course), the certificate is made by itself. It has a six-digit number, its own page such as `/asha-rao/cybersecurity-ai-defense`, a QR code that opens that page, a PDF and a picture. Anyone can check one at `/verify`.

![A certificate's page](images/certificate.webp)

Ticking every lesson in a minute doesn't work. The site adds up how long the finished videos are, and the certificate opens only when at least 40% of that time has passed since they joined. Someone who really watches never notices.

**In the code.** `issueCertificate` in `lib/store.ts` checks the pass mark and the time. `components/certificate.tsx` is the one drawing that the page, picture and PDF all use. `lib/certificate-path.ts` works out the address.

## 8. The minute clock

**In simple words.** A website only works when someone opens it. But scheduled posts, auto DMs and follow-ups have to go out on time, even at night. So the database has a small clock. Every minute it looks for waiting work, and only if there is some, it wakes the site.

```mermaid
flowchart TD
  C["Clock in Supabase,<br/>every minute"] --> Q{"Anything waiting?"}
  Q -- No --> C
  Q -- Yes --> W["Calls /api/cron/clock<br/>with a secret key"]
  W --> R["lib/worker.ts"]
  R --> A["Posts that are due"]
  R --> B["Auto DMs and follow-ups"]
  R --> D["YouTube replies"]
  R --> E["Google Sheet rows"]
  N["Once a day, 2 at night in India"] --> T["Clean up, count followers,<br/>renew keys, delete old files"]
```

You start it once, under **Settings**, **Minute clock**. Vercel also makes one call a day by itself (`vercel.json`), as a backup.

**In the code.** `startClock` in `lib/worker.ts` makes the two jobs, `mts-clock` and `mts-daily`, with Supabase's `pg_cron` and `pg_net`. `runDue` does the waiting work and is safe to start many times at once, because each job is locked while someone works on it. `daily` is the nightly clean-up.

## 9. Instagram auto DMs and follow-ups

**In simple words.** Someone comments your word, such as "link", on a reel. They get a private message with your link, and a public reply under the comment. If you added follow-ups, those go out later by themselves. It can also start from a DM, a story reply, a live comment or a shared post.

```mermaid
sequenceDiagram
  actor P as Person
  participant I as Instagram
  participant S as Site
  P->>I: Comments "link"
  I->>S: New comment (or the site finds it within about 2 minutes)
  S->>S: Which automation has this word?
  alt No questions and no follow-ups
    S->>I: DM with the link
  else Ask to follow, ask for email, or follow-ups
    S->>I: Short DM with one button
    P->>I: Taps the button
    I->>S: They answered
    S->>I: Ask to follow or for the email, if set
    S->>I: DM with the link
    loop Each follow-up, within 24 hours
      S->>I: Follow-up message
    end
  end
  S->>I: Public reply under the comment
```

**Instagram's rules, which no tool can change:**

- After a comment, a business can send **one** private message. It can write more only after the person answers or taps a button.
- After their last message, you have **24 hours**. Follow-ups after that are not sent, and the history says so.
- Instagram only says who follows you after that person has written to you.

**In the code.** `lib/auto-dm.ts` does everything. Instagram calls `app/api/social/webhook/route.ts` at once if it is set up, and `findPeople` looks by itself as well, so nothing is missed. `consider` picks the rule, `decide` picks the next message, `answerJob` sends it, and `sendFollowUps` sends the rest. Waiting people are in `dm_jobs`, follow-ups in `dm_followups`. It sends up to 200 an hour for each account, far below Instagram's own limit. Buttons go through `/go/...` so taps are counted. Instagram refuses big questions ("reduce the amount of data"), so `instagramMessages` first asks which conversations changed, reads only those, and asks for less when it is refused. Where it got to is kept in `admin_state` as `dm_since:...`, so a failed look is made up for next time.

Comments on the newest 8 posts are read every two minutes. For older posts, `lookAtOlder` asks how many comments each one has and reads only those where the number changed: the newest 100 every two minutes, the rest (up to 1,000) every ten. If an account has to be connected again, its messages wait and go out afterwards, as long as Instagram still allows it.

## 10. Social posts and YouTube

**In simple words.** Write a post once, tick the accounts, choose now or a time. Each account gets its own copy, and shows **posted** or why it failed. YouTube has its own page for big uploads, comments and auto replies.

**In the code.** A post is one row in `social_posts` and one row for each account in `social_targets`. `lib/worker.ts` takes those that are due and `lib/social-api.ts` talks to each platform. If contact is lost while posting, it stops and asks you to look first, so nothing is posted twice. On the YouTube page, videos go from the browser straight to YouTube (`lib/youtube-upload.ts`).

Where a file for a post is kept (`lib/storage.ts`):

| File | Kept in | Deleted |
| --- | --- | --- |
| Up to 50 MB | Supabase | Two days after it is posted everywhere |
| A video of 50 to 500 MB | Supabase, in parts of 20 MB, because it takes no bigger file. If the Google Drive API is switched on, your own Google Drive instead | The same, or sooner when a new video needs the room |
| A Google Drive link you pasted | Stays where it is, and is read when the post goes out | Never by the site |

A video over 50 MB is sent to each platform in a stream, so it never has to fit in memory. The server first makes one copy on its own disk, so Supabase hands the video out once and not once for each account: the free plan allows 5 GB of that a month. Instagram takes up to 300 MB, 1920 pixels across and 25 Mbit/s, and wants the index of the file at the front. For anything else it only answers "Request processing failed". So `lib/shrink-video.ts` looks at each video in the browser and makes a 1080p copy when it is needed. A short video then stays under 50 MB, which Instagram fetches by itself. When only the index is in the wrong place, it is moved and the picture stays as it is.

**What only Instagram has.** `lib/insta.ts` holds the options (music, cover, place, poll, labels, story, trial) and turns them into the fields Meta wants for each kind of post. They are saved in `social_posts.extras`, under `insta`. Songs and places are looked up through `app/api/admin/social/instagram/route.ts` with the first ticked account. Comments can only be switched off after a post is out, so if that fails the post counts as posted and says so. Filters (`lib/looks.ts`) are drawn in the browser, always from the original file, before it is uploaded.

**Posts with several pages.** `components/admin/carousel-grid.tsx` is the pop-up where the pages are put in order, and `lib/carousel.ts` holds the limits and the trimming sums. Trimming happens in the browser (`lib/social-picture.ts`): the grid only shows less of each picture, and when it closes, the pictures that changed are made and uploaded again. Tags, descriptions and partners are in `social_posts.extras`, by file. Instagram gets each page on its own first. Each one is noted in `social_targets.step`, so a break in the middle carries on with the next page.

Connecting an account always happens on the platform's own login page. The site never asks for a social media password. The keys it gets back are encrypted in `social_accounts`.

## 11. The log and the Google Sheet

**In simple words.** Every important thing is written down: visits, sign-ups, payments, lessons, messages, emails, changes in admin. A few seconds later it is also in your Google Sheet, newest at the top. If Google is down, rows wait in a queue, so nothing is lost.

```mermaid
flowchart LR
  A["Something changes<br/>in a table"] --> B["The database itself<br/>adds it to sheet_queue"]
  B --> C["lib/sheet.ts sends<br/>what is waiting"]
  C --> D["Google Sheet"]
  C -- "Google didn't answer" --> B
```

| Sheet tab | What is in it |
| --- | --- |
| `Daily_Summary` | One line for each day: visits, sign-ups, sales, messages |
| `Site_Log` | Everything that happened, with the time and who |
| `Users_Log` | Each person, what they have and how far they are |
| `Orders_Revenue` | Each order and payment |
| `Courses_Catalog`, `Course_Curriculum` | Courses and their lessons |
| `Digital_Products` | Products |
| `Site_Content` | Saved versions of the site's words and look |

The Sheet is a **copy**. Changing a row there doesn't change the site. Add your own tabs for your own notes.

**In the code.** Triggers in `lib/schema.ts` fill `sheet_queue` in the same step as the change, and write other tables' news into `events`. `lib/event-words.ts` holds the words for each kind of event. Google is connected under **Settings** and can only reach that one Sheet (`lib/google.ts`). The older way, a script in `integrations/google-sheet`, still works.

## 12. Email

**In simple words.** Receipts and password codes go out through the first of these that is set up: Resend, the Gmail connected in **Settings**, or a mailbox from **Inbox** that you allowed to send.

**In the code.** Everything goes through `sendMail` in `lib/mail.ts`, which also writes to the log whether it went.

## 13. Changing the look

**In simple words.** Under **Appearance** you change words, colours, pictures, sections and the small moving cursors. Nothing shows to visitors until you press **Publish**, and you can go back to an older version.

**In the code.** `lib/site-content.ts` lists everything that can be changed and its first value. Versions are in `site_versions`. Colours become CSS variables in `app/layout.tsx`, and the fixed styles are in `app/globals.css`. The cursor animation is `components/build-engine.tsx`.

## 14. The database

**In simple words.** Data is kept in tables, like sheets that know about each other. These are the main ones:

```mermaid
erDiagram
  products ||--o{ modules : has
  modules ||--o{ lessons : has
  products ||--o{ resources : "has files"
  products ||--o{ orders : "sold in"
  orders ||--o| enrolments : opens
  products ||--o{ enrolments : "opened by"
  users ||--o{ enrolments : "same email"
  lessons ||--o{ progress : "finished in"
  lessons ||--o{ notes : "written in"
  products ||--o{ certificates : gives
  social_accounts ||--o{ dm_jobs : sends
  dm_rules ||--o{ dm_jobs : starts
  dm_jobs ||--o{ dm_followups : "then sends"
  social_posts ||--o{ social_targets : "goes to"
  social_accounts ||--o{ social_targets : receives
```

Every table is listed in the [code map](CODE-MAP.md#database-tables).

**In the code.** `lib/schema.ts` holds all tables. There are no separate migration files: when a query meets a missing table or column, `lib/db.ts` runs the whole file, which only adds what is missing. `query` runs one statement and `tx` runs several that all succeed or all fail. On your own computer, without `DATABASE_URL`, it uses PGlite, a small Postgres in the `.data` folder.

## 15. How it stays safe

- Admin pages and API check who is asking **every time**, not only at the door
- Prices, payments and access are decided on the server, never in the browser
- Every payment is checked with Razorpay before anything opens
- A new password ends older sign-ins, and a password someone else set for your email dies when you confirm it
- Only the owner can open the mailbox that sends sign-in codes. Team members who may not open **Orders** see no amounts
- Keys for social accounts and mail are encrypted in the database (`lib/seal.ts`)
- Only scripts from this site may run on a page (the policy in `proxy.ts`)
- Tries are counted, so passwords, codes and coupons can't be guessed
- Supabase's own public address is closed for every table
- Visits are counted without cookies, and without keeping the visitor's IP address
- Changes in admin are written down with who made them

## 16. What it cannot do

Said plainly, so nobody loses time looking for it:

- **Stop screen recording**, or fully hide a YouTube video's ID. No website can. See [SETUP.md](../SETUP.md#what-the-video-protection-does-and-doesnt-do)
- **Write in your WhatsApp groups.** WhatsApp has no official way. Invite links work
- **Message Instagram followers out of the blue**, or after 24 hours. Instagram doesn't allow it
- **Send private messages on YouTube.** YouTube has none, so auto replies are public
- **Post to a personal Facebook profile.** Only Pages
- **Make refunds.** Make them in Razorpay, and the site follows by itself
