// Minimal eq/and/asc/desc condition descriptors consumed by ./store.
export function eq(col: any, value: any) { return { kind: "eq", col: col.__col, value }; }
export function and(...parts: any[]) { return { kind: "and", parts: parts.filter(Boolean) }; }
export function asc(col: any) { return { col: col.__col, dir: 1 }; }
export function desc(col: any) { return { col: col.__col, dir: -1 }; }
