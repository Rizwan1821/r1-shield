# Evidence
Run `python3 -m unittest discover -s tests -v`, `node --test tests/engine.test.js`, and `node scripts/evaluate.js`. The last command prints confusion counts and each misclassified synthetic example for each language. Labels were authored during development and are not a held-out real-world validation set.
The 36 short fixtures are balanced by language and class. Each language yielded TP 5, FP 1, TN 5, FN 1 in this release. Across the set, precision and recall were 15/18 (83.3%); the false-positive rate was 3/18 (16.7%). Quoted training requests were flagged. One English split-sentence warning and two indirect regional phrases were missed. Short ambiguous examples depend on context. These figures cannot estimate fraud prevalence or field accuracy.
The API checks malformed raster data, missing packs, timeouts, access control and request boundaries. Engine tests check language coverage, export privacy, list expiry, matching and negations. The English OCR walkthrough uses a generated PNG and actual local Tesseract. Human translation review, real-person trials, Windows and current mobile browsers remain unverified.

## Local OCR sample

For an optional test, use Pillow with libraqm in a separate test environment, Noto Sans regular fonts for all three scripts and Tesseract traineddata for eng, tel and hin. Run `python scripts/ocr_check.py`. Set TESSDATA_PREFIX to your traineddata directory if needed. Missing language packs or fonts are reported as blocked. No screenshot is uploaded or retained.

On Debian 13 with Tesseract 5.5.0, all three English, three Telugu and three Hindi lines exactly matched after NFC and whitespace normalization. These were clean synthetic lines in one font at 54 pixels. No noisy photographs or real-world screenshots were measured. Re-running the existing 36-message classification set gave the same six errors. The new link and header checks have separate targeted tests and no field accuracy estimate.

## Independent language review

Before changing a rule, ask a fluent speaker to write new synthetic examples and label them without looking at the engine's output. Pair a request with a similar safety reminder. Include at least one of each class for every language in the file. Do not use real messages, identifiers or screenshots.

Use a separate JSON array of objects with exactly three fields. Set `lang` to `te`, `hi` or `en`, `label` to `risk` or `ordinary`, and `text` to the synthetic message. Run `node scripts/evaluate.js path/to/review.json` from the repository root. A report lists mistakes by one-based row number so a reviewer can look them up without copying message text to the terminal. Keep this file separate from the original 36 examples.

The evaluator rejects repeated text and exact overlaps with the development set after normalizing case, whitespace and Unicode. A human reviewer still needs to check paraphrases and labels. Record disputed examples and the intended meaning before editing the rules. Once examples guide a rule change, treat them as regression tests and obtain new examples for an independent evaluation.
