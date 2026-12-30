import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsPage, DocsBody, DocsTitle, DocsDescription } from 'fumadocs-ui/layouts/docs/page';
import { source } from '@/lib/source';
import { notFound } from 'next/navigation';
import defaultMdxComponents from 'fumadocs-ui/mdx';

interface CompiledPage { body: (props: { components?: unknown }) => import('react').ReactElement; toc: unknown }

export default async function Page(props: { params: Promise<{ slug?: string[] }> }) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();
  const data = page.data as unknown as CompiledPage;
  const Mdx = data.body as (props: { components?: unknown }) => import('react').ReactElement;
  return (
    <DocsLayout tree={source.pageTree}>
      <DocsPage toc={data.toc as never}>
        <DocsTitle>{page.data.title}</DocsTitle>
        <DocsDescription>{page.data.description}</DocsDescription>
        <DocsBody><Mdx components={defaultMdxComponents} /></DocsBody>
      </DocsPage>
    </DocsLayout>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}
