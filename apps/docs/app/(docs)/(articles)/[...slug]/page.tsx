import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { components } from "@/components/mdx";
import { source } from "@/lib/source";

// Everything is made during the build. A page that needs a request would fail it.
export const dynamic = "error";

/** The introduction is the landing page, which app/(docs)/page.tsx draws. */
export const generateStaticParams = () =>
  source.generateParams().filter(({ slug }) => slug.length > 0);

async function find({ params }: PageProps<"/[...slug]">) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return page;
}

export async function generateMetadata(props: PageProps<"/[...slug]">): Promise<Metadata> {
  const { title, description } = (await find(props)).data;
  return { title, description };
}

export default async function Page(props: PageProps<"/[...slug]">) {
  const { title, description, component, load } = (await find(props)).data;
  const { body: Content, toc } = await load();
  return (
    // Leaves 720px for the text.
    <DocsPage toc={toc} className="max-w-[784px]">
      <DocsTitle className="flex flex-wrap items-baseline gap-x-3">
        {title}{" "}
        {component && (
          <code className="text-base font-normal text-fd-muted-foreground">{component}</code>
        )}
      </DocsTitle>
      <DocsDescription className="mb-0">{description}</DocsDescription>
      <DocsBody>
        <Content components={components} />
      </DocsBody>
    </DocsPage>
  );
}
