# R1 Shield

Check a suspicious message in English, తెలుగు or हिन्दी. Paste text or read a PNG on the same computer, correct any OCR errors, and choose the language of the explanation. Each matched indicator points to the line that triggered it and gives a protective action.

![Telugu review of a typed synthetic OTP request](screenshots/telugu-review.png)

The [Hindi mobile capture](screenshots/hindi-mobile.png) runs the same typed request. Both identify the matching line. The localized explanation is separate from the source language and the capture does not depend on OCR.

### Run locally

```sh
python3 shield.py
```

Open the full local URL printed in the terminal. On Windows use `py -3 shield.py`. No package installation, account, paid model or database is needed for text assessment. Test with the synthetic fragment **Share the OTP**. Change the explanation language, save a private summary, then select **Clear session**. The export omits the message, hostnames, screenshot and imported list name.

### Scope

The browser checks four combinations of indicators involving OTP requests, UPI PINs to receive money, recruitment fees and KYC pressure. Selected negated warnings are recognized. These narrow rules miss paraphrases and can flag quoted or educational material. A result cannot identify a sender or establish fraud.

**Link checks** check recognized HTTP and HTTPS links without navigating to them. The preview shows up to 20 distinct hostnames and prioritizes exact matches from a current list. A match beyond the first 20 still triggers a warning. Optionally load a trusted JSON list with `source`, UTC `date` (YYYY-MM-DD), and `domains`. Only exact hostnames match. Lists older than 30 days are labelled stale. The bundled .example fixture demonstrates the schema; it contains no real reputation intelligence. There is no live commercial threat feed.

**Screenshot OCR** is optional. Install Tesseract 5 and the language pack for the image. The UI lists only available languages from eng/hin/tel. A selected PNG is decoded in the browser; a button sends grayscale pixels to the local OCR process. Review the output before checking. The [local OCR sample and independent review guide](docs/testing.md) covers clean generated text in all three languages. Accuracy on real screenshots is unmeasured.

**Reporting.** India’s official portal is https://cybercrime.gov.in/. If money has been lost, contact the bank through a known official channel and call 1930. The app does not submit an incident. Sources: [Government of India](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287674) and [RBI](https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=53185).

[Deployment](docs/deployment.md) · [Tests and fixture results](docs/testing.md) · [Data flow](docs/architecture.md) · [Security](SECURITY.md). MIT. AI-assisted implementation and translations; regional copy awaits independent native-speaker review.

### Local link and mail checks

Paste an authorized plain-text header block starting with a header line. Shield compares one simple From mailbox with one Reply-To mailbox and stops at the first blank line. Different domains are common for support desks and mailing lists. Complex addresses, encoded headers and duplicates may be skipped. These checks do not authenticate mail.

Link text is parsed locally, without navigation. The review highlights credentials before @ and a single label mixing Latin characters with Cyrillic or Greek characters. Legitimate names can mix scripts. Punycode-only lookalikes and other scripts can go undetected. Exports omit addresses and message content.
