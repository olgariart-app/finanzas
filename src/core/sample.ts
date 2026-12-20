// Datos de ejemplo para ver la app con contenido antes de empezar. Deterministas: siempre
// los mismos para la misma fecha. Se marcan con isSample para poder borrarlos de una vez.
import { daysInMonth, isoDate, toISODate } from './dates';
import { toCents } from './money';
import type { CategoryId, ISODate, Transaction, TransactionType } from './types';

export function sampleTransactions(now: Date, year = now.getFullYear()): Transaction[] {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: Transaction[] = [];
  const today = toISODate(now);
  const add = (date: ISODate, type: TransactionType, categoryId: CategoryId, subcategory: string, euros: number, description = '') => {
    if (date > today) return;
    out.push({ id: `ejemplo-${out.length}`, date, type, categoryId, subcategory, amount: toCents(euros), description, createdAt: `${date}T12:00:00.000Z`, isSample: true });
  };
  for (let m = 0; m < 12; m++) {
    const last = daysInMonth(year, m);
    const D = (d: number) => isoDate(year, m, Math.min(Math.max(1, d), last));
    const any = () => 1 + Math.floor(r() * last);
    add(D(1), 'ingreso', 'ing', 'Salario', 1650, 'Nómina');
    if (r() < 0.45) add(D(12 + Math.floor(r() * 10)), 'ingreso', 'ing', 'Freelance', 90 + Math.floor(r() * 8) * 45, 'Horas Lightroom');
    if (m === 5 || m === 11) add(D(20), 'ingreso', 'ing', 'Extra', 820, 'Paga extra');
    add(D(2), 'gasto', 'nec', 'Alquiler', 400, 'Alquiler piso');
    add(D(5), 'gasto', 'nec', 'Suministros', 38 + r() * 20, 'Luz y gas');
    add(D(6), 'gasto', 'nec', 'Internet y móvil', 16.38, 'Fibra + móvil');
    add(D(8), 'gasto', 'nec', 'Transporte', 14.17, 'Abono');
    for (let w = 0; w < 4; w++) add(D(3 + w * 7 + Math.floor(r() * 3)), 'gasto', 'nec', 'Súper', 52 + r() * 38, 'Compra semanal');
    add(D(4), 'gasto', 'sal', 'Mutua', 60.42, 'Mutua');
    add(D(9), 'gasto', 'sal', 'Deporte', 42, 'Gimnasio');
    if (r() < 0.4) add(D(15 + Math.floor(r() * 10)), 'gasto', 'sal', 'Farmacia', 6 + r() * 20, 'Farmacia');
    add(D(10), 'gasto', 'oci', 'Suscripciones', 12.99, 'Streaming');
    const dinners = 2 + Math.floor(r() * 4);
    for (let k = 0; k < dinners; k++) add(D(any()), 'gasto', 'oci', 'Restaurantes', 14 + r() * 35, ['Cena', 'Brunch', 'Tapas', 'Pizza'][k % 4]);
    if (r() < 0.5) add(D(any()), 'gasto', 'oci', 'Ropa', 25 + r() * 60, 'Ropa');
    if (r() < 0.6) add(D(any()), 'gasto', 'oci', 'Planes', 10 + r() * 30, ['Cine', 'Concierto', 'Museo'][Math.floor(r() * 3)]);
    if (m === 2) add(D(14), 'gasto', 'oci', 'Viajes', 326.59, 'Estrasburgo');
    if (m === 5) add(D(18), 'gasto', 'oci', 'Viajes', 300, 'Ibones');
    if (m === 7) add(D(6), 'gasto', 'oci', 'Viajes', 972, 'Noruega');
    if (m === 9) add(D(11), 'gasto', 'oci', 'Viajes', 150, 'Camí de Ronda');
    if (m === 11) add(D(15), 'gasto', 'oci', 'Regalos', 120, 'Regalos Navidad');
    if (m % 3 === 0) add(D(20), 'gasto', 'for', 'Cursos', 45 + r() * 40, 'Curso online');
    if (r() < 0.5) add(D(any()), 'gasto', 'for', 'Libros', 12 + r() * 15, 'Libro');
    if (m === 1 || m === 8) add(D(12), 'gasto', 'for', 'Idiomas', 95, 'Coreano');
    add(D(2), 'gasto', 'aho', 'Fondo emergencia', 150, 'Transferencia ahorro');
    add(D(2), 'gasto', 'inv', 'Fondos', 100, 'Fondo indexado');
  }
  return out;
}
