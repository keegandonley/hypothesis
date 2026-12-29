import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { Panel, PanelHeader } from "./Panel";
import { MAX_LOCAL_INPUT, errorText } from "@/lib/local-tool-input";
import { useFileDrop } from "@/lib/useFileDrop";
import styles from "./LocalTextEditor.module.css";

interface EditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  accept?: string;
}

export function LocalTextEditor({
  label,
  value,
  onChange,
  placeholder,
  accept,
}: EditorProps): React.ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [error, setError] = useState("");
  const version = useRef(0);

  useEffect(
    () => () => {
      version.current++;
    },
    [value],
  );

  async function readFile(file: File): Promise<void> {
    const request = ++version.current;

    try {
      if (file.size > MAX_LOCAL_INPUT) {
        throw new Error("Choose a text file up to 1 MiB.");
      }

      const text = await file.text();

      if (request === version.current) {
        setError("");
        onChange(text);
      }
    } catch (fileError) {
      if (request === version.current) {
        setError(errorText(fileError));
      }
    }
  }

  const { dragging, dropHandlers } = useFileDrop(([file]) => {
    if (file) {
      void readFile(file);
    }
  });

  return (
    <Panel className={dragging ? styles.dragging : undefined}>
      <PanelHeader label={label}>
        <Button
          size="xs"
          type="button"
          aria-label={`Open file for ${label}`}
          onClick={() => inputRef.current?.click()}
        >
          Open file
        </Button>
        <input
          hidden
          type="file"
          ref={inputRef}
          accept={accept}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];

            event.currentTarget.value = "";
            if (file) {
              void readFile(file);
            }
          }}
        />
      </PanelHeader>
      <div {...dropHandlers}>
        <textarea
          className={styles.editor}
          aria-label={label}
          aria-describedby={error ? id : undefined}
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          onChange={(event) => {
            version.current++;
            setError("");
            onChange(event.target.value);
          }}
        />
      </div>
      {error && (
        <p id={id} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </Panel>
  );
}
