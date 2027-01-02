# Code map

Every code file and database table, and what it is for. This page is written by `npm run map` from the comments in the code, so change the comment and not this page.

**In this page:** [Public pages](#public-pages) · [Admin pages](#admin-pages) · [API for the admin panel](#api-for-the-admin-panel) · [API for visitors, students and other services](#api-for-visitors-students-and-other-services) · [Other pages and special files](#other-pages-and-special-files) · [Pieces of the admin panel](#pieces-of-the-admin-panel) · [Pieces of the public site](#pieces-of-the-public-site) · [The rules and the work](#the-rules-and-the-work) · [Checks](#checks) · [Google Sheet script](#google-sheet-script) · [Settings of the project](#settings-of-the-project) · [Database tables](#database-tables)

## Public pages

In `app/(site)/`. The name in brackets is only for order. It isn't part of the address.

| File | Address | What it does |
| --- | --- | --- |
| [[name]/[course]/not-found.tsx](../app/%28site%29/%5Bname%5D/%5Bcourse%5D/not-found.tsx) |  | Shown when a certificate's address doesn't belong to anyone. |
| [[name]/[course]/page.tsx](../app/%28site%29/%5Bname%5D/%5Bcourse%5D/page.tsx) | `/[name]/[course]` | A certificate's own public page, such as /asha-rao/cybersecurity-ai-defense. The QR code on a certificate opens this. |
| [certificate-of/[name]/page.tsx](../app/%28site%29/certificate-of/%5Bname%5D/page.tsx) | `/certificate-of/[name]` | A student's own address, such as asha-rao.mortaltechschool.in, with every certificate they have. |
| [community/page.tsx](../app/%28site%29/community/page.tsx) | `/community` | /community: the groups people can join, and the form that adds them to the community list. |
| [courses/[slug]/page.tsx](../app/%28site%29/courses/%5Bslug%5D/page.tsx) | `/courses/[slug]` | A course or product page: what it teaches, its lessons, its price and the Enrol button. The admin decides which parts show. |
| [courses/page.tsx](../app/%28site%29/courses/page.tsx) | `/courses` | /courses: every course, with a search and filters. |
| [dashboard/page.tsx](../app/%28site%29/dashboard/page.tsx) | `/dashboard` | My learning (/dashboard): a student's courses, certificates, downloads, study streak and receipts. |
| [groups/[slug]/page.tsx](../app/%28site%29/groups/%5Bslug%5D/page.tsx) | `/groups/[slug]` | A community with its chat channels, for people who may enter it. |
| [layout.tsx](../app/%28site%29/layout.tsx) |  | The frame around every public page: header, phone menu, notices and footer. It also works out the visitor's country, prices and account once for the whole page. |
| [login/page.tsx](../app/%28site%29/login/page.tsx) | `/login` | /login: sign in, make an account, or reset a password. |
| [offer/[id]/page.tsx](../app/%28site%29/offer/%5Bid%5D/page.tsx) | `/offer/[id]` | The link for a price made for one person. It asks them to sign in with the right email, then opens the product. |
| [page.tsx](../app/%28site%29/page.tsx) | `/` | The home page. Its words, pictures and the order of its sections come from Appearance in the admin panel (lib/site-content.ts holds the defaults). |
| [policies/page.tsx](../app/%28site%29/policies/page.tsx) | `/policies` | /policies: refunds, privacy and terms. |
| [products/page.tsx](../app/%28site%29/products/page.tsx) | `/products` | /products: PDFs, toolkits and bundles. |
| [toolkit/page.tsx](../app/%28site%29/toolkit/page.tsx) | `/toolkit` | /toolkit: the free cheat sheet, which can be printed. |
| [verify/[id]/certificate.pdf/route.ts](../app/%28site%29/verify/%5Bid%5D/certificate.pdf/route.ts) | `/verify/[id]/certificate.pdf` | Gives a certificate as a PDF. |
| [verify/[id]/certificate.png/route.ts](../app/%28site%29/verify/%5Bid%5D/certificate.png/route.ts) | `/verify/[id]/certificate.png` | The certificate as a picture. `?share` is a smaller one, for link previews. |
| [verify/[id]/page.tsx](../app/%28site%29/verify/%5Bid%5D/page.tsx) | `/verify/[id]` | /verify/482913: finds a certificate by its number and moves to its own address. |
| [verify/page.tsx](../app/%28site%29/verify/page.tsx) | `/verify` | /verify: a box to type a certificate number into. |
| [welcome/page.tsx](../app/%28site%29/welcome/page.tsx) | `/welcome` | One question after joining with Google or GitHub: student or working? |

## Admin pages

In `app/admin/`. 

| File | Address | What it does |
| --- | --- | --- |
| [(panel)/analytics/page.tsx](../app/admin/%28panel%29/analytics/page.tsx) | `/admin/analytics` | This moved to Reports. |
| [(panel)/appearance/page.tsx](../app/admin/%28panel%29/appearance/page.tsx) | `/admin/appearance` | Admin, Appearance: change the site's words, colours, pictures and sections, preview them, then publish. |
| [(panel)/certificates/page.tsx](../app/admin/%28panel%29/certificates/page.tsx) | `/admin/certificates` | Admin, Certificates: see every certificate, or make one for anybody. |
| [(panel)/communities/page.tsx](../app/admin/%28panel%29/communities/page.tsx) | `/admin/communities` | Admin, Communities: groups, channels, their chat and invite links. |
| [(panel)/courses/[id]/page.tsx](../app/admin/%28panel%29/courses/%5Bid%5D/page.tsx) | `/admin/courses/[id]` | Admin, one course. It uses the same editor as every other product. |
| [(panel)/courses/page.tsx](../app/admin/%28panel%29/courses/page.tsx) | `/admin/courses` | Admin, Courses: the list of courses. |
| [(panel)/inbox/page.tsx](../app/admin/%28panel%29/inbox/page.tsx) | `/admin/inbox` | Admin, Inbox: read and answer mail from connected mailboxes. |
| [(panel)/layout.tsx](../app/admin/%28panel%29/layout.tsx) |  | The frame around the admin panel: its menu, and a check that someone is signed in. Opening any page here also sends posts and messages that are due. |
| [(panel)/links/page.tsx](../app/admin/%28panel%29/links/page.tsx) | `/admin/links` | Admin, Link in bio: what the /links page shows. |
| [(panel)/loading.tsx](../app/admin/%28panel%29/loading.tsx) |  | Grey blocks shown while an admin page loads. |
| [(panel)/orders/page.tsx](../app/admin/%28panel%29/orders/page.tsx) | `/admin/orders` | Admin, Orders: every order, with a search. |
| [(panel)/page.tsx](../app/admin/%28panel%29/page.tsx) | `/admin` | The admin Dashboard: sign-ups, buyers, revenue, visits, and what is happening right now. |
| [(panel)/payments/page.tsx](../app/admin/%28panel%29/payments/page.tsx) | `/admin/payments` | Admin, Payment links: make a page that takes a payment for anything. |
| [(panel)/pricing/page.tsx](../app/admin/%28panel%29/pricing/page.tsx) | `/admin/pricing` | Admin, Prices and coupons: what each part of the world pays, and discount codes. |
| [(panel)/products/[id]/page.tsx](../app/admin/%28panel%29/products/%5Bid%5D/page.tsx) | `/admin/products/[id]` | Admin, the editor for one course, product or bundle. |
| [(panel)/products/new/page.tsx](../app/admin/%28panel%29/products/new/page.tsx) | `/admin/products/new` | Admin, the short form that makes a product and gives back its link. |
| [(panel)/products/page.tsx](../app/admin/%28panel%29/products/page.tsx) | `/admin/products` | Admin, Digital products: the list of everything that isn't a course. |
| [(panel)/reports/page.tsx](../app/admin/%28panel%29/reports/page.tsx) | `/admin/reports` | Admin, Reports: overview, revenue and payments, visitors, and what Razorpay has paid to the bank. |
| [(panel)/reviews/page.tsx](../app/admin/%28panel%29/reviews/page.tsx) | `/admin/reviews` | Admin, Reviews: approve, hide or add reviews. |
| [(panel)/settings/page.tsx](../app/admin/%28panel%29/settings/page.tsx) | `/admin/settings` | Admin, Settings: what is set up and what is missing, connections, the minute clock and the team. Only the owner can open it. |
| [(panel)/sheets/page.tsx](../app/admin/%28panel%29/sheets/page.tsx) | `/admin/sheets` | Admin, Sheets: learners, forms, orders and waitlists as tables that download as CSV. |
| [(panel)/short-links/page.tsx](../app/admin/%28panel%29/short-links/page.tsx) | `/admin/short-links` | Admin, Super links: turn a long address into a short one, and see its clicks. |
| [(panel)/signups/page.tsx](../app/admin/%28panel%29/signups/page.tsx) | `/admin/signups` | This moved to Sheets. |
| [(panel)/social/accounts/page.tsx](../app/admin/%28panel%29/social/accounts/page.tsx) | `/admin/social/accounts` | Admin, Accounts: the connected Instagram, Facebook, YouTube and LinkedIn accounts. |
| [(panel)/social/auto-dm/page.tsx](../app/admin/%28panel%29/social/auto-dm/page.tsx) | `/admin/social/auto-dm` | Admin, Auto DM: Instagram automations, the emails they collected, and everything they sent. |
| [(panel)/social/page.tsx](../app/admin/%28panel%29/social/page.tsx) | `/admin/social` | Admin, Social posts: write once, and post to many accounts now or later. |
| [(panel)/social/youtube/page.tsx](../app/admin/%28panel%29/social/youtube/page.tsx) | `/admin/social/youtube` | Admin, YouTube: upload videos, answer comments, and set up auto replies. |
| [(panel)/users/page.tsx](../app/admin/%28panel%29/users/page.tsx) | `/admin/users` | Admin, Learners: everyone with an account or a purchase, and buttons to give or take away access. |
| [login/page.tsx](../app/admin/login/page.tsx) | `/admin/login` | The admin sign-in. Before the site has a password, it shows the form that makes one. |

## API for the admin panel

In `app/api/admin/`. Each one checks who is asking.

| File | Address | What it does |
| --- | --- | --- |
| [access/route.ts](../app/api/admin/access/route.ts) | `/api/admin/access` | Gives, takes away or gives back access to a course, and makes a price for one person. |
| [activity/route.ts](../app/api/admin/activity/route.ts) | `/api/admin/activity` | The newest things people did, for the dashboard's live list. |
| [appearance/route.ts](../app/api/admin/appearance/route.ts) | `/api/admin/appearance` | Saves, previews, publishes or throws away changes made under Appearance. |
| [apps/route.ts](../app/api/admin/apps/route.ts) | `/api/admin/apps` | Keeps the ID and secret of a developer app (Meta, Google, LinkedIn, Microsoft). |
| [certificates/route.ts](../app/api/admin/certificates/route.ts) | `/api/admin/certificates` | Makes, corrects or deletes certificates. |
| [connect/[app]/route.ts](../app/api/admin/connect/%5Bapp%5D/route.ts) | `/api/admin/connect/[app]` | Sends the admin to the service's own sign-in page. We never see that password. |
| [coupons/route.ts](../app/api/admin/coupons/route.ts) | `/api/admin/coupons` | Makes, switches or deletes discount codes. |
| [google/route.ts](../app/api/admin/google/route.ts) | `/api/admin/google` | Connects the owner's Google account for the Sheet and for sending mail, and switches Google sign-in on or off. |
| [groups/messages/route.ts](../app/api/admin/groups/messages/route.ts) | `/api/admin/groups/messages` | Reads, writes and hides chat messages in the communities. |
| [groups/route.ts](../app/api/admin/groups/route.ts) | `/api/admin/groups` | Saves or deletes a community. |
| [images/route.ts](../app/api/admin/images/route.ts) | `/api/admin/images` | Saves a small picture, such as a cover, in the database. |
| [inbox/file/route.ts](../app/api/admin/inbox/file/route.ts) | `/api/admin/inbox/file` | Downloads a file attached to an email. |
| [inbox/route.ts](../app/api/admin/inbox/route.ts) | `/api/admin/inbox` | Lists, opens, marks and sends email through a connected mailbox. |
| [leads/route.ts](../app/api/admin/leads/route.ts) | `/api/admin/leads` | Downloads the emails on the waitlists as a CSV file. |
| [links/route.ts](../app/api/admin/links/route.ts) | `/api/admin/links` | Saves the page for social media bios. |
| [login/route.ts](../app/api/admin/login/route.ts) | `/api/admin/login` | Signs an admin in with an email and password. |
| [logout/route.ts](../app/api/admin/logout/route.ts) | `/api/admin/logout` | Ends both sessions. An admin who signs out anywhere is signed out everywhere on this browser. |
| [mailboxes/route.ts](../app/api/admin/mailboxes/route.ts) | `/api/admin/mailboxes` | Connects or removes a mailbox, and picks the one that sends for the site. |
| [pages/route.ts](../app/api/admin/pages/route.ts) | `/api/admin/pages` | Makes a product from the short form, and returns its link. |
| [pay-links/route.ts](../app/api/admin/pay-links/route.ts) | `/api/admin/pay-links` | Saves, switches or deletes payment links. |
| [pricing/route.ts](../app/api/admin/pricing/route.ts) | `/api/admin/pricing` | Saves how much each part of the world pays. |
| [products/[id]/route.ts](../app/api/admin/products/%5Bid%5D/route.ts) | `/api/admin/products/[id]` | Saves one product (PUT), publishes or features it (PATCH), or deletes it (DELETE). |
| [products/reorder/route.ts](../app/api/admin/products/reorder/route.ts) | `/api/admin/products/reorder` | Moves a product up or down in the list. |
| [products/route.ts](../app/api/admin/products/route.ts) | `/api/admin/products` | Makes a new, unpublished product. |
| [reviews/route.ts](../app/api/admin/reviews/route.ts) | `/api/admin/reviews` | Approves, hides, adds or deletes reviews. |
| [sheet/route.ts](../app/api/admin/sheet/route.ts) | `/api/admin/sheet` | Sends rows to the Google Sheet when the admin asks. |
| [short-links/route.ts](../app/api/admin/short-links/route.ts) | `/api/admin/short-links` | Makes, edits or deletes short links. |
| [social/accounts/route.ts](../app/api/admin/social/accounts/route.ts) | `/api/admin/social/accounts` | Adds, changes or removes a connected social account. |
| [social/drive/route.ts](../app/api/admin/social/drive/route.ts) | `/api/admin/social/drive` | Adds a video or picture to a social post from a Google Drive link. |
| [social/instagram/route.ts](../app/api/admin/social/instagram/route.ts) | `/api/admin/social/instagram` | Looks up music and places on Instagram for a post that is being written. |
| [social/posts/route.ts](../app/api/admin/social/posts/route.ts) | `/api/admin/social/posts` | Saves, schedules, retries or deletes social posts. |
| [social/rules/route.ts](../app/api/admin/social/rules/route.ts) | `/api/admin/social/rules` | Saves, switches or deletes an Instagram auto DM, with its follow-ups. |
| [social/youtube/route.ts](../app/api/admin/social/youtube/route.ts) | `/api/admin/social/youtube` | Reads YouTube comments and videos, answers comments, and starts an upload. |
| [social/youtube/rules/route.ts](../app/api/admin/social/youtube/rules/route.ts) | `/api/admin/social/youtube/rules` | Saves, switches or deletes a YouTube auto reply. |
| [social/youtube/thumbnail/route.ts](../app/api/admin/social/youtube/thumbnail/route.ts) | `/api/admin/social/youtube/thumbnail` | Sets the picture of a YouTube video. |
| [team/route.ts](../app/api/admin/team/route.ts) | `/api/admin/team` | The owner adds, changes or removes other admins. |
| [uploads/[id]/route.ts](../app/api/admin/uploads/%5Bid%5D/route.ts) | `/api/admin/uploads/[id]` | Only used on your own computer. The live site sends files straight to Supabase. |
| [uploads/route.ts](../app/api/admin/uploads/route.ts) | `/api/admin/uploads` | Gives the browser a place to upload a file, then checks it arrived. |
| [users/route.ts](../app/api/admin/users/route.ts) | `/api/admin/users` | Blocks someone, confirms their account, or gives them a new password. |

## API for visitors, students and other services

In `app/api/`. 

| File | Address | What it does |
| --- | --- | --- |
| [auth/about/route.ts](../app/api/auth/about/route.ts) | `/api/auth/about` | Saves whether someone is a student or working. |
| [auth/code/route.ts](../app/api/auth/code/route.ts) | `/api/auth/code` | Emails a sign-in code and a link that fills it in. It works for new and existing accounts alike, so it doesn't reveal who has one. |
| [auth/login/route.ts](../app/api/auth/login/route.ts) | `/api/auth/login` | Signs in with a code sent by email, which also resets a password. |
| [auth/logout/route.ts](../app/api/auth/logout/route.ts) | `/api/auth/logout` | Ends both sessions. An admin who signs out anywhere is signed out everywhere on this browser. |
| [auth/oauth/[provider]/route.ts](../app/api/auth/oauth/%5Bprovider%5D/route.ts) | `/api/auth/oauth/[provider]` | Sends the visitor to Google or GitHub. The cookie ties the answer to this browser, so nobody can slip in someone else's sign-in. |
| [auth/password/route.ts](../app/api/auth/password/route.ts) | `/api/auth/password` | Signs in with an email or phone number and a password. |
| [auth/purchase/route.ts](../app/api/auth/purchase/route.ts) | `/api/auth/purchase` | Opens something bought before the account was made. The payment ID from the receipt shows it is theirs. |
| [auth/signup/route.ts](../app/api/auth/signup/route.ts) | `/api/auth/signup` | Makes an account with an email or phone number and a password. |
| [auth/ways/route.ts](../app/api/auth/ways/route.ts) | `/api/auth/ways` | Which ways of signing in work right now, for the sign-in window on a course page. |
| [certificates/route.ts](../app/api/certificates/route.ts) | `/api/certificates` | Gives a student the certificate they have earned. |
| [community/route.ts](../app/api/community/route.ts) | `/api/community` | Saves the community form. |
| [coupons/route.ts](../app/api/coupons/route.ts) | `/api/coupons` | Checks a discount code while someone is buying. Limited, so codes can't be guessed. |
| [cron/clock/route.ts](../app/api/cron/clock/route.ts) | `/api/cron/clock` | The minute clock. Supabase calls this when there is work waiting: posts, auto DMs, follow-ups, replies or Sheet rows. |
| [cron/sync/route.ts](../app/api/cron/sync/route.ts) | `/api/cron/sync` | The daily job, set in vercel.json. |
| [enrol/route.ts](../app/api/enrol/route.ts) | `/api/enrol` | Opens a free product in one click, for someone with an account. |
| [groups/[channel]/route.ts](../app/api/groups/%5Bchannel%5D/route.ts) | `/api/groups/[channel]` | Reads and writes chat messages as a member of a community. |
| [guides/[moduleId]/route.ts](../app/api/guides/%5BmoduleId%5D/route.ts) | `/api/guides/[moduleId]` | Downloads a module's study guide as a PDF. |
| [images/[id]/route.ts](../app/api/images/%5Bid%5D/route.ts) | `/api/images/[id]` | Cover pictures uploaded in the admin panel. They never change, so browsers and Vercel can keep them. |
| [leads/route.ts](../app/api/leads/route.ts) | `/api/leads` | Saves an email on a waitlist. |
| [lessons/[lessonId]/route.ts](../app/api/lessons/%5BlessonId%5D/route.ts) | `/api/lessons/[lessonId]` | With ?open, sends an enrolled student on to a lesson's lab or tool, so the address itself never appears in the page. Without it, returns the text of a free preview. |
| [media/[id]/route.ts](../app/api/media/%5Bid%5D/route.ts) | `/api/media/[id]` | Hands out an uploaded file through an address that only works for a while: for Instagram and Facebook to fetch a picture that is on Google Drive, for the admin's preview of a Drive video, and for everything on your own computer. |
| [notes/route.ts](../app/api/notes/route.ts) | `/api/notes` | Saves a student's note on a lesson. |
| [payments/link/route.ts](../app/api/payments/link/route.ts) | `/api/payments/link` | Step 1 of paying on a payment link: makes the Razorpay order. |
| [payments/razorpay/check/route.ts](../app/api/payments/razorpay/check/route.ts) | `/api/payments/razorpay/check` | Asks whether an order was paid after all, for a buyer whose payment window closed before Razorpay reported back. |
| [payments/razorpay/create-order/route.ts](../app/api/payments/razorpay/create-order/route.ts) | `/api/payments/razorpay/create-order` | Step 1 of buying: works out the price on the server and makes the Razorpay order. |
| [payments/razorpay/verify/route.ts](../app/api/payments/razorpay/verify/route.ts) | `/api/payments/razorpay/verify` | Step 2 of buying: the browser says it paid, and this proves it before opening the course. |
| [payments/razorpay/webhook/route.ts](../app/api/payments/razorpay/webhook/route.ts) | `/api/payments/razorpay/webhook` | The backup for step 2: Razorpay itself tells us about payments and refunds. |
| [progress/route.ts](../app/api/progress/route.ts) | `/api/progress` | With `done`, ticks or unticks a lesson. Without it, only remembers which lesson they are on. The lesson that takes someone past the mark opens their certificate. |
| [pulse/route.ts](../app/api/pulse/route.ts) | `/api/pulse` | What the small notices in the corner say. Public, so it holds nothing that says who did something. |
| [razorpay/create-order/route.ts](../app/api/razorpay/create-order/route.ts) | `/api/razorpay/create-order` | The earlier address, kept so nothing already set up in Razorpay stops working. |
| [razorpay/verify/route.ts](../app/api/razorpay/verify/route.ts) | `/api/razorpay/verify` | The earlier address, kept so nothing already set up in Razorpay stops working. |
| [razorpay/webhook/route.ts](../app/api/razorpay/webhook/route.ts) | `/api/razorpay/webhook` | The earlier address, kept so nothing already set up in Razorpay stops working. |
| [resources/[resourceId]/route.ts](../app/api/resources/%5BresourceId%5D/route.ts) | `/api/resources/[resourceId]` | Downloads a file or opens a link that belongs to something the person has. |
| [reviews/route.ts](../app/api/reviews/route.ts) | `/api/reviews` | Saves a student's review, which waits for approval. |
| [social/webhook/route.ts](../app/api/social/webhook/route.ts) | `/api/social/webhook` | Instagram tells us here about new comments and messages, within seconds. |
| [stream/[token]/route.ts](../app/api/stream/%5Btoken%5D/route.ts) | `/api/stream/[token]` | Plays a Google Drive or MP4 video, using a ticket from /api/stream/authorize. |
| [stream/authorize/route.ts](../app/api/stream/authorize/route.ts) | `/api/stream/authorize` | Checks that someone may watch a lesson, then gives the player what it needs for that one video. |
| [telegram/route.ts](../app/api/telegram/route.ts) | `/api/telegram` | Telegram tells us here about messages in the linked groups. |
| [track/route.ts](../app/api/track/route.ts) | `/api/track` | Counts page visits, products looked at, and the country or city they came from. |

## Other pages and special files

In `app/`. 

| File | Address | What it does |
| --- | --- | --- |
| [[name]/page.tsx](../app/%5Bname%5D/page.tsx) | `/[name]` | Short links, such as /451. Counts the click and sends the visitor on. |
| [auth/callback/route.ts](../app/auth/callback/route.ts) | `/auth/callback` | Where Google and GitHub sign-in comes back to. |
| [auth/connect/[app]/route.ts](../app/auth/connect/%5Bapp%5D/route.ts) | `/auth/connect/[app]` | Where Instagram, Google, LinkedIn and Microsoft send people back to after they allow something. |
| [error.tsx](../app/error.tsx) |  | Shown when a page breaks. |
| [global-error.tsx](../app/global-error.tsx) |  | Shown when even the outer frame of the site breaks. It has to bring its own page and colours. |
| [go/[code]/[button]/route.ts](../app/go/%5Bcode%5D/%5Bbutton%5D/route.ts) | `/go/[code]/[button]` | The links behind the buttons in auto DMs. Counts the tap, then sends the person on. |
| [layout.tsx](../app/layout.tsx) |  | The outermost frame of every page: fonts, the site's colours, and the small cursors that build the page. |
| [learn/[slug]/page.tsx](../app/learn/%5Bslug%5D/page.tsx) | `/learn/[slug]` | The class room, for people who have the course. components/learn-room.tsx draws it. |
| [links/page.tsx](../app/links/page.tsx) | `/links` | /links: one page with every link, for an Instagram or LinkedIn bio. |
| [not-found.tsx](../app/not-found.tsx) |  | Shown when a page doesn't exist. |
| [opengraph-image.tsx](../app/opengraph-image.tsx) |  | Draws the picture that shows when someone shares the site's link. |
| [p/[slug]/page.tsx](../app/p/%5Bslug%5D/page.tsx) | `/p/[slug]` | A product on a page of its own, without the site's menu. Hidden products are sold this way. |
| [pay/[slug]/page.tsx](../app/pay/%5Bslug%5D/page.tsx) | `/pay/[slug]` | A payment link's page. |
| [robots.ts](../app/robots.ts) |  | Tells search engines which pages to leave out. Meta also looks here before it fetches a picture for a post, and WhatsApp before it shows a cover. |
| [sitemap.ts](../app/sitemap.ts) |  | The list of pages for search engines. |

## Pieces of the admin panel

In `components/admin/`. 

| File | What it does |
| --- | --- |
| [access.tsx](../components/admin/access.tsx) | Admin: give somebody free access, a discount or their own price, and the buttons beside each learner. |
| [activity-feed.tsx](../components/admin/activity-feed.tsx) | Admin: the live list of what people are doing. Refreshes by itself. |
| [add-review.tsx](../components/admin/add-review.tsx) | For words a student already sent on WhatsApp, Google or anywhere else. |
| [appearance.tsx](../components/admin/appearance.tsx) | Admin: the editor for the site's words, colours, pictures and motion. |
| [auto-dm.tsx](../components/admin/auto-dm.tsx) | Admin: the Auto DM page, with its figures, list, emails and history. dm-wizard.tsx makes or edits one. |
| [bars.tsx](../components/admin/bars.tsx) | A short ranked list with a thin bar behind each number. |
| [carousel-grid.tsx](../components/admin/carousel-grid.tsx) | Admin: the pop-up that shows a post page by page, as Instagram will. Drag pages into order, choose their shape, and pick the part of each picture that shows. |
| [certificate-maker.tsx](../components/admin/certificate-maker.tsx) | Admin: makes a certificate by hand. |
| [choices.tsx](../components/admin/choices.tsx) | One of a few big cards can be chosen. |
| [communities.tsx](../components/admin/communities.tsx) | Admin: communities, channels and chat. |
| [connect-button.tsx](../components/admin/connect-button.tsx) | `setup` is only given to the owner, who may save an app's keys. |
| [connections.tsx](../components/admin/connections.tsx) | Admin: the connections listed under Settings. |
| [copy.tsx](../components/admin/copy.tsx) | A button that copies text. |
| [coupons.tsx](../components/admin/coupons.tsx) | Admin: makes and lists discount codes. |
| [crowd.tsx](../components/admin/crowd.tsx) | Admin: countries and cities of visitors. |
| [csv.ts](../components/admin/csv.ts) | Turns a table into a CSV file to download. |
| [curriculum.tsx](../components/admin/curriculum.tsx) | Admin: a course's modules and lessons. Add, drag, paste video links, and write notes. |
| [day-chart.tsx](../components/admin/day-chart.tsx) | Admin: a bar for each day. |
| [dm-wizard.tsx](../components/admin/dm-wizard.tsx) | Admin: the steps that make an auto DM, with a phone that shows what people will get. |
| [faq-fields.tsx](../components/admin/faq-fields.tsx) | Admin: questions and answers on a product page. |
| [fields.tsx](../components/admin/fields.tsx) | Admin: the small form parts many editors share. |
| [google-panel.tsx](../components/admin/google-panel.tsx) | Admin: connects Google for sign-in, for the Sheet, and for sending mail. |
| [inbox.tsx](../components/admin/inbox.tsx) | Admin: reading and writing email. |
| [insta-options.tsx](../components/admin/insta-options.tsx) | Admin: what Instagram offers for a post besides the caption. Only what its official API takes, and only what suits this kind of post. |
| [link-page.tsx](../components/admin/link-page.tsx) | Admin: what is on /links, and the invite links of the groups. |
| [login-form.tsx](../components/admin/login-form.tsx) | The admin sign-in form, and the one that makes the first password. |
| [look-picker.tsx](../components/admin/look-picker.tsx) | Admin: chooses a filter for the pictures and videos of a post. It shows at once, and is only worked into the files when it is used. |
| [mailboxes.tsx](../components/admin/mailboxes.tsx) | Admin: connects mailboxes. |
| [nav.tsx](../components/admin/nav.tsx) | Admin: the menu. Each link shows only to people who may open that part. |
| [note.tsx](../components/admin/note.tsx) | Admin: a short line that says whether something worked. |
| [page-form.tsx](../components/admin/page-form.tsx) | Admin: the short form that makes a product to sell. |
| [pay-links.tsx](../components/admin/pay-links.tsx) | Admin: makes and lists payment links. |
| [payments.tsx](../components/admin/payments.tsx) | Admin: who paid, who pressed pay and stopped, and who was refunded. |
| [picture.tsx](../components/admin/picture.tsx) | Admin: a field for a picture. |
| [platform.tsx](../components/admin/platform.tsx) | The logo of a social platform, and an account's picture. |
| [post-media.tsx](../components/admin/post-media.tsx) | Admin: one picture or video in a post that is being written. It shows at once, while it is still uploading. |
| [price-fields.tsx](../components/admin/price-fields.tsx) | Admin: a product's price in each part of the world. |
| [product-editor.tsx](../components/admin/product-editor.tsx) | Admin: the editor for a product, in four steps. Each step is a file of its own: product-page, curriculum, product-price and product-settings. |
| [product-list.tsx](../components/admin/product-list.tsx) | Admin: the list of courses or products, with their buttons. |
| [product-page.tsx](../components/admin/product-page.tsx) | Admin, step 1 of the editor: title, cover, description and the parts of the page. |
| [product-pick.tsx](../components/admin/product-pick.tsx) | Shows the money from one product or payment link only. |
| [product-preview.tsx](../components/admin/product-preview.tsx) | Admin: shows a product's page while it is being edited. |
| [product-price.tsx](../components/admin/product-price.tsx) | Admin, step 3 of the editor: price, sale, coupons and access time. |
| [product-settings.tsx](../components/admin/product-settings.tsx) | Admin, step 4 of the editor: checkout questions, add-ons and what happens after paying. |
| [qr.tsx](../components/admin/qr.tsx) | A button that shows a link as a QR code, ready to scan or save. |
| [range.tsx](../components/admin/range.tsx) | Admin: the 7, 30 and 90 day buttons. |
| [report-overview.tsx](../components/admin/report-overview.tsx) | Admin: the overview tab of Reports. |
| [review-buttons.tsx](../components/admin/review-buttons.tsx) | Admin: approve, hide or delete a review. |
| [rich-text.tsx](../components/admin/rich-text.tsx) | What each button puts before and after the chosen text, whether it works on whole lines, and what it writes when nothing is chosen. |
| [setup.tsx](../components/admin/setup.tsx) | Admin: walks through making a developer app, one step at a time. |
| [sheet.tsx](../components/admin/sheet.tsx) | Admin: a table to search, sort, split and download. |
| [short-links.tsx](../components/admin/short-links.tsx) | Admin: makes and lists short links. |
| [social-accounts.tsx](../components/admin/social-accounts.tsx) | Admin: connected accounts and their followers. |
| [social-posts.tsx](../components/admin/social-posts.tsx) | Admin: writes and schedules posts. |
| [song-picker.tsx](../components/admin/song-picker.tsx) | Admin: finds a song or a sound in Instagram's library and puts it on a reel. |
| [stat.tsx](../components/admin/stat.tsx) | Admin: one figure with its change and a small graph. |
| [table.tsx](../components/admin/table.tsx) | Admin: a plain table, page headings, the search box, and how dates are written. |
| [takings.tsx](../components/admin/takings.tsx) | Admin: money earned for each period, with a graph. |
| [team.tsx](../components/admin/team.tsx) | Admin: who else can use the panel, and what each may open. |
| [use-act.ts](../components/admin/use-act.ts) | Sends one change, keeps the message to show, and refreshes the page's data when it worked. |
| [work-graph.tsx](../components/admin/work-graph.tsx) | Admin: a square for each day's work, like GitHub. |
| [youtube-picker.tsx](../components/admin/youtube-picker.tsx) | Picks videos from a connected channel and adds each one as a lesson, with its title, length and description. |
| [youtube.tsx](../components/admin/youtube.tsx) | Admin: uploads, comments and auto replies on YouTube. |
| [zone-form.tsx](../components/admin/zone-form.tsx) | Admin: how much more or less each part of the world pays. |

## Pieces of the public site

In `components/`. 

| File | What it does |
| --- | --- |
| [about-form.tsx](../components/about-form.tsx) | Asks whether someone is a student or working. |
| [about-step.tsx](../components/about-step.tsx) | The same question, in a box on another page. |
| [add-purchase.tsx](../components/add-purchase.tsx) | Adds an older purchase to an account, using its payment ID. |
| [build-engine.tsx](../components/build-engine.tsx) | The small coloured cursors that put a page together as it opens. Switched on or off under Appearance. |
| [catalog.tsx](../components/catalog.tsx) | The list of courses or products, with search and filters. |
| [certificate-actions.tsx](../components/certificate-actions.tsx) | Buttons for a certificate: download, share, and add to LinkedIn. |
| [certificate-page.tsx](../components/certificate-page.tsx) | What a certificate's public page shows. |
| [certificate-preview.tsx](../components/certificate-preview.tsx) | A sample certificate, on the home page and course pages. |
| [certificate.tsx](../components/certificate.tsx) | Draws the certificate. The website, the picture and the PDF all use this one drawing. |
| [chat.tsx](../components/chat.tsx) | One channel. New messages are fetched every few seconds while the page is in view. Give it a new key for each channel. |
| [checkout.tsx](../components/checkout.tsx) | The Enrol button and everything after it: signing in, questions, coupon, Razorpay's window and the thank-you. |
| [claim.tsx](../components/claim.tsx) | Asks for the name on a certificate when a student has earned it. |
| [community-form.tsx](../components/community-form.tsx) | The form on /community. |
| [dialog.tsx](../components/dialog.tsx) | A pop-up window. Every one on the site uses this. |
| [faq.tsx](../components/faq.tsx) | Questions that open to show their answers. |
| [group-room.tsx](../components/group-room.tsx) | A community's channels and chat, for members. |
| [lead-form.tsx](../components/lead-form.tsx) | Leaves an email on a waitlist. |
| [learn-room.tsx](../components/learn-room.tsx) | The class room: player, notes, files, lesson list and progress. |
| [live-classes.tsx](../components/live-classes.tsx) | The strip above a course that says when its next live class is. |
| [login-form.tsx](../components/login-form.tsx) | Signing in, joining, and resetting a password. |
| [markdown.tsx](../components/markdown.tsx) | Shows lesson notes written in Markdown. It builds React elements, never HTML, so nothing typed into a lesson can run as code. |
| [nav-link.tsx](../components/nav-link.tsx) | A link in the header. |
| [notes.tsx](../components/notes.tsx) | A student's notes under a lesson. |
| [old-links.tsx](../components/old-links.tsx) | Keeps addresses from the first version of the site working. |
| [pay-form.tsx](../components/pay-form.tsx) | The form on a payment link. |
| [phone-menu.tsx](../components/phone-menu.tsx) | The menu button and list on phones. |
| [player.tsx](../components/player.tsx) | The video player. It wraps YouTube, Vimeo, Google Drive and MP4 in one set of controls. |
| [preview-bar.tsx](../components/preview-bar.tsx) | The bar an admin sees while previewing changes. |
| [pricing-context.tsx](../components/pricing-context.tsx) | Shows each price in the visitor's money, with their own price or coupon taken off. The server works it out again before anyone pays. |
| [print-button.tsx](../components/print-button.tsx) | Prints the page, or saves it as a PDF. |
| [product-parts.tsx](../components/product-parts.tsx) | Pieces shared by /courses/... and /p/... |
| [promo-video.tsx](../components/promo-video.tsx) | A short video about a product, in the plain player of wherever it is kept. Lessons use our own player instead. |
| [pulse.tsx](../components/pulse.tsx) | The small notices in the corner. They only show things that really happened. |
| [review-form.tsx](../components/review-form.tsx) | Lets a student review what they have. |
| [reviews.tsx](../components/reviews.tsx) | Approved reviews. |
| [section-tabs.tsx](../components/section-tabs.tsx) | The row of links to each part of a course page. |
| [short-list.tsx](../components/short-list.tsx) | Folds a long list on phones. |
| [sign-out.tsx](../components/sign-out.tsx) | The Sign out button. |
| [stars.tsx](../components/stars.tsx) | Five stars, with the first n filled. |
| [syllabus.tsx](../components/syllabus.tsx) | A course's modules and lessons, with free previews. |
| [tool-list.tsx](../components/tool-list.tsx) | A grid of tools or topics, each with a line about it. |
| [track-view.tsx](../components/track-view.tsx) | Notes that a product page was opened. |
| [traffic.tsx](../components/traffic.tsx) | Tells /api/track which page was opened and where the visitor came from. |
| [ui.tsx](../components/ui.tsx) | The small pieces used everywhere: icons, logo, covers, progress bars and badges. |
| [verify-box.tsx](../components/verify-box.tsx) | The box for a certificate number. |

## The rules and the work

In `lib/`. Files that start with `import "server-only"` can never reach a browser.

| File | What it does |
| --- | --- |
| [admin-input.ts](../lib/admin-input.ts) | Checks everything the product editor sends before it is saved. |
| [admin.ts](../lib/admin.ts) | Who may use the admin panel: the owner, and the team members the owner added. |
| [app-secret.ts](../lib/app-secret.ts) | The secret that signs logins and seals links. JWT_SECRET wins. |
| [app-steps.ts](../lib/app-steps.ts) | The steps shown while connecting Instagram, YouTube, LinkedIn or Outlook for the first time. |
| [apps.ts](../lib/apps.ts) | The developer apps behind the social connections. Secrets are sealed in the `settings` table. |
| [auto-dm.ts](../lib/auto-dm.ts) | Instagram auto DMs: finds people who commented or wrote, decides what each should get, sends it, and then the follow-ups. lib/worker.ts runs it. |
| [carousel.ts](../lib/carousel.ts) | A post with several pages (a carousel): the order, the shape of the pages, and which part of each picture shows. Used by the pop-up that arranges them, and checked in tests. |
| [catalog.ts](../lib/catalog.ts) | What a course or product is: its types, names and small sums. Used on the server and in the browser. |
| [certificate-files.tsx](../lib/certificate-files.tsx) | Finds certificates, and draws them as a PDF or a picture. |
| [certificate-path.ts](../lib/certificate-path.ts) | Works out a certificate's address and number. |
| [community.ts](../lib/community.ts) | The choices on the community form. The words on the left are what the original form sent, so old and new rows match. |
| [confirm-payment.ts](../lib/confirm-payment.ts) | After paying: asks our server to confirm the payment, and keeps asking for a while before the buyer has to do anything. |
| [connect.ts](../lib/connect.ts) | Keeps connecting an account safe while the admin is away on the other site. |
| [content.ts](../lib/content.ts) | The site's own words and look, as visitors see them, or as an admin previews them. |
| [coupons.ts](../lib/coupons.ts) | Discount codes. |
| [cover-art.ts](../lib/cover-art.ts) | Draws a cover for any course without a picture of its own. |
| [database-url.ts](../lib/database-url.ts) | The database address. DATABASE_URL wins; POSTGRES_URL is the name Vercel's Supabase connection fills in by itself. |
| [db.ts](../lib/db.ts) | The one way to the database. `query` runs one statement, `tx` runs several that all succeed or all fail. Missing tables are made by themselves from lib/schema.ts. |
| [dm-text.ts](../lib/dm-text.ts) | Used by the auto DM screens and by the sender, so the preview shows what really goes out. |
| [doors.ts](../lib/doors.ts) | Says whether each social platform is ready to connect. |
| [drive.ts](../lib/drive.ts) | Reads a file from Google Drive without showing its link. |
| [event-words.ts](../lib/event-words.ts) | Everything the site notes, in the words the Google Sheet and the dashboard use. |
| [events.ts](../lib/events.ts) | Writes the site's log and reads it back for the dashboard. Each line also goes to the Google Sheet. |
| [glide.ts](../lib/glide.ts) | How the page scrolls by itself. People who asked their phone or computer for less movement get a plain jump. |
| [google.ts](../lib/google.ts) | Google: sign-in, the connected Sheet, and sending mail from the owner's Gmail. |
| [group-links.ts](../lib/group-links.ts) | The kinds of group an invite link can lead to. |
| [groups.ts](../lib/groups.ts) | Communities, their channels and their chat. |
| [guide-pdf.ts](../lib/guide-pdf.ts) | Turns a module's lessons into a PDF study guide. |
| [http.ts](../lib/http.ts) | What every API route starts with: `answer` catches mistakes, `read` checks what came in, and `requireAdmin` or `requireViewer` checks who is asking. |
| [insta.ts](../lib/insta.ts) | What Instagram itself offers for a post: music, cover, place, poll and the rest. Only what Meta's official API takes. Used by the form, the server and the tests. |
| [link-page.ts](../lib/link-page.ts) | What the /links page holds. |
| [links.ts](../lib/links.ts) | Understands YouTube, Vimeo, Drive and other links that admins paste. |
| [looks.ts](../lib/looks.ts) | The filters for pictures and videos. They are our own, because Instagram keeps its filters inside its app. The page shows them and the browser draws them in the same way. |
| [mail.ts](../lib/mail.ts) | Sends every email the site sends. |
| [mailbox.ts](../lib/mailbox.ts) | Reads and sends mail through a connected mailbox, for the admin's Inbox. |
| [markdown.ts](../lib/markdown.ts) | Reads the Markdown used in lesson notes. The lesson page and the PDF study guides both draw from this, so they always say the same thing. |
| [media-player.ts](../lib/media-player.ts) | Gives YouTube, Vimeo and plain video files the same controls. |
| [message-page.ts](../lib/message-page.ts) | Turns an error into a page people can read. |
| [next-page.ts](../lib/next-page.ts) | Where to go after signing in, and never to another site. |
| [offers.ts](../lib/offers.ts) | Prices made for one person. |
| [page-guard.ts](../lib/page-guard.ts) | The check at the top of every admin page. |
| [pay-links.ts](../lib/pay-links.ts) | Payment links at /pay/... |
| [phone.ts](../lib/phone.ts) | Phone numbers as a way to sign in. |
| [picture.ts](../lib/picture.ts) | Sends a picture to the site's own storage. One over 1 MB, or wider than a large screen, is made smaller here first. |
| [pricing.ts](../lib/pricing.ts) | All the sums about prices: countries, currencies, exchange rates, sales and discounts. Used on the server and in the browser, so both agree. |
| [problem.ts](../lib/problem.ts) | An error whose message is safe to show the visitor. lib/http.ts turns it into the reply. |
| [problems.ts](../lib/problems.ts) | What went wrong while connecting an account, in words for the admin. |
| [pulse.ts](../lib/pulse.ts) | Makes the small notices from what really happened. |
| [razorpay-window.ts](../lib/razorpay-window.ts) | Loads Razorpay's payment window in the browser. |
| [razorpay.ts](../lib/razorpay.ts) | Talks to Razorpay: make an order, read a payment, collect it, list settlements. |
| [receipt.ts](../lib/receipt.ts) | What happens once after each payment: the log and the receipt. |
| [refresh.ts](../lib/refresh.ts) | Clears saved pages, so a change shows at once. |
| [region.ts](../lib/region.ts) | The visitor's country, exchange rates and the catalogue, each kept for a while so pages stay fast. |
| [reports.ts](../lib/reports.ts) | Every figure in the admin's dashboard and reports. |
| [reviews.ts](../lib/reviews.ts) | Reviews. |
| [schema.ts](../lib/schema.ts) | The Google Sheet mirrors these tables. Every change leaves a note in sheet_queue in the same transaction, so a change can't be saved and then forgotten. |
| [seal.ts](../lib/seal.ts) | Encrypts and opens secrets kept in the database or the Sheet. |
| [sections.ts](../lib/sections.ts) | The parts of the admin panel that someone can be given. Settings and the team itself always stay with the owner. |
| [seed.ts](../lib/seed.ts) | The courses and products a brand new database starts with. |
| [send.ts](../lib/send.ts) | How the browser calls our own API. |
| [session.ts](../lib/session.ts) | Who is signed in: cookies, passwords and signatures. |
| [settings.ts](../lib/settings.ts) | Small settings kept in the database. |
| [settle.ts](../lib/settle.ts) | Makes sure a payment is real, for the right order and amount, and collected. Then it opens what was bought. |
| [setup-checks.ts](../lib/setup-checks.ts) | The green and orange list under Settings. |
| [share.ts](../lib/share.ts) | What WhatsApp, LinkedIn and others show when someone shares a page. |
| [sheet-fallback.ts](../lib/sheet-fallback.ts) | If the database is down, reads courses and lessons from the Google Sheet script instead. |
| [sheet-names.ts](../lib/sheet-names.ts) | Writes countries, fields and contacts in plain words for the Sheet. |
| [sheet.ts](../lib/sheet.ts) | Keeps the Google Sheet the same as the database, through the script in integrations/google-sheet. Database triggers put the ID of every changed row in sheet_queue. |
| [short-links.ts](../lib/short-links.ts) | Short links. |
| [shrink-video.ts](../lib/shrink-video.ts) | Makes a copy of a video in the browser that meets Instagram's rules: at most 1080p, not too heavy, and with its index at the front. Nothing is sent anywhere while it works. |
| [signed-in.ts](../lib/signed-in.ts) | The last step after signing in with Google or GitHub. |
| [site-content.ts](../lib/site-content.ts) | Everything that can be changed under Appearance, with what it says until someone changes it. |
| [site-input.ts](../lib/site-input.ts) | Checks what Appearance sends before it is saved. |
| [site-store.ts](../lib/site-store.ts) | Saves drafts and published versions of the site's look. |
| [site-url.ts](../lib/site-url.ts) | The site's own address. |
| [site.ts](../lib/site.ts) | Facts about the school: the instructor, contact details and the logo. |
| [social-api.ts](../lib/social-api.ts) | Talks to Instagram, Facebook, YouTube and LinkedIn, only through their official APIs. |
| [social-picture.ts](../lib/social-picture.ts) | Instagram only takes JPEG, from 320 to 1440 wide. This turns any picture into one in the browser, and trims it to the shape it gets. |
| [social-rules.ts](../lib/social-rules.ts) | What each platform accepts in a post. |
| [social.ts](../lib/social.ts) | Connected accounts and posts. Keys are sealed, and never sent to a browser. |
| [source.ts](../lib/source.ts) | Where a visitor came from: a tag we put on a shared link, or the site that sent them. Kept for this visit only, so a sale can be matched to it. |
| [storage.ts](../lib/storage.ts) | Uploaded files: in Supabase's private storage, big videos in several parts there or in the owner's Google Drive, or in a folder on your own computer. |
| [store.ts](../lib/store.ts) | Courses, lessons, orders, access, progress and certificates: the main questions the site asks its database. Whether someone may open something is decided here. |
| [streak.ts](../lib/streak.ts) | Counts a study streak. |
| [supabase.ts](../lib/supabase.ts) | Sign-in with Google or GitHub through Supabase. |
| [telegram.ts](../lib/telegram.ts) | The Telegram bot that links groups with the site's chat. |
| [time.ts](../lib/time.ts) | Writes lengths of time and dates. |
| [tools.ts](../lib/tools.ts) | The tools our lessons use: what each one is, and its official address. `also` holds other spellings. `exact` is for names that are ordinary words too, so capitals must match. |
| [upload.ts](../lib/upload.ts) | Uploads a file from the browser. |
| [users.ts](../lib/users.ts) | Accounts: making them, signing in, passwords, and confirming an email. |
| [who.ts](../lib/who.ts) | Which admin is making a change, for the log. |
| [worker.ts](../lib/worker.ts) | Does the work that waits: posts, auto DMs, follow-ups, YouTube replies, and the nightly clean-up. The minute clock starts it. |
| [youtube-player.ts](../lib/youtube-player.ts) | YouTube's own player script, loaded once and only when a video is needed. |
| [youtube-upload.ts](../lib/youtube-upload.ts) | Sends a file from the browser straight to YouTube or Google Drive in pieces. If the connection drops, it asks how much arrived and goes on from there. |
| [youtube.ts](../lib/youtube.ts) | YouTube videos, comments and auto replies. |

## Checks

In `tests/`. 

| File | What it does |
| --- | --- |
| [app-secret.test.ts](../tests/app-secret.test.ts) | The secret that signs logins. |
| [auto-dm.test.ts](../tests/auto-dm.test.ts) | Auto DMs: comments on older posts, switching one off, and an account that has to be connected again. |
| [big-videos.test.ts](../tests/big-videos.test.ts) | Reading Instagram messages when Instagram says it is too much, and the sums behind big videos. |
| [carousel.test.ts](../tests/carousel.test.ts) | Posts with several pages: order, shape, trimming and the limits. |
| [database-url.test.ts](../tests/database-url.test.ts) | The database address. |
| [dm-text.test.ts](../tests/dm-text.test.ts) | Words that start an auto DM. |
| [fake-sheet.mjs](../tests/fake-sheet.mjs) | Runs the real Apps Script against a pretend Google Sheet, so the script itself is tested and not a copy of it. |
| [follow-ups.test.ts](../tests/follow-ups.test.ts) | Follow-up DMs, from the first message to the last. |
| [insta.test.ts](../tests/insta.test.ts) | What is sent to Instagram for each kind of post, and what is refused before. |
| [learning.test.ts](../tests/learning.test.ts) | Progress, streaks and the pass mark. |
| [links.test.ts](../tests/links.test.ts) | Links that admins paste. |
| [pricing.test.ts](../tests/pricing.test.ts) | Prices in every country. |
| [security.test.ts](../tests/security.test.ts) | The doors an audit found open, each with the way in that used to work. |
| [session.test.ts](../tests/session.test.ts) | Logins, signatures and passwords. |
| [settle.test.ts](../tests/settle.test.ts) | A real payment opens its course even when its signature can't be checked and nobody told us about it. A made-up one never does. |
| [sheet.test.ts](../tests/sheet.test.ts) | The Google Sheet copy. |
| [site-content.test.ts](../tests/site-content.test.ts) | The site's words and colours. |
| [site-log.test.ts](../tests/site-log.test.ts) | The log of everything that happens. |
| [store.test.ts](../tests/store.test.ts) | Orders, access and certificates, on a real practice database. |
| [tools.test.ts](../tests/tools.test.ts) | The list of security tools. |
| [youtube-upload.test.ts](../tests/youtube-upload.test.ts) | Uploading a video in pieces. |

## Google Sheet script

In `integrations/`. 

| File | What it does |
| --- | --- |
| [google-sheet/Code.gs](../integrations/google-sheet/Code.gs) | Connects mortaltechschool.in to its Google Sheet. The site sends signed requests here; nobody else can read or change the Sheet through it. |

## Settings of the project



| File | What it does |
| --- | --- |
| [docs/make-map.mjs](../docs/make-map.mjs) | Writes docs/CODE-MAP.md from the first comment of every file. Run it with `npm run map` after adding a file or a table. |
| [eslint.config.mjs](../eslint.config.mjs) | The rules `npm run lint` checks the code against. |
| [next.config.ts](../next.config.ts) | Settings for Next.js: redirects from old addresses, and security headers. |
| [postcss.config.mjs](../postcss.config.mjs) | Switches Tailwind CSS on. |
| [proxy.ts](../proxy.ts) | Runs before every page: guards /admin, sets the security policy, and handles students' own addresses. |

## Database tables

All of them are made by [lib/schema.ts](../lib/schema.ts). To look inside, open Supabase, **Table Editor**. Look, but change things in the admin panel, which also checks them.

### Courses and products

| Table | What it holds |
| --- | --- |
| `products` | Every course, product and bundle, with its price and page |
| `modules` | The parts of a course |
| `lessons` | Lessons: video, article, lab or resource |
| `resources` | Files and links that belong to a product or lesson |
| `bundle_items` | Which products are inside a bundle |
| `slugs` | Old addresses of products, so old links still work |
| `images` | Small pictures uploaded before file storage was added |
| `media` | Uploaded files. The files themselves are in Supabase Storage |

### People and learning

| Table | What it holds |
| --- | --- |
| `users` | Everyone with an account |
| `passwords` | Scrambled passwords, and whether the email was confirmed |
| `login_codes` | Codes sent by email, for a few minutes |
| `enrolments` | Who may open what, since when and until when |
| `progress` | Finished lessons |
| `notes` | Students' notes |
| `visits` | The last lesson each student opened |
| `study_days` | Days someone studied, for the streak |
| `certificates` | Every certificate |
| `reviews` | Reviews, waiting, shown or hidden |
| `community_members` | The form on /community |
| `leads` | Emails on waitlists, and those collected by auto DMs |

### Money

| Table | What it holds |
| --- | --- |
| `orders` | Every time someone pressed pay: created, paid or refunded |
| `coupons` | Discount codes |
| `offers` | A price made for one person |
| `pay_links` | Payment links |
| `order_checks` | When the clock last asked Razorpay about an order that looks unpaid |

### Groups

| Table | What it holds |
| --- | --- |
| `communities` | Communities |
| `channels` | Their channels |
| `chat_messages` | Chat messages |
| `telegram_chats` | Telegram groups the bot is in |

### Social media

| Table | What it holds |
| --- | --- |
| `social_accounts` | Connected accounts. Their keys are encrypted |
| `social_posts` | Posts that were written |
| `social_targets` | One row for each account a post goes to |
| `social_stats` | Followers, once a day |
| `dm_rules` | Instagram automations, with their follow-ups |
| `dm_jobs` | Each person an automation answers, and how far it is |
| `dm_followups` | Follow-up messages, waiting or sent |
| `dm_heard` | Messages already seen, for 3 days, so none is answered twice |
| `dm_clicks` | Taps on buttons in messages |
| `yt_rules` | YouTube auto replies |
| `yt_jobs` | Comments they answer |

### The site and its figures

| Table | What it holds |
| --- | --- |
| `settings` | Small settings, and encrypted keys of connected apps |
| `site_versions` | Published versions of the site's words and look |
| `admins` | Team members and what each may open |
| `admin_log` | Who changed what |
| `admin_state` | Small marks the site keeps for itself |
| `events` | The log of everything that happens |
| `sheet_queue` | Rows waiting to go to the Google Sheet |
| `traffic` | Page visits for each day, page, source and country |
| `places` | Visits for each city |
| `visitors` | A scrambled mark for each visitor, new every day, only to count them |
| `mailboxes` | Mailboxes under Inbox. Their keys are encrypted |
| `short_links` | Super links and their clicks |
| `rate_limits` | How often something was tried, so nobody can guess or flood |
