import { RRule, RRuleSet, rrulestr } from 'rrule';

export interface OccurrenceRange {
  start: Date;
  end: Date;
}

/** Expand an RRULE string into occurrence Date[] within [rangeStart, rangeEnd] */
export function expandRRule(
  rruleStr: string,
  dtstart: Date,
  rangeStart: Date,
  rangeEnd: Date,
): Date[] {
  try {
    const rule = rrulestr(rruleStr, { dtstart });
    return rule.between(rangeStart, rangeEnd, true);
  } catch {
    return [];
  }
}

/** Add UNTIL to an RRULE string so it ends before `cutoffDate` */
export function addUntilToRRule(rruleStr: string, cutoffDate: Date): string {
  try {
    const rule = rrulestr(rruleStr);
    const options = rule.origOptions;
    // Set until to 1ms before cutoff
    options.until = new Date(cutoffDate.getTime() - 1);
    delete options.count;
    return new RRule(options).toString();
  } catch {
    return rruleStr;
  }
}

/** Strip the DTSTART line from an rrule string (we store dtstart separately) */
export function stripDtstart(rruleStr: string): string {
  return rruleStr
    .split('\n')
    .filter((l) => !l.startsWith('DTSTART'))
    .join('\n');
}
