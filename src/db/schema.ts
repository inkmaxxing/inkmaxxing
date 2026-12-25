import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const progressSnapshots = pgTable(
  "audit_snapshots",
  {
    id: text("id").primaryKey(),
    address: text("address").notNull(),
    blockNumber: bigint("block_number", { mode: "number" }).notNull(),
    score: integer("score").notNull(),
    grade: text("grade").notNull(),
    proofHash: text("proof_hash").notNull(),
    tydroSuppliedUsdE2: bigint("tydro_supplied_usd_e2", {
      mode: "number",
    })
      .notNull()
      .default(0),
    tydroBorrowedUsdE2: bigint("tydro_borrowed_usd_e2", {
      mode: "number",
    })
      .notNull()
      .default(0),
    merklPointsDisplay: text("merkl_points_display").notNull().default("0"),
    kbtcBoostActive: boolean("kbtc_boost_active").notNull().default(false),
    payloadJson: text("payload_json").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_audit_snapshots_address").on(
      table.address,
      table.createdAt.desc()
    ),
  ]
);

export const watchlistWallets = pgTable(
  "watchlist_wallets",
  {
    id: text("id").primaryKey(),
    ownerAddress: text("owner_address").notNull(),
    trackedAddress: text("tracked_address").notNull(),
    label: text("label").notNull().default(""),
    lastScore: integer("last_score"),
    lastBlockNumber: bigint("last_block_number", { mode: "number" }),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_watchlist_wallets_owner").on(
      table.ownerAddress,
      table.createdAt.desc()
    ),
  ]
);

export const telegramBindings = pgTable(
  "telegram_bindings",
  {
    chatId: text("chat_id").primaryKey(),
    ownerAddress: text("owner_address").notNull(),
    alertsEnabled: boolean("alerts_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_telegram_bindings_owner").on(table.ownerAddress),
  ]
);

export type ProgressSnapshotRow = typeof progressSnapshots.$inferSelect;
export type NewProgressSnapshotRow = typeof progressSnapshots.$inferInsert;
export type WatchlistWalletRow = typeof watchlistWallets.$inferSelect;
export type NewWatchlistWalletRow = typeof watchlistWallets.$inferInsert;
export type TelegramBindingRow = typeof telegramBindings.$inferSelect;
export type NewTelegramBindingRow = typeof telegramBindings.$inferInsert;
