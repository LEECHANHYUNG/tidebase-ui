import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

export const { GET } = createFromSource(source, {
  buildIndex: async ({ url, data }) => ({
    id: url,
    url,
    title: data.component ? `${data.title} ${data.component}` : data.title,
    ...(data.description && { description: data.description }),
    structuredData: await data.structuredData(),
  }),
});
