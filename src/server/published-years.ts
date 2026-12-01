// The published years, read once per request (React cache): generateMetadata and the page both
// need them (D-019 default year, D-029 canonical and noindex).
import { cache } from 'react';
import { listPublishedYears } from '../db/budget-queries';
import { getDb } from './db';

export const publishedYears = cache(() => listPublishedYears(getDb()));

/** D-019: the default year is the latest published one; null when nothing is published. */
export const defaultYear = (years: number[]) => years.at(-1) ?? null;
