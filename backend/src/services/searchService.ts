import { Client } from "@elastic/elasticsearch";

const ELASTICSEARCH_INDEX = process.env.ELASTICSEARCH_INDEX || "emails";

const esClient = new Client({
  node: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
});

let indexReady = false;

export async function ensureIndex(): Promise<void> {
  if (indexReady) return;
  try {
    const exists = await esClient.indices.exists({ index: ELASTICSEARCH_INDEX });
    if (!exists) {
      await esClient.indices.create({
        index: ELASTICSEARCH_INDEX,
        mappings: {
          properties: {
            emailJobId: { type: "keyword" },
            recipient: { type: "text" },
            subject: { type: "text" },
            body: { type: "text" },
            senderEmail: { type: "keyword" },
            status: { type: "keyword" },
            scheduledFor: { type: "date" },
            sentAt: { type: "date" },
            userId: { type: "keyword" },
          },
        },
      });
    }
    indexReady = true;
  } catch (err) {
    console.error("Elasticsearch index setup failed (search will be degraded):", err);
  }
}

/** Upserts an email doc into the search index. Never throws - indexing
 * failures must not break the scheduling/sending pipeline. */
export async function indexEmail(doc: {
  emailJobId: string;
  recipient: string;
  subject: string;
  body: string;
  senderEmail: string;
  status: string;
  scheduledFor: Date;
  sentAt?: Date | null;
  userId: string;
}): Promise<void> {
  try {
    await ensureIndex();
    await esClient.index({
      index: ELASTICSEARCH_INDEX,
      id: doc.emailJobId,
      document: doc,
      refresh: "wait_for", // makes it immediately searchable in dev/demo
    });
  } catch (err) {
    console.error("Failed to index email in Elasticsearch:", err);
  }
}

export async function searchEmails(params: {
  userId: string;
  query: string;
  status?: string;
  from?: number;
  size?: number;
}): Promise<any[]> {
  await ensureIndex();
  const must: any[] = [{ term: { userId: params.userId } }];

  if (params.query) {
    must.push({
      multi_match: {
        query: params.query,
        fields: ["recipient", "subject", "body"],
      },
    });
  }
  if (params.status) {
    must.push({ term: { status: params.status } });
  }

  const result = await esClient.search({
    index: ELASTICSEARCH_INDEX,
    from: params.from ?? 0,
    size: params.size ?? 20,
    query: { bool: { must } },
    sort: [{ scheduledFor: { order: "desc" } }],
  });

  return result.hits.hits.map((h: any) => h._source);
}
