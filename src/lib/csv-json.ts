import Papa from "papaparse";
import {
  MAX_LOCAL_INPUT,
  checkInputLength,
  isRecord,
  parseLocalJson,
} from "./local-tool-input";

export type Delimiter = "," | ";" | "\t" | "|";

export interface Conversion {
  text: string;
  columns: string[];
  preview: string[][];
  rowCount: number;
  delimiter: Delimiter;
}

const DELIMITERS: Delimiter[] = [",", ";", "\t", "|"];

export function csvToJson(
  input: string,
  delimiter: Delimiter | "",
  header: boolean,
): Conversion {
  checkInputLength(input);
  const result = Papa.parse<string[]>(input, {
    delimiter,
    delimitersToGuess: DELIMITERS,
  });
  const error = result.errors.find(
    ({ code }) => code !== "UndetectableDelimiter",
  );

  if (error) {
    throw new Error(`CSV row ${(error.row ?? 0) + 1}: ${error.message}`);
  }

  const rows = result.data;

  // Papa emits an extra empty record for a final line terminator. Keep real
  // empty cells, including a quoted empty cell in a single-column file.
  if (
    /[\r\n]$/.test(input) &&
    rows.at(-1)?.length === 1 &&
    rows.at(-1)?.[0] === ""
  ) {
    rows.pop();
  }

  const first = rows[0];

  if (!first) {
    throw new Error("Enter at least one CSV row.");
  }

  const columns = header
    ? first
    : first.map((_, index) => `Column ${index + 1}`);
  const data = header ? rows.slice(1) : rows;

  checkTableSize(data.length + 1, columns.length);
  // JSON object output repeats headers for each row. Bound that expansion
  // before allocating the result, including worst-case JSON escaping.
  const headerSize = header
    ? columns.reduce((length, key) => length + JSON.stringify(key).length, 0)
    : 0;

  if (headerSize * data.length > 4 * MAX_LOCAL_INPUT) {
    throw new Error(
      "Repeated JSON field names would make the output too large. Use shorter headers or fewer rows.",
    );
  }

  if (
    header &&
    (columns.some((name) => !name.trim()) ||
      new Set(columns).size !== columns.length)
  ) {
    throw new Error(
      "Headers must be non-empty and unique. Turn off the header option to convert rows as arrays.",
    );
  }

  const ragged = data.findIndex((row) => row.length !== columns.length);

  if (ragged !== -1) {
    throw new Error(
      `CSV row ${ragged + (header ? 2 : 1)} has ${data[ragged].length} cells; expected ${columns.length}.`,
    );
  }

  return {
    text: JSON.stringify(
      header
        ? data.map((row) =>
            Object.fromEntries(columns.map((key, index) => [key, row[index]])),
          )
        : data,
      null,
      2,
    ),
    columns,
    preview: data.slice(0, 8),
    rowCount: data.length,
    delimiter: DELIMITERS.find((item) => item === result.meta.delimiter) ?? ",",
  };
}

type Cell = string | number | boolean | null;

function isCell(value: unknown): value is Cell {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" &&
      Number.isFinite(value) &&
      (!Number.isInteger(value) || Number.isSafeInteger(value)))
  );
}

function checkTableSize(rows: number, columns: number): void {
  if (rows * columns > 250_000) {
    throw new Error(
      "Table exceeds 250,000 cells. Convert a smaller selection.",
    );
  }
}

export function jsonToCsv(
  input: string,
  delimiter: Delimiter,
  header: boolean,
  protect: boolean,
): Conversion {
  const value = parseLocalJson(input);

  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Use a non-empty JSON array of objects or row arrays.");
  }

  const rows: unknown[] = value;
  let columns: string[];
  let cells: Cell[][];

  if (rows.every(isRecord)) {
    columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    checkTableSize(rows.length + 1, columns.length);
    cells = rows.map((row, index) =>
      columns.map((key) => {
        const cell = Object.hasOwn(row, key) ? row[key] : null;

        if (!isCell(cell)) {
          throw new Error(
            `JSON row ${index + 1}, field ${JSON.stringify(key)} must be a scalar or null.`,
          );
        }

        return cell;
      }),
    );
  } else if (rows.every(Array.isArray)) {
    const width: number = rows[0].length;

    checkTableSize(rows.length + 1, width);
    columns = Array.from(
      { length: width },
      (_, index) => `Column ${index + 1}`,
    );
    cells = rows.map((row: unknown[], index) => {
      if (row.length !== width || !row.every(isCell)) {
        throw new Error(
          `JSON row ${index + 1} must have ${width} scalar or null cells.`,
        );
      }

      return row;
    });
  } else {
    throw new Error("Use all objects or all row arrays; do not mix row types.");
  }

  if (!columns.length) {
    throw new Error("The rows do not contain any columns.");
  }

  const options = {
    delimiter,
    quotes: true,
    escapeFormulae: protect
      ? /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u
      : (false as const),
  };
  const outputRows = header ? [columns, ...cells] : cells;
  const text = Papa.unparse(outputRows, options);
  const slice = Papa.parse<string[]>(
    Papa.unparse(outputRows.slice(0, header ? 9 : 8), options),
    { delimiter },
  ).data;

  return {
    text,
    columns: header ? slice[0] : columns,
    preview: header ? slice.slice(1) : slice,
    rowCount: cells.length,
    delimiter,
  };
}
