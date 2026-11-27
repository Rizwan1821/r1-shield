# Run, update and recover
Use CPython 3.11+ (standard library only). Node 20+ is sufficient to run the JavaScript tests; Node 24 was tested. Build check: `python3 -m py_compile shield.py`. Start: `python3 shield.py`. Choose the entire launch address including the fragment, then select a language.
```powershell
Set-Location "$HOME\Downloads"
Expand-Archive .\R1-Shield.zip -DestinationPath .\RIZ-Shield-Release
Set-Location .\RIZ-Shield-Release\r1-shield
code .
py -3 -m unittest discover -s tests -v
node --test tests/engine.test.js
py -3 shield.py
```
For OCR on Ubuntu/Debian, install `tesseract-ocr tesseract-ocr-eng tesseract-ocr-tel tesseract-ocr-hin` with your package manager. On Windows install a trusted Tesseract 5 build and the desired traineddata, ensure tesseract.exe is on PATH and run `tesseract --list-langs`. Restart Shield to detect changed packs. Missing or unavailable OCR leaves typed analysis functional. PNG files can be up to 3 MiB and 4 million pixels, with either dimension at most 6000. Oversized screenshots should be cropped locally to just the message.
There are no application secrets or database migrations. R1_SHIELD_PORT optionally changes the port. Server binds to loopback. Public hosting and browser access from other devices are unsupported. No public TLS configuration or paid hosting applies. Use a separate OS/browser profile on a shared computer. The local process handles one OCR job at a time and times it out after 12 seconds.
Clear session discards the current inputs, result and offline list. Revoke an open browser's OCR session by restarting the local server. Saved summaries and the original screenshot are files you control. Back up only summaries you choose to retain, using private storage. To update, extract a new release and rerun tests. To roll back, start the earlier release. A new terminal link is required after restart. A message with no matches can still be harmful; use independent verification.
