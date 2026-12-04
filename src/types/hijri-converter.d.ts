declare module 'hijri-converter' {
  export interface HijriDateResult {
    hy: number;
    hm: number;
    hd: number;
  }

  export interface GregorianDateResult {
    gy: number;
    gm: number;
    gd: number;
  }

  export function toHijri(gy: number, gm: number, gd: number): HijriDateResult;
  export function toGregorian(hy: number, hm: number, hd: number): GregorianDateResult;
}
