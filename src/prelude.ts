// The first module of the bundle. The same file runs as the worker that makes files (./ahead, ./makework), where a page's
// matchMedia is not there and a module of the library asks for it when it loads.
if (typeof document === 'undefined') Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
export {};
