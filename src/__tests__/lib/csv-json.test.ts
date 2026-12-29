import { describe, expect, it } from "vitest";
import { csvToJson, jsonToCsv } from "@/lib/csv-json";

describe("CSV and JSON conversion", () => {
  it("strips a BOM and preserves quoted commas, inner newlines, escaped quotes and leading zeros", () => {
    const csv = '\uFEFFid,name\r\n00123,"a,b\r\n""c"""\r\n';

    expect(JSON.parse(csvToJson(csv, "", true).text)).toEqual([
      { id: "00123", name: 'a,b\r\n"c"' },
    ]);
  });

  it("retains quoted empty single-column cells", () => {
    const converted = csvToJson('name\n""\n', ",", true);

    expect(converted.rowCount).toBe(1);
    expect(converted.text).toContain('"name": ""');
  });

  it("detects tab-delimited input and supports headerless arrays", () => {
    const converted = csvToJson("001\ta\n002\tb", "", false);

    expect(converted.delimiter).toBe("\t");
    expect(JSON.parse(converted.text)).toEqual([
      ["001", "a"],
      ["002", "b"],
    ]);
  });

  it("rejects duplicate or empty headers and mismatched row widths", () => {
    expect(() => csvToJson("x,x\na,b", ",", true)).toThrow(/unique/);
    expect(() => csvToJson("x,\na,b", ",", true)).toThrow(/non-empty/);
    expect(() => csvToJson("x,y\na", ",", true)).toThrow(/expected 2/);
  });

  it("keeps literal prototype-like keys as own JSON fields", () => {
    const converted = csvToJson("__proto__,constructor\na,b", ",", true);

    expect(converted.text).toContain('"__proto__": "a"');
    expect(converted.text).toContain('"constructor": "b"');
  });

  it("protects formula-like strings without changing numeric cells", () => {
    const json =
      '[{"=header":"  =1+1","value":-5},{"=header":"00123","extra":true}]';
    const result = jsonToCsv(json, ";", true, true);

    expect(result.columns).toEqual(["'=header", "value", "extra"]);
    expect(result.preview).toEqual([
      ["'  =1+1", "-5", ""],
      ["00123", "", "true"],
    ]);
    expect(jsonToCsv(json, ";", true, false).preview[0][0]).toBe("  =1+1");
  });

  it("rejects nested cells and unsafe integer IDs instead of losing data silently", () => {
    expect(() => jsonToCsv('[{"value":{}}]', ",", true, true)).toThrow(
      /scalar/,
    );
    expect(() => jsonToCsv("[[9007199254740993]]", ",", false, true)).toThrow();
    expect(() => jsonToCsv("[[1],[1,2]]", ",", false, true)).toThrow();
  });

  it("rejects sparse objects that would create an oversized dense table", () => {
    const sparse = Array.from({ length: 600 }, (_, index) => ({
      [`column${index}`]: "a",
    }));

    expect(() => jsonToCsv(JSON.stringify(sparse), ",", true, true)).toThrow(
      /250,000/,
    );
  });
});
