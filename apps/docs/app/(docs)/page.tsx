import { HomeLayout } from "fumadocs-ui/layouts/home";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/landing";
import { components } from "@/components/mdx";
import { SectionLinks } from "@/components/section-links";
import { sharedLayout } from "@/lib/shared-layout";
import { source } from "@/lib/source";

// Everything is made during the build. A page that needs a request would fail it.
export const dynamic = "error";

/** The text is an article like the others, so that the search and the menu know it. */
function find() {
  const page = source.getPage([]);
  if (!page) notFound();
  return page;
}

export function generateMetadata(): Metadata {
  // It goes by the name of the site, which the layout has.
  return { description: find().data.description };
}

// The menu next to the articles has all of these already.
const links = [
  { text: "컴포넌트", url: "/#컴포넌트", active: "none" as const },
  { text: "설치", url: "/install" },
  { text: "토큰", url: "/tokens" },
];

export default async function Page() {
  const { body: Content } = await find().data.load();
  return (
    <>
      <SectionLinks />
      <HomeLayout {...sharedLayout} links={links} className="[--fd-layout-width:1200px]">
        <div className="landing prose">
          <Content components={components} />
        </div>
      </HomeLayout>
      <Footer />
    </>
  );
}
