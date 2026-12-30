import { resolve } from "node:path";
import dotenv from "dotenv";
import { MongoClient, type Db } from "mongodb";

dotenv.config({ quiet: true });
dotenv.config({
  path:
    process.env.ATLAS_CREDENTIALS_FILE ??
    resolve(process.cwd(), "../atlas-credentials.env"),
  quiet: true,
});

let client: MongoClient | undefined;
let database: Db | undefined;

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is required. Set it in the local Atlas credentials file or the deployment environment.",
    );
  }

  const username = process.env.MONGODB_USERNAME;
  const password = process.env.MONGODB_PASSWORD;

  return uri
    .replaceAll("<db_username>", encodeURIComponent(username ?? ""))
    .replaceAll("<db_password>", encodeURIComponent(password ?? ""));
}

export async function connectToDatabase(): Promise<Db> {
  if (database) return database;

  const dbName = process.env.MONGODB_DB_NAME ?? "fieldfare";
  client = new MongoClient(getMongoUri(), {
    serverSelectionTimeoutMS: 10_000,
  });
  await client.connect();
  database = client.db(dbName);
  await database.command({ ping: 1 });
  console.info(`Connected to MongoDB database "${dbName}".`);
  return database;
}

export async function closeDatabase(): Promise<void> {
  await client?.close();
  client = undefined;
  database = undefined;
}
