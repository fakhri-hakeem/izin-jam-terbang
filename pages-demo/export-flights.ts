import { TRIPS } from '../src/lib/server/demo/itinerary';

const file = Bun.file(new URL('./flights.json', import.meta.url));
const source =
  JSON.stringify(
    TRIPS.flatMap(({ legs }) =>
      legs.map((leg) => ({
        origin: leg.from,
        dest: leg.to,
        date: leg.departs.slice(0, 10),
        number: leg.flightNumber,
        airline: leg.airline,
      })),
    ),
    null,
    2,
  ) + '\n';

if (process.argv.includes('--check')) {
  const actual = (await file.text()).replace(/\r\n/g, '\n');
  if (actual !== source)
    throw Error('Dataset atlas tidak sinkron dengan jadwal contoh.');
} else {
  await Bun.write(file, source);
  console.log('Dataset atlas diperbarui.');
}
