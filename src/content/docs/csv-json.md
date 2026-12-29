# CSV ↔ JSON converter

[Convert CSV and JSON](/csv-json) locally, preview the result, and copy or download the full output. Paste data, drop a UTF-8 file onto the editor, or use a built-in example. The dataset example loads a small, attributed [periodic table sample](/docs/datasets) into the JSON editor.

## CSV to JSON

Choose comma, semicolon, tab, pipe, or automatic detection. With **First row is a header**, each data row becomes an object; headers must be non-empty and unique. Otherwise, the output is an array of row arrays. All cells stay strings, including empty values, identifiers such as `00123`, and literals such as `true`. Quoted commas, escaped quotes, and embedded line breaks are supported. Rows with the wrong number of fields produce an error instead of being silently truncated.

## JSON to CSV

Use a non-empty array of objects or an array of equally wide rows. Object columns follow the order keys are encountered. Cells must be strings, booleans, numbers, or null; nested objects and arrays are rejected. Quote large integer IDs to preserve them exactly. A missing value and an explicit null both become an empty CSV field.

**Escape spreadsheet formulas** is enabled by default. It prefixes potentially formula-like strings with an apostrophe in the exported CSV, including column headers. Turn it off only when you need exact text and trust how the exported file will be opened.

The editor is local and is not saved or added to the address bar. Inputs are limited to 1 MiB and tables to 250,000 cells. The preview is intentionally smaller than the full output.
