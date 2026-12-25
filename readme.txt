=== Simple Commenter - Website Feedback tool ===
Contributors: kaaberma
Tags: feedback, website feedback, client feedback, visual feedback, annotations
Requires at least: 5.0
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.2.3
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

The website feedback tool your clients will actually use. Collect visual feedback directly on your site—no training required.

== Description ==

**Simple Commenter is a lightweight, visual feedback tool your clients will actually use without a single complaint.**

It masterfully balances powerful features for developers and agencies with a user experience so simple that it's virtually foolproof for clients.

Say goodbye to messy emails, confusing screenshots, and endless back-and-forth. With Simple Commenter, clients leave feedback directly on your website—exactly where changes are needed.

= Why Agencies & Freelancers Choose Simple Commenter =

* **Clients don't need to sign up** – No registration barriers, no forgotten passwords
* **Real-time contextual comments** – Feedback appears exactly where edits are needed
* **Direct file uploads** – Clients can suggest image replacements and design changes
* **Lightning fast** – Asynchronous loading won't slow down your site
* **Works on any page** – Including staging sites, password-protected pages, and localhost

= What Makes Us Different =

Unlike complex enterprise tools, Simple Commenter is built for the reality of client work:

* **No client training needed** – If they can click, they can use it
* **No browser extensions** – Works instantly in any browser
* **No account required for clients** – Removes the biggest friction point
* **Manage from WordPress** – View and reply to feedback without leaving your admin

= Try It Before You Install =

Want to see how it feels first? Paste any URL into our [free website feedback tool](https://www.simplecommenter.com/tools/free-website-feedback-tool) and start leaving pin comments right away. No signup, no install. It runs the same widget this plugin puts on your site, so what you try there is exactly what your clients get.

= Key Features =

* **Visual Annotations** – Clients click on any element to leave feedback
* **Screenshot Capture** – Automatic screenshots with every comment
* **Drawing Tools** – Circle issues, draw arrows, highlight problems
* **File Uploads** – Attach images, PDFs, and documents
* **Email Notifications** – Get notified instantly when clients comment
* **Reply to Comments** – Respond directly from WordPress admin
* **Status Management** – Track feedback as To Do, In Progress, or Done
* **Team Collaboration** – Add team members to manage feedback together
* **Priority Levels** – Mark urgent feedback for quick action
* **Integrations** – Connect to Trello, Slack, and more via webhooks

= Trusted by 600+ Web Professionals =

Rated 5.0 on Product Hunt & AppSumo

> "Life changed in under 5 minutes. Most of my clients are not super techy so I really appreciate the simplicity." – @Dsouldiva

> "My clients LOVED using Simple Commenter. Way better than Markup in past projects." – @Katelyn

> "I won't start a project without it. I look even more professional to my clients because of this." – @Jim Langman

= How It Works =

1. Install and activate the plugin
2. Connect your Simple Commenter account (free trial, no credit card)
3. Select your project—the widget automatically appears
4. Share your site URL—clients start leaving feedback immediately

= Perfect For =

* Web design agencies collecting client revisions
* Freelancers managing multiple client projects
* Development teams doing internal QA
* Anyone tired of "Can you see the thing on the left side?" emails

== Installation ==

1. Upload the plugin files to `/wp-content/plugins/simple-commenter/` or install through the WordPress plugins screen
2. Activate the plugin through the 'Plugins' screen in WordPress
3. Go to the 'Commenter' menu in your admin sidebar
4. Connect your account or create a free one
5. Select your project—done!

For a detailed walkthrough with screenshots, see the [WordPress installation guide](https://www.simplecommenter.com/docs/installation/wordpress).

== Frequently Asked Questions ==

= Do my clients need to create an account? =

No! This is one of our key advantages. Clients can leave feedback immediately without signing up, logging in, or installing anything.

= Will this slow down my website? =

Not at all. The widget script loads asynchronously with the `defer` attribute, meaning it never blocks your page from loading.

= Does it work on staging and development sites? =

Yes! Simple Commenter works on any URL including localhost, staging environments, and password-protected pages.

= Can I control who sees the feedback widget? =

Absolutely. You can show it to everyone, only logged-in users, or specific WordPress roles (like Editors and Administrators only).

= How is this different from Marker.io or Feedbucket? =

Simple Commenter focuses on simplicity that clients actually appreciate:

* No mandatory client registration
* Lightweight script that won't slow your site
* Manage everything from WordPress admin
* Unlimited clients on every plan

= Is there a free trial? =

Yes! Start with a 14-day free trial. No credit card required. And if you want to try the commenting experience before installing anything, use our [free website feedback tool](https://www.simplecommenter.com/tools/free-website-feedback-tool). Paste any URL and leave pin comments right in your browser.

= Where is feedback stored? =

Feedback is stored securely on Simple Commenter's EU-based servers. You can access it from WordPress admin or the web dashboard.

== Support ==

Need help? We've got you covered:

* **Documentation** — Read the [WordPress installation guide](https://www.simplecommenter.com/docs/installation/wordpress) for a detailed walkthrough
* **Direct support** — Visit [simplecommenter.com/support](https://www.simplecommenter.com/support) to contact our team
* **Community** — Post plugin-specific questions in the [WordPress.org support forum](https://wordpress.org/support/plugin/simple-commenter/)

== External Services ==

This plugin connects to SimpleCommenter.com (https://www.simplecommenter.com) to provide visual feedback functionality. All comment data is processed and stored on SimpleCommenter servers.

**Data transmitted:**

* User email and display name (for authentication and comment attribution)
* Comment content, screenshots, and file attachments
* Page URLs where feedback is submitted
* WordPress site URL (for project identification)

**Service requirements:**

* A SimpleCommenter account is required (free 14-day trial available)
* After the trial period, a paid subscription to the SimpleCommenter service is required for the feedback widget to function

**Legal:**

* [Terms of Service](https://www.simplecommenter.com/terms-conditions)
* [Privacy Policy](https://www.simplecommenter.com/privacy)

== Source code ==

The admin app is built from human-readable source shipped in the plugin under `src/admin/` (React on WordPress's bundled wp.element). Build with esbuild: `node scripts/build-wp-admin.mjs` from the Simple Commenter web repository, which writes `assets/js/admin.js`.

== Screenshots ==

1. Feedback widget on a live website
2. WordPress admin - Comments management
3. Reply to feedback directly from WordPress
4. Project settings and customization
5. Team and client management

== Changelog ==

= 2.2.3 =
* Changed: A calmer comment card in the Feedback inbox. The comment's text comes first, tags show only when there are some, and Add tag and the comment's number are in the menu with the three dots
* Changed: A comment only your team can see has a blue line on top. Point at the line to read what it means
* Fixed: WordPress users who do not manage the plugin no longer see team-only comments, Dev briefs or console errors in the Feedback inbox, the admin bar or the dashboard widget. They see what a client sees
* Fixed: Someone whose confirmation as the account owner no longer counts on this site gets the "Sign in as account owner" button back on the Account page
* Fixed: The list of the site's WordPress users is on the plugin's pages only for people who manage the plugin
* Fixed: The setup wizard saves the choice it shows under "Who should see the widget?", also when you press Continue without a click on it

= 2.2.2 =
* Faster: The admin-bar feedback count and the dashboard Feedback widget share one request for the whole site every five minutes, instead of one request per signed-in user plus one on every dashboard view. A status change in the Feedback inbox shows on the next page view

= 2.2.1 =
* Fixed: When Simple Commenter no longer accepts the site's connection (it was disconnected elsewhere or the account was removed), the plugin stops calling it on every page view. WordPress admin shows a notice and the plugin pages ask you to sign in again to reconnect. Signing in again turns everything back on
* New: The Widget page has a Highlight text switch for commenting on exactly the words someone selects

= 2.2.0 =
* Changed: User sync never hands out a seat on its own. Everyone who uses the widget becomes a client of the project. WordPress administrators and roles with management permission are listed under People as suggested team members, and you approve them as Admin or Team Lead or keep them as clients
* New: Suggested team members on the People page, with the same seat check as adding a member. The same list is on the dashboard's Members page
* Changed: The role table on the People page and in the setup wizard is replaced by a plain explanation of who becomes what
* Changed: Sync now reports how many people were suggested for the team
* Nothing is demoted. Team members created by earlier versions keep their roles
* Changed: Sync now only creates accounts for WordPress users in the enabled roles, the same filter the widget uses, and reports how many were left out
* New: Creating an account from WordPress lets you choose where the workspace lives (Europe, United States or Australia). Signing in continues to the account's existing region
* Changed: On the Access page, "Logged-in WordPress users" is shown as a WordPress-only restriction next to the project's own visibility, with a "Use project visibility" button that checks the latest dashboard settings before removing it. Changing visibility no longer overwrites a sign-in requirement saved on the dashboard

= 2.1.2 =
* Fixed: The eye button in the Feedback inbox now opens the selected comment on its page. Everyone / Team only has a separate, labeled visibility button.
* Fixed: View and copied comment links include the selected comment and preserve the page's query parameters.
* Fixed: Invite-only registration now saves correctly from the Access page, including projects using the older setting name.

= 2.1.1 =
* Fixed: Signing in to the dashboard from WordPress could fail with a permissions error on plans that allow more than five team members. The seat limit now matches the plan shown on the Account page
* Fixed: Adding a team member or client with a mistyped address saved a different address than the one typed, because stray spaces were removed rather than reported. Typos are now shown back instead of being silently rewritten
* Fixed: WordPress no longer adds a second copy of someone who is already on the account when their stored address differs only by capitals or spaces

= 2.1.0 =
* New: Comments carry the JavaScript errors from the visitor's page. The widget saves the last 10 console errors, uncaught exceptions and unhandled promise rejections that happened before the comment was left, and the Feedback inbox shows them under Technical info with the script, line and time since page load
* New: The dev brief reads those errors and, for "the button does nothing" reports, names the error behind it with file and line
* Improved: Query strings and anything that looks like a key or email are removed from captured errors before they leave the page. Errors are shown to your team only, never to clients

= 2.0.0 =
* New: The plugin admin is rebuilt from the ground up in the Simple Commenter design. One menu with Feedback, Widget, Access, People and Account pages instead of a single tabbed screen
* New: Feedback inbox with the dashboard's comment card, a board view, search, sorting, page, priority and tag filters, and a per-user "new since your last visit" marker
* New: Tags, team-only comments, archive and restore, screenshot lightbox and attachment previews, all from WordPress
* New: Logged-in WordPress users are signed in to the widget automatically. WordPress vouches for them with a signed hash (identity verification), so admins and team members keep their role and clients never see a login
* New: Access is two questions, who sees the widget and who can leave feedback, with a plain-language preview of the result
* New: Widget page with light and dark appearance, ten presets, custom colors, position, feature toggles and email digests, all autosaved
* New: Settings autosave with a Saving / Saved / Retry chip. No more Save buttons
* New: WordPress dashboard widget with status counts and the latest feedback, admin bar item and Settings / Docs links on the Plugins screen
* Improved: Connect, choose project and the setup wizard redesigned as a first-run flow
* Improved: Tested with WordPress 7.1

= 1.0.15 =
* New: bold, code and bullet lists in comment text are rendered in the feedback list

= 1.0.14 =
* New: Dev briefs. Comments in the plugin's feedback list now show the AI-written developer brief (title, summary, likely fix) once it has been written

= 1.0.13 =
* Fix: Conditional loading now works on sites with page caching (LiteSpeed, WP Rocket, CDNs). The lightweight loader script is always included and the ?feedback=true check happens in the visitor's browser; the legacy ?simple-commenter=true link keeps working

= 1.0.12 =
* New: Guided onboarding wizard after creating an account from the plugin
* Fix: Conditional loading now recognizes the current ?feedback=true activation link; the legacy ?simple-commenter=true link keeps working

= 1.0.10 =
* Improved: Admin dashboard styling now matches the SimpleCommenter design system (unified grays, consistent buttons, dropdowns, and comment cards)

= 1.0.9 =
* Fix: Account owners whose WordPress email differs from their SimpleCommenter email were being signed in as a team member of their own account when clicking Open Dashboard
* New: "Sign in as account owner" button lets WordPress admins verify ownership via a one-time consent flow on simplecommenter.com; once verified, future Open Dashboard clicks correctly sign in as the account owner

= 1.0.8 =
* Fix: Replies from the plugin admin page were failing with a 400 error because the AJAX action name didn't match the server handler
* Fix: Replies with only an attachment (no text) now submit correctly
* New: Diagnostic logging (enabled with WP_DEBUG) for reply submission and widget script injection, to speed up troubleshooting

= 1.0.7 =
* Fix: Widget access settings simplified into a single selector for clearer configuration
* Fix: Widget Visibility role filter now correctly prevents the script from loading for disabled roles
* Fix: Resolved conflicts between overlapping access control settings

= 1.0.6 =
* New: View button on comment cards to open the page where the comment was left

= 1.0.5 =
* Fix: Settings with camelCase keys (e.g. conditionalLoading, tokenAccess) were silently lowercased by sanitize_key(), causing them to be ignored by the API
* New: WordPress plugin now periodically syncs domain settings from the web dashboard (every 15 minutes)
* New: Admin page automatically detects and reloads when settings change on the dashboard

= 1.0.4 =
* Added public key embed support (`?id=sc_...`) with legacy fallback to `?domain=...`
* External API domain resolution now supports projectId, publicKey, _id, and legacy domain
* WordPress plugin now prefers public key identifiers when available

= 1.0.3 =
* Fix: Version toggle now correctly restores Pill theme options after switching
* Fix: Widget no longer loads inside Bricks page builder editor

= 1.0.2 =
* Full theme customization: 10 preset themes, custom color tokens, and position options
* Modebox version picker (Classic / Pill Toggle)
* Contextual color controls per widget version

= 1.0.0 =
* Initial release
* Account connection via email code or Google
* Automatic script injection
* Comments management in WordPress admin
* Reply to comments with file attachments
* Team member and client sync
* Theme customization
* Email notification settings
* Role-based widget visibility
* Integration with Trello, Slack, webhooks

== Upgrade Notice ==

= 2.1.2 =
Fixes comment navigation in the Feedback inbox and adds a separate Everyone / Team only control. Includes sign-in, email validation, and invite-only access fixes.

= 2.0.0 =
A new admin from the ground up: feedback inbox with board view, tags and search, a Widget page, and automatic sign-in for logged-in WordPress users. Your connection and project carry over, no reconnect needed.

= 1.0.5 =
Fixes settings sync between WordPress and the web dashboard. Conditional loading and access settings now work correctly.

= 1.0.4 =
Adds public key (`sc_`) embed compatibility for WordPress and external API integrations.

= 1.0.0 =
Initial release of Simple Commenter for WordPress. Start collecting client feedback today!
