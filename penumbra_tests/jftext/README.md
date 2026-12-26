# jftext: the file reader (penumbra_filetext.php)

The reader behind "search inside files" (2026-12-19): it takes the words out of PDF, Word, Excel, PowerPoint,
OpenDocument and text files, and emails, within a time, size and memory budget. This folder tests the reader alone; the
journal side (reading on upload, the Files tab search, the files_text job) is section I of `../jfiles/test_jfiles.php`.

    py -3 run.py                    # against live
    py -3 run.py --app <app dir>    # against a build (a folder holding penumbra_filetext.php and penumbra_search.php)
    py -3 run.py --mutants          # then mutants_reader.py and mutants_mail.py: single-point breakages, each must turn it red
    py -3 mutants_fsweep_reader_pdf.py --app <app dir>   # the same for the PDF fixes of 2026-12-23

Sections of `test_reader.php` (about 340 checks, a minute):
- F: `fx/` - Word, Excel, PowerPoint and LibreOffice files, their PDFs and an Edge-printed PDF; `*_pw` saved with a
  password. Plus a Word file made in the test (tracked changes, a field, a text box Word writes twice) and the deck
  with its slides put out of part order.
- H: `fxh/` - hand-made PDFs (filters, fonts, object streams, RC4 and AES, user passwords, broken and hostile files),
  `expect.json` says what each must and must not give.
  Its `FS-` checks (2026-12-23) make most of their PDFs in the test (`fspdf`): how glyphs make words, hyphens at a line's
  end, right-to-left text, stamps and signatures, damaged and circular files, lists without end. `fxp/` holds those that
  need a program or a key to make; its `expect.json` says the state and the words of each.
- T: `fxt/` - one text in five encodings, CSV, JSON, XML, and a zip bomb.
- L: limits - out of time (kept start, or "later"), the part limit, the character limit, pictures, empty and broken files.
- M: a 64 MB memory limit - the hostile files are read within it, not a fatal error.
- E: emails (2026-12-25), in `test_mail.php`; `test_reader.php <app> mail` runs it alone, in 3 seconds. `.eml` texts made in the test: headers and
  their encodings, character sets, quoted-printable and base64, parts in parts, web pages, mails inside mails, cut off or damaged. And `fxe/`:
  18 Outlook messages (`.msg`), `expect.json` says what each must and must not give. `fxe/gen_msg.py` makes them again: it lays out each
  message's streams, and `docfile.ps1` has Windows write them as one file. No Outlook and no real mail in it. It runs last: section M
  measures memory, and the emails' own code in the test counts towards it.
- Z: the fold keeps each text's length (search positions map back to the text), no PHP warnings.

The PHP needs the mbstring, zip and openssl extensions (the web tier has all three); run.py loads them.
The fixtures were made for this suite (gen/ scripts of the build); no real documents.
