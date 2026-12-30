import { connectToDatabase, closeDatabase } from "./db.js";
import type { Document } from "mongodb";
import {
  bookings,
  currentFarmer,
  journeys,
  loadRequests,
  trackingUpdates,
  users,
  vehicles,
} from "../src/data/mock-data.js";

async function seedCollection<T extends { id?: string; bookingId?: string }>(
  name: string,
  records: T[],
  key: "id" | "bookingId" = "id",
): Promise<void> {
  const db = await connectToDatabase();
  const collection = db.collection<Document & { _id: string }>(name);
  let inserted = 0;

  for (const record of records) {
    const id = key === "id" ? record.id : record.bookingId;
    if (!id) throw new Error(`Seed record in "${name}" has no ${key}.`);
    const result = await collection.updateOne(
      { _id: id },
      { $setOnInsert: Object.fromEntries(Object.entries(record)) },
      { upsert: true },
    );
    if (result.upsertedCount) inserted += 1;
  }

  console.info(`${name}: inserted ${inserted} starter record(s).`);
}

try {
  await seedCollection("users", users);
  await seedCollection("farmers", [currentFarmer]);
  await seedCollection("vehicles", vehicles);
  await seedCollection("journeys", journeys);
  await seedCollection("loadRequests", loadRequests);
  await seedCollection("bookings", bookings);
  await seedCollection("trackingUpdates", trackingUpdates, "bookingId");
} finally {
  await closeDatabase();
}
