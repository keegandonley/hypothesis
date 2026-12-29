import { isRecord } from "./local-tool-input";

interface ElementExample {
  atomic_number: number;
  symbol: string;
  name: string;
}

export async function loadDatasetExample(signal: AbortSignal): Promise<{
  attribution: string;
  records: ElementExample[];
}> {
  const response = await fetch("/datasets/periodic_table", { signal });

  if (!response.ok) {
    throw new Error("The periodic table dataset could not be loaded.");
  }

  const body: unknown = await response.json();

  if (
    !isRecord(body) ||
    !Array.isArray(body.data) ||
    !isRecord(body.license) ||
    typeof body.license.attribution !== "string"
  ) {
    throw new Error(
      "The dataset response did not include records and attribution.",
    );
  }

  const records = body.data.slice(0, 8).map((row: unknown) => {
    if (
      !isRecord(row) ||
      typeof row.atomic_number !== "number" ||
      typeof row.symbol !== "string" ||
      typeof row.name !== "string"
    ) {
      throw new Error(
        "The periodic table dataset returned an unexpected record.",
      );
    }

    return {
      atomic_number: row.atomic_number,
      symbol: row.symbol,
      name: row.name,
    };
  });

  if (records.length === 0) {
    throw new Error("The periodic table dataset returned no records.");
  }

  return { attribution: body.license.attribution, records };
}
