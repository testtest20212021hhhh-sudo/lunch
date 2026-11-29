import { db } from "@/db";

/** 交易物件型別：db.transaction(cb) 的 tx 參數 */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
