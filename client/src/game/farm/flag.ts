// The new 마이 하우스 (docs/home-remake.md) stays behind this switch until everything the owner chose is made (they come out together); `?newfarm=1` opens it for tests.
export const NEW_FARM: boolean = false || (typeof location !== 'undefined' && /[?&]newfarm=1/.test(location.search)) || (typeof process !== 'undefined' && process.env?.NEWFARM === '1');
/** The farm's map (here, so that files which must not load home.ts can name it). */
export const FARM_MAP: string = NEW_FARM ? 'asdal/home_farm' : 'asdal/home';
