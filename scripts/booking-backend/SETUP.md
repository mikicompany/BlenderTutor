# Booking backend: setup (about 10 minutes, once)

This puts the booking system in your own Google account. It uses a Google Sheet for settings and bookings, your Google Calendar for busy times, and Gmail sending for the confirm emails. Nothing is installed on your computer.

Google's screens change a little over time, so button names below may differ slightly. The steps stay the same.

## 1. Create the Sheet
1. Go to https://sheets.new while signed in to the Google account whose calendar you use for calls.
2. Rename it "Blender Tutoring Bookings" (top left).

## 2. Open the script editor
1. In the Sheet: **Extensions > Apps Script**. A new tab opens.
2. Click the project name at the top ("Untitled project") and rename it **Booking**.

## 3. Add the two files
1. Left side, click the gear icon (**Project Settings**). Tick **Show "appsscript.json" manifest file in editor**.
2. Click the **Editor** (code icon) on the left. You now see `Code.gs` and `appsscript.json`.
3. Open **appsscript.json**. Select everything, delete it, and paste the contents of the `appsscript.json` I sent you. Press Ctrl+S (Cmd+S on Mac).
4. Open **Code.gs**. Select everything, delete it, and paste the contents of the `Code.gs` I sent you. Save.

## 4. Run setup once
1. At the top, next to **Run**, open the function dropdown and choose **setup**.
2. Click **Run**.
3. Google asks for permission ("Authorization required"). Click **Review permissions** and choose your account.
4. You will see "Google hasn't verified this app". That is normal for your own script. Click **Advanced**, then **Go to Booking (unsafe)**, then **Allow**.
   - It asks for: your calendar, your Sheets, sending email as you, and running on a timer. The script only uses these for the booking system.
5. When it finishes, the log at the bottom says "Setup done. Open slots right now: N". If N is 0, check section 7.
6. Go back to the Sheet. Two new tabs exist: **Settings** and **Bookings**.

## 5. Publish it as a web app
1. Top right: **Deploy > New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Description: `v1`. **Execute as: Me**. **Who has access: Anyone**.
4. Click **Deploy** and authorise again if asked.
5. Copy the **Web app URL**. It ends in `/exec`. Send it to me. (It is not a secret, but do not post it publicly.)

## 6. Check it works
Paste this into a browser, using your URL:

`YOUR_URL?action=slots`

You should see text starting with `{"ok":true,"enabled":true,"tz":"America/Los_Angeles"` followed by a list of times.

## 7. Set your hours (Settings tab)
Each row is one setting. Change the value in column B.

| Row | What it does | Default |
|---|---|---|
| `enabled` | false = no times shown | true |
| `tz` | your time zone | America/Los_Angeles |
| `weekly` | days and hours, see below | Mon-Fri 08:00-11:00 and 20:00-23:00 |
| `blocked_dates` | days off, comma separated, like `2026-12-25,2027-01-01` | empty |
| `call_minutes` | call length | 15 |
| `slot_step_minutes` | how often a start time is offered | 30 |
| `buffer_minutes` | gap kept around other events | 0 |
| `notice_hours` | soonest anyone can book | 24 |
| `horizon_days` | how far ahead | 28 |
| `confirm_hours` | time to confirm before cancelling | 2 |
| `reminders` | reminder email 24 hours before | true |
| `notify_owner` | email you when someone confirms or cancels | true |
| `site_url` | your website | https://www.blendertutoring.com |

`weekly` format: days are numbers, 0 = Sunday to 6 = Saturday, each with windows in your time zone. Example, Mondays 9-12 and Wednesdays 18-21:
`{"1":[["09:00","12:00"]],"3":[["18:00","21:00"]]}`
A day left out is closed. The admin panel will get a form for this so you will not need to edit it by hand.

Busy times come from your Google Calendar automatically. Anything marked busy removes those times.

## 8. Test with a second email address
Use the prototype's flow in real life: book a time with an address you own, open the confirm email, click the button, and check that you get the Meet invite. Then book another one and do not confirm it; after the confirm window the booking cancels and you get a "cancelled" email. Cancel any test bookings afterwards.

## Good to know
- **Sending limits.** A normal Gmail account can send about 100 script emails a day (Google Workspace about 1,500). That is plenty for confirm emails.
- **Sender.** Emails come from the Google account that owns the script, with the name "Blender Tutoring". Sending as `info@blendertutoring.com` needs that address set up as a "Send mail as" alias in Gmail, and a small code change. Tell me if you want it.
- **Changing the script later.** After any edit to the code: **Deploy > Manage deployments > pencil icon > Version: New version > Deploy**. The URL stays the same.
- **Where the data lives.** In your Sheet and Calendar only. Tell the visitor in the privacy page (I will update it when the page goes live).
- **If something breaks.** Apps Script editor > **Executions** (left side) shows errors with times.
