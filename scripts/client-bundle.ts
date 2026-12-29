import { gzipSync } from "node:zlib";
import type { Plugin } from "vite";

// Inspect Rollup's actual static graph, rather than assuming a named vendor
// chunk is lazy. Fail the build if SDK code leaks back into a public route.
export function clientBundleBoundary(): Plugin {
  return {
    name: "accordpay-client-bundle-boundary",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const chunks = Object.values(bundle).filter(
          (item) => item.type === "chunk",
        );
        const roots = chunks.filter(
          (chunk) =>
            chunk.isEntry ||
            /\/pages\/(Demo|Verify|Projects|Overview|Templates|Drafts|Payments)\.tsx$/.test(
              chunk.facadeModuleId || "",
            ),
        );
        const routes = roots.map((root) => {
          const visited = new Set<string>();
          const visit = (file: string) => {
            if (visited.has(file)) return;
            visited.add(file);
            const chunk = bundle[file];
            if (chunk?.type !== "chunk") return;
            for (const module of Object.keys(chunk.modules)) {
              if (
                /\/node_modules\/@stellar\/|\/shared\/(chain|snapshot)\.ts$/.test(
                  module,
                )
              ) {
                this.error(
                  `Stellar dependency entered a public static graph: ${root.name} -> ${module}`,
                );
              }
            }
            chunk.imports.forEach(visit);
          };
          visit(root.fileName);
          const files = [...visited].flatMap((file) => {
            const chunk = bundle[file];
            return chunk?.type === "chunk"
              ? [
                  {
                    file,
                    bytes: Buffer.byteLength(chunk.code),
                    gzipBytes: gzipSync(chunk.code).length,
                  },
                ]
              : [];
          });
          return {
            route: root.isEntry ? "entry" : root.name,
            files,
            bytes: files.reduce((n, f) => n + f.bytes, 0),
            gzipBytes: files.reduce((n, f) => n + f.gzipBytes, 0),
            stellarModules: 0,
          };
        });
        this.emitFile({
          type: "asset",
          fileName: "bundle-report.json",
          source: JSON.stringify({ staticGraphs: routes }, null, 2) + "\n",
        });
      },
    },
  };
}
