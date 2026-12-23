// RFC 5545 folds at 75 octets, including the continuation space.
function textLine(property, value) {
  const text = value.replace(/[\\,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
  const encoder = new TextEncoder();
  let line = '';
  let length = 0;
  for (const char of `${property}:${text}`) {
    const bytes = encoder.encode(char).length;
    if (length + bytes > 75) {
      line += '\r\n ';
      length = 1;
    }
    line += char;
    length += bytes;
  }
  return line;
}

export function sessionCalendar(sessions) {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TrickBook//Kaori Coach//EN',
    ...sessions.flatMap(({ date, focus, steps, type }, index) => [
      'BEGIN:VEVENT',
      `UID:coach-${stamp}-${index}@thetrickbook.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`,
      'DURATION:P1D',
      'TRANSP:TRANSPARENT',
      textLine('SUMMARY', `TrickBook: ${type === 'review' ? 'Review' : 'Practice'} - ${focus}`),
      ...(steps.length ? [textLine('DESCRIPTION', steps.join('\n'))] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
