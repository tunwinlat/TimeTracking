console.time("formatToParts");
const formatter1 = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Los_Angeles'
});
const d = new Date();
for(let i=0; i<10000; i++) {
  const parts = formatter1.formatToParts(d);
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  const key = `${year}-${month}-${day}`;
}
console.timeEnd("formatToParts");

console.time("en-CA_format");
const formatter2 = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Los_Angeles'
});
for(let i=0; i<10000; i++) {
  const key = formatter2.format(d);
}
console.timeEnd("en-CA_format");
