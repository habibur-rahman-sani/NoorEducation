// Shim for @hatch/space-sdk: defineAction/z/Ctx used by ported actions.
import { z } from "zod";
export { z };
export type Ctx = any;
export type ActionsModule = Record<string, any>;
export function defineAction(cfg: any) { return cfg; }
