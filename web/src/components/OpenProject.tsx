import { useState } from "react";
import { projectPath } from "../routes.ts";
export default function OpenProject({
  go,
  run,
}: {
  go: (path: string) => void;
  run: (fn: () => Promise<unknown>) => unknown;
}) {
  const [known, setKnown] = useState("");
  return (
    <section className="known">
      <div>
        <h3>Have a project link?</h3>
        <p>
          Open a shared project or read a known contract, even if it is missing
          from your list.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            let id = known.trim();
            try {
              const url = new URL(id);
              if (url.origin !== location.origin) throw Error();
              id =
                url.pathname.match(
                  /^\/(?:orders|app\/projects)\/([^/]+)/,
                )?.[1] || "";
            } catch {
              /* A bare contract ID is also accepted. */
            }
            if (!/^C[A-Z2-7]{55}$/.test(id))
              throw Error(
                "Enter a project link from this site or a contract ID",
              );
            go(projectPath(id));
          });
        }}
      >
        <input
          aria-label="Project link or contract ID"
          placeholder="Project link or contract ID"
          value={known}
          onChange={(e) => setKnown(e.target.value)}
        />
        <button className="secondary">Open →</button>
      </form>
    </section>
  );
}
