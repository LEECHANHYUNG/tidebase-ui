/**
 * Mistakes that must be type errors. `pnpm typecheck` runs this file: an unused
 * @ts-expect-error is itself an error.
 */

import { Banner, EmptyState, ProgressBar, Skeleton, SkeletonGroup } from "@tidebase-ui/react";

export const spent = <ProgressBar kind="meter" label="Spent" value={1} max={2} />;

export const upload = <ProgressBar kind="progress" label="Upload" value={1} />;

export const endless = <ProgressBar kind="progress" label="Upload" indeterminate />;

export const maybe = (isUnknown: boolean) => (
  <ProgressBar kind="progress" label="Upload" value={1} indeterminate={isUnknown} />
);

// @ts-expect-error Screen readers call the two by different names, so somebody has to choose.
export const undecided = <ProgressBar label="Spent" value={1} />;

// @ts-expect-error An amount is always known.
export const endlessMeter = <ProgressBar kind="meter" label="Spent" indeterminate />;

export const maybeMeter = (isUnknown: boolean) => (
  // @ts-expect-error Not even sometimes.
  <ProgressBar kind="meter" label="Spent" value={1} indeterminate={isUnknown} />
);

// @ts-expect-error Where it stands is missing.
export const nowhere = <ProgressBar kind="progress" label="Upload" />;

// @ts-expect-error Somewhere between 0 and nothing.
export const missing = <ProgressBar kind="meter" label="Spent" value={null} />;

// @ts-expect-error `valueText` says it on the screen as well.
export const spoken = <ProgressBar kind="meter" label="Spent" value={1} aria-valuetext="1" />;

// @ts-expect-error A shape has nothing in it.
export const filled = <Skeleton>Loading</Skeleton>;

// @ts-expect-error There is no shape for a circle.
export const round = <Skeleton variant="circle" />;

// @ts-expect-error Nothing would show where it loads.
export const shapeless = <SkeletonGroup />;

// @ts-expect-error A color and an icon say nothing by themselves.
export const silent = <Banner tone="danger" />;

// @ts-expect-error A banner says something, so it is never neutral.
export const neutral = <Banner tone="neutral">Text</Banner>;

export const heading = <EmptyState render={<h3>Nothing</h3>} />;
