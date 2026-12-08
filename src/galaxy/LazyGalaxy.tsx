import { lazy, Suspense, type ComponentProps } from "react";
import type { Galaxy as GalaxyComponent } from "./Galaxy";

const LazyGalaxyImpl = lazy(() =>
  import("./Galaxy").then((mod) => ({ default: mod.Galaxy })),
);

export type LazyGalaxyProps = ComponentProps<typeof GalaxyComponent>;

/** Deferred WebGL/Canvas star-map loader so heavy galaxy engine stays out of the initial JS bundle. */
export function LazyGalaxy(props: LazyGalaxyProps) {
  const mode = props.mode ?? "full";
  const cls = `galaxy galaxy-${mode} ${props.className ?? ""}`.trim();
  return (
    <Suspense fallback={<div className={cls} aria-busy="true" />}>
      <LazyGalaxyImpl {...props} />
    </Suspense>
  );
}
