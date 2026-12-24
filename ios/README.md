# Learn with Sabih for iPhone and iPad

A small native app that shows the whole site from files packed inside it, so it
works with no connection. It uses only Apple's own frameworks. Source links open
in Safari, and the app reopens on the page you left.

## What you need

- A Mac with Xcode 26 or later (Apple has required it for uploads since April 28, 2026)
- Node.js, to build the site
- An Apple Developer account

## Run it on your iPhone

1. Get the repo on the Mac and pack the site into the app:

   ```sh
   bash ios/prepare.sh
   ```

2. Tell Xcode which team signs the app. Git ignores this file, so your team ID
   stays off GitHub. The ID is under Membership details at developer.apple.com.

   ```sh
   echo "DEVELOPMENT_TEAM = YOURTEAMID" > ios/Local.xcconfig
   ```

3. Open `ios/LearnWithSabih.xcodeproj`, connect the iPhone, choose it at the top
   of the window and press Run. The phone may ask you to turn on Developer Mode.

## Put it on TestFlight

1. Once only: in App Store Connect, open Apps, add a new iOS app, and choose the
   bundle ID `com.learnwithsabih.app`. If the ID is not listed, add it first under
   Identifiers at developer.apple.com.
2. In Xcode, set the destination to "Any iOS Device", then choose Product,
   Archive.
3. In the window that opens, choose Distribute App, then TestFlight.
4. When App Store Connect has processed the build, open the TestFlight tab:
   - **You:** add yourself to an internal testing group. No review is needed.
   - **Friends:** make an external testing group, add the build, and turn on its
     public link. Apple reviews the first build before friends can install it.

A TestFlight build stops working 90 days after upload, so upload a new one before then.

## Update the app

The app holds a copy of the site from the day it was built. To bring in newer
pages, pull the latest code, run `bash ios/prepare.sh`, raise the build number
(target, General, Build), then archive and upload again.

## Where things are

- `LearnWithSabih/SiteFiles.swift`: turns a page address into a packed file
- `LearnWithSabih/SiteSchemeHandler.swift`: hands those files to the web view
- `LearnWithSabih/SiteView.swift`: the web view, outside links and the last page
- `prepare.sh`: builds the site and copies it to `ios/www` (ignored by git)
