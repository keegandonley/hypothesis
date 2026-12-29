# Mobile app links inspector

[Inspect association files](/app-links) used by Apple Universal Links and Android App Links. Choose a platform, paste or drop the file, and select **Inspect file**. **Load example** fills in a working sample for the selected platform.

## Apple Universal Links

The file is normally named `apple-app-site-association` (with no extension). The inspector reads `applinks.details` and checks the basic shape of modern `appIDs` and `components` entries and legacy `appID` and `paths` entries.

Enter an optional HTTP(S) sample URL to preview the **path**. For each entry, the first matching supported rule wins. The preview supports case-sensitive ASCII paths, `*` (zero or more characters), `?` (one character), modern `exclude`, and legacy `NOT ` exclusions. Encoded paths, custom encoding/case options, query and fragment matchers, and other unsupported rules produce an indeterminate preview if reached. The preview is limited to 128 rules per entry. It doesn't simulate how iOS chooses between apps.

See [Apple’s Universal Links troubleshooting guide](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links) to check entitlement, hosting, Apple CDN behavior and device settings.

## Android App Links

Paste `assetlinks.json`. The report lists Android app targets declaring `delegate_permission/common.handle_all_urls` and checks whether their package names and colon-separated SHA-256 fingerprints have the expected shape. It doesn't compare fingerprints against an installed or signed app. External includes and Android dynamic URL rules are reported but not resolved or evaluated. The app manifest is needed to establish actual URL coverage.

See [Android’s App Links verification guide](https://developer.android.com/training/app-links/verify-applinks) to verify the association on a device.

The inspector does not fetch domains, navigate to sample URLs, or save pasted files.
