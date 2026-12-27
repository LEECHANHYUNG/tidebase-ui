import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { components } from "@/components/mdx";
import { source } from "@/lib/source";

// Everything is made during the build. A page that needs a request would fail it.
export const dynamic = "error";

export const generateStaticParams = () => source.generateParams();

async function find({ params }: PageProps<"/[[...slug]]">) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return page;
}

export async function generateMetadata(props: PageProps<"/[[...slug]]">): Promise<Metadata> {
  const { title, description, full } = (await find(props)).data;
  // The introduction goes by the name of the site.
  return { ...(!full && { title }), description };
}

export default async function Page(props: PageProps<"/[[...slug]]">) {
  const { title, description, component, full, load } = (await find(props)).data;
  const { body: Content, toc } = await load();
  const body = (
    <DocsBody>
      <Content components={components} />
    </DocsBody>
  );
  // The introduction brings a heading of its own.
  if (full) {
    return (
      <DocsPage full className="max-w-[1040px]">
        {body}
      </DocsPage>
    );
  }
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
      {body}
    </DocsPage>
  );
}
