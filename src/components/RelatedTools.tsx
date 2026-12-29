import Link from "next/link";
import { track } from "@vercel/analytics";
import styles from "./RelatedTools.module.css";

export function RelatedTools({
  items,
}: {
  items: { href: string; label: string }[];
}): React.ReactNode {
  return (
    <nav aria-label="Related tools" className={styles.nav}>
      <span>Related:</span>
      {items.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          onClick={(event) => {
            // Navigating within an embed would leave Work Mode displaying a
            // different tool than the one registered for that tab.
            if (window.self !== window.top) {
              event.preventDefault();
              window.open(href, "_blank", "noopener,noreferrer");
            }

            // Older tools can embed input in the current URL. Do not send
            // custom analytics from a URL with query or fragment state.
            if (!window.location.search && !window.location.hash) {
              track("Related Tool Opened", { tool: href });
            }
          }}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
