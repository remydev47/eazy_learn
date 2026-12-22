# KodeClass LMS — Client Information Requirements (technical)
> What the developer needs from a client to set up, or move, this platform: accounts, keys, content and decisions.
> Plain-language version for non-technical clients: [CLIENT_REQUIREMENTS.md](CLIENT_REQUIREMENTS.md).
> Items marked **[REQUIRED]** are needed before launch. Items marked **[OPTIONAL]** are needed only for specific features.
>
> Rule of thumb: the **client owns every account** (hosting, domain, payments, email) and invites the developer. Accounts, data and keys from a previous client are never reused.

---

## 1. Moodle Server

The developer builds Moodle with the Docker stack in `infra/moodle/` (Moodle, Postgres and Caddy with automatic HTTPS). The client provides the server, not a Moodle install.

| Item | Value | Notes |
|---|---|---|
| VPS / hosting account | **[REQUIRED]** | Client-owned account; invite the developer or add the developer's SSH public key. Ubuntu 24.04 LTS, 2–4 GB RAM |
| LMS hostname | **[REQUIRED]** e.g. `lms.<domain>` | DNS A record → the VPS IP |
| Moodle admin email | **[REQUIRED]** | A real, monitored inbox. Let's Encrypt expiry notices also go here |
| Existing Moodle site? | **[OPTIONAL]** | If the client already runs Moodle: its URL plus an admin account, so the developer can run `setup-webservices.sh` against it or follow section 2 by hand |

The developer generates the Moodle admin password, the database password and the web-service token. The token is printed by `infra/moodle/setup-webservices.sh` and rotated with `rotate-token.sh`. Anything the client needs to keep is handed over through a password manager, never by email.

---

## 2. Moodle Web Service Functions

`infra/moodle/setup-webservices.sh` does this automatically. It enables REST web services, creates the **"Dashboard API"** (`dashboard_api`) external service, adds the functions below, creates the hidden `emailverified` and `pricing_config` profile fields, and issues the token. The functions only need adding by hand on an existing Moodle where the script can't run: Site administration → Server → Web services → External services → Dashboard API → Functions.

```
core_webservice_get_site_info         core_user_get_users
core_enrol_get_users_courses          core_user_get_users_by_field
core_enrol_get_enrolled_users         core_user_create_users
enrol_manual_enrol_users              core_user_update_users
core_completion_get_activities_completion_status
core_course_get_courses               core_role_assign_roles
core_course_get_courses_by_field      mod_assign_get_assignments
core_course_get_contents              gradereport_user_get_grade_items
core_calendar_get_calendar_events     report_log_get_entries
```

Login also uses Moodle's built-in `moodle_mobile_app` service (`login/token.php`). The script enables that service too.

---

## 3. Course Content & Structure

So the developer can map static mock data to real courses.

### For each course, provide:

| Field | Value | Notes |
|---|---|---|
| Course full name | **[REQUIRED]** | Displayed on cards and detail pages |
| Course short name | **[REQUIRED]** | Used as slug / URL identifier |
| Course summary / description | **[REQUIRED]** | 2–4 sentences |
| Category | **[REQUIRED]** Beginner / Intermediate / Advanced (or a sub-category of one) | Sets the course **level** shown on cards and used for pricing |
| Price | **[REQUIRED]** per level, or "free" | Set by admins at `/dashboard/admin/pricing` (KES); see section 6 |
| Thumbnail image | **[REQUIRED]** | Minimum 800×500 px, WEBP or JPG preferred |
| Instructor name | **[REQUIRED]** | Matches a Moodle user account |
| Duration (hours) | **[REQUIRED]** | Approximate total watch/study time |
| Course curriculum | **[REQUIRED]** | List of sections → lessons (see template below) |
| Certificate on completion? | **[REQUIRED]** Yes / No | Requires Moodle certificate plugin |
| Free preview lessons | **[OPTIONAL]** | Which specific lessons are publicly visible |
| Promo video URL | **[OPTIONAL]** | YouTube/Vimeo URL shown on course detail page |

**Curriculum template** (provide as spreadsheet or plain text):
```
Section 1: Introduction
  - Lesson 1.1: Welcome & Overview (video, 5 min)
  - Lesson 1.2: Setting up your environment (video, 12 min)
  - Lesson 1.3: Quiz: Check your understanding (quiz, 5 questions)

Section 2: Core Concepts
  - Lesson 2.1: ...
```

### Minimum to launch:
- **3 complete courses** fully uploaded to Moodle with videos, curriculum, and enrolment pricing set
- At least 1 course in each of 2 different categories

---

## 4. User Roles

At login the website works out each user's role from Moodle and sends them to that dashboard:

| Dashboard | How the role is detected in Moodle |
|---|---|
| Admin Console | The user is a Moodle **site administrator**. The `manager` role is *not* mapped |
| Instructor Dashboard | The user holds `editingteacher` or `teacher` in at least one course |
| Student Dashboard | Everyone else |

**Ask the client:** who should be site administrators and who teaches which course. If they use custom role names, share the exact role shortnames; that needs a code change in `frontend/lib/moodle/auth.ts`.

---

## 5. Authentication

The login flow is: **user enters credentials → NextAuth sends them to Moodle → Moodle returns a token → role is read → dashboard redirect**.

| Item | Value |
|---|---|
| Moodle login endpoint | `{MOODLE_URL}/login/token.php` (automatic, just need the URL) |
| Service name for token | `moodle_mobile_app` (set by the developer; nothing needed from the client) |
| Allow email login (not just username)? | **[REQUIRED]** Yes / No — requires Moodle setting change |
| Self-registration | Happens on the website (`/signup` creates the Moodle user), so Moodle's own signup page can stay off |
| Email verification on signup | Built in and on by default (confirm the client wants it) |

---

## 6. Payments (Paystack)

Checkout is built on **Paystack**: M-Pesa and cards, in **KES**. The client opens the account in their own business name, because payouts go to their bank account.

| Item | Value |
|---|---|
| Paystack business account | **[REQUIRED]** Needs the business registration certificate, tax PIN (KRA PIN in Kenya) and a business bank account for settlement |
| Country and currency | **[REQUIRED]** The build uses KES and the `en-KE` locale, set in one file (`frontend/lib/brand.ts`). Paystack serves Kenya, Nigeria, Ghana, South Africa and Côte d'Ivoire; another Paystack currency means changing that file and re-entering the prices. Another payment provider is a code change |
| Test secret key | **[REQUIRED]** Available as soon as the account exists. Invite the developer to the dashboard rather than sending the key |
| Live secret key | **[REQUIRED at launch]** After Paystack verifies the business |
| Webhook URL | The developer sets `https://<domain>/api/webhooks/paystack` in both test and live mode |
| Prices | **[REQUIRED]** Single-course price and tier (bundle) price per level, plus which courses are free. Admins can change these later at `/dashboard/admin/pricing` |
| Refund policy | **[REQUIRED]** Refunds are handled by hand in the Paystack dashboard for now |
| Instructor revenue share % | **[OPTIONAL]** Not built yet (Phase 3) |

---

## 7. Email (verification, password reset, payment receipts, contact form)

Emails are sent through **Gmail SMTP** (nodemailer).

| Item | Value |
|---|---|
| Sending account | **[REQUIRED]** Google Workspace on the client's domain (recommended; better deliverability) or a Gmail account. It needs 2-Step Verification and an **app password** |
| From address | That account's address, e.g. `no-reply@<domain>` |
| Contact-form destination | **[REQUIRED]** Inbox that receives contact-form messages and replies to payment receipts (`CONTACT_EMAIL`) |
| Sending volume | Gmail limits how much one account sends per day (about 500 for a personal account, about 2,000 for Workspace). Every signup, password reset and payment sends one email |
| Support address shown on the site | **[REQUIRED]** Appears on the Privacy, Terms and Help pages |
| SPF / DKIM / DMARC | The developer adds the DNS records for the sending domain so mail doesn't land in spam |

---

## 8. Domain & DNS

| Item | Value |
|---|---|
| Primary domain | **[REQUIRED]** e.g. `kodeclass.com` |
| LMS subdomain | **[REQUIRED]** e.g. `lms.<domain>` → points to the VPS |
| Registrar | **[REQUIRED]** e.g. Namecheap, Cloudflare, GoDaddy |
| Access to DNS panel? | **[REQUIRED]** Developer needs to add A records and CNAME records |
| Cloudflare proxy? | **[OPTIONAL]** Yes / No — affects SSL setup on Moodle |

**DNS records the developer will add**:
```
A / CNAME  @, www   → Vercel (Vercel shows the exact values)
A          lms      → VPS IP (Moodle)
TXT / CNAME         → SPF, DKIM, DMARC for the email sender
```

---

## 9. Branding & Design Assets

| Asset | Specification | Status |
|---|---|---|
| Logo (SVG) | **[REQUIRED]** — site header and Moodle | |
| Logo (PNG, transparent bg) | **[REQUIRED]** for email templates | Min 400px wide |
| Primary brand colour | **[REQUIRED]** hex code | Current build uses `#1A6EF5`. Set in `frontend/lib/brand.ts` with the name, support email, domain and time zone; hover and tint shades are derived from it |
| Secondary colour (if any) | **[OPTIONAL]** | |
| Favicon `.ico` / `.png` | **[REQUIRED]** 32×32 and 180×180 | |
| Social share image | **[OPTIONAL]** 1200×630 px OG image | |

| Name / wordmark, tagline, About text | **[REQUIRED]** | Currently "KodeClass" across pages and emails |
| Contact details | **[REQUIRED]** phone, address, social links | |

---

## 10. Legal Pages Content

The footer already links to these pages. The developer will create the page structure — client must provide the text content.

| Page | Route | Content needed from client |
|---|---|---|
| Privacy Policy | `/privacy` | **[REQUIRED]** — data collected, cookies, GDPR compliance if EU users, and the services that process data (Paystack, Gmail, Vercel, plus Cloudflare, Upstash and Sentry if used) |
| Terms of Service | `/terms` | **[REQUIRED]** — platform rules, refund policy, instructor agreement |
| Refund Policy | `/refund` (or inside Terms) | **[REQUIRED]** — e.g. "14-day money-back guarantee" |

> **Tip**: Use a service like Termly.io or Iubenda (both free tiers) to auto-generate GDPR-compliant Privacy Policy and Terms of Service, then paste the text to the developer.

---

## 11. Analytics & Tracking

| Item | Value |
|---|---|
| Google Analytics 4 Measurement ID | **[OPTIONAL]** `G-XXXXXXXXXX` — add to Vercel env vars |
| Facebook Pixel ID | **[OPTIONAL]** for ad tracking |
| Hotjar / Microsoft Clarity ID | **[OPTIONAL]** for session recording |

---

## 12. Accounts the Client Owns

The client creates each account (or already has it) and invites the developer. If the developer creates an account on the client's behalf, ownership is transferred before launch.

| Account | Why | Notes |
|---|---|---|
| GitHub organisation / repo | **[REQUIRED]** Holds the code; Vercel deploys from it | Developer invited as a collaborator |
| Vercel team | **[REQUIRED]** Hosts the website | **Pro** plan: Hobby is non-commercial only (~$20/seat/month) |
| VPS provider | **[REQUIRED]** Runs Moodle | Pick the region closest to most students |
| Domain registrar / DNS | **[REQUIRED]** | Access, or the developer sends the records to add |
| Paystack | **[REQUIRED]** | Section 6 |
| Google Workspace / Gmail | **[REQUIRED]** | Section 7 |
| Upstash Redis | **[OPTIONAL]** Shared rate limits | Free tier is enough |
| Cloudflare (Turnstile) | **[OPTIONAL]** CAPTCHA on signup and contact forms | Free |
| Sentry | **[OPTIONAL]** Error monitoring: tells the team about crashes and failed payments or enrolments | Free Developer plan for one user. Choose the data region (EU or US) at sign-up; it can't be changed later |
| Google Search Console, Bing Webmaster Tools | **[RECOMMENDED]** Shows how the site appears in search; the sitemap (`/sitemap.xml`) is submitted here | Free. Owned by the client's Google/Microsoft account; verified with a DNS record on the domain |

---

## 13. Summary Checklist

### Hosting & Moodle
- [ ] VPS account ready; developer invited or SSH key added
- [ ] LMS subdomain chosen and its A record pointing to the VPS
- [ ] GitHub and Vercel (Pro) accounts with the developer invited
- [ ] At least 3 courses' content ready (videos, files, curriculum) and their level/category decided

### Domain & Email
- [ ] Domain purchased and DNS access (or a contact who can add records)
- [ ] Sending email account with an app password; contact and support addresses decided

### Legal
- [ ] Privacy Policy text provided
- [ ] Terms of Service text provided
- [ ] Refund policy decided

### Payments
- [ ] Paystack business account opened in the client's name; developer invited
- [ ] Prices per level (single course and tier) and the free courses decided

### Branding
- [ ] Logo (SVG + transparent PNG), favicon, brand colour(s), name/tagline
- [ ] Instructor names, photos and bios

---

## How to Share Information Securely

**Do not send credentials over email or WhatsApp.**

Recommended methods:
1. **1Password / Bitwarden share link** — send a one-time link that expires after viewing
2. **[One-Time Secret](https://onetimesecret.com)** — free, no account needed, link expires after one read
3. **Shared Google Doc** (private, link-restricted) — for longer text like policy content
4. **Loom video walkthrough** — to show where settings are in your Moodle admin panel

---

*Document version: 2.0 — updated 2026-12-22 for the Paystack / Gmail / Docker build (v1.0: May 2026, EazyTech MVP handoff)*  
*Prepared by: Developer (Brian Rimi) · May 2026*
