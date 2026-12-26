import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { components } from "@/components/mdx";
import { source } from "@/lib/source";

// Everything is made during the build. A page that needs a request would fail it.
export const dynamic = "error";
export const dynamicParams = false;

export const generateStaticParams = () => source.generateParams();

async function find({ params }: PageProps<"/[[...slug]]">) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return page;
}

export async function generateMetadata(props: PageProps<"/[[...slug]]">): Promise<Metadata> {
  const { title, description } = (await find(props)).data;
  return { title, description };
}

export default async function Page(props: PageProps<"/[[...slug]]">) {
  const { title, description, load } = (await find(props)).data;
  const { body: Content, toc } = await load();
  return (
    <DocsPage toc={toc}>
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <DocsBody>
        <Content components={components} />
      </DocsBody>
    </DocsPage>
  );
}
