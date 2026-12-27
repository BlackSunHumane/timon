'use client';

/**
 * How the AI step arranges the product's own rows: its order, the choice at a
 * row's end, a local program that has no sign-in CLI between two of them.
 *
 * Beside the public host value (`provider-cli-context.ts`), never in it: it
 * speaks of the product's rows, which a plugin that takes `providers.cli` does
 * not draw. It is not exported to plugins, so it may change freely.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { ProviderCli } from '@/lib/provider-clis';

/** Paints one row; `action` replaces its gesture, `primary` puts that gesture forward. */
export type ProviderCliRowPainter = (cli: ProviderCli, action?: ReactNode, primary?: boolean) => ReactNode;
export type ProviderCliRowOrder = (row: ProviderCliRowPainter) => ReactNode;

const RowOrderContext = createContext<ProviderCliRowOrder | null>(null);

export const ProviderCliRowOrderProvider = RowOrderContext.Provider;

/** `null`: the rows in the list's own order, each with its own gesture. */
export function useProviderCliRowOrder(): ProviderCliRowOrder | null {
  return useContext(RowOrderContext);
}
