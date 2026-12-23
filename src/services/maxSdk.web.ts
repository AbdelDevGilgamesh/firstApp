// Keep native view code out of Metro's web and server dependency graphs.
export function loadMaxSdk(): never {
  throw new Error('MAX requires a native build');
}
