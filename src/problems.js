import { isValidPlate, plateBody } from './plate.js';
import { editDistance } from './match.js';

const MANY_CARS = 3;
const MANY_PHONES = 5;
const MOTO = /^[0-9]{4}[АВЕКМНОРСТУХ]{2}[0-9]{2,3}$/;

const apartmentsOf = (entry) => [...new Set(entry.units.map((u) => u.apartment).filter(Boolean))];
const byNumber = (a, b) => Number(a.apartment) - Number(b.apartment);
const similarPlates = (a, b) => editDistance(a, b) <= 1 || plateBody(a) === plateBody(b);

export function findProblems(entries, apartments = []) {
  const byApartment = new Map();
  for (const entry of entries) {
    for (const apartment of apartmentsOf(entry)) {
      if (!byApartment.has(apartment)) byApartment.set(apartment, []);
      byApartment.get(apartment).push(entry);
    }
  }

  const similar = [];
  const manyCars = [];
  for (const [apartment, cars] of byApartment) {
    const alike = cars.filter((a) => cars.some((b) => a !== b && similarPlates(a.plate, b.plate)));
    if (alike.length) similar.push({ apartment, cars: alike });
    if (cars.length >= MANY_CARS) manyCars.push({ apartment, cars });
  }

  const manyPhones = apartments
    .filter((a) => a.phones.length >= MANY_PHONES)
    .map((a) => ({ ...a, cars: byApartment.get(a.apartment) ?? [] }))
    .sort((a, b) => b.phones.length - a.phones.length || byNumber(a, b));

  return {
    manyPhones,
    multiApartment: entries.filter((e) => apartmentsOf(e).length > 1),
    noApartment: entries.filter((e) => apartmentsOf(e).length === 0),
    badFormat: entries.filter((e) => !isValidPlate(e.plate) && !MOTO.test(e.plate)),
    similar: similar.sort(byNumber),
    manyCars: manyCars.sort((a, b) => b.cars.length - a.cars.length || byNumber(a, b)),
  };
}
